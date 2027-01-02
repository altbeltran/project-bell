import { createHash, randomInt } from "node:crypto";
import { sql } from "kysely";
import type { Selectable } from "kysely";
import { CONTENT_VERSION, PLAYER_ID, characterFighter, characterStats, encounterById, missionById, missionFight, seat, setupEncounter, sparringTeam, teamFight, weaponTier } from "@bell/content";
import type { ArenaNews, BattleResult, BattleView, Contender, FindRival, StartBattle, StartTeamBattle, TakeTurn, TurnResult } from "@bell/contracts";
import { ENGINE_VERSION, IllegalAction, applyAction, chooseAction, createBattle, setupOf, stateOf, whyNot } from "@bell/engine";
import type { Action, BattleEvent, BattleSetup, BattleState, Outcome, Rng, Side } from "@bell/engine";
import type { Player } from "./accounts.ts";
import { battleRng, newSeed } from "./battle-rng.ts";
import { change, itemsOf, lockCharacter, lockSworn, sheetOf } from "./characters.ts";
import type { CharacterRow } from "./characters.ts";
import type { Database, Db, Tx } from "./db.ts";
import { ApiError } from "./errors.ts";
import { activeRun, afterFight, endRun } from "./missions.ts";

/** How long an unfinished solo fight waits for the player to come back. */
const RESUME_HOURS = 24;
/** Time for one turn against a person, in milliseconds. Long enough to see what the other one did, and then to choose. */
export const TURN_TIME = 30_000;
/** Whoever lets this many of their turns pass in a row has left, and loses. */
export const MISSES = 3;

type Fight = Selectable<Database["battles"]>;
type Seat = Selectable<Database["battle_participants"]>;

/** A fight between people. Everything else waits for one player, and for a day. */
export const isRivalry = (fight: Pick<Fight, "mode">): boolean => fight.mode === "casual";

/** What one step brought. It is for everybody who takes part, and each of them sees it from their own side. */
export interface Played {
  fight: Fight;
  seats: readonly Seat[];
  /** The turn that the events follow on. */
  from: number;
  events: BattleEvent[];
  /** The seat of somebody whose time was up. */
  missed?: string;
}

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

const deadlineOf = (fight: Pick<Fight, "mode">): Date => new Date(Date.now() + (isRivalry(fight) ? TURN_TIME : RESUME_HOURS * 3_600_000));

/** The fight as one of its people sees it. Never includes the seed: with it, a player could predict every roll still to come. */
const view = (fight: Fight, seat: string): BattleView => ({
  id: fight.id,
  encounter: fight.encounter_def ?? "",
  seat,
  turn: fight.version,
  status: fight.result ? "finished" : "active",
  setup: fight.setup,
  state: fight.state,
  result: fight.result,
  ...(fight.people && { rivals: { people: fight.people, left: fight.status === "active" && fight.turn_deadline ? Math.max(0, fight.turn_deadline.getTime() - Date.now()) : null } }),
});
const seatOf = (seats: readonly Seat[], characterId: string) => seats.find((s) => s.character_id === characterId)!;
/** The same step for one of the people in the fight. */
export const shownTo = (characterId: string, { fight, seats, events }: Played): TurnResult => ({ battle: view(fight, seatOf(seats, characterId).seat), events });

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
  tx: Tx, fight: Fight, seats: readonly Seat[], end: { state: BattleState; version: number; winner: Outcome; reason: BattleResult["reason"] },
): Promise<Fight> {
  const { state, version, winner, reason } = end, [first] = seats;
  // Only somebody on their own can be on a mission
  const mission = fight.mission_run_id ? await afterFight(tx, await characterOf(tx, first!.character_id), fight.mission_run_id, winner === first!.side) : undefined;
  await release(tx, fight.id);
  const result: BattleResult = { winner, reason, ...(mission && { mission }) };
  await tx.updateTable("battles")
    .set({ state: JSON.stringify(state), version, status: "finished", result: JSON.stringify(result), finished_at: sql<Date>`now()` as unknown as Date, turn_deadline: null })
    .where("id", "=", fight.id).execute();
  return { ...fight, state, version, status: "finished", result, turn_deadline: null };
}

const characterOf = (tx: Tx, id: string) => tx.selectFrom("characters").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
/** Everybody in the fight is free for another one. */
const release = (tx: Tx, battleId: string) => tx.updateTable("characters").set({ active_battle_id: null }).where("active_battle_id", "=", battleId).execute();

