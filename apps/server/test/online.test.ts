import { inspect } from "node:util";
import pg from "pg";
import { describe, expect, inject, it } from "vitest";
import { migrate } from "../src/migrate.ts";
import { buildApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { addressesFrom } from "../src/online.ts";

describe("on a host", () => {
  it("one address is enough, and its shared entrance is avoided", () => {
    const { owner, app } = addressesFrom("postgresql://someone:s%40cret@ep-one-two-pooler.eu.example.test/neondb?sslmode=require&channel_binding=require\n");
    for (const url of [owner, app]) { expect(new URL(url).hostname).toBe("ep-one-two.eu.example.test"); expect(new URL(url).searchParams.get("sslmode")).toBe("verify-full"); }
    expect(new URL(app).username).toBe("game_app"); expect(app).not.toContain("cret"); expect(new URL(app).password.length).toBeGreaterThan(40);
    expect(addressesFrom("postgresql://someone:other@db.example.test/neondb").app).not.toBe(addressesFrom("postgresql://someone:s%40cret@db.example.test/neondb").app);
  });
  it("finds the address in a copied command, and never repeats a wrong one", () => {
    expect(addressesFrom("psql 'postgresql://someone:secret@db.example.test/neondb?sslmode=require'").owner).toBe("postgresql://someone:secret@db.example.test/neondb?sslmode=verify-full");
    for (const wrong of ["secret", "someone:secret@db.example.test/neondb", "postgresql://secret:x@:bad"]) {
      let said = ""; try { addressesFrom(wrong); } catch (e) { said = inspect(e); }
      expect(said).toMatch(/is not the address/); expect(said).not.toContain("secret");
    }
  });
  it("an owner who is not the administrator can set everything up, and the game cannot change balances", async () => {
    // Hosted databases never hand out the administrator. Roles belong to the whole server, so this one works on a copy of the game's own
    const admin = new pg.Client({ connectionString: inject("ownerUrl") }); await admin.connect();
    await admin.query("create role host_owner login createrole password 'x'"); await admin.query("grant game_app to host_owner with admin option"); await admin.query("create database hosted owner host_owner");
    const url = new URL(inject("ownerUrl")), mine = new URL(inject("appUrl")); url.username = "host_owner"; url.password = "x"; url.pathname = mine.pathname = "/hosted";
    try {
      // The other tests are playing as this user at the same time, so it keeps its password
      const owner = url.href, app = mine.href, password = decodeURIComponent(mine.password);
      expect((await migrate(owner, password)).length).toBeGreaterThan(2); expect(await migrate(owner, password)).toEqual([]);
      const game = new pg.Client({ connectionString: app }); await game.connect();
      try { expect((await game.query("select count(*)::int as n from accounts")).rows[0].n).toBe(0); await expect(game.query("update wallets set balance = 5")).rejects.toThrow(/permission denied/); } finally { await game.end(); }
    } finally { await admin.end(); }
  });
  it("visitors are told apart by the address the host saw, and cannot make one up", async () => {
    const db = openDatabase(inject("appUrl"), 2);
    try {
      for (const [proxies, seen] of [[0, "127.0.0.1"], [1, "10.0.0.9"], [2, "203.0.113.7"]] as const) {
        const app = await buildApp({ db, production: true, log: false, proxies }); app.get("/who", async (r) => r.ip);
        expect((await app.inject({ url: "/who", headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.9" } })).body).toBe(seen);
        await app.close();
      }
    } finally { await db.destroy(); }
  });
});
