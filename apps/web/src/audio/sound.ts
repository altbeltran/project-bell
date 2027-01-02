import type { Element as Realm, StatusId } from "@bell/engine";
import { Instruments } from "./instruments.ts";
import { perform } from "./sounds.ts";
import type { Extra, SoundName } from "./sounds.ts";
import type { FoleyId } from "./foley.ts";
import { fetchVoice, hasActor, recorded } from "./actors.ts";
import { TAKES, another, prepare, takesOf } from "./tapes.ts";
import type { TapeId } from "./tapes.ts";
import { CRIES } from "./voice.ts";
import type { CryId, ThroatId } from "./voice.ts";

const STORAGE_KEY = "sound", VOICES_KEY = "voices";
const GOOD = new Set<StatusId>(["guard", "might", "evade", "riposte"]);

/** What every fight needs, whoever fights in it. */
const BLOWS: readonly FoleyId[] = ["swing", "punch", "cut", "clash", "vanish", "swingHard", "punchHard", "surge", "draw", "thud"];
/** Voices beside the blows: clear, but never louder than what they belong to. */
const LOUD = 0.42;
/** A person has loud and quiet moments within one shout. What is calculated has none, and sounds louder for it. */
const ACTOR = 1.45;
/** What somebody says when a player listens to their voice: first who they are, then how they fight. */
const INTRODUCTION: readonly CryId[] = ["scoff", "mighty", "roar", "cast"];
/** Creaking wood and dry wings are quieter than a shout, although they are just as large in numbers. */
const HARD_TO_HEAR: Partial<Record<ThroatId, number>> = { straw: 1.75, moth: 1.45, kiln: 1.4, hushed: 1.15 };

/** Plays the sounds, once the player has touched the page and as long as they want to hear them. */
class Sound {
  private context: AudioContext | null = null;
  private instruments: Instruments | null = null;
  private readonly last = new Map<SoundName, number>();
  private latest = -1;
  /** What each fighter is calling out right now. Everybody has only one mouth. */
  private readonly mouths = new Map<string, () => void>();
  private readonly watchers = new Set<() => void>();
  enabled = localStorage.getItem(STORAGE_KEY) !== "off";
  voices = localStorage.getItem(VOICES_KEY) !== "off";

  /** Browsers only allow sound after the player has touched the page. */
  unlock() {
    if (!this.enabled) return;
    if (!this.context) this.instruments = new Instruments((this.context = new AudioContext()));
    if (this.context.state !== "running") void this.context.resume();
  }

  /** There is more than one switch for the sound. All of them have to show the same. */
  readonly watch = (changed: () => void): (() => void) => { this.watchers.add(changed); return () => void this.watchers.delete(changed); };

  toggle(): boolean {
    this.enabled = !this.enabled; for (const changed of this.watchers) changed();
    localStorage.setItem(STORAGE_KEY, this.enabled ? "on" : "off");
    if (this.enabled) { this.unlock(); void this.context!.resume().then(() => this.play("press")); }
    else void this.context?.suspend();
    return this.enabled;
  }

  toggleVoices(): boolean {
    this.voices = !this.voices;
    localStorage.setItem(VOICES_KEY, this.voices ? "on" : "off");
    if (this.voices) this.introduce("clear");
    return this.voices;
  }

  /** A context that sleeps would play everything it was given at once when it wakes up. */
  private get awake() { return this.enabled && this.instruments !== null && this.context!.state === "running"; }

  play<N extends SoundName>(name: N, ...extra: Extra<N>) { this.from(0, name, ...extra); }

  /** The same, heard from one side of the stage: -1 is left, 1 is right. */
  from<N extends SoundName>(side: number, name: N, ...extra: Extra<N>) {
    if (!this.awake) return;
    // Three enemies hit by one blow are one sound, not three on top of each other
    const now = performance.now();
    if (now - (this.last.get(name) ?? -1000) < 30) return;
    this.last.set(name, now);
    this.latest = now;
    this.instruments!.side = side;
    perform(this.instruments!, name, ...extra);
    this.instruments!.side = 0;
  }

  /** Somebody calls out. `mouth` says who, so that a new cry cuts off the last one, as it would in life. */
  cry(who: ThroatId, what: CryId, { side = 0, delay = 0, gain = 1, mouth = "", take }: { side?: number; delay?: number; gain?: number; mouth?: string; take?: number } = {}) {
    const actor = recorded(who, what), takes = actor || takesOf(who, what);
    if (!this.voices || !this.awake || !takes) return;
    this.mouths.get(mouth)?.();
    const i = this.instruments!;
    i.side = side; i.level = 1;
    const n = Math.min(take ?? another(`${who}:${what}${actor && "@"}`, takes), takes - 1);
    this.mouths.set(mouth, i.once(actor ? `${who}:${what}@${n}` : `${who}:${what}/${n}`, gain * LOUD * (actor ? ACTOR : (HARD_TO_HEAR[who] ?? 1)), { delay, hall: who === "kiln" || who === "hushed" ? 0.45 : 0.14 }));
    i.side = 0;
  }

  /** The same, outside a fight, where it is worth waiting for the recording. */
  call(who: ThroatId, what: CryId) { void fetchVoice(who).then(() => this.cry(who, what)); }
  /** Somebody new says a few words, and something else each time. */
  private asked = 0;
  introduce(who: ThroatId) {
    const mine = ++this.asked, n = this.introduced.get(who) ?? 0;
    this.introduced.set(who, n + 1);
    void fetchVoice(who).then(() => { if (mine === this.asked) this.cry(who, INTRODUCTION[n % INTRODUCTION.length]!, { take: 9, gain: 1.1 }); });
  }
  private readonly introduced = new Map<ThroatId, number>();

  /** Fetches the voices a fight will need and calculates the rest: first one of each, then the others. */
  ready(throats: readonly ThroatId[], elements: readonly Realm[]) {
    if (!this.enabled) return;
    const foley: FoleyId[] = [...BLOWS, ...elements.flatMap((e): FoleyId[] => [e, `${e}Hard`])], voices = this.voices ? [...new Set(throats)] : [];
    const calls = (who: ThroatId, n: number) => CRIES.filter((cry) => n < takesOf(who, cry)).map((cry): TapeId => `${who}:${cry}/${n}`), round = [0, 1, 2, 3];
    prepare(round.flatMap((n) => [...(n < TAKES ? foley.map((id): TapeId => `${id}/${n}`) : []), ...voices.filter((who) => !hasActor(who)).flatMap((who) => calls(who, n))]));
    for (const who of voices) if (hasActor(who)) void fetchVoice(who).then((there) => { if (!there) prepare(round.flatMap((n) => calls(who, n))); });
  }

  /** Whatever is pressed makes a sound. Things with a sound of their own have already played it. */
  tap(e: MouseEvent) {
    if (e.target instanceof Element && e.target.closest("button,a,label,input,select") && this.latest < e.timeStamp) this.play("press");
  }

  /** Whatever has a voice needs no click as well. */
  press() { this.latest = performance.now(); }

  status(id: StatusId) { this.play(id === "guard" ? "guard" : GOOD.has(id) ? "boon" : "curse"); }
}

export const sound = new Sound();