/**
 * A fight and everybody in it, so that nobody else can change it until the transaction ends. The characters are always
 * locked first and in the same order. So two people who act at the same moment wait for each other, but never forever.
 */
async function enter(tx: Tx, battleId: string): Promise<{ fight: Fight; seats: Seat[] } | null> {
  const seats = await tx.selectFrom("battle_participants").selectAll().where("battle_id", "=", battleId).orderBy("seat").execute();
  if (seats.length === 0) return null;
  await tx.selectFrom("characters").select("id").where("id", "in", seats.map((s) => s.character_id)).orderBy("id").forUpdate().execute();
  return { fight: await tx.selectFrom("battles").selectAll().where("id", "=", battleId).forUpdate().executeTakeFirstOrThrow(), seats };
}
/** The same for somebody who takes part. Anyone else is told that the fight does not exist. */
async function enterOwn(tx: Tx, player: Player, battleId: string): Promise<{ fight: Fight; seats: Seat[]; own: Seat }> {
  const all = await enter(tx, battleId), own = all?.seats.find((s) => s.character_id === player.characterId);
  if (!all || !own) throw new ApiError(404, "not_found", "That fight does not exist.");
  return { ...all, own };
}

/** Whether a fight still goes on. Clears it away if it has expired or was started by an older engine. Against a person, a clock ends it instead. */
async function goesOn(tx: Tx, fight: Fight): Promise<boolean> {
  if (fight.status !== "active") return false;
  const expired = !isRivalry(fight) && fight.turn_deadline !== null && fight.turn_deadline.getTime() < Date.now();
  if (!expired && fight.engine_version === ENGINE_VERSION) return true;
  await tx.updateTable("battles").set({ status: expired ? "expired" : "void" }).where("id", "=", fight.id).execute();
  await release(tx, fight.id);
  return false;
}
/** The unfinished fight of a character that is locked already. */
async function openBattle(tx: Tx, character: { id: string; active_battle_id: string | null }): Promise<BattleView | null> {
  if (!character.active_battle_id) return null;
  const row = await tx.selectFrom("battles as b").innerJoin("battle_participants as p", "p.battle_id", "b.id").selectAll("b").select("p.seat")
    .where("b.id", "=", character.active_battle_id).where("p.character_id", "=", character.id).forUpdate("b").executeTakeFirst();
  return row && (await goesOn(tx, row)) ? view(row, row.seat) : null;
}

export const currentBattle = (db: Db, player: Player): Promise<BattleView | null> =>
  db.transaction().execute(async (tx) => openBattle(tx, await lockCharacter(tx, player)));

/** Any fight of one's own, also after its end: whoever lost the connection still learns how it went. */
export async function ownBattle(db: Db, player: Player, battleId: string): Promise<BattleView> {
  const row = await db.selectFrom("battles as b").innerJoin("battle_participants as p", "p.battle_id", "b.id").selectAll("b").select("p.seat")
    .where("b.id", "=", battleId).where("p.character_id", "=", player.characterId).executeTakeFirst();
  if (!row) throw new ApiError(404, "not_found", "That fight does not exist.");
  return view(row, row.seat);
}

interface NewFight {
  setup: BattleSetup;
  mode: string;
  encounter: string;
  run: string | null;
  people?: Record<string, Contender>;
}

/** Saves a new fight and plays it up to the first choice of a player. Everybody in it is locked already, and free. */
async function open(tx: Tx, { setup, mode, encounter, run, people }: NewFight, who: readonly { characterId: string; seat: string }[]): Promise<Played> {
  const seed = newSeed(), rng = battleRng(seed);
  const opening = createBattle(setup, rng);
  const events = [...opening.events], log: Recorded[] = [];
  const state = runAi(setup, opening.state, rng, events, log);
  const fight = await tx.insertInto("battles").values({
    mode, encounter_def: encounter, mission_run_id: run, engine_version: ENGINE_VERSION, content_version: CONTENT_VERSION, seed,
    setup: JSON.stringify(setup), state: JSON.stringify(state), version: log.length, result: null, turn_deadline: deadlineOf({ mode }), finished_at: null,
    ...(people && { people: JSON.stringify(people) }),
  }).returningAll().executeTakeFirstOrThrow();
  const seats = await tx.insertInto("battle_participants").values(who.map(({ characterId, seat }) => ({ battle_id: fight.id, character_id: characterId, side: setupOf(setup, seat).side, seat }))).returningAll().execute();
  await record(tx, fight.id, 0, log);
  await tx.updateTable("characters").set({ active_battle_id: fight.id }).where("id", "in", who.map((w) => w.characterId)).execute();
  return { seats, from: 0, events, fight: state.winner === null ? fight : await finish(tx, fight, seats, { state, version: log.length, winner: state.winner, reason: "fought" }) };
}

