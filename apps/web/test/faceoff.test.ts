import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { actionsFor } from "@bell/content";

const src = join(import.meta.dirname, "..", "src"), read = (path: string) => readFileSync(join(src, path), "utf8").replace(/\/\*[^]*?\*\//g, "");
const versus = read("ui/Versus.tsx"), fights = read("battle.css"), tips = [...versus.matchAll(/\{ say: "([^"]+)"/g)].map((m) => m[1]!);

describe("before a fight", () => {
  it("gives tips with the numbers that the rules use", () => {
    expect(tips.length).toBeGreaterThan(8);
    const numbers = tips.join(" ").match(/gives back (\d+) chakra, and a plain attack (\d+)/)!.slice(1).map(Number);
    const gives = (kind: string) => -actionsFor("edge", ["ember", "storm"]).find((a) => a.kind === kind)!.chakra;
    expect(numbers).toEqual([gives("charge"), gives("strike")]);
  });
  it("gives tips that fit into one line on the smallest phone", () => expect(tips.filter((t) => t.length > 76)).toEqual([]));
  it("takes the picture away only after both halves have left", () => {
    const wait = Number(/PARTING = (\d+)/.exec(versus)![1]), moves = [...fights.matchAll(/\.parting [^{]+\{ transition: ([^;]+);/g)].flatMap((m) => [...m[1]!.matchAll(/(?:^|,)\s*[a-z]+ ([\d.]+)s/g)].map((t) => Number(t[1]) * 1000));
    expect(moves.length).toBeGreaterThan(4); expect(Math.max(...moves)).toBeLessThanOrEqual(wait);
  });
});

describe("style sheets", () => {
  it("name only movements that exist", () => {
    const all = readdirSync(src).filter((f) => f.endsWith(".css")).map(read).join("\n"), known = new Set([...all.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]!));
    let plain = all; while (/[\w-]*\([^()]*\)/.test(plain)) plain = plain.replace(/[\w-]*\([^()]*\)/g, " ");
    const named = [...plain.matchAll(/[;{\s]animation(?:-name)?:\s*([^;}]+)/g)].flatMap((m) => m[1]!.split(/[\s,]+/)).filter((w) => /^[a-z][\w-]*$/.test(w));
    const words = new Set(["none", "linear", "ease", "ease-in", "ease-out", "ease-in-out", "infinite", "alternate", "reverse", "alternate-reverse", "backwards", "forwards", "both", "paused", "running", "inherit"]);
    expect(known.size).toBeGreaterThan(30); expect([...new Set(named)].filter((n) => !known.has(n) && !words.has(n))).toEqual([]);
  });
});
