import { expect, describe, it } from "vitest";

// The phone app stands apart from the other packages and is not written in TypeScript
const { addressOf, neighbours, search } = await import(new URL("../../../phone/find.js", import.meta.url).href) as {
  addressOf(typed: string): string | null; neighbours(ip: string | null): string[];
  search(ip: string | null, asked: (address: string) => Promise<boolean>): Promise<string | null>;
};

describe("the phone app, looking for the game", () => {
  it("understands what people type", () => {
    for (const typed of ["192.0.2.7", "  192.0.2.7 ", "http://192.0.2.7:5173/", "HTTP://192.0.2.7"]) expect(addressOf(typed), typed).toBe("http://192.0.2.7:5173");
    expect(addressOf("https://game.example")).toBe("https://game.example");
    for (const typed of ["", "what is this", "http://a/b", "javascript:alert(1)"]) expect(addressOf(typed), typed).toBeNull();
  });
  it("asks everybody in a home network once, and nobody outside of one", () => {
    const all = neighbours("10.0.0.57");
    expect(new Set(all).size).toBe(253); expect(all).not.toContain("http://10.0.0.57:5173"); expect(all.every((a) => a.startsWith("http://10.0.0."))).toBe(true);
    for (const ip of [null, "", "0.0.0.0", "8.8.8.8", "172.32.0.1", "169.254.3.3"]) expect(neighbours(ip), String(ip)).toEqual([]);
  });
  it("finds the computer wherever it is, and ends when nobody answers", async () => {
    for (const n of [1, 58, 254]) expect(await search("10.0.0.57", async (a) => a === `http://10.0.0.${n}:5173`)).toBe(`http://10.0.0.${n}:5173`);
    expect(await search("10.0.0.57", async () => false)).toBeNull();
  });
});
