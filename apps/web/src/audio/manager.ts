import type { Element as Realm } from "@bell/engine";
import { RANK } from "./cues.ts";
import type { ReactionId } from "./cues.ts";
import { GREAT_LINE, VoiceDesk } from "./desk.ts";
import type { FoleyId } from "./foley.ts";
import { Instruments } from "./instruments.ts";
import type { Playing } from "./instruments.ts";
import { MOMENTS, jutsuSound, levelOf } from "./jutsu-sounds.ts";
import type { Moment } from "./jutsu-sounds.ts";
import { Score, keepPlaces, readPlaces } from "./music.ts";
import type { Mood } from "./music.ts";
import { VOLUMES, keepPreferences, loudnessOf, readPreferences } from "./preferences.ts";
import type { AudioPreferences, Volume } from "./preferences.ts";
import { recordedFor } from "./recorded.ts";
import { perform } from "./sounds.ts";
import type { Extra, SoundName } from "./sounds.ts";
import { RecordingStore, clipsIn, packHolding, packOf } from "./store.ts";
import { RATE, TAKES, another, prepare, takesOf } from "./tapes.ts";
import type { TapeId } from "./tapes.ts";
import { CRIES } from "./voice.ts";
import type { CryId, ThroatId } from "./voice.ts";

/** What every fight needs, whoever fights in it. */
const BLOWS: readonly FoleyId[] = ["swing", "punch", "cut", "clash", "vanish", "swingHard", "punchHard", "surge", "draw", "thud"];
/** Voices beside the blows: clear, but never louder than what they belong to. */
const LOUD = 0.42;
/** A person has loud and quiet moments within one shout. What is calculated has none, and sounds louder for it. */
const ACTOR = 1.45;
const RECORDED = 0.72;
/** What somebody says when a player listens to their voice: first who they are, then how they fight. */
const INTRODUCTION: readonly CryId[] = ["scoff", "mighty", "roar", "cast"];
/** Creaking wood and dry wings are quieter than a shout, although they are just as large in numbers. */
const HARD_TO_HEAR: Partial<Record<ThroatId, number>> = { straw: 1.75, moth: 1.45, kiln: 1.4, hushed: 1.15 };
/** A phone can only add up so much at once. Small things are left out first, and nobody misses them in that noise. */
const CROWDED = { small: 64, all: 110 } as const, SMALL: ReadonlySet<SoundName> = new Set(["step", "swing", "miss", "combo", "ring", "heat", "sign"]);

const PATIENCE = 0.8;

/** Who takes part in a fight, and what they can do. */
export interface Performer { readonly throat: ThroatId; readonly actions: readonly { readonly id: string; readonly element: Realm | null }[] }
interface Spoken { readonly mouth: string; readonly side: number; readonly delay?: number; readonly gain?: number }
/** Milliseconds between two looks at whether the sound is still there. */
const WATCH = 2000;
interface Parts { readonly shelf?: Pick<Storage, "getItem" | "setItem">; readonly context?: () => AudioContext; readonly store?: RecordingStore }

/** The recordings of one cry: the wordless ones first, the one with words last. */
export const takesRecorded = (who: ThroatId, cry: CryId): readonly string[] => clipsIn(`voice/${who}`).filter((c) => c.slice(0, c.lastIndexOf("-")) === cry).sort((a, b) => Number(a.endsWith("-line")) - Number(b.endsWith("-line")) || (a < b ? -1 : 1));

