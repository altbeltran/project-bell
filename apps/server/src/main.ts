import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { openDatabase } from "./db.ts";

const config = loadConfig();
const db = openDatabase(config.databaseUrl);
const app = await buildApp({ db, production: config.production, behindProxy: config.behindProxy, webRoot: config.webRoot });

// Finish the requests in progress before leaving, so a release never cuts a turn in half
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await app.close();
    await db.destroy();
    process.exit(0);
  });
}

await app.listen({ host: config.host, port: config.port });
