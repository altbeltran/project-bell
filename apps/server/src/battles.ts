import { createHash, randomInt } from "node:crypto";
import { sql } from "kysely";
import type { Selectable } from "kysely";
import { CONTENT_VERSION, PLAYER_ID, characterFighter, characterStats, encounterById, missionById, missionFight, seat, setupEncounter, sparringTeam, teamFight } from "@bell/content";
import type { BattleResult, BattleView, StartBattle, StartTeamBattle, TakeTurn, TurnResult } from "@bell/contracts";
import { ENGINE_VERSION, IllegalAction, applyAction, chooseAction, createBattle, setupOf } from "@bell/engine";
import type { Action, BattleEvent, BattleSetup, BattleState, Outcome, Rng, Side } from "@bell/engine";
import type { Player } from "./accounts.ts";
import { battleRng, newSeed } from "./battle-rng.ts";
import { change, itemsOf, lockCharacter, lockSworn, sheetOf } from "./characters.ts";
import type { Database, Db, Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { activeRun, afterFight, endRun } from "./missions.ts";

/** How long an unfinished solo fight waits for the player to come back. */
const RESUME_HOURS = 24;

/** A fight as one of the people in it sees it: with the fighter who is theirs, and the side they are on. */
type OwnBattle = Selectable<Database["battles"]> & { seat: string; side: Side };

interface Recorded {
  action: Action;
  hash: Buffer;
}

/** JSON with sorted keys, because PostgreSQL does not keep the order of keys in jsonb. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    return `{${Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
export const stateHash = (state: BattleState): Buffer => createHash("sha256").update(canonical(state)).digest();

const inOneDay = () => sql<Date>`now() + make_interval(hours => ${RESUME_HOURS})` as unknown as Date;

/** Never includes the seed: with it, a player could predict every roll still to come. */
const view = (row: Pick<OwnBattle, "id" | "encounter_def" | "seat" | "setup" | "state" | "version" | "result">): BattleView => ({
  id: row.id,
  encounter: row.encounter_def ?? "",
  seat: row.seat,
  turn: row.version,
  status: row.result ? "finished" : "active",
  setup: row.setup,
  state: row.state,
  result: row.result,
});

/** Plays every AI turn until a player has to choose or the fight ends. */
function runAi(setup: BattleSetup, state: BattleState, rng: Rng, events: BattleEvent[], log: Recorded[]): BattleState {
  while (state.active !== null && setupOf(setup, state.active).controller === "ai") {
    const action = chooseAction(setup, state, rng);
    const step = applyAction(setup, state, action, rng);
    state = step.state;
    events.push(...step.events);
    log.push({ action, hash: stateHash(state) });
  }
  return state;
}

async function record(tx: Tx, battleId: string, from: number, log: Recorded[]): Promise<void> {
  if (log.length === 0) return;
  await tx.insertInto("battle_actions")
    .values(log.map(({ action, hash }, i) => ({ battle_id: battleId, seq: from + i + 1, actor: action.actor, action: JSON.stringify(action), state_hash: hash })))
    .execute();
}

/** Closes the fight and moves its mission forward in the same transaction, so neither can happen alone. */
async function finish(
  tx: Tx, player: Player, row: OwnBattle, end: { state: BattleState; version: number; winner: Outcome; reason: BattleResult["reason"] },
): Promise<BattleView> {
  const { state, version, winner, reason } = end;
  const mission = row.mission_run_id ? await afterFight(tx, await lockCharacter(tx, player), row.mission_run_id, winner === row.side) : undefined;
  await release(tx, player);
  const result: BattleResult = { winner, reason, ...(mission && { mission }) };
  await tx.updateTable("battles")
    .set({ state: JSON.stringify(state), version, status: "finished", result: JSON.stringify(result), finished_at: sql<Date>`now()` as unknown as Date, turn_deadline: null })
    .where("id", "=", row.id).execute();
  return view({ ...row, state, version, result });
}

const release = (tx: Tx, player: Player) =>
  tx.updateTable("characters").set({ active_battle_id: null }).where("id", "=", player.characterId).execute();

/** A fight, only if this player takes part in it. Nobody else can change it until the transaction ends. */
const find = (tx: Tx, player: Player, battleId: string): Promise<OwnBattle | undefined> =>
  tx.selectFrom("battles as b").innerJoin("battle_participants as p", "p.battle_id", "b.id").selectAll("b").select(["p.seat", "p.side"])
    .where("b.id", "=", battleId).where("p.character_id", "=", player.characterId).forUpdate("b").executeTakeFirst();

/** Loads the unfinished fight, clearing it away if it has expired or was started by an older engine. */
async function openBattle(tx: Tx, player: Player, battleId: string | null): Promise<OwnBattle | null> {
  const row = battleId && (await find(tx, player, battleId));
  if (!row || row.status !== "active") return null;
  const expired = row.turn_deadline !== null && row.turn_deadline.getTime() < Date.now();
  if (!expired && row.engine_version === ENGINE_VERSION) return row;
  await tx.updateTable("battles").set({ status: expired ? "expired" : "void" }).where("id", "=", row.id).execute();
  await release(tx, player);
  return null;
}

export async function currentBattle(db: Db, player: Player): Promise<BattleView | null> {
  return db.transaction().execute(async (tx) => {
    const row = await openBattle(tx, player, (await lockCharacter(tx, player)).active_battle_id);
    return row && view(row);
  });
}

interface NewFight {
  setup: BattleSetup;
  mode: string;
  encounter: string;
  run: string | null;
  /** The fighter who is the player's. */
  seat: string;
}

/** Starts a fight and plays it up to the player's first choice. Refused while another is open. */
const startFight = (db: Db, player: Player, prepare: (tx: Tx, character: Awaited<ReturnType<typeof lockSworn>>) => Promise<NewFight>): Promise<TurnResult> =>
  db.transaction().execute(async (tx) => {
    const character = await lockSworn(tx, player);
    const open = await openBattle(tx, player, character.active_battle_id);
    if (open) throw new ApiError(409, "already_fighting", "Finish your current fight first.", view(open));

    const { setup, mode, encounter, run, seat } = await prepare(tx, character), { side } = setupOf(setup, seat);
    const seed = newSeed(), rng = battleRng(seed);
    const opening = createBattle(setup, rng);
    const events = [...opening.events], log: Recorded[] = [];
    const state = runAi(setup, opening.state, rng, events, log);
    const fight = await tx.insertInto("battles").values({
      mode, encounter_def: encounter, mission_run_id: run, engine_version: ENGINE_VERSION, content_version: CONTENT_VERSION, seed,
      setup: JSON.stringify(setup), state: JSON.stringify(state), version: log.length, result: null, turn_deadline: inOneDay(), finished_at: null,
    }).returningAll().executeTakeFirstOrThrow();
    const row: OwnBattle = { ...fight, seat, side };
    await tx.insertInto("battle_participants").values({ battle_id: row.id, character_id: player.characterId, side, seat }).execute();
    await record(tx, row.id, 0, log);
    await tx.updateTable("characters").set({ active_battle_id: row.id }).where("id", "=", player.characterId).execute();
    if (state.winner === null) return { battle: view(row), events };
    return { battle: await finish(tx, player, row, { state, version: log.length, winner: state.winner, reason: "fought" }), events };
  });

const modeOf = (setup: BattleSetup) => (setup.mode === "ranked" ? "shadow" : setup.fighters.some((f) => f.boss) ? "boss" : "story");

/** A practice fight: any style at full strength. It changes nothing about the character and pays nothing. */
export async function startBattle(db: Db, player: Player, request: StartBattle): Promise<TurnResult> {
  const encounter = encounterById(request.encounter);
  if (!encounter) throw new ApiError(404, "not_found", "That fight does not exist.");
  return startFight(db, player, async (_tx, character) => {
    const setup = setupEncounter(encounter, request, character.name, (n) => randomInt(n));
    return { setup, mode: modeOf(setup), encounter: encounter.id, run: null, seat: PLAYER_ID };
  });
}

/** A practice fight between two teams, at full strength and for nothing. Allies and rivals are all played by the AI. */
export const startTeamBattle = (db: Db, player: Player, { format, allies, ...own }: StartTeamBattle): Promise<TurnResult> =>
  startFight(db, player, async (_tx, character) => {
    const team = [{ ...own, name: character.name, controller: "player" as const }, ...allies.map(({ partner, ...ally }) => ({ ...ally, name: partner, controller: "ai" as const }))];
    const setup = teamFight([team, sparringTeam(team, (n) => randomInt(n))]);
    return { setup, mode: modeOf(setup), encounter: format, run: null, seat: seat(0, 0) };
  });

/** The next fight of the accepted mission, with the character exactly as stored. */
export const fightMission = (db: Db, player: Player): Promise<TurnResult> => startFight(db, player, async (tx, row) => {
  const run = await activeRun(tx, row.id), mission = run && missionById(run.mission_def);
  if (!mission || !mission.stages[run.stage]) throw new ApiError(409, "not_allowed", "Accept a mission first.");
  const sheet = await sheetOf(tx, row), stats = characterStats(sheet, await itemsOf(tx, row.id));
  const setup = missionFight(mission, run.stage, characterFighter({ ...sheet, name: row.name, stats }));
  return { setup, mode: modeOf(setup), encounter: `${mission.id}/${run.stage}`, run: run.id, seat: PLAYER_ID };
});

/** Gives up the accepted mission. It can be accepted again, from its first stage. */
export const abandonMission = (db: Db, player: Player): Promise<void> => change(db, player, async (tx, row) => {
  const open = await openBattle(tx, player, row.active_battle_id);
  if (open) throw new ApiError(409, "already_fighting", "Finish your current fight first.", view(open));
  await endRun(tx, row.id, "abandoned");
});

/** Anyone who takes no part in a fight is told it does not exist. */
async function ownBattle(tx: Tx, player: Player, battleId: string): Promise<OwnBattle> {
  const row = await find(tx, player, battleId);
  if (!row) throw new ApiError(404, "not_found", "That fight does not exist.");
  return row;
}

export async function takeTurn(db: Db, player: Player, battleId: string, request: TakeTurn): Promise<TurnResult> {
  return db.transaction().execute(async (tx) => {
    await lockCharacter(tx, player);
    const row = await ownBattle(tx, player, battleId);
    // A double click, a retry after a lost reply, or a second tab: show where the fight is now
    if (row.status !== "active" || row.version !== request.turn) throw new ApiError(409, "turn_passed", "That turn has already been played.", view(row));
    if (!(await openBattle(tx, player, row.id))) throw new ApiError(409, "turn_passed", "This fight has expired.");

    const rng = battleRng(row.seed), log: Recorded[] = [];
    let step;
    try {
      const action = { actor: row.seat, action: request.action, target: request.target };
      step = applyAction(row.setup, row.state, action, rng);
      log.push({ action, hash: stateHash(step.state) });
    } catch (error) {
      if (error instanceof IllegalAction) throw new ApiError(400, "illegal_action", "You cannot do that now.");
      throw error;
    }
    const events = [...step.events];
    const state = runAi(row.setup, step.state, rng, events, log);
    const version = row.version + log.length;
    await record(tx, row.id, row.version, log);

    if (state.winner !== null) {
      return { battle: await finish(tx, player, row, { state, version, winner: state.winner, reason: "fought" }), events };
    }
    await tx.updateTable("battles").set({ state: JSON.stringify(state), version, turn_deadline: inOneDay() }).where("id", "=", row.id).execute();
    return { battle: view({ ...row, state, version }), events };
  });
}

export async function forfeit(db: Db, player: Player, battleId: string): Promise<BattleView> {
  return db.transaction().execute(async (tx) => {
    await lockCharacter(tx, player);
    const row = await ownBattle(tx, player, battleId);
    if (row.status !== "active") throw new ApiError(409, "turn_passed", "That fight is already over.", view(row));
    return finish(tx, player, row, { state: row.state, version: row.version, winner: row.side === 0 ? 1 : 0, reason: "forfeit" });
  });
}

/**
 * Plays a recorded fight again from its seed and compares every step. Used to investigate reports,
 * and in tests to prove that fights are exactly reproducible.
 */
export async function verifyReplay(db: Db, battleId: string): Promise<{ ok: true; actions: number } | { ok: false; at: number; reason: string }> {
  const row = await db.selectFrom("battles").selectAll().where("id", "=", battleId).executeTakeFirstOrThrow();
  if (row.engine_version !== ENGINE_VERSION) return { ok: false, at: 0, reason: `recorded by engine ${row.engine_version}` };
  const actions = await db.selectFrom("battle_actions").select(["seq", "action", "state_hash"]).where("battle_id", "=", battleId).orderBy("seq").execute();
  const rng = battleRng(row.seed);
  let { state } = createBattle(row.setup, rng);
  for (const [i, a] of actions.entries()) {
    if (a.seq !== i + 1) return { ok: false, at: i + 1, reason: "an action is missing" };
    try {
      state = applyAction(row.setup, state, a.action, rng).state;
    } catch (error) {
      return { ok: false, at: a.seq, reason: (error as Error).message };
    }
    if (!stateHash(state).equals(a.state_hash)) return { ok: false, at: a.seq, reason: "the result differs from the record" };
  }
  if (actions.length !== row.version || !stateHash(state).equals(stateHash(row.state))) return { ok: false, at: actions.length, reason: "the final state differs from the record" };
  return { ok: true, actions: actions.length };
}
