import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The phone app stands apart from the other packages and is not written in TypeScript
type Ask = (address: string, patience: number) => Promise<boolean>;
const { answers, awake } = await import(new URL("../../../phone/find.js", import.meta.url).href) as { answers: Ask; awake(address: string, asked?: Ask, times?: { patience: number; pause: number }): Promise<boolean> };
const settings = (name: string) => JSON.parse(readFileSync(new URL(`../../../phone/${name}`, import.meta.url), "utf8"));

describe("the phone app", () => {
  it("knows the game from the page a host shows while it starts", async () => {
    let page = "<title>Service waking up</title>", status = 200;
    const server = createServer((_, r) => r.writeHead(status).end(page)); await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
    const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      expect(await answers(address, 2000)).toBe(false);
      page = readFileSync(new URL("../index.html", import.meta.url), "utf8"); expect(await answers(address, 2000)).toBe(true);
      status = 502; expect(await answers(address, 2000)).toBe(false);
    } finally { server.close(); }
    expect(await answers(address, 2000)).toBe(false);
  });
  it("waits until a sleeping game is awake, and gives up in the end", async () => {
    let asked = 0;
    expect(await awake("x", async () => ++asked === 4, { patience: 5000, pause: 5 })).toBe(true); expect(asked).toBe(4);
    expect(await awake("x", async () => false, { patience: 60, pause: 5 })).toBe(false);
  });
  it("opens the game online, and only with encryption", () => {
    expect(settings("eas.json").build.apk.env.EXPO_PUBLIC_GAME_URL).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    const build = settings("app.json").expo.plugins.find((p: [string]) => p[0] === "expo-build-properties");
    expect(build[1].android.usesCleartextTraffic).toBe(false);
  });
});
