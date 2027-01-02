import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { quietly, report } from "../src/report.ts";
import { closeSurface } from "../src/stage/surface.ts";
import { Safety, worthATry } from "../src/ui/Safety.tsx";

// The sounds ask for the player's settings as soon as they are imported
vi.hoisted(() => { Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: () => {} } }); });

const src = resolve(import.meta.dirname, "../src"), read = (file: string) => readFileSync(resolve(src, file), "utf8");
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("a screen that fails", () => {
  it("starts again by itself, but not over and over", () => {
    expect(worthATry(5, null)).toBe(true);
    expect(worthATry(21_000, 0)).toBe(true);
    expect(worthATry(900, 0)).toBe(false);
  });
  it("is caught around the whole game, and says so when it fails twice", () => {
    expect(read("main.tsx")).toContain("<Safety><App /></Safety>");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const safety = new Safety({ children: "the game" }), set = vi.spyOn(safety, "setState").mockImplementation((next) => { Object.assign(safety.state, next); });
    expect(safety.render()).toBe("the game");
    Object.assign(safety.state, Safety.getDerivedStateFromError()); safety.componentDidCatch(new Error("one"));
    expect(safety.render()).toBe("the game");
    Object.assign(safety.state, Safety.getDerivedStateFromError()); safety.componentDidCatch(new Error("two"));
    expect(set).toHaveBeenCalledTimes(1);
    expect(safety.render()).toMatchObject({ props: { error: expect.stringContaining("safe") } });
  });
  it("is not caused by a picture that cannot be closed", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => quietly(() => { throw new Error("gone already"); })).not.toThrow();
    expect(warn).toHaveBeenCalledOnce();
  });
  it("is told to the app on a phone, in few words", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const told: string[] = []; vi.stubGlobal("ReactNativeWebView", { postMessage: (t: string) => told.push(t) });
    report("It broke", new TypeError("x".repeat(900)));
    expect(told[0]).toMatch(/^It broke \(TypeError: x+/); expect(told[0]!.length).toBe(400);
  });
});

describe("the memory of moving pictures", () => {
  it("is given back before the graphics are", () => {
    const steps: string[] = [], canvas = { width: 2556, height: 1437 };
    closeSurface({ canvas, destroy: () => steps.push(`${canvas.width} x ${canvas.height}`) } as never);
    expect(steps).toEqual(["1 x 1"]);
  });
  it("is asked for and given back in one place only", () => {
    for (const file of readdirSync(resolve(src, "stage")).filter((f) => f !== "surface.ts")) expect(read(`stage/${file}`), file).not.toMatch(/app\.(init|destroy)\(|Texture\.from\(/);
  });
});
