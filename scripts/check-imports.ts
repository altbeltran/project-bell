// Fails if a part of the project uses something it must not. See docs/05-architecture.md.
import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const RULES: { dir: string; why: string; allow?: RegExp; forbid?: RegExp }[] = [
  { dir: "packages/engine/src", allow: /^\.\//, why: "the rules engine must run anywhere, so it depends on nothing" },
  { dir: "packages/content/src", allow: /^\.\/|^@bell\/engine$/, why: "content depends only on the engine" },
  { dir: "packages/contracts/src", allow: /^\.\/|^zod$|^@bell\/(engine|content)$/, why: "contracts are shared, so they carry no server or browser code" },
  { dir: "apps/server/src", forbid: /@bell\/engine\/testing|@bell\/web|embedded-postgres/, why: "predictable test randomness must never decide a real fight" },
  { dir: "apps/web/src", forbid: /@bell\/engine\/testing|@bell\/server|^node:|\/server\//, why: "the browser never decides or predicts outcomes" },
];

let files = 0;
const problems: string[] = [];
for (const rule of RULES) {
  for (const entry of await readdir(join(root, rule.dir), { recursive: true })) {
    if (!/\.tsx?$/.test(entry)) continue;
    if (rule.dir.startsWith("packages/engine") && entry === "testing.ts") continue;
    files++;
    const source = await readFile(join(root, rule.dir, entry), "utf8");
    for (const [, name = ""] of source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)) {
      if ((rule.allow && !rule.allow.test(name)) || rule.forbid?.test(name)) problems.push(`${rule.dir}/${entry} imports ${name}: ${rule.why}`);
    }
    if (/packages\/(engine|content)/.test(rule.dir) && /\bMath\.random\b|\bDate\b|\bperformance\b/.test(source)) problems.push(`${rule.dir}/${entry} uses chance or the clock: replays would no longer match`);
  }
}
console.log(problems.length ? problems.join("\n") : `Imports are clean in ${files} files`);
process.exitCode = problems.length ? 1 : 0;