/** Starts a fight for one player. Refused while another is open. */
const startFight = (db: Db, player: Player, prepare: (tx: Tx, character: CharacterRow) => Promise<NewFight & { seat: string }>): Promise<TurnResult> =>
  db.transaction().execute(async (tx) => {
    const character = await lockSworn(tx, player), current = await openBattle(tx, character);
    if (current) throw new ApiError(409, "already_fighting", "Finish your current fight first.", current);
    const { seat, ...fight } = await prepare(tx, character);
    return shownTo(player.characterId, await open(tx, fight, [{ characterId: player.characterId, seat }]));
  });

/**
 * A fight between two people by the rules of the arena: everybody at full strength, whatever their level and gear.
 * Whoever already fights somewhere else cannot join, and then nothing begins.
 */
export const startRivals = (db: Db, pair: readonly [Entrant, Entrant]): Promise<Played | { busy: string[] }> =>
  db.transaction().execute(async (tx) => {
    const rows = await tx.selectFrom("characters").selectAll().where("id", "in", pair.map((e) => e.characterId)).orderBy("id").forUpdate().execute();
    const busy: string[] = [];
    for (const r of rows) if (!r.sworn_at || (await openBattle(tx, r))) busy.push(r.id);
    if (busy.length > 0 || rows.length < 2) return { busy };
    const members = [], people: Record<string, Contender> = {}, who = [];
    // Whoever is named first would win a tie for the first turn, so that is left to chance
    for (const [i, e] of (randomInt(2) ? pair : [pair[1], pair[0]] as const).entries()) {
      const row = rows.find((r) => r.id === e.characterId)!, { appearance, discipline, gear, level } = await sheetOf(tx, row), at = seat(i as Side, 0), own = discipline === e.style.discipline;
      members.push({ ...e.style, name: row.name, controller: "player" as const });
      // Another discipline comes with a plain weapon, as in practice
      people[at] = { level, appearance: own ? appearance : { ...appearance, weapon: "own" }, tier: own ? weaponTier(gear, await itemsOf(tx, row.id)) : 1 };
      who.push({ characterId: row.id, seat: at });
    }
    return open(tx, { setup: teamFight([[members[0]!], [members[1]!]]), mode: "casual", encounter: "1v1", run: null, people }, who);
  });
export interface Entrant {
  characterId: string;
  style: Pick<FindRival, "discipline" | "elements">;
}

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
  const current = await openBattle(tx, row);
  if (current) throw new ApiError(409, "already_fighting", "Finish your current fight first.", current);
  await endRun(tx, row.id, "abandoned");
});

/** Does one action, lets the AI answer, and saves it all. */
async function play(tx: Tx, fight: Fight, seats: readonly Seat[], action: Action): Promise<Played> {
  const rng = battleRng(fight.seed), step = applyAction(fight.setup, fight.state, action, rng);
  const log: Recorded[] = [{ action, hash: stateHash(step.state) }], events = [...step.events];
  const state = runAi(fight.setup, step.state, rng, events, log), version = fight.version + log.length, played = { seats, from: fight.version, events };
  await record(tx, fight.id, fight.version, log);
  if (state.winner !== null) return { ...played, fight: await finish(tx, fight, seats, { state, version, winner: state.winner, reason: "fought" }) };
  const turn_deadline = deadlineOf(fight);
  await tx.updateTable("battles").set({ state: JSON.stringify(state), version, turn_deadline }).where("id", "=", fight.id).execute();
  return { ...played, fight: { ...fight, state, version, turn_deadline } };
}

export const takeTurn = (db: Db, player: Player, battleId: string, request: TakeTurn): Promise<Played> =>
  db.transaction().execute(async (tx) => {
    const { fight, seats, own } = await enterOwn(tx, player, battleId);
    // A double click, a retry after a lost reply, or a second tab: show where the fight is now
    if (fight.status !== "active" || fight.version !== request.turn) throw new ApiError(409, "turn_passed", "That turn has already been played.", view(fight, own.seat));
    if (!(await goesOn(tx, fight))) throw new ApiError(409, "turn_passed", "This fight has expired.");
    if (own.missed > 0) await tx.updateTable("battle_participants").set({ missed: 0 }).where("battle_id", "=", fight.id).where("seat", "=", own.seat).execute();
    try {
      return await play(tx, fight, seats, { actor: own.seat, action: request.action, target: request.target });
    } catch (error) {
      if (error instanceof IllegalAction) throw new ApiError(400, "illegal_action", "You cannot do that now.");
      throw error;
    }
  });

