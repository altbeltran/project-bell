import { createHash, randomBytes, randomInt } from "node:crypto";
import { sql } from "kysely";
import type { Discipline } from "@bell/content";
import type { Me } from "@bell/contracts";
import type { Element } from "@bell/engine";
import { isDuplicate } from "./db.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";

export const SESSION_DAYS = 180;

export interface Player {
  accountId: string;
  characterId: string;
}

const hash = (token: string) => createHash("sha256").update(token).digest();

/** No vowels or look-alikes, so names are easy to read and never spell a word. */
const NAME_LETTERS = "BCDFGHJKLMNPQRSTVWXZ23456789";
const guestName = () => "Unsworn-" + Array.from({ length: 6 }, () => NAME_LETTERS[randomInt(NAME_LETTERS.length)]).join("");

/** Creates a real account with one character. The returned token goes in the cookie and is not stored. */
export async function createGuest(db: Db): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  for (let attempt = 0; ; attempt++) {
    try {
      await db.transaction().execute(async (tx) => {
        const name = guestName();
        const account = await tx.insertInto("accounts").values({ email: null, display_name: name }).returning("id").executeTakeFirstOrThrow();
        await tx.insertInto("characters").values({ account_id: account.id, name, discipline: "edge", element_1: "ember", element_2: null, active_battle_id: null }).execute();
        await tx.insertInto("sessions").values({ token_hash: hash(token), account_id: account.id, expires_at: sql`now() + make_interval(days => ${SESSION_DAYS})` as never }).execute();
      });
      return token;
    } catch (error) {
      if (!isDuplicate(error) || attempt >= 4) throw error;
    }
  }
}

export async function findPlayer(db: Db, token: string | undefined): Promise<Player | null> {
  if (!token) return null;
  const row = await db
    .selectFrom("sessions as s")
    .innerJoin("accounts as a", "a.id", "s.account_id")
    .innerJoin("characters as c", "c.account_id", "a.id")
    .select(["a.id as accountId", "c.id as characterId"])
    .where("s.token_hash", "=", hash(token))
    .where("s.expires_at", ">", sql<Date>`now()`)
    .where("a.status", "=", "active")
    .executeTakeFirst();
  return row ?? null;
}

export async function describePlayer(db: Db, player: Player): Promise<Me> {
  const row = await db
    .selectFrom("characters as c")
    .leftJoin("wallets as w", (j) => j.onRef("w.owner_id", "=", "c.id").on("w.owner_kind", "=", "character").on("w.currency", "=", "mon"))
    .select(["c.name", "c.discipline", "c.element_1", "c.element_2", "w.balance"])
    .where("c.id", "=", player.characterId)
    .executeTakeFirst();
  if (!row) throw new ApiError(401, "signed_out", "Your session has ended.");
  return {
    name: row.name,
    mon: Number(row.balance ?? 0),
    // The second element stays empty until the player has chosen a build
    build: row.element_2 ? { discipline: row.discipline as Discipline, elements: [row.element_1 as Element, row.element_2 as Element] } : null,
  };
}
