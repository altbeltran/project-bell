import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { migrate } from "../apps/server/src/migrate.ts";

export const freePort = () => new Promise<number>((done, fail) => {
  const s = createServer();
  s.once("error", fail);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address() as { port: number }; s.close(() => done(port)); });
});

/** The process that already uses this folder, if it is still alive. PostgreSQL clears stale locks by itself. */
function owner(dir: string): number | null {
  const lock = join(dir, "postmaster.pid");
  if (!existsSync(lock)) return null;
  const pid = Number(readFileSync(lock, "utf8").split("\n")[0]);
  try { process.kill(pid, 0); return pid; } catch { return null; }
}

export interface LocalDatabase {
  /** Restricted user, as in production. */
  appUrl: string;
  ownerUrl: string;
  stop(): Promise<void>;
}

/** A real PostgreSQL server on this computer only, with migrations applied. Needs no installation. */
export async function startLocalDatabase(dir: string, persistent: boolean): Promise<LocalDatabase> {
  const running = owner(dir);
  if (running) throw new Error(`The local database is already running as process ${running}. Close the other copy of the game first.`);
  const port = await freePort();
  // Reachable from this machine only, so the owner password protects nothing beyond the local files
  const ownerPassword = "local-only", appPassword = randomBytes(12).toString("hex");
  const problems: string[] = [];
  const server = new EmbeddedPostgres({
    databaseDir: dir, user: "postgres", password: ownerPassword, port, persistent,
    postgresFlags: ["-c", "listen_addresses=127.0.0.1"], initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {}, onError: (e) => { problems.push(String(e)); },
  });
  try {
    if (!existsSync(join(dir, "PG_VERSION"))) await server.initialise();
    await server.start();
    const ownerUrl = `postgres://postgres:${ownerPassword}@127.0.0.1:${port}/bell`;
    const admin = new pg.Client({ connectionString: ownerUrl.replace(/bell$/, "postgres") });
    await admin.connect();
    if ((await admin.query("select from pg_database where datname = 'bell'")).rowCount === 0) await admin.query("create database bell");
    await admin.end();
    await migrate(ownerUrl, appPassword);
    return { ownerUrl, appUrl: `postgres://game_app:${appPassword}@127.0.0.1:${port}/bell`, stop: () => server.stop() };
  } catch (error) {
    await server.stop().catch(() => {});
    throw new Error(`Local database failed: ${(error as Error)?.message ?? error}\n${problems.slice(-5).join("\n")}`, { cause: error });
  }
}
