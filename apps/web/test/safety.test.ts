import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { quietly, report } from "../src/report.ts";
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
  /** Stands in for the drawing surface of the browser, which there is none of here. */
  const surfaces = async () => {
    vi.resetModules();
    const made: { canvas: { width: number; height: number; lost?: () => void }; size: number[]; gone: string }[] = [], left: string[] = [];
    class Ticker { running = false; start() { this.running = true; } destroy() { left.push("ticker"); } }
    class Container { destroy(all: object) { left.push(`stage ${Object.keys(all).join()}`); } }
    class Application {
      stage = new Container(); ticker = new Ticker(); size: number[] = []; gone = ""; renderer = { resize: (...size: number[]) => { this.size = size; } };
      canvas = { width: 0, height: 0, style: {}, lost: undefined as (() => void) | undefined, remove() {}, addEventListener(_: string, then: () => void) { this.lost = then; } };
      constructor() { made.push(this); }
      async init({ width, height }: { width: number; height: number }) { Object.assign(this.canvas, { width, height }); }
      destroy() { this.gone = `${this.canvas.width} x ${this.canvas.height}`; }
    }
    vi.doMock("pixi.js", () => ({ Application, Container, Ticker, Texture: {}, TexturePool: { clear: () => left.push("pool") } }));
    const surface = await import("../src/stage/surface.ts"); vi.doUnmock("pixi.js");
    return { ...surface, made, left };
  };
  it("is used again by the next screen, without anything of the screen before", async () => {
    const { openSurface, closeSurface, made, left } = await surfaces(), village = await openSurface(844, 475, 3), { stage, ticker } = village;
    closeSurface(village);
    expect(left).toEqual(["ticker", "stage children", "pool"]);
    // While it waits it is a single dot, which takes no memory
    expect(made[0]!.size).toEqual([1, 1, 1]);
    const again = await openSurface(800, 450, 2.75);
    expect(again).toBe(village); expect(made).toHaveLength(1); expect(made[0]!.size).toEqual([800, 450, 2.75]);
    expect(again.stage).not.toBe(stage); expect(again.ticker).not.toBe(ticker); expect(again.ticker).toMatchObject({ running: true });
  });
  it("is given back before the graphics are, when a surface is not kept", async () => {
    const { openSurface, closeSurface, made } = await surfaces(), one = await openSurface(844, 475, 3), other = await openSurface(844, 475, 3);
    closeSurface(one); closeSurface(other);
    expect(made.map((m) => m.gone)).toEqual(["", "1 x 1"]);
  });
  it("is not used again when the phone has taken the graphics away", async () => {
    const { openSurface, closeSurface, whenLost, made } = await surfaces(), then = vi.fn();
    const shown = await openSurface(844, 475, 3); whenLost(shown, then); made[0]!.canvas.lost!();
    expect(then).toHaveBeenCalledOnce();
    closeSurface(shown); const next = await openSurface(844, 475, 3); expect(next).not.toBe(shown);
    // Nobody is told about one that only waits
    closeSurface(next); made[1]!.canvas.lost!(); expect(then).toHaveBeenCalledOnce();
    expect(await openSurface(844, 475, 3)).not.toBe(next);
  });
  it("is not kept by the points of a bent picture", async () => {
    const { Texture } = await import("pixi.js"), { netOf } = await import("../src/motion/net.ts"), { mesh } = netOf(Texture.EMPTY, [0, 0, 10, 10] as never, [0, 10], [0, 10]), { geometry } = mesh, buffers = [...geometry.buffers], gone = vi.fn();
    for (const b of buffers) b.once("destroy", gone);
    mesh.destroy(); expect(gone).toHaveBeenCalledTimes(buffers.length); expect(buffers.length).toBeGreaterThan(1);
  });
  it("is asked for and given back in one place only", () => {
    for (const file of readdirSync(resolve(src, "stage")).filter((f) => f !== "surface.ts")) expect(read(`stage/${file}`), file).not.toMatch(/app\.(init|destroy)\(|Texture\.from\(/);
  });
});
