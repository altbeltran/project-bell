// Builds the pictures that never change into apps/web/public/art. Run: npm run art
// Characters are not here: they are drawn in the browser, because players combine them freely.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { BRAND, FRAMES } from "../art/brand.ts";
import { LOADING } from "../art/loading.ts";
import { SCENES } from "../art/scenes.ts";

const out = resolve(import.meta.dirname, "../apps/web/public/art");
const files: Record<string, string> = {
  ...Object.fromEntries(Object.entries(SCENES).map(([name, paint]) => [`scenes/${name}.svg`, String(paint())])),
  ...Object.fromEntries(Object.entries(BRAND).map(([name, draw]) => [`brand/${name}.svg`, draw()])),
  ...Object.fromEntries(Object.entries(FRAMES).map(([name, draw]) => [`frames/${name}.svg`, draw()])),
  ...Object.fromEntries(Object.entries(LOADING).map(([name, draw]) => [`loading/${name}.svg`, draw()])),
};

/** With --check nothing is written: it fails if a file is not what the source would build. */
const check = process.argv.includes("--check"), stale: string[] = [];
for (const [name, content] of Object.entries(files)) {
  const path = join(out, name), now = await readFile(path, "utf8").catch(() => null);
  if (now?.replaceAll("\r\n", "\n") === content) continue;
  stale.push(name);
  if (!check) { await mkdir(dirname(path), { recursive: true }); await writeFile(path, content); }
}
const size = Object.values(files).reduce((n, f) => n + f.length, 0);
console.log(check && stale.length ? `Out of date, run npm run art: ${stale.join(", ")}` : `${Object.keys(files).length} pictures, ${Math.round(size / 1024)} KB before compression${check ? ", all up to date" : `, ${stale.length} written`}`);
process.exitCode = check && stale.length ? 1 : 0;
