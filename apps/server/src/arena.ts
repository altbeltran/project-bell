import type { ArenaNews, BattleView, FindRival, TurnResult } from "@bell/contracts";
import type { Player } from "./accounts.ts";
import { currentBattle, isRivalry, openRivalries, passTurn, rivalryRecord, shownTo, startRivals } from "./battles.ts";
import type { Entrant, Played } from "./battles.ts";
import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";
import type { Live } from "./live.ts";

/** What is sent in the last second still counts, even if the way here takes a moment. */
const MERCY = 1500;

interface Ticket extends Entrant {
  player: Player;
  word: string;
}

/**
 * Brings people together who are looking for a rival, keeps the time in their fights and passes on what happens there.
 * Who is looking is only kept in memory: whoever is not connected is not looking, and after a restart the browsers ask
 * again. The fights themselves, with the time that each turn ends, are in the database.
 */
export class Arena {
  readonly #db: Db;
  readonly #live: Live;
  /** In the order in which they came. */
  readonly #tickets = new Map<string, Ticket>();
  readonly #clocks = new Map<string, NodeJS.Timeout>();
  readonly #onError: (error: unknown) => void;

  constructor(db: Db, live: Live, onError: (error: unknown) => void = console.error) {
    this.#db = db;
    this.#live = live;
    this.#onError = onError;
    live.waiting = () => this.#tickets.size;
    live.onGone = (id) => this.cancel(id);
  }

  searching = (characterId: string): boolean => this.#tickets.has(characterId);
  cancel(characterId: string): void { if (this.#tickets.delete(characterId)) this.#live.changed(); }

  /** Looks for a rival, and goes on looking until there is one. Returns the fight if somebody was already waiting. */
  async search(player: Player, { word = "", ...style }: FindRival): Promise<TurnResult | null> {
    if (!this.#live.has(player.characterId)) throw new ApiError(409, "not_allowed", "You are not connected yet. Try again in a moment.");
    const current = await currentBattle(this.#db, player);
    if (current) throw new ApiError(409, "already_fighting", "Finish your current fight first.", current);
    const own: Ticket = { player, characterId: player.characterId, style, word };
    this.#tickets.delete(player.characterId);
    for (;;) {
      const other = [...this.#tickets.values()].find((t) => t.characterId !== own.characterId && t.word === word && this.#live.has(t.characterId) && !this.#live.apart(t.player, player));
      if (!other) break;
      // Taken out at once, so that nobody else can be given the same rival while the fight is being saved
      this.cancel(other.characterId);
      const played = await startRivals(this.#db, [other, own]).catch((error: unknown) => { this.#tickets.set(other.characterId, other); throw error; });
      if ("fight" in played) { this.cancel(own.characterId); return this.deliver(played, player); }
      // Whoever turned out to be fighting elsewhere is no longer looking. The other one still is
      if (!played.busy.includes(own.characterId)) continue;
      if (!played.busy.includes(other.characterId)) this.#tickets.set(other.characterId, other);
      throw new ApiError(409, "not_allowed", "Finish your current fight first.");
    }
    this.#tickets.set(own.characterId, own);
    this.#live.changed();
    return null;
  }

  /** Everybody in the fight hears what happened, and the clock starts for whoever is next. Returns what the player who acted sees. */
  deliver(played: Played, actor: Player): TurnResult;
  deliver(played: Played): null;
  deliver(played: Played, actor?: Player): TurnResult | null {
    const { fight, seats, from, missed } = played;
    for (const { character_id: id } of seats) if (id !== actor?.characterId) this.#live.send(id, "fight", { ...shownTo(id, played), from, ...(missed && { missed }) });
    if (isRivalry(fight)) this.#watch(fight.id, fight.version, fight.turn_deadline);
    return actor ? shownTo(actor.characterId, played) : null;
  }

  #watch(id: string, turn: number, deadline: Date | null): void {
    clearTimeout(this.#clocks.get(id));
    this.#clocks.delete(id);
    if (!deadline) return;
    this.#clocks.set(id, setTimeout(() => {
      this.#clocks.delete(id);
      passTurn(this.#db, id, turn).then((played) => { if (played) this.deliver(played); }, (error: unknown) => {
        // The database may be away for a moment. Without another try, nobody would ever win this fight
        this.#onError(error);
        this.#watch(id, turn, new Date(Date.now() + 5000));
      });
    }, Math.max(0, deadline.getTime() - Date.now()) + MERCY).unref());
  }
  /** Somebody looks at a fight again. Its clock should be running, and if it is not, it starts now. */
  seen(battle: BattleView): BattleView {
    const left = battle.rivals?.left ?? null;
    if (battle.status === "active" && left !== null && !this.#clocks.has(battle.id)) this.#watch(battle.id, battle.turn, new Date(Date.now() + left));
    return battle;
  }

  /** After a restart, the clocks of all open fights start again. */
  async resume(): Promise<void> { for (const f of await openRivalries(this.#db)) this.#watch(f.id, f.version, f.turn_deadline); }
  async news(player: Player): Promise<ArenaNews> { return { ...this.#live.crowd(), ...(await rivalryRecord(this.#db, player)) }; }
  close(): void { for (const t of this.#clocks.values()) clearTimeout(t); this.#clocks.clear(); }
}
