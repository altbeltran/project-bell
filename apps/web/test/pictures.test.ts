import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { LETTERS } from "../../../art/letters.ts";
import { FIELD, FRAMES, PACE } from "../../../art/runner.ts";

const web = join(import.meta.dirname, ".."), read = (path: string) => readFileSync(join(web, path), "utf8");
const PICTURE = /\/art\/[a-z]+\/[a-z-]+\.(?:svg|webp|avif|png)/g;
const sources = ["index.html", ...readdirSync(join(web, "src"), { recursive: true, encoding: "utf8" }).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => join("src", f))];

describe("picture files", () => {
  it("exist wherever the game asks for one by name", () => {
    const asked = new Set(sources.flatMap((f) => read(f).match(PICTURE) ?? []));
    expect(asked.size).toBeGreaterThan(8);
    expect([...asked].filter((f) => !existsSync(join(web, "public", f)))).toEqual([]);
  });
});

describe("the style sheet of the fights", () => {
  it("gives no name that another screen uses too, because it stays once it is loaded", () => {
    // Names that stand alone, such as .start { … }, or that begin a longer selector
    const names = (file: string, alone: boolean) => new Set([...read(file).replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].flatMap(([, s]) => s!.split(",")).map((s) => (alone ? /^\s*\.([\w-]+)\s*$/ : /^\s*(?:\.[\w-]+ > )?\.([\w-]+)/).exec(s)?.[1]).filter((n) => n !== undefined));
    const fights = names("src/battle.css", true); expect(fights.size).toBeGreaterThan(40);
    for (const file of ["src/rooms.css", "src/arena.css", "src/theme.css"]) expect([...names(file, false)].filter((n) => fights.has(n)), file).toEqual([]);
  });
});

describe("the loading screen", () => {
  const page = read("index.html"), pictures = page.match(PICTURE)!.filter((f) => !f.includes("icon"));

  it("is in the page itself, before the program", () => {
    expect(page).toContain('id="loading"');
    expect(pictures).toEqual(expect.arrayContaining(["/art/brand/logo.avif", "/art/brand/logo.webp"]));
    // The server allows no styles written into the page
    expect(page).not.toMatch(/<style|style=/);
  });
  it("is light enough to be there first", () => {
    const sent = (of: (f: string) => boolean) => [...new Set(pictures)].filter(of).reduce((n, f) => n + brotliCompressSync(readFileSync(join(web, "public", f))).length, 0), village = (f: string) => f.includes("/scenes/village");
    // Of the two formats of the logo, every browser loads one
    // What it needs to begin. The village behind it appears when it is there, and the game shows the same pictures right after
    expect(sent((f) => !village(f) && !f.endsWith(".webp"))).toBeLessThan(110_000);
    expect(sent(village)).toBeLessThan(150_000);
    expect(pictures.filter((f) => !village(f) && !f.includes("/loading/") && !f.includes("/brand/"))).toEqual([]);
  });
  it("has somebody running in every moment: each drawing has its own layer and its own turn", () => {
    const css = read("src/loading.css"), number = (from: RegExp) => Number(css.match(from)![1]);
    expect(page.match(/<i><img src="\/art\/loading\/runner\.svg"/g)).toHaveLength(FRAMES);
    for (let k = 1; k < FRAMES; k++) expect(css).toContain(`i:nth-child(${k + 1}) { --k: ${k}; }`);
    expect(number(/load-film ([\d.]+)s/)).toBeCloseTo(PACE.seconds, 2);
    expect(number(/--k\) \* ([\d.]+)s/)).toBeCloseTo(PACE.seconds / FRAMES, 3);
    // A little longer than a turn, never shorter
    expect(number(/@keyframes load-film \{ 0%, ([\d.]+)%/)).toBeGreaterThan(100 / FRAMES);
    // The roof rolls by as fast as the feet push it back
    const size = number(/\.l-runner \{[^}]*width: calc\(([\d.]+) \*/) / FIELD.width;
    expect(1600 / (PACE.speed * size)).toBeCloseTo(number(/load-roof ([\d.]+)s/), 1);
  });
  it("has a letter for everything it says", () => {
    expect([..."SHADOWTOLLNINJACLANWARSLOADING"].filter((c) => !LETTERS[c])).toEqual([]);
  });
});
