// The music of the game: npm run music writes what has changed, npm run music -- --check only looks whether all is up to
// date, and a name at the end writes that piece again. The notes are in art/music/pieces.ts.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PIECES } from "../art/music/pieces.ts";
import type { PieceId } from "../art/music/pieces.ts";
import { Studio, lengthOf, loudness, master, mix, powers } from "../art/music/studio.ts";
import { RATE } from "../art/music/synth.ts";
import type { Stereo } from "../art/music/synth.ts";
import { TRACKS } from "../apps/web/src/audio/tracks.ts";

const ROOT = join(import.meta.dirname, ".."), OUT = join(ROOT, "apps/web/public/audio/music"), LIST = join(ROOT, "apps/web/src/audio/tracks.ts"), FROM = join(ROOT, "art/music");
/** All pieces are equally loud. */
const LOUD = -16;
const mark = (...texts: string[]): string => createHash("sha256").update(texts.join("\0").replaceAll("\r\n", "\n")).digest("hex").slice(0, 8);
const source = (name: string): string => readFileSync(join(FROM, name), "utf8");
/** Changes with everything that can be heard in a piece: the instruments, and all notes except those of the other pieces. */
const markOf = (id: PieceId): string => {
  const others = Object.keys(PIECES).filter((other) => other !== id).join("|");
  return mark(source("synth.ts"), source("studio.ts"), source("pieces.ts").replaceAll("\r\n", "\n").replace(new RegExp(`^const (?:${others}): Piece = \\{\\n[\\s\\S]*?^\\};$`, "gm"), ""));
};

const encode = ({ l, r }: Stereo, path: string): Promise<void> => new Promise((done, fail) => {
  const both = new Float32Array(l.length * 2); for (let i = 0; i < l.length; i++) { both[i * 2] = l[i]!; both[i * 2 + 1] = r[i]!; }
  const p = spawn("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(RATE), "-ac", "2", "-i", "-", "-map_metadata", "-1", "-ar", "32000", "-b:a", "96k", path], { stdio: ["pipe", "inherit", "inherit"] });
  p.on("error", () => fail(new Error("ffmpeg is needed to write the music. Install it from ffmpeg.org, then try again."))); p.stdin.on("error", () => {}); p.on("close", (code) => (code ? fail(new Error(`ffmpeg ended with ${code}`)) : done()));
  p.stdin.end(new Uint8Array(both.buffer));
});

async function write(id: PieceId): Promise<void> {
  const piece = PIECES[id], names = Object.keys(piece.parts), begun = Date.now(), perform = (part: string) => { const s = new Studio(piece, part); piece.parts[part]!.write(s); return s.finish(); };
  // Once to hear how loud everybody is, and once more with everybody as loud as they should be
  const heard = new Map<string, number[]>();
  for (const part of names) for (const [seat, stem] of perform(part)) heard.set(seat, [...(heard.get(seat) ?? []), ...powers(stem)]);
  const gains = new Map([...heard].map(([seat, p]) => [seat, 10 ** ((piece.seats[seat]!.level - 12 - loudness(p)) / 20)])), all: number[] = [], mixed = new Map<string, Stereo>();
  for (const part of names) { const x = mix(piece, perform(part), gains); mixed.set(part, x); all.push(...powers(x)); }
  const gain = 10 ** ((LOUD - loudness(all)) / 20);
  mkdirSync(join(OUT, id), { recursive: true });
  for (const file of readdirSync(join(OUT, id))) if (!(file.slice(0, -4) in piece.parts)) rmSync(join(OUT, id, file));
  for (const [part, x] of mixed) await encode(master(x, gain), join(OUT, id, `${part}.mp3`));
  console.log(`${id}: ${names.length} parts, ${Math.round(names.reduce((s, p) => s + lengthOf(piece, p), 0))} s, ${Math.round(names.reduce((s, p) => s + statSync(join(OUT, id, `${p}.mp3`)).size, 0) / 1024)} KB, in ${((Date.now() - begun) / 1000).toFixed(0)} s`);
}
/** The list that the game reads. */
function list(ids: readonly PieceId[]): string {
  const row = (id: PieceId): string => { const p = PIECES[id]; return `  ${id}: { mark: "${markOf(id)}", opening: ${JSON.stringify(p.opening)}, round: ${JSON.stringify(p.round)}, parts: { ${Object.keys(p.parts).map((k) => `${k}: ${Number(lengthOf(p, k).toFixed(5))}`).join(", ")} } },`; };
  return `// Written by scripts/music.ts. Which parts each piece has, how many seconds pass until the next one begins, and in which order.\nexport interface Track { readonly mark: string; readonly opening: readonly string[]; readonly round: readonly string[]; readonly parts: Readonly<Record<string, number>> }\nexport const TRACKS = {\n${ids.map(row).join("\n")}\n} as const satisfies Record<string, Track>;\n`;
}

const args = process.argv.slice(2), ids = Object.keys(PIECES) as PieceId[], known = TRACKS as Partial<Record<PieceId, { readonly mark: string }>>;
const stale = ids.filter((id) => known[id]?.mark !== markOf(id) || Object.keys(PIECES[id].parts).some((p) => !existsSync(join(OUT, id, `${p}.mp3`))));
if (args.includes("--check")) {
  if (stale.length || (existsSync(LIST) && readFileSync(LIST, "utf8").replaceAll("\r\n", "\n") !== list(ids))) { console.error(`The music is out of date: ${stale.join(", ") || "its list"}. Run npm run music.`); process.exitCode = 1; } else console.log(`Music is up to date: ${ids.join(", ")}`);
} else if (args[0] === "--only") await write(args[1] as PieceId);
else {
  const wanted = args.length ? ids.filter((id) => args.includes(id)) : stale;
  // Each piece in a process of its own, three at a time: it takes memory and a whole core
  const waiting = [...wanted], worker = async (): Promise<void> => { for (let id = waiting.shift(); id; id = waiting.shift()) await new Promise<void>((done, fail) => spawn(process.execPath, [import.meta.filename, "--only", id!], { stdio: "inherit" }).on("close", (code) => (code ? fail(new Error(`${id} could not be written`)) : done()))); };
  await Promise.all([worker(), worker(), worker()]);
  writeFileSync(LIST, list(ids));
  if (!wanted.length) console.log("Nothing has changed");
}
