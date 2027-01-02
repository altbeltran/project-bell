// Everything needed to play and develop, in one process: database, game server and web client.
//   npm run dev               live reload
//   npm run dev -- --lan      also reachable from a phone on the same network, without live reload
//   npm run preview           the built client, served exactly as in production
// Game data is kept in .data/ between runs. Delete that folder to start again.
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";
import { build, createServer } from "vite";
import { buildApp } from "../apps/server/src/app.ts";
import { openDatabase } from "../apps/server/src/db.ts";
import { freePort, startLocalDatabase } from "./local-postgres.ts";

const root = resolve(import.meta.dirname, ".."), webRoot = resolve(root, "apps/web");
const built = process.argv.includes("--built"), lan = process.argv.includes("--lan");
const port = Number(process.env.PORT ?? 5173), host = lan ? "0.0.0.0" : "localhost";

const database = await startLocalDatabase(resolve(root, ".data/postgres"), true);
const db = openDatabase(database.appUrl);
if (built) { await build({ root: webRoot, logLevel: "warn" }); await import("./compress.ts"); }
const app = await buildApp({ db, production: false, log: false, ...(built && { webRoot: resolve(webRoot, "dist") }) });
let web: Awaited<ReturnType<typeof createServer>> | undefined;
if (built) await app.listen({ host, port });
else {
  process.env.API_URL = await app.listen({ host: "127.0.0.1", port: await freePort() });
  // A phone loses its connection whenever it sleeps, and the development page would then load itself again in the middle of a game.
  // So with --lan nothing is pushed to the page: changes are there after it is reloaded by hand
  web = await createServer({ root: webRoot, server: { host, port, ...(lan && { hmr: false, ws: false }) } });
  // Pages from before may still ask for live reload. Nobody would answer them or listen to their connection, and a phone that
  // dropped it by falling asleep would end this whole process with an error
  web.httpServer?.on("upgrade", (_request, socket) => { socket.on("error", () => {}); if (lan) socket.destroy(); });
  await web.listen();
}

const addresses = lan ? Object.values(networkInterfaces()).flat().filter((a) => a?.family === "IPv4" && !a.internal).map((a) => a!.address) : [];
console.log(`\n  Play at http://localhost:${port}${addresses.map((a) => `\n  On a phone: http://${a}:${port}`).join("")}\n  Stop with Ctrl+C\n`);

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK"] as const) {
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    await web?.close();
    await app.close();
    await db.destroy();
    await database.stop();
    process.exit(0);
  });
}
