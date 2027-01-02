// Everything needed to play and develop, in one process: database, game server and web client.
//   npm run dev               live reload
//   npm run dev -- --lan      for a phone on the same network: the built client, built again after every change
//   npm run preview           the built client, served exactly as in production
// Game data is kept in .data/ between runs. Delete that folder to start again.
import { watch } from "node:fs";
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";
import { build, createServer } from "vite";
import { buildApp } from "../apps/server/src/app.ts";
import { openDatabase } from "../apps/server/src/db.ts";
import { freePort, startLocalDatabase } from "./local-postgres.ts";

const root = resolve(import.meta.dirname, ".."), webRoot = resolve(root, "apps/web");
const lan = process.argv.includes("--lan"), built = lan || process.argv.includes("--built");
const port = Number(process.env.PORT ?? 5173), host = lan ? "0.0.0.0" : "localhost";

const database = await startLocalDatabase(resolve(root, ".data/postgres"), true);
const db = openDatabase(database.appUrl);
if (built) await build({ root: webRoot, logLevel: "warn" });
if (built && !lan) await import("./compress.ts");
const app = await buildApp({ db, production: false, log: false, ...(built && { webRoot: resolve(webRoot, "dist") }) });
// A phone closes pages to get its memory back, and loads them again. That looks like a slow change of screen, and can only be told apart here
if (lan) app.addHook("onResponse", async ({ url, headers }) => {
  if (url.split("?")[0] === "/") console.log(`  ${new Date().toTimeString().slice(0, 8)}  Loaded by ${/iPhone|iPad|Android/.exec(headers["user-agent"] ?? "")?.[0] ?? "a computer"}`);
});
let web: Awaited<ReturnType<typeof createServer>> | undefined;
if (built) await app.listen({ host, port });
else {
  process.env.API_URL = await app.listen({ host: "127.0.0.1", port: await freePort() });
  web = await createServer({ root: webRoot, server: { host, port } });
  // A connection that breaks off would otherwise end this whole process with an error
  web.httpServer?.on("upgrade", (_request, socket) => { socket.on("error", () => {}); });
  await web.listen();
}

// What is made for developing is slower, and a page of it is fetched in more than a hundred files. So a phone
// gets the game as players do. Nothing is pushed to the page: a change is there once it is built and the page is loaded again
if (lan) {
  let timer: NodeJS.Timeout | undefined, last = Promise.resolve();
  const again = async () => {
    // Files of the version before stay, because pages that are open still ask for them
    try { await build({ root: webRoot, logLevel: "warn", build: { emptyOutDir: false } }); console.log(`  ${new Date().toTimeString().slice(0, 8)}  Built again. Load the page to see it`); } catch (error) { console.error("  Not built, the version before stays:", error); }
  };
  for (const part of ["apps/web/src", "apps/web/public", "apps/web/index.html", "packages"]) {
    watch(resolve(root, part), { recursive: !part.endsWith(".html") }, (_event, file) => { if (file?.includes("node_modules")) return; clearTimeout(timer); timer = setTimeout(() => { last = last.then(again); }, 1500); });
  }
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
