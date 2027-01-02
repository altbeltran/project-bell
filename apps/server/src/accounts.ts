import { createHash, randomBytes, randomInt } from "node:crypto";
import { sql } from "kysely";
import type { Me } from "@bell/contracts";
import { cosmeticsOf, itemsOf, sheetOf } from "./characters.ts";
import { isDuplicate } from "./db.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";
import { balanceOf } from "./ledger.ts";
import { activeRun, progressOf, restedOf } from "./missions.ts";

export const SESSION_DAYS = 180;

export interface Player {
  accountId: string;
  characterId: string;
}

const hash = (token: string) => createHash("sha256").update(token).digest();

/** No vowels or look-alikes, so names are easy to read and never spell a word. */
const NAME_LETTERS = "BCDFGHJKLMNPQRSTVWXZ23456789";
const guestName = () => "Unsworn-" + Array.from({ length: 6 }, () => NAME_LETTERS[randomInt(NAME_LETTERS.length)]).join("");

/** Creates a real account, with a character for the player to finish. The returned token goes in the cookie and is not stored. */
export async function createGuest(db: Db): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  for (let attempt = 0; ; attempt++) {
    try {
      await db.transaction().execute(async (tx) => {
        const name = guestName();
        const account = await tx.insertInto("accounts").values({ email: null, display_name: name }).returning("id").executeTakeFirstOrThrow();
        await tx.insertInto("characters").values({ account_id: account.id, name, discipline: "edge", element_1: "ember", element_2: null, village: null, active_battle_id: null }).execute();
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

/** Everything the screens show about a player. One consistent picture, even while something is changing. */
export const describePlayer = (db: Db, player: Player): Promise<Me> => db.transaction().setIsolationLevel("repeatable read").execute(async (tx) => {
  const id = player.characterId;
  const row = await tx.selectFrom("characters").selectAll().where("id", "=", id).executeTakeFirst();
  if (!row) throw new ApiError(401, "signed_out", "Your session has ended.");
  const run = await activeRun(tx, id);
  const fights = await tx.selectFrom("battles as b").innerJoin("battle_participants as p", "p.battle_id", "b.id")
    .select([sql<string>`count(*) filter (where b.result->>'winner' = p.side::text)`.as("won"), sql<string>`count(*) filter (where b.result->>'winner' = (1 - p.side)::text)`.as("lost")])
    .where("p.character_id", "=", id).where("b.status", "=", "finished").where("b.mission_run_id", "is not", null).executeTakeFirstOrThrow();
  return {
    name: row.name,
    character: row.sworn_at ? await sheetOf(tx, row) : null,
    gold: await balanceOf(tx, id),
    items: await itemsOf(tx, id),
    missions: await progressOf(tx, id),
    run: run ? { mission: run.mission_def, stage: run.stage } : null,
    rested: await restedOf(tx, id),
    record: { won: Number(fights.won), lost: Number(fights.lost) },
    cosmetics: await cosmeticsOf(tx, player.accountId),
  };
});
