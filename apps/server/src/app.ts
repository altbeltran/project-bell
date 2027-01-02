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
import { AcceptMission, ChangeLooks, ChooseElement, CreateCharacter, Enhance, FindRival, OpenSession, Say, SetAttributes, StartBattle, StartTeamBattle, TakeTurn, WearItem } from "@bell/contracts";
import type { ApiErrorBody, TurnResult } from "@bell/contracts";
import { SESSION_DAYS, createGuest, describePlayer, findPlayer } from "./accounts.ts";
import type { Player } from "./accounts.ts";
import { Arena } from "./arena.ts";
import { abandonMission, currentBattle, fightMission, forfeit, ownBattle, startBattle, startTeamBattle, takeTurn } from "./battles.ts";
import { Chat } from "./chat.ts";
import { changeLooks, chooseElement, createCharacter, enhanceItem, setAttributes, wearItem } from "./characters.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";
import { Live } from "./live.ts";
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

  const live = new Live(), chat = new Chat(db, live), arena = new Arena(db, live, (error) => app.log.error(error));
  // Connections that stay open would otherwise hold up every restart
  app.addHook("preClose", async () => { live.close(); arena.close(); });
  app.addHook("onListen", async () => arena.resume());

  const playerOf = async (request: FastifyRequest): Promise<Player> => {
    const player = await findPlayer(db, request.cookies[COOKIE]);
    if (!player) throw new ApiError(401, "signed_out", "Your session has ended.");
    return player;
  };
  const idIn = (request: FastifyRequest) => z.object({ id: z.uuid() }).parse(request.params).id;
  const messageIn = (request: FastifyRequest) => z.object({ id: z.string().regex(/^\d{1,18}$/) }).parse(request.params).id;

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

  // Whoever begins another fight is no longer looking for a rival
  const fights = (url: string, begin: (player: Player, body: unknown) => Promise<TurnResult>) => app.post(url, async (request) => {
    const player = await playerOf(request), fight = await begin(player, request.body);
    arena.cancel(player.characterId);
    return fight;
  });
  fights("/api/missions/fight", (p) => fightMission(db, p));
  fights("/api/battles", (p, body) => startBattle(db, p, StartBattle.parse(body)));
  fights("/api/battles/team", (p, body) => startTeamBattle(db, p, StartTeamBattle.parse(body)));

  app.get("/api/battles/current", async (request) => { const battle = await currentBattle(db, await playerOf(request)); return { battle: battle && arena.seen(battle) }; });
  app.get("/api/battles/:id", async (request) => arena.seen(await ownBattle(db, await playerOf(request), idIn(request))));
  app.post("/api/battles/:id/turns", async (request) => { const player = await playerOf(request); return arena.deliver(await takeTurn(db, player, idIn(request), TakeTurn.parse(request.body)), player); });
  app.post("/api/battles/:id/forfeit", async (request) => { const player = await playerOf(request); return arena.deliver(await forfeit(db, player, idIn(request)), player).battle; });

  app.get("/api/arena", async (request) => arena.news(await playerOf(request)));
  app.post("/api/arena/search", async (request) => ({ fight: await arena.search(await playerOf(request), FindRival.parse(request.body)) }));
  app.post("/api/arena/cancel", async (request) => { arena.cancel((await playerOf(request)).characterId); return {}; });

  app.get("/api/chat", async (request) => chat.news(await playerOf(request)));
  app.post("/api/chat", async (request) => {
    const player = await playerOf(request), { success, data, error } = Say.safeParse(request.body);
    // What is wrong with a message is worth saying, unlike with requests that no screen of ours sends
    if (!success) throw new ApiError(400, "bad_request", error.issues[0]!.code === "invalid_type" ? "That request is not valid." : error.issues[0]!.message);
    return chat.say(player, data.words);
  });
  app.post("/api/chat/:id/report", async (request) => { await chat.report(await playerOf(request), messageIn(request)); return {}; });
  app.post("/api/chat/:id/block", async (request) => chat.block(await playerOf(request), messageIn(request)));
  app.post("/api/chat/unblock", async (request) => chat.unblock(await playerOf(request), z.strictObject({ name: z.string().max(40) }).parse(request.body).name));

  /** Stays open. The server uses it to speak by itself: about fights, the chat, and how many are here. */
  app.get("/api/live", async (request, reply) => {
    const player = await playerOf(request), { sworn_at, active_battle_id, mode } = await db.selectFrom("characters as c").leftJoin("battles as b", "b.id", "c.active_battle_id").select(["c.sworn_at", "c.active_battle_id", "b.mode"]).where("c.id", "=", player.characterId).executeTakeFirstOrThrow();
    const blocked = await chat.blockedBy(player);
    // This answer tells a browser not to try again by itself
    if (!sworn_at || !live.room(player.characterId)) return reply.status(204).send();
    reply.hijack();
    // Nothing on the way may collect the words before it passes them on
    reply.raw.writeHead(200, { ...(reply.getHeaders() as Record<string, string>), "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", "x-accel-buffering": "no", connection: "keep-alive" });
    live.join(player, blocked, reply.raw);
    reply.raw.write(Live.word("hello", { ...live.crowd(), searching: arena.searching(player.characterId), fight: mode === "casual" ? active_battle_id : null }));
  });

  if (webRoot && existsSync(webRoot)) {
    // Built files carry a content hash in their name, so browsers may keep them for good
    await app.register(fastifyStatic, { root: webRoot, preCompressed: true, setHeaders: (res, path) => { res.header("cache-control", path.includes("assets") ? "public, max-age=31536000, immutable" : "no-cache"); } });
  }
  app.setNotFoundHandler((_request, reply) => reply.status(404).send({ error: "not_found", message: "Not found." } satisfies ApiErrorBody));
  return app;
}
