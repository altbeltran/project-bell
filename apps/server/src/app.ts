import { createHash, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { sql } from "kysely";
import { z } from "zod";
import { AcceptMission, ChangeLooks, ChooseElement, CreateCharacter, Enhance, OpenSession, SetAttributes, StartBattle, StartTeamBattle, TakeTurn, WearItem } from "@bell/contracts";
import type { ApiErrorBody } from "@bell/contracts";
import { SESSION_DAYS, createGuest, describePlayer, findPlayer } from "./accounts.ts";
import type { Player } from "./accounts.ts";
import { abandonMission, currentBattle, fightMission, forfeit, startBattle, startTeamBattle, takeTurn } from "./battles.ts";
import { changeLooks, chooseElement, createCharacter, enhanceItem, setAttributes, wearItem } from "./characters.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";
import { acceptMission } from "./missions.ts";

const COOKIE = "session";

export interface AppOptions {
  db: Db;
  production: boolean;
  /** How many load balancers stand in front. One more than there are, and visitors could fake their address. */
  proxies?: number;
  webRoot?: string;
  /** What newcomers have to type while the game is tested. Whoever is in already stays in. */
  accessCode?: string | undefined;
  log?: boolean;
  /** Per minute, from one address. New accounts are limited more tightly. */
  limits?: { requests: number; sessions: number };
}

/** Capitals and spaces around it do not matter, because people read codes to each other. */
const digest = (code: string) => createHash("sha256").update(code.trim().toLowerCase()).digest();

export async function buildApp({ db, production, proxies = 0, webRoot, accessCode, log = true, limits = { requests: 300, sessions: 20 } }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: log && { level: "info", redact: ["req.headers.cookie", "req.headers.authorization"] },
    bodyLimit: 16 * 1024,
    trustProxy: (_address: string, hop: number) => hop < proxies,
  });
  // Only JSON is accepted, which other sites cannot send without the browser asking us first
  app.removeContentTypeParser("text/plain");

  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], fontSrc: ["'self'"], connectSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:"], workerSrc: ["'self'", "blob:"], objectSrc: ["'none'"], baseUri: ["'none'"], formAction: ["'self'"], frameAncestors: ["'none'"],
      },
    },
    hsts: production,
  });
  await app.register(cookie);
  await app.register(rateLimit, { max: limits.requests, timeWindow: "1 minute" });

  app.addHook("onRequest", async (request) => {
    const { origin, host } = request.headers;
    if (request.method !== "GET" && origin && URL.parse(origin)?.host !== host) throw new ApiError(400, "bad_request", "Request came from another site.");
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const send = (status: number, body: ApiErrorBody) => reply.status(status).send(body);
    if (error instanceof ApiError) return send(error.status, { error: error.code, message: error.message, ...(error.battle && { battle: error.battle }) });
    if (error instanceof z.ZodError) return send(400, { error: "bad_request", message: "That request is not valid." });
    if (error.statusCode === 429) return send(429, { error: "too_many_requests", message: "Too many requests. Wait a moment and try again." });
    if (error.statusCode && error.statusCode < 500) return send(error.statusCode, { error: "bad_request", message: "That request is not valid." });
    request.log.error(error);
    return send(500, { error: "server_error", message: "Something went wrong on our side. Try again." });
  });

  const playerOf = async (request: FastifyRequest): Promise<Player> => {
    const player = await findPlayer(db, request.cookies[COOKIE]);
    if (!player) throw new ApiError(401, "signed_out", "Your session has ended.");
    return player;
  };
  const idIn = (request: FastifyRequest) => z.object({ id: z.uuid() }).parse(request.params).id;

  app.get("/healthz", async () => {
    await sql`select 1`.execute(db);
    return { ok: true };
  });

  /** Continues the visitor's session, or starts a guest account. */
  app.post("/api/session", { config: { rateLimit: { max: limits.sessions, timeWindow: "1 minute" } } }, async (request, reply) => {
    let player = await findPlayer(db, request.cookies[COOKIE]);
    if (!player) {
      const { code } = OpenSession.parse(request.body ?? {});
      if (accessCode && !(code && timingSafeEqual(digest(code), digest(accessCode)))) throw new ApiError(403, "needs_code", code ? "That is not the code. Try again." : "The game is still being tested. Type the code you were given.");
      const token = await createGuest(db);
      reply.setCookie(COOKIE, token, { path: "/", httpOnly: true, sameSite: "lax", secure: production, maxAge: SESSION_DAYS * 86_400 });
      player = await findPlayer(db, token);
    }
    return describePlayer(db, player!);
  });

  app.get("/api/me", async (request) => describePlayer(db, await playerOf(request)));

  /** A change to the character. The answer is always the player's whole new state, so no screen can fall behind. */
  const changes = <T>(url: string, body: z.ZodType<T>, change: (player: Player, body: T, request: FastifyRequest) => Promise<void>) =>
    app.post(url, async (request) => {
      const player = await playerOf(request);
      await change(player, body.parse(request.body), request);
      return describePlayer(db, player);
    });
  changes("/api/character", CreateCharacter, (p, body) => createCharacter(db, p, body));
  changes("/api/character/appearance", ChangeLooks, (p, body) => changeLooks(db, p, body));
  changes("/api/character/attributes", SetAttributes, (p, body) => setAttributes(db, p, body));
  changes("/api/character/element", ChooseElement, (p, body) => chooseElement(db, p, body));
  changes("/api/character/gear", WearItem, (p, body) => wearItem(db, p, body));
  changes("/api/items/:id/enhance", Enhance, (p, body, request) => enhanceItem(db, p, idIn(request), body));
  changes("/api/missions/accept", AcceptMission, (p, body) => acceptMission(db, p, body));
  changes("/api/missions/abandon", z.unknown(), (p) => abandonMission(db, p));
  app.post("/api/missions/fight", async (request) => fightMission(db, await playerOf(request)));

  app.get("/api/battles/current", async (request) => ({ battle: await currentBattle(db, await playerOf(request)) }));
  app.post("/api/battles", async (request) => startBattle(db, await playerOf(request), StartBattle.parse(request.body)));
  app.post("/api/battles/team", async (request) => startTeamBattle(db, await playerOf(request), StartTeamBattle.parse(request.body)));
  app.post("/api/battles/:id/turns", async (request) => takeTurn(db, await playerOf(request), idIn(request), TakeTurn.parse(request.body)));
  app.post("/api/battles/:id/forfeit", async (request) => forfeit(db, await playerOf(request), idIn(request)));

  if (webRoot && existsSync(webRoot)) {
    // Built files carry a content hash in their name, so browsers may keep them for good
    await app.register(fastifyStatic, { root: webRoot, preCompressed: true, setHeaders: (res, path) => { res.header("cache-control", path.includes("assets") ? "public, max-age=31536000, immutable" : "no-cache"); } });
  }
  app.setNotFoundHandler((_request, reply) => reply.status(404).send({ error: "not_found", message: "Not found." } satisfies ApiErrorBody));
  return app;
}
