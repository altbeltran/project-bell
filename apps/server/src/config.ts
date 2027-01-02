import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../../..");

export interface Config {
  production: boolean;
  /** How many load balancers stand in front, each adding the address it saw. 0 when visitors come straight here. */
  proxies: number;
  host: string;
  port: number;
  /** Connection the running game uses. A restricted user. */
  databaseUrl: string;
  /** While the game is tested: what newcomers have to type. Without it, everybody can play. */
  accessCode: string | undefined;
  /** Built web client to serve, if it exists. */
  webRoot: string;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example`);
  return value;
}

export const loadConfig = (): Config => ({
  production: process.env.NODE_ENV === "production",
  proxies: process.env.BEHIND_PROXY === "true" ? 1 : Number(process.env.BEHIND_PROXY) || 0,
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 8787),
  databaseUrl: required("DATABASE_URL"),
  accessCode: process.env.ACCESS_CODE?.trim() || undefined,
  webRoot: resolve(root, "apps/web/dist"),
});

export const migrationsDir = resolve(root, "apps/server/migrations");
