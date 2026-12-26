import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../../..");

export interface Config {
  production: boolean;
  behindProxy: boolean;
  host: string;
  port: number;
  /** Connection the running game uses. A restricted user. */
  databaseUrl: string;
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
  behindProxy: process.env.BEHIND_PROXY === "true",
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 8787),
  databaseUrl: required("DATABASE_URL"),
  webRoot: resolve(root, "apps/web/dist"),
});

export const migrationsDir = resolve(root, "apps/server/migrations");