/**
 * Everything that is heard goes through here. It knows nothing about the rules: it is told what has happened, decides
 * whether there is room for it, and plays a recording if there is one and a calculated sound if not. Nothing in here ever
 * waits for a file, throws because one is missing, or asks another server for anything.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  private instruments: Instruments | null = null;
  private score: Score | null = null;
  private mood: Mood | null = null;
  private guard: ReturnType<typeof setInterval> | null = null;
  /** Whether the browser has allowed any sound yet. */
  private allowed = false;
  private readonly shelf: Pick<Storage, "getItem" | "setItem">;
  private readonly makeContext: () => AudioContext;
  private readonly store: RecordingStore;
  private readonly desk = new VoiceDesk();
  /** What each fighter is calling out right now. */
  private readonly mouths = new Map<string, Playing>();
  /** How often somebody has used a jutsu in this fight. */
  private readonly called = new Map<string, number>();
  private readonly last = new Map<string, number>();
  private latest = -1;
  private cast: readonly Performer[] | null = null;
  private readonly watchers = new Set<() => void>();
  preferences: AudioPreferences;
  /** Silent for now, without forgetting what the player has chosen. For the pages that developers use. */
  paused = false;

  constructor({ shelf = localStorage, context = () => new AudioContext(), store = new RecordingStore() }: Parts = {}) {
    this.shelf = shelf; this.makeContext = context; this.store = store;
    this.preferences = readPreferences(shelf);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", this.sleepOrWake);
    if (typeof window !== "undefined") window.addEventListener("pagehide", this.remember);
  }

  // ───────────── What the player wants to hear ─────────────

  get enabled() { return this.preferences.on; }
  get voices() { return this.preferences.voices; }
  /** There is more than one switch for the sound. All of them have to show the same. */
  readonly watch = (changed: () => void): (() => void) => { this.watchers.add(changed); return () => void this.watchers.delete(changed); };
  readonly look = (): AudioPreferences => this.preferences;

  change(wish: Partial<Omit<AudioPreferences, "volume">> & { readonly volume?: Partial<AudioPreferences["volume"]> }) {
    const before = this.preferences;
    this.preferences = { ...before, ...wish, volume: { ...before.volume, ...wish.volume } };
    keepPreferences(this.shelf, this.preferences);
    this.mix();
    if (!this.preferences.on) void this.context?.suspend();
    else if (!before.on) { this.unlock(); void this.context?.resume().then(() => this.play("press"), () => {}); }
    if (!this.preferences.voices) this.silence();
    // Somebody who switches the sound on during a fight should not have to wait for the next one
    if (this.cast && ((!before.on && this.preferences.on) || (!before.voices && this.preferences.voices))) this.ready(this.cast);
    for (const changed of this.watchers) changed();
  }
  toggle(): boolean { this.change({ on: !this.enabled }); return this.enabled; }

  private mix() {
    const { volume, on } = this.preferences;
    for (const v of VOLUMES) this.instruments?.volume(v, loudnessOf(volume[v]));
    // Nobody should pay with their battery for music that they have turned down to nothing
    this.score?.play(on && volume.music > 0 && volume.master > 0 ? this.mood : null);
  }
  /** Lets the player hear what they are changing. */
  sample(which: Volume) { if (which === "voice") this.introduce("clear"); else if (which !== "music") this.play("hit", "blade", null, false, false); }

  // ───────────── The browser ─────────────

  /** Most browsers only allow sound after the player has touched the page. The app on a phone allows it at once, so it is worth asking. Phones may take it away again, for a call for example. */
  unlock() {
    if (!this.enabled) return;
    if (!this.context) {
      try { this.instruments = new Instruments((this.context = this.makeContext())); } catch { this.context = null; return; }
      this.score = new Score(this.instruments, undefined, undefined, readPlaces(this.shelf));
      this.guard = setInterval(this.watchOver, WATCH);
      this.mix();
    }
    this.rouse();
  }
  /** A browser that does not want to says so by refusing, and then the next touch asks again. */
  private rouse() { if (this.context && this.context.state !== "running") void this.context.resume().catch(() => {}); }
  /** Brings the sound back by itself after a call or an alarm, and notes where the music is. */
  private readonly watchOver = () => {
    if (!this.context || !this.enabled || (typeof document !== "undefined" && document.hidden)) return;
    if (this.context.state === "running") { this.allowed = true; this.remember(); } else if (this.allowed) this.rouse();
  };
  /** A phone may throw the page away without a word, and load it again. */
  private readonly remember = () => { if (this.score && this.allowed) keepPlaces(this.shelf, this.score.places()); };
  /** Nobody wants to hear a game that lies in their pocket. */
  private readonly sleepOrWake = () => { if (!this.context || !this.enabled) return; if (document.hidden) { this.remember(); void this.context.suspend(); } else this.rouse(); };
  /** A context that sleeps would play everything it was given at once when it wakes up. */
  private get awake() { return this.enabled && !this.paused && this.instruments !== null && this.context!.state === "running"; }

  /** Lets go of everything. */
  dispose() {
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", this.sleepOrWake);
    if (typeof window !== "undefined") window.removeEventListener("pagehide", this.remember);
    if (this.guard !== null) clearInterval(this.guard); this.guard = null; this.allowed = false;
    this.leave(); this.score?.stop(); this.store.keepOnly(new Set()); this.watchers.clear();
    void this.context?.close();
    this.context = this.instruments = this.score = null;
  }

  // ───────────── Sounds ─────────────

  /** Outside a fight, or in the middle of it. */
  play<N extends SoundName>(name: N, ...extra: Extra<N>) { this.from(0, name, ...extra); }
  /** In a fight, heard from one side of the stage: -1 is left, 1 is right. */
  fight<N extends SoundName>(side: number, name: N, ...extra: Extra<N>) { if (this.preferences.effects) this.from(side, name, ...extra); }

  private from<N extends SoundName>(side: number, name: N, ...extra: Extra<N>) {
    if (!this.room(name === "condition" ? `${name} ${String(extra[0])}` : name, SMALL.has(name))) return;
    const i = this.instruments!, clips = recordedFor(name, extra).map((c) => this.recording(c));
    // Somebody is still talking when the last blow of a great jutsu lands. The blow wins
    if (name === "finalToll") i.duck("sfx", 1, 0);
    // The end of a fight has a melody of its own. The music goes on below it
    if (name === "won" || name === "lost") i.duck("music", 0.22, this.context!.currentTime + 2.6);
    i.side = side;
    if (clips.length && clips.every((c) => c !== undefined)) { i.level = 1; for (const c of clips) i.clip(c, RECORDED); } else perform(i, name, ...extra);
    i.side = 0;
  }

  /** What one jutsu sounds like at one moment. Says whether it has a sound of its own for it, heard or not. */
  moment(side: number, id: string, moment: Moment, element: Realm | null): boolean {
    const recipe = jutsuSound(id, moment); if (!recipe) return false;
    if (!this.preferences.effects || !this.room(`${id} ${moment}`, moment === "finish")) return true;
    const i = this.instruments!, clip = this.recording(`${id}-${moment}`);
    i.side = side;
    if (clip) { i.level = 1; i.clip(clip, RECORDED); } else { i.level = levelOf(id, moment); recipe(i, element); }
    i.side = 0;
    return true;
  }
  private recording(clip: string) { const pack = packHolding(clip); return pack && this.store.get(pack, clip); }

  /** Three enemies hit by one blow are one sound, not three on top of each other. */
  private room(key: string, small: boolean): boolean {
    if (!this.awake || this.instruments!.busy.sfx > (small ? CROWDED.small : CROWDED.all)) return false;
    const now = performance.now();
    if (now - (this.last.get(key) ?? -1000) < 30) return false;
    this.last.set(key, now); this.latest = now;
    return true;
  }

  /** Whatever is pressed makes a sound. Things with a sound of their own have already played it. */
  tap(e: MouseEvent) { if (e.target instanceof Element && e.target.closest("button,a,label,input,select") && this.latest < e.timeStamp) this.play("press"); }
  /** Whatever has a voice needs no click as well. */
  press() { this.latest = performance.now(); }

  // ───────────── Voices ─────────────

  /** Asks whether there is room for a voice, and makes it. */
  private speak({ mouth, side, delay = 0 }: Spoken, rank: number, words: boolean, seconds: number, make: (i: Instruments) => Playing): boolean {
    const i = this.instruments!, from = this.context!.currentTime + delay, { heard, silence } = this.desk.ask({ mouth, rank, words, from, to: from + seconds });
    if (!heard) return false;
    for (const m of silence) { this.mouths.get(m)?.stop(); this.mouths.delete(m); }
    Object.assign(i, { channel: "voice", side, level: 1 });
    this.mouths.set(mouth, make(i));
    Object.assign(i, { channel: "sfx", side: 0 });
    if (words) i.duck("music", 0.5, from + seconds);
    // Whoever calls a great jutsu is heard over everything else
    if (words && rank >= GREAT_LINE) i.duck("sfx", 0.62, from + seconds);
    return true;
  }

  /** Somebody calls out. Without a recording the voice is calculated. */
  cry(who: ThroatId, what: CryId, { side = 0, delay = 0, gain = 1, mouth = "", take }: Partial<Spoken> & { take?: number } = {}): boolean {
    if (!this.voices || !this.awake) return false;
    const pack = `voice/${who}`, all = takesRecorded(who, what).filter((c) => this.store.has(pack, c)), many = all.length || takesOf(who, what);
    if (!many) return false;
    const n = Math.min(take ?? another(`${who}:${what}${all.length ? "@" : ""}`, many), many - 1), clip = all[n], hall = who === "kiln" || who === "hushed" ? 0.45 : 0.14, loud = gain * LOUD * (clip ? ACTOR : (HARD_TO_HEAR[who] ?? 1));
    const buffer = clip && this.store.get(pack, clip);
    return this.speak({ mouth, side, delay }, RANK[what], clip?.endsWith("-line") ?? false, buffer ? buffer.length / RATE : 0.6, (i) => (buffer ? i.clip(buffer, loud, { delay, hall }) : i.once(`${who}:${what}/${n}`, loud, { delay, hall })));
  }

  private say(who: ThroatId, clip: string, rank: number, at: Spoken): boolean {
    const pack = `voice/${who}-jutsu`, buffer = this.store.get(pack, clip);
    if (!this.voices || !this.awake || !buffer) return false;
    return this.speak(at, rank, true, buffer.length / RATE, (i) => i.clip(buffer, (at.gain ?? 1) * LOUD * ACTOR, { delay: at.delay ?? 0, hall: who === "kiln" ? 0.45 : rank >= GREAT_LINE ? 0.3 : 0.16 }));
  }
  /** Calls the line that belongs to a jutsu. The second time it is only a shout, or a long fight would be a broken record. Says whether it was heard. */
  call(who: ThroatId, jutsu: string, weight: "jutsu" | "great" | "ultimate", at: Spoken): boolean {
    const key = `${at.mouth} ${jutsu}`, before = this.called.get(key) ?? 0;
    this.called.set(key, before + 1);
    return (before % 2 === 0 || weight === "ultimate") && this.say(who, jutsu, RANK[weight], at);
  }
  /** A remark on something that has just turned out well. It waits for the end of a sentence, but not until everybody has forgotten what it was about. */
  react(who: ThroatId, reaction: ReactionId, at: Spoken): boolean {
    if (!this.context) return false;
    const now = this.context.currentTime, wish = now + (at.delay ?? 0), from = this.desk.gap(at.mouth, wish);
    return from - wish < PATIENCE && this.say(who, `${reaction}-line`, RANK.reaction, { ...at, delay: from - now });
  }
  /** Whether somebody is still in the middle of a sentence or a shout. */
  speaking(mouth: string): boolean { const p = this.mouths.get(mouth); return p !== undefined && this.context !== null && p.ends > this.context.currentTime + 0.08; }
  private silence() { for (const p of this.mouths.values()) p.stop(); this.mouths.clear(); this.desk.clear(); }

  /** Outside a fight, where it is worth waiting for the recording. */
  greet(who: ThroatId, what: CryId) { void this.store.load(`voice/${who}`).then(() => this.cry(who, what)); }
  /** Somebody new says a few words, and something else each time. */
  introduce(who: ThroatId) {
    const mine = ++this.asked, n = this.introduced.get(who) ?? 0;
    this.introduced.set(who, n + 1);
    void this.store.load(`voice/${who}`).then(() => { if (mine !== this.asked) return; this.silence(); this.cry(who, INTRODUCTION[n % INTRODUCTION.length]!, { take: 9, gain: 1.1 }); });
  }
  private asked = 0;
  private readonly introduced = new Map<ThroatId, number>();

  // ───────────── A fight ─────────────

  /** Fetches the recordings a fight will need, calculates the rest beside the page, and lets go of what belonged to the last fight. */
  ready(cast: readonly Performer[]) {
    this.cast = cast;
    if (!this.enabled || this.paused) return;
    const throats = this.voices ? [...new Set(cast.map((p) => p.throat))] : [], packs = new Map<string, string[] | undefined>();
    // First what everybody shouts all the time, then the lines, then the effects
    for (const who of throats) packs.set(`voice/${who}`, undefined);
    for (const who of throats) packs.set(`voice/${who}-jutsu`, [...new Set(cast.filter((p) => p.throat === who).flatMap((p) => p.actions.map((a) => a.id)))].concat(clipsIn(`voice/${who}-jutsu`).filter((c) => c.endsWith("-line"))));
    packs.set("sfx/common", undefined);
    for (const { id } of cast.flatMap((p) => p.actions)) for (const m of MOMENTS) { const clip = `${id}-${m}`, pack = packHolding(clip); if (pack) packs.set(pack, [...(packs.get(pack) ?? []), clip]); }
    this.store.keepOnly(new Set(packs.keys()));
    const loading = new Map([...packs].filter(([p]) => packOf(p)).map(([p, wanted]) => [p, this.store.load(p, wanted)] as const));
    const elements = new Set(cast.flatMap((p) => p.actions.flatMap((a) => a.element ?? []))), foley: FoleyId[] = [...BLOWS, ...[...elements].flatMap((e): FoleyId[] => [e, `${e}Hard`])], round = [0, 1, 2, 3];
    const calls = (who: ThroatId, n: number) => CRIES.filter((cry) => n < takesOf(who, cry)).map((cry): TapeId => `${who}:${cry}/${n}`), alone = throats.filter((who) => !packOf(`voice/${who}`));
    prepare(round.flatMap((n) => [...(n < TAKES ? foley.map((id): TapeId => `${id}/${n}`) : []), ...alone.flatMap((who) => calls(who, n))]));
    for (const who of throats) void loading.get(`voice/${who}`)?.then((there) => { if (!there && this.cast === cast) prepare(round.flatMap((n) => calls(who, n))); });
  }
  /** The fight is over, and with it everything that somebody was about to say. */
  leave() { this.silence(); this.hush(false); this.cast = null; this.called.clear(); this.last.clear(); }

  /** Holds the music back while something great is about to happen. */
  hush(on: boolean) { this.instruments?.muffle(on); }
  /** What is played in the background. Nothing if nobody should be disturbed. */
  setMood(mood: Mood | null) { this.mood = mood; this.mix(); }
}
