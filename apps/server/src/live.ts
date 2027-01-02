import type { ServerResponse } from "node:http";
import type { Crowd, LiveEvents } from "@bell/contracts";
import type { Player } from "./accounts.ts";

/** Open pages of one person. More than anybody needs, and few enough that nobody can fill the memory. */
const PER_PERSON = 4, MOST = 1000;
/** Machines between us and the browser close connections on which nothing happens. */
const HEARTBEAT = 25_000;
/** Whoever reads this much slower than we write has in truth gone. */
const BACKLOG = 256 * 1024;
/** A phone that changes from Wi-Fi to mobile data is back after a moment. */
const GRACE = 8_000;

interface Person {
  player: Player;
  /** Accounts that this person does not want to hear from. */
  blocked: Set<string>;
  streams: Set<ServerResponse>;
}

/**
 * Connections over which the server speaks by itself: one for each open page, in one direction. What a player does
 * still arrives as a normal request. It is all in the memory of this one process, so nobody waits on the database,
 * and a second process would need a way to pass news on.
 */
export class Live {
  readonly #people = new Map<string, Person>();
  readonly #leaving = new Map<string, NodeJS.Timeout>();
  #pulse: NodeJS.Timeout | undefined;
  #crowd: NodeJS.Timeout | undefined;
  #told = "";
  /** How many are looking for a rival, and what has to happen when somebody is gone for good. Set by the arena. */
  waiting = (): number => 0;
  onGone = (_characterId: string): void => {};

  has = (characterId: string): boolean => this.#people.has(characterId);
  crowd = (): Crowd => ({ online: this.#people.size, waiting: this.waiting() });
  /** Whether either of two people has blocked the other. */
  apart(a: Player, b: Player): boolean {
    return !!this.#people.get(a.characterId)?.blocked.has(b.accountId) || !!this.#people.get(b.characterId)?.blocked.has(a.accountId);
  }
  block(player: Player, accountId: string, on: boolean): void {
    const all = this.#people.get(player.characterId)?.blocked;
    if (on) all?.add(accountId); else all?.delete(accountId);
  }

  /** Whether there is room for one more page of this person. */
  room = (characterId: string): boolean => (this.#people.get(characterId)?.streams.size ?? 0) < PER_PERSON && this.#people.size < MOST;
  join(player: Player, blocked: Iterable<string>, stream: ServerResponse): void {
    const person = this.#people.get(player.characterId) ?? { player, blocked: new Set(), streams: new Set() };
    person.blocked = new Set(blocked);
    person.streams.add(stream);
    this.#people.set(player.characterId, person);
    clearTimeout(this.#leaving.get(player.characterId));
    this.#leaving.delete(player.characterId);
    this.#pulse ??= setInterval(() => { for (const p of this.#people.values()) for (const s of p.streams) this.#write(s, ": still here\n\n"); }, HEARTBEAT).unref();
    stream.once("close", () => this.#leave(player.characterId, person, stream));
    this.changed();
  }
  #leave(characterId: string, person: Person, stream: ServerResponse): void {
    person.streams.delete(stream);
    if (person.streams.size > 0 || this.#people.get(characterId) !== person) return;
    this.#people.delete(characterId);
    if (this.#people.size === 0) { clearInterval(this.#pulse); this.#pulse = undefined; }
    this.#leaving.set(characterId, setTimeout(() => { this.#leaving.delete(characterId); this.onGone(characterId); }, GRACE).unref());
    this.changed();
  }

  #write(stream: ServerResponse, text: string): void {
    if (stream.writableLength > BACKLOG) stream.destroy();
    else if (!stream.writableEnded) stream.write(text);
  }
  static word = <E extends keyof LiveEvents>(event: E, data: LiveEvents[E]): string => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  /** To every open page of one person. */
  send<E extends keyof LiveEvents>(characterId: string, event: E, data: LiveEvents[E]): void {
    for (const s of this.#people.get(characterId)?.streams ?? []) this.#write(s, Live.word(event, data));
  }
  /** To everybody, except those who have blocked whoever it comes from. */
  all<E extends keyof LiveEvents>(event: E, data: LiveEvents[E], from?: string | null): void {
    const text = Live.word(event, data);
    for (const p of this.#people.values()) if (!from || !p.blocked.has(from)) for (const s of p.streams) this.#write(s, text);
  }
  /** Tells everybody the new numbers, but not more often than anybody could read them. */
  changed(): void {
    this.#crowd ??= setTimeout(() => {
      this.#crowd = undefined;
      const now = this.crowd(), text = JSON.stringify(now);
      if (text === this.#told) return;
      this.#told = text;
      this.all("crowd", now);
    }, 1000).unref();
  }

  close(): void {
    clearInterval(this.#pulse);
    clearTimeout(this.#crowd);
    for (const t of this.#leaving.values()) clearTimeout(t);
    for (const p of this.#people.values()) for (const s of p.streams) s.end();
  }
}
