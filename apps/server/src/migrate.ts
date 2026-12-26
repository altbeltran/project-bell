import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import { migrationsDir } from "./config.ts";

/**
 * Applies new migrations in order, each in its own transaction, then sets the game user's password.
 * Refuses to continue if a migration that already ran has since been edited.
 */
export async function migrate(ownerUrl: string, appPassword: string, dir = migrationsDir): Promise<string[]> {
  const db = new pg.Client({ connectionString: ownerUrl });
  await db.connect();
  const applied: string[] = [];
  try {
    // Two servers starting together must not migrate at the same time
    await db.query("select pg_advisory_lock(727001)");
    await db.query("create table if not exists schema_migrations (name text primary key, checksum text not null, applied_at timestamptz not null default now())");
    const { rows } = await db.query<{ name: string; checksum: string }>("select name, checksum from schema_migrations");
    const done = new Map(rows.map((r) => [r.name, r.checksum]));
    for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
      const sql = (await readFile(join(dir, name), "utf8")).replaceAll("\r\n", "\n");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const previous = done.get(name);
      if (previous === checksum) continue;
      if (previous) throw new Error(`${name} was edited after it ran. Add a new migration instead.`);
      await db.query("begin");
      try {
        await db.query(sql);
        await db.query("insert into schema_migrations (name, checksum) values ($1, $2)", [name, checksum]);
        await db.query("commit");
      } catch (error) {
        await db.query("rollback");
        throw new Error(`${name} failed: ${(error as Error).message}`, { cause: error });
      }
      applied.push(name);
    }
    await db.query(`alter role game_app password ${pg.escapeLiteral(appPassword)}`);
  } finally {
    await db.end();
  }
  return applied;
}

if (import.meta.main) {
  const owner = process.env.MIGRATION_DATABASE_URL, app = process.env.DATABASE_URL;
  if (!owner || !app) throw new Error("Set MIGRATION_DATABASE_URL and DATABASE_URL. See .env.example");
  const applied = await migrate(owner, decodeURIComponent(new URL(app).password));
  console.log(applied.length ? `Applied ${applied.join(", ")}` : "Database is up to date");
}
