import { sql } from "kysely";
import type { Selectable } from "kysely";
import { RESTED, gainXp, lockedBy, missionById, payOf, rewardItem } from "@bell/content";
import type { MissionDef } from "@bell/content";
import type { AcceptMission, BattleResult, Me } from "@bell/contracts";
import type { Player } from "./accounts.ts";
import { change, grantItem } from "./characters.ts";
import type { CharacterRow } from "./characters.ts";
import type { Database, Db, Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { post } from "./ledger.ts";

type RunRow = Selectable<Database["mission_runs"]>;

/** Days begin at midnight UTC, for everyone. */
const today = sql<string>`(now() at time zone 'utc')::date`;

export async function progressOf(db: Db | Tx, characterId: string): Promise<Me["missions"]> {
  const rows = await db.selectFrom("story_progress")
    .select(["mission_def", "completions", sql<boolean>`coalesce((last_clear at time zone 'utc')::date = ${today}, false)`.as("today")])
    .where("character_id", "=", characterId).where("completions", ">", 0).execute();
  return Object.fromEntries(rows.map((r) => [r.mission_def, { times: r.completions, today: r.today }]));
}

/** Double rewards left, including what has been added since the last time they were counted. */
export async function restedOf(db: Db | Tx, characterId: string): Promise<number> {
  const { left } = await db.selectFrom("characters")
    .select(sql<number>`least(${RESTED.most}, rested + ${RESTED.perDay} * greatest(0, ${today} - rested_on))::int`.as("left")).where("id", "=", characterId).executeTakeFirstOrThrow();
  return left;
}

export const activeRun = (db: Db | Tx, characterId: string): Promise<RunRow | undefined> =>
  db.selectFrom("mission_runs").selectAll().where("character_id", "=", characterId).where("status", "=", "active").executeTakeFirst();

export const acceptMission = (db: Db, player: Player, request: AcceptMission): Promise<void> => change(db, player, async (tx, row) => {
  const mission = missionById(request.mission);
  if (!mission) throw new ApiError(404, "not_found", "That mission does not exist.");
  if (await activeRun(tx, row.id)) throw new ApiError(409, "not_allowed", "Finish or give up your current mission first.");
  const progress = await progressOf(tx, row.id);
  if (lockedBy(mission, row.level, (id) => id in progress)) throw new ApiError(409, "not_allowed", "That mission is not open to you yet.");
  if (mission.repeat === "daily" && progress[mission.id]?.today) throw new ApiError(409, "not_allowed", "You have done that today. It returns tomorrow.");
  await tx.insertInto("mission_runs").values({ character_id: row.id, mission_def: mission.id, ended_at: null }).execute();
});

export const endRun = (tx: Tx, characterId: string, status: "completed" | "abandoned") =>
  tx.updateTable("mission_runs").set({ status, ended_at: sql<Date>`now()` as unknown as Date }).where("character_id", "=", characterId).where("status", "=", "active").execute();

/**
 * Moves a mission forward after a fight. The caller holds the character's lock and closes the fight in the
 * same transaction, so a mission can neither pay twice nor lose its reward.
 */
export async function afterFight(tx: Tx, row: CharacterRow, runId: string, won: boolean): Promise<BattleResult["mission"]> {
  const run = await activeRun(tx, row.id), mission = run && missionById(run.mission_def);
  if (!mission || run.id !== runId) return undefined;
  const { stage } = run, done = won && stage + 1 >= mission.stages.length;
  if (won && !done) await tx.updateTable("mission_runs").set({ stage: stage + 1 }).where("id", "=", run.id).execute();
  return { id: mission.id, stage, done, ...(done && { reward: await complete(tx, row, run, mission) }) };
}

async function complete(tx: Tx, row: CharacterRow, run: RunRow, mission: MissionDef) {
  const progress = await progressOf(tx, row.id), left = await restedOf(tx, row.id);
  const pay = payOf(mission, { done: mission.id in progress, rested: left > 0 });
  const from = { level: row.level, xp: row.xp }, to = gainXp(from, pay.xp);

  await endRun(tx, row.id, "completed");
  await tx.updateTable("characters").set({ ...to, rested: left - (pay.rested ? 1 : 0), rested_on: today as unknown as Date }).where("id", "=", row.id).execute();
  await tx.insertInto("story_progress").values({ character_id: row.id, mission_def: mission.id, completions: 1, first_clear: sql<Date>`now()`, last_clear: sql<Date>`now()` })
    .onConflict((c) => c.columns(["character_id", "mission_def"]).doUpdateSet({ completions: sql<number>`story_progress.completions + 1`, last_clear: sql<Date>`now()` })).execute();
  await post(tx, {
    key: `mission:${run.id}:reward`, reason: "mission_reward", ref: { run: run.id, mission: mission.id, xp: pay.xp, level: to.level }, currency: "mon",
    from: { kind: "system", key: "mint:mission" }, to: { kind: "character", id: row.id }, amount: pay.gold,
  });
  const def = rewardItem(mission, row.discipline);
  const item = def && (await grantItem(tx, row.id, def, `character:${row.id}:mission:${mission.id}`)) ? def : null;
  return { ...pay, item, from, to };
}
