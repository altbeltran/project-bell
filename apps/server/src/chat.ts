import { sql } from "kysely";
import type { ChatMessage, ChatNews } from "@bell/contracts";
import type { Player } from "./accounts.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";
import type { Live } from "./live.ts";

/** One room for the whole game. */
const CHANNEL = "global";
/** How many messages somebody sees who has just come in. */
const SHOWN = 60;
const KEPT_DAYS = 7;
/** So many people have to report a message before it is hidden. Somebody still has to look at it afterwards. */
const REPORTS = 3;
/** How many messages one person may send in how many milliseconds. */
const PACE = [{ most: 1, within: 1_500 }, { most: 8, within: 60_000 }];

export class Chat {
  readonly #db: Db;
  readonly #live: Live;
  /** When people wrote lately, and what they wrote last. */
  readonly #lately = new Map<string, { at: number[]; words: string }>();
  #swept = 0;
  constructor(db: Db, live: Live) { this.#db = db; this.#live = live; }

  /** Only those who have made their ninja take part. */
  async #writer(player: Player): Promise<{ name: string; level: number }> {
    const row = await this.#db.selectFrom("characters").select(["name", "level", "sworn_at"]).where("id", "=", player.characterId).executeTakeFirstOrThrow();
    if (!row.sworn_at) throw new ApiError(409, "not_allowed", "Create your ninja first.");
    return row;
  }
  #messages = () => this.#db.selectFrom("messages as m").innerJoin("characters as c", "c.account_id", "m.sender_id").where("m.channel", "=", CHANNEL).where("m.hidden_at", "is", null);

  async news(player: Player): Promise<ChatNews> {
    await this.#writer(player);
    const blocked = await this.#db.selectFrom("blocks as b").innerJoin("characters as c", "c.account_id", "b.blocked_id").select("c.name").where("b.account_id", "=", player.accountId).orderBy("c.name").execute();
    const rows = await this.#messages().select(["m.id", "c.name", "c.level", "m.body as words", "m.created_at as at"])
      .where("m.created_at", ">", sql<Date>`now() - make_interval(days => ${KEPT_DAYS})`)
      .where("m.sender_id", "not in", this.#db.selectFrom("blocks").select("blocked_id").where("account_id", "=", player.accountId))
      .orderBy("m.id", "desc").limit(SHOWN).execute();
    return { messages: rows.reverse().map((m) => ({ ...m, at: m.at.toISOString() })), blocked: blocked.map((b) => b.name) };
  }

  async say(player: Player, words: string): Promise<ChatMessage> {
    const { name, level } = await this.#writer(player), now = Date.now(), before = this.#lately.get(player.accountId) ?? { at: [], words: "" };
    const at = before.at.filter((t) => now - t < PACE.at(-1)!.within);
    if (PACE.some((p) => at.filter((t) => now - t < p.within).length >= p.most)) throw new ApiError(429, "slow_down", "You write very fast. Wait a moment.");
    if (at.length > 0 && before.words === words.toLowerCase()) throw new ApiError(429, "slow_down", "You have just said that.");
    this.#lately.set(player.accountId, { at: [...at, now], words: words.toLowerCase() });
    if (this.#lately.size > 5000) for (const [id, l] of this.#lately) if (now - l.at.at(-1)! > PACE.at(-1)!.within) this.#lately.delete(id);

    const row = await this.#db.insertInto("messages").values({ channel: CHANNEL, sender_id: player.accountId, body: words }).returning(["id", "created_at"]).executeTakeFirstOrThrow();
    const message = { id: row.id, name, level, words, at: row.created_at.toISOString() };
    this.#live.all("chat", message, player.accountId);
    if (now - this.#swept > 86_400_000) { this.#swept = now; await this.sweep(); }
    return message;
  }

  /** Old messages are deleted for good. Those that somebody has reported stay until the report is settled. */
  async sweep(): Promise<void> {
    await this.#db.deleteFrom("messages").where("channel", "=", CHANNEL).where("created_at", "<", sql<Date>`now() - make_interval(days => ${KEPT_DAYS})`)
      .where(({ not, exists, selectFrom }) => not(exists(selectFrom("reports as r").select("r.id").where("r.target_kind", "=", "message").where("r.status", "=", "open").whereRef("r.target_id", "=", sql`messages.id::text`)))).execute();
  }

  /** Whoever wrote a message that this player can see, and that is not their own. */
  async #author(player: Player, id: string): Promise<{ accountId: string; name: string }> {
    await this.#writer(player);
    const row = await this.#messages().select(["m.sender_id as accountId", "c.name"]).where("m.id", "=", id).executeTakeFirst();
    if (!row?.accountId) throw new ApiError(404, "not_found", "That message is gone.");
    if (row.accountId === player.accountId) throw new ApiError(409, "not_allowed", "That is your own message.");
    return { accountId: row.accountId, name: row.name };
  }

  async report(player: Player, id: string): Promise<void> {
    await this.#author(player, id);
    await this.#db.insertInto("reports").values({ reporter_id: player.accountId, target_kind: "message", target_id: id, reason: "chat" }).onConflict((c) => c.doNothing()).execute();
    const { n } = await this.#db.selectFrom("reports").select(sql<number>`count(*)::int`.as("n")).where("target_kind", "=", "message").where("target_id", "=", id).where("status", "=", "open").executeTakeFirstOrThrow();
    if (n < REPORTS) return;
    await this.#db.updateTable("messages").set({ hidden_at: new Date() }).where("id", "=", id).execute();
    this.#live.all("unsaid", { id });
  }

  /** From now on they neither read nor meet each other. */
  async block(player: Player, id: string): Promise<ChatNews> {
    const { accountId } = await this.#author(player, id);
    await this.#db.insertInto("blocks").values({ account_id: player.accountId, blocked_id: accountId }).onConflict((c) => c.doNothing()).execute();
    this.#live.block(player, accountId, true);
    return this.news(player);
  }
  async unblock(player: Player, name: string): Promise<ChatNews> {
    const them = await this.#db.selectFrom("characters").select("account_id").where(sql`lower(name)`, "=", name.toLowerCase()).executeTakeFirst();
    if (them) {
      await this.#db.deleteFrom("blocks").where("account_id", "=", player.accountId).where("blocked_id", "=", them.account_id).execute();
      this.#live.block(player, them.account_id, false);
    }
    return this.news(player);
  }
  blockedBy = async (player: Player): Promise<string[]> => (await this.#db.selectFrom("blocks").select("blocked_id").where("account_id", "=", player.accountId).execute()).map((b) => b.blocked_id);
}
