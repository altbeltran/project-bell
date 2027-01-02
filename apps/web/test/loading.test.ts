import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const code = readFileSync(resolve(import.meta.dirname, "../public/loading.js"), "utf8"), MINUTE = 60_000;
/** Runs the script that the page starts with, for somebody who was last here at that time. */
function open(here: string | null | Error) {
  const classes = new Set<string>(), dataset: Record<string, string> = {}, part = { classList: { add: () => {} } };
  const screen = { dataset, classList: { add: (c: string) => classes.add(c) }, querySelectorAll: () => [], querySelector: () => part };
  const storage = { getItem: () => { if (here instanceof Error) throw here; return here; } };
  new Function("document", "localStorage", "performance", "setTimeout", code)({ getElementById: () => screen }, storage, { now: () => 5 }, () => 0);
  return { full: classes.has("full"), since: dataset["since"] };
}
const ago = (minutes: number) => String(Date.now() - minutes * MINUTE);

describe("the loading screen at the start", () => {
  it("is shown in full to somebody new, or after a long while", () => {
    for (const here of [null, "", "not a time", ago(31), ago(60 * 24 * 30)]) expect(open(here).full, String(here)).toBe(true);
  });
  it("does not come back when the page is loaded again during play, and nobody waits for it", () => { for (const minutes of [0, 1, 29]) expect(open(ago(minutes))).toEqual({ full: false, since: "5" }); });
  it("works where nothing may be stored, and with a clock that was turned back", () => { expect(open(new Error("denied")).full).toBe(true); expect(open(ago(-60 * 24)).full).toBe(true); });
});
