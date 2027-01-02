import { useSyncExternalStore } from "react";
import type { BattleView, ChatMessage, ChatNews, Crowd, FightNews, FindRival, LiveEvents } from "@bell/contracts";
import { RequestFailed, api } from "./api.ts";

// The open connection to the server, over which it speaks by itself. Everything here is its word: who is online, who
// waits, what a rival did and what is said in the chat. Without the connection the game goes on, and this says so.

export interface Now {
  connected: boolean;
  crowd: Crowd;
  /** What this player is looking for, and since when. */
  wish: FindRival | null;
  since: number;
  messages: readonly ChatMessage[];
  blocked: readonly string[];
  /** Messages that arrived while the chat was closed. */
  unread: number;
  /** The chat is open. */
  talking: boolean;
}

/** Messages that are kept on the page. */
const KEPT = 100;
/** A page that nobody looks at does not need to keep the server awake. */
const ASLEEP = 120_000;

class Line {
  now: Now = { connected: false, crowd: { online: 0, waiting: 0 }, wish: null, since: 0, messages: [], blocked: [], unread: 0, talking: false };
  readonly #listeners = new Set<() => void>();
  #source: EventSource | null = null;
  #wanted = false;
  #again = 0;
  #sleep = 0;
  #left = 0;
  /** The fight on the screen, if it is one between people. Its news wait here until they can be shown. */
  #following: string | null = null;
  inbox: FightNews[] = [];
  /** Called when something new lies in the inbox. */
  wake = (): void => {};
  /** Called when a fight has begun that is not on the screen yet. */
  onFight = (_news: FightNews): void => {};

  subscribe = (l: () => void) => { this.#listeners.add(l); return () => { this.#listeners.delete(l); }; };
  get = () => this.now;
  #set(to: Partial<Now>): void { this.now = { ...this.now, ...to }; for (const l of this.#listeners) l(); }

  /** Stays connected until the returned function is called. */
  open(): () => void {
    this.#wanted = true;
    this.#connect();
    const look = () => {
      clearTimeout(this.#sleep);
      if (document.hidden) {
        this.#left = Date.now();
        this.#sleep = window.setTimeout(() => { if (!this.#following && !this.now.wish) this.#hangUp(); }, ASLEEP);
      // A phone cuts connections without saying so while it sleeps
      } else if (!this.#source || this.#source.readyState !== EventSource.OPEN || Date.now() - this.#left > 20_000) this.#connect();
    };
    document.addEventListener("visibilitychange", look);
    return () => { this.#wanted = false; clearTimeout(this.#sleep); document.removeEventListener("visibilitychange", look); this.#hangUp(); };
  }
  #hangUp(): void {
    clearTimeout(this.#again);
    this.#source?.close();
    this.#source = null;
    this.#set({ connected: false });
  }
  #connect(): void {
    this.#hangUp();
    const source = this.#source = new EventSource("/api/live");
    const on = <E extends keyof LiveEvents>(event: E, take: (data: LiveEvents[E]) => void) => source.addEventListener(event, (e) => { if (this.#source === source) take(JSON.parse((e as MessageEvent<string>).data) as LiveEvents[E]); });
    source.onerror = () => {
      if (this.#source !== source) return;
      this.#set({ connected: false });
      // It tries again by itself, except after an answer that was no connection at all
      if (source.readyState === EventSource.CLOSED) this.#again = window.setTimeout(() => { if (this.#wanted && !document.hidden) this.#connect(); }, 15_000);
    };
    on("hello", ({ searching, fight, ...crowd }) => { this.#set({ connected: true, crowd }); this.#catchUp(searching, fight).catch(() => {}); });
    on("crowd", (crowd) => this.#set({ crowd }));
    on("fight", (news) => this.#hear(news));
    on("chat", (m) => this.#add([m], this.now.talking ? 0 : 1));
    on("unsaid", ({ id }) => this.#set({ messages: this.now.messages.filter((m) => m.id !== id) }));
  }
  /** Asks for everything that may have happened while nobody was listening. */
  async #catchUp(searching: boolean, fight: string | null): Promise<void> {
    if (fight && fight !== this.#following) { const battle = await api.battle(fight); this.#hear({ battle, events: [], from: battle.turn }); }
    else if (this.#following) await this.refresh();
    else if (this.now.wish && !searching) await this.#ask(this.now.wish);
    if (this.now.messages.length === 0 || !this.now.talking) this.#read(await api.chat()); else this.#add((await api.chat()).messages, 0);
  }

  // ───────────── Fights between people ─────────────

  /** Says which fight is on the screen now. News about it go to the inbox from then on. */
  follow(battle: BattleView | null): void {
    const id = battle?.rivals ? battle.id : null;
    if (id !== this.#following) this.inbox = [];
    this.#following = id;
    if (battle && this.now.wish) this.#set({ wish: null });
  }
  #hear(news: FightNews): void {
    if (news.battle.id === this.#following) { this.inbox.push(news); this.wake(); }
    // The end of a fight that was left already is no news
    else if (news.battle.status === "active") { this.follow(news.battle); this.onFight(news); }
  }
  /** Asks where the fight on the screen stands. */
  async refresh(): Promise<void> {
    const id = this.#following;
    if (!id) return;
    const battle = await api.battle(id);
    if (this.#following === id) this.#hear({ battle, events: [], from: -1 });
  }

  async #ask(wish: FindRival): Promise<void> {
    try {
      const { fight } = await api.search(wish);
      if (fight) this.#hear({ ...fight, from: 0 });
    } catch (e) {
      this.#set({ wish: null });
      throw e;
    }
  }
  /** Looks for a rival until there is one or the player stops. It goes on by itself after the connection was lost. */
  async search(wish: FindRival): Promise<void> {
    this.#set({ wish, since: Date.now() });
    if (this.now.connected) await this.#ask(wish);
  }
  stop(): void {
    this.#set({ wish: null });
    api.stopSearch().catch(() => {});
  }

  // ───────────── The chat ─────────────

  talk(talking: boolean): void { this.#set({ talking, ...(talking && { unread: 0 }) }); }
  #add(more: readonly ChatMessage[], unread: number): void {
    const fresh = more.filter((m) => !this.now.messages.some((x) => x.id === m.id));
    if (fresh.length) this.#set({ messages: [...this.now.messages, ...fresh].sort((a, b) => Number(a.id) - Number(b.id)).slice(-KEPT), unread: this.now.unread + (unread && fresh.length) });
  }
  #read({ messages, blocked }: ChatNews): void { this.#set({ messages, blocked }); }
  async say(words: string): Promise<void> { this.#add([await api.say(words)], 0); }
  async report(id: string): Promise<void> { await api.report(id); this.#set({ messages: this.now.messages.filter((m) => m.id !== id) }); }
  async block(id: string): Promise<void> { this.#read(await api.block(id)); }
  async unblock(name: string): Promise<void> { this.#read(await api.unblock(name)); }
}
export const line = new Line();
export const useLine = (): Now => useSyncExternalStore(line.subscribe, line.get);

/** Whether a request failed because nobody answered, and not because the server said no. */
export const unheard = (e: unknown): boolean => e instanceof RequestFailed && e.body === null;
