import { createHmac } from "node:crypto";
import { migrate } from "./migrate.ts";

/**
 * Starts the game on a host where only one secret is set: the address of the database as its owner (MIGRATION_DATABASE_URL).
 * It brings the database up to date, and then runs the game as the restricted user, whose password follows from the owner's.
 */
export function addressesFrom(given: string): { owner: string; app: string } {
  // Neon can also copy a whole command around the address. What is wrong is said without repeating it, because logs are read by others
  const address = given.match(/postgres(?:ql)?:\/\/[^\s'"]+/)?.[0];
  if (!address || !URL.canParse(address)) throw new Error("MIGRATION_DATABASE_URL is not the address of a database. It begins with postgresql://");
  const owner = new URL(address);
  // Neon offers a shared entrance too ("-pooler"). Changes to the database need the direct one
  owner.hostname = owner.hostname.replace("-pooler.", ".");
  // The strictest check of who answers there. The driver does the same for "require", and warns that it will not for ever
  if (["require", "prefer", "verify-ca"].includes(owner.searchParams.get("sslmode") ?? "")) owner.searchParams.set("sslmode", "verify-full");
  const app = new URL(owner);
  app.username = "game_app"; app.password = createHmac("sha256", decodeURIComponent(owner.password)).update("game_app").digest("base64url");
  return { owner: owner.href, app: app.href };
}

if (import.meta.main) {
  const given = process.env.MIGRATION_DATABASE_URL;
  if (!given?.trim()) throw new Error("MIGRATION_DATABASE_URL is empty. Paste the address of the database there, see README.md");
  const { owner, app } = addressesFrom(given), applied = await migrate(owner, decodeURIComponent(new URL(app).password));
  console.log(applied.length ? `Applied ${applied.join(", ")}` : "Database is up to date");
  // The running game never needs the owner
  delete process.env.MIGRATION_DATABASE_URL;
  process.env.DATABASE_URL = app;
  await import("./main.ts");
}
