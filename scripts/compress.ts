// Writes a small copy (.br) beside every text file of the built game. The server hands those out to every
// browser that can read them, which makes the drawings about five times lighter on their way to a phone.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const root = join(import.meta.dirname, "../apps/web/dist");
let before = 0, after = 0;
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || ![".js", ".css", ".svg", ".html", ".json", ".webmanifest"].includes(extname(entry.name))) continue;
  const path = join(entry.parentPath, entry.name), source = readFileSync(path);
  const small = brotliCompressSync(source, { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT, [constants.BROTLI_PARAM_SIZE_HINT]: source.length } });
  writeFileSync(`${path}.br`, small);
  before += source.length;
  after += small.length;
}
console.log(`Compressed ${Math.round(before / 1024)} KB of text files to ${Math.round(after / 1024)} KB.`);