export const forfeit = (db: Db, player: Player, battleId: string): Promise<Played> =>
  db.transaction().execute(async (tx) => {
    const { fight, seats, own } = await enterOwn(tx, player, battleId);
    if (fight.status !== "active") throw new ApiError(409, "turn_passed", "That fight is already over.", view(fight, own.seat));
    return { seats, from: fight.version, events: [], fight: await finish(tx, fight, seats, { state: fight.state, version: fight.version, winner: own.side === 0 ? 1 : 0, reason: "forfeit" }) };
  });

// ───────────── The clock in fights between people ─────────────

/** Somebody's time is up. They dodge, or gather chakra while that is not possible, and after too many of those they have left. */
export const passTurn = (db: Db, battleId: string, turn: number): Promise<Played | null> =>
  db.transaction().execute(async (tx) => {
    const all = await enter(tx, battleId);
    if (!all) return null;
    const { fight, seats } = all, { active } = fight.state;
    // They were faster after all, or another process was
    if (!isRivalry(fight) || fight.status !== "active" || fight.version !== turn || active === null || fight.turn_deadline!.getTime() > Date.now()) return null;
    const late = seats.find((s) => s.seat === active)!, { missed } = await tx.updateTable("battle_participants").set({ missed: sql<number>`missed + 1` }).where("battle_id", "=", fight.id).where("seat", "=", active).returning("missed").executeTakeFirstOrThrow();
    if (missed >= MISSES) return { seats, from: fight.version, events: [], missed: active, fight: await finish(tx, fight, seats, { state: fight.state, version: fight.version, winner: late.side === 0 ? 1 : 0, reason: "left" }) };
    const { actions } = setupOf(fight.setup, active), instead = (["guard", "charge"] as const).map((kind) => actions.find((a) => a.kind === kind)!).find((a) => whyNot(stateOf(fight.state, active), a) === null)!;
    return { ...(await play(tx, fight, seats, { actor: active, action: instead.id, target: active })), missed: active };
  });

/** After a restart: every fight between people that still goes on. Nobody loses a turn because the server was away. */
export async function openRivalries(db: Db): Promise<Fight[]> {
  return db.transaction().execute(async (tx) => {
    for (const old of await tx.updateTable("battles").set({ status: "void" }).where("mode", "=", "casual").where("status", "=", "active").where("engine_version", "!=", ENGINE_VERSION).returning("id").execute()) await release(tx, old.id);
    return tx.updateTable("battles").set({ turn_deadline: new Date(Date.now() + TURN_TIME) }).where("mode", "=", "casual").where("status", "=", "active").returningAll().execute();
  });
}

/** Fights against people only: how they went, and the last ones. */
export async function rivalryRecord(db: Db, player: Player): Promise<Pick<ArenaNews, "record" | "last">> {
  const mine = db.selectFrom("battle_participants as p").innerJoin("battles as b", "b.id", "p.battle_id").where("p.character_id", "=", player.characterId).where("b.mode", "=", "casual").where("b.status", "=", "finished");
  const outcome = sql<"won" | "lost" | "drawn">`case b.result->>'winner' when p.side::text then 'won' when 'draw' then 'drawn' else 'lost' end`;
  const counts = await mine.select([outcome.as("outcome"), sql<number>`count(*)::int`.as("n")]).groupBy("outcome").execute();
  const last = await mine.innerJoin("battle_participants as o", (on) => on.onRef("o.battle_id", "=", "p.battle_id").onRef("o.side", "!=", "p.side")).innerJoin("characters as c", "c.id", "o.character_id")
    .select(["c.name as rival", outcome.as("outcome"), sql<BattleResult["reason"]>`b.result->>'reason'`.as("reason"), "b.finished_at as at"]).orderBy("b.finished_at", "desc").limit(6).execute();
  const of = (o: string) => counts.find((c) => c.outcome === o)?.n ?? 0;
  return { record: { won: of("won"), lost: of("lost"), drawn: of("drawn") }, last: last.map((f) => ({ ...f, at: f.at!.toISOString() })) };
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
