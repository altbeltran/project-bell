import type { FastifyInstance } from "fastify";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ChatMessage, ChatNews, TurnResult } from "@bell/contracts";
import { Chat } from "../src/chat.ts";
import type { Db } from "../src/db.ts";
import { Live } from "../src/live.ts";
import { Listener, Visitor, startApp, visitor } from "./helpers.ts";

let app: FastifyInstance, db: Db, stop: () => Promise<void>;
beforeAll(async () => { ({ app, db, stop } = await startApp()); await app.listen({ host: "127.0.0.1", port: 0 }); });
afterAll(() => stop());

const say = async (words: string, v?: Visitor) => { const who = v ?? (await visitor(app)); return { who, name: (await who.me()).name, message: await who.ok<ChatMessage>("/api/chat", { words }) }; };
const read = async (v: Visitor) => (await v.request("GET", "/api/chat")).json<ChatNews>();
const refused = async (v: Visitor, words: unknown) => { const r = await v.request("POST", "/api/chat", { words }); return [r.statusCode, r.json().message]; };

describe("the chat", () => {
  it("reaches everybody at once, and whoever comes later can still read it", async () => {
    const v = await visitor(app), ears = await Listener.open(v), { name, message } = await say("Hello from the bell tower");
    expect(await ears.next("chat", (m) => m.id === message.id)).toEqual({ id: message.id, name, level: 1, words: "Hello from the bell tower", at: message.at });
    expect((await read(await visitor(app))).messages).toContainEqual(message);
  });
  it("sends words as words: nothing that is hidden, turned around or spread over lines", async () => {
    expect((await say("  a\n\n\tb\u202Ec\u200B  d  ")).message.words).toBe("a bc d");
    expect((await say("<img src=x onerror=alert(1)> & 'quotes'")).message.words).toBe("<img src=x onerror=alert(1)> & 'quotes'");
  });
  it("refuses empty and long ones, links and addresses", async () => {
    const v = await visitor(app);
    for (const words of ["", "   ", "\u200B", "x".repeat(201), 5, null]) expect((await refused(v, words))[0]).toBe(400);
    for (const words of ["see https://bad.example", "www.free-gold", "go to freegold.com now", "mail me@somewhere.org", "discord.gg/abc"]) expect(await refused(v, words)).toEqual([400, "Links and addresses are not allowed here"]);
    expect((await v.request("POST", "/api/chat", { words: "I won 3.5 to 1... again.Nice!" })).statusCode).toBe(200);
  });
  it("is for people who have a ninja", async () => {
    expect((await new Visitor(app).request("POST", "/api/chat", { words: "hi" })).statusCode).toBe(401);
    const guest = new Visitor(app);
    await guest.signIn();
    expect((await refused(guest, "hi"))[0]).toBe(409);
    expect((await guest.request("GET", "/api/chat")).statusCode).toBe(409);
  });
  it("slows down whoever writes too fast or repeats themselves, also in the same moment", async () => {
    const v = await visitor(app), codes = (await Promise.all(Array.from({ length: 10 }, (_, i) => v.request("POST", "/api/chat", { words: `quick ${i}` })))).map((r) => r.statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
    expect(codes.filter((c) => c === 429)).toHaveLength(9);
  });
  it("lets nobody write in the name of somebody else", async () => {
    const v = await visitor(app);
    for (const more of [{ name: "Warden Sae" }, { level: 99 }, { channel: "other" }]) expect((await v.request("POST", "/api/chat", { words: "It is me", ...more })).statusCode).toBe(400);
    expect(await v.ok<ChatMessage>("/api/chat", { words: "It is me" })).toMatchObject({ name: (await v.me()).name, level: 1 });
  });
});

describe("unwanted messages", () => {
  it("of somebody who is blocked are gone, before and after, until they are wanted again", async () => {
    const v = await visitor(app), ears = await Listener.open(v), { who, name, message } = await say("first");
    const after = await v.ok<ChatNews>(`/api/chat/${message.id}/block`);
    expect(after.blocked).toEqual([name]);
    expect(after.messages.filter((m) => m.name === name)).toEqual([]);
    await new Promise((done) => setTimeout(done, 1600));
    const second = (await say("second", who)).message, other = (await say("from another one")).message;
    await ears.next("chat", (m) => m.id === other.id);
    expect(ears.all("chat").filter((m) => m.id === second.id)).toEqual([]);
    expect((await v.ok<ChatNews>("/api/chat/unblock", { name })).messages.map((m) => m.words)).toContain("second");
  });
  it("of somebody who is blocked also mean that they never meet in a fight", async () => {
    const [a, b] = await Promise.all([visitor(app), visitor(app)]), { message } = await say("hey", b);
    await Promise.all([Listener.open(a), Listener.open(b)]);
    await a.ok(`/api/chat/${message.id}/block`);
    const wish = { discipline: "edge", elements: ["ember", "storm"], word: "apart" };
    for (const v of [a, b]) expect((await v.ok<{ fight: TurnResult | null }>("/api/arena/search", wish)).fight).toBeNull();
  });
  it("are hidden from everybody after three different people have reported them", async () => {
    const { who, message } = await say("something nasty"), ears = await Listener.open(await visitor(app)), people = await Promise.all([0, 1, 2].map(() => visitor(app)));
    expect((await who.request("POST", `/api/chat/${message.id}/report`)).statusCode).toBe(409);
    for (const v of [people[0]!, people[0]!, people[1]!]) await v.ok(`/api/chat/${message.id}/report`);
    expect((await read(people[2]!)).messages.map((m) => m.id)).toContain(message.id);
    await people[2]!.ok(`/api/chat/${message.id}/report`);
    expect(await ears.next("unsaid")).toEqual({ id: message.id });
    expect((await read(people[2]!)).messages.map((m) => m.id)).not.toContain(message.id);
    for (const id of ["0", "x", "1;drop"]) expect([400, 404]).toContain((await who.request("POST", `/api/chat/${id}/report`)).statusCode);
  });
  it("are deleted after a week, unless a report about them is still open", async () => {
    const old = (await say("old")).message, reported = (await say("old and reported")).message, fresh = (await say("fresh")).message;
    await (await visitor(app)).ok(`/api/chat/${reported.id}/report`);
    await db.updateTable("messages").set({ created_at: sql<Date>`now() - interval '8 days'` as never }).where("id", "in", [old.id, reported.id]).execute();
    await new Chat(db, new Live()).sweep();
    expect((await db.selectFrom("messages").select("id").where("id", "in", [old.id, reported.id, fresh.id]).orderBy("id").execute()).map((m) => m.id)).toEqual([reported.id, fresh.id]);
  });
});
