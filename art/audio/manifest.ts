// The audio manifest: every recording the game would like to have, with the id under which it is kept for good.
// Assembled from the identities, the screenplay and the wishes for sound effects. Nothing here is part of the page
// that players load, and nothing here knows the key.
import { existsSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import type { Element } from "@bell/engine";
import { EVERY_ACTION } from "./actions.ts";
import { EVENT_EFFECTS, JUTSU_EFFECTS, RESONANCE_EFFECTS } from "./effects.ts";
import { IDENTITIES, MODEL } from "./identities.ts";
import type { IdentityId, VoiceIdentity } from "./identities.ts";
import { CRIES, JUTSU_LINES, KILN, LINES, REACTIONS } from "./lines.ts";

export const TAKES = join(import.meta.dirname, "takes"), LOG = join(import.meta.dirname, "generated.json");

export interface AudioAsset {
  /** Never changes: `voice/<who>/<what>` or `sfx/<jutsu or event>-<when>`. It is also the name of the file. */
  readonly id: string;
  readonly kind: "voice" | "sfx";
  /** Where the raw recording is kept, and the file that the game loads it from. */
  readonly take: string;
  readonly pack: string;
  readonly category: "cry" | "line" | "reaction" | "jutsu" | "weapon" | "event" | "resonance";
  readonly character?: IdentityId;
  readonly voiceId?: string;
  readonly jutsu?: string;
  readonly element?: Element;
  /** When it is heard. */
  readonly event: string;
  /** What is spoken, or what it should sound like. */
  readonly text: string;
  readonly seconds?: number;
  /** What is asked for first when credits are short. */
  readonly rank: number;
}

const ELEMENT = new Map<string, Element>(EVERY_ACTION.flatMap((a) => (a.element ? [[a.id, a.element] as const] : [])));
/** Arts of a discipline take the element of whoever uses them, so their recordings belong to none. */
const elementOf = (id: string) => { const all = new Set(EVERY_ACTION.filter((a) => a.id === id).map((a) => a.element)); return all.size === 1 ? ELEMENT.get(id) : undefined; };

function voices(): AudioAsset[] {
  const make = (who: IdentityId, what: string, pack: string, text: string, more: Pick<AudioAsset, "category" | "event" | "rank"> & Partial<AudioAsset>): AudioAsset =>
    ({ id: `voice/${who}/${what}`, kind: "voice", take: `voice/${who}/${what}.mp3`, pack, character: who, voiceId: IDENTITIES[who].voiceId, text, ...more });
  return (Object.keys(IDENTITIES) as IdentityId[]).flatMap((who) => {
    const { directions: say }: VoiceIdentity = IDENTITIES[who], cries: Partial<Record<string, readonly string[]>> = who === "kiln" ? KILN : CRIES, core = `voice/${who}`, called = `voice/${who}-jutsu`;
    return [
      ...Object.entries(cries).flatMap(([cry, texts]) => texts!.map((text, n) => make(who, `${cry}-${n}`, core, text, { category: "cry", event: cry, rank: 0 }))),
      ...Object.entries(LINES[who]).map(([cry, text]) => make(who, `${cry}-line`, core, text, { category: "line", event: cry, rank: 0 })),
      ...Object.entries(REACTIONS).flatMap(([event, by]) => (by[who] ? [make(who, `${event}-line`, called, `${say.react} ${by[who]}`, { category: "reaction", event, rank: 2 })] : [])),
      ...Object.entries(JUTSU_LINES).flatMap(([jutsu, { mood, by }]) => { const text = (by as Partial<Record<IdentityId, string>>)[who], element = elementOf(jutsu); return text ? [make(who, jutsu, called, `${say[mood]} ${text}`, { category: "jutsu", event: "action", jutsu, ...(element && { element }), rank: 1 })] : []; }),
    ];
  });
}

const HEARD: Record<string, string> = { attack: "action", impact: "hit" };
function effects(): AudioAsset[] {
  const make = (name: string, pack: string, [text, seconds]: readonly [string, number], more: Pick<AudioAsset, "category" | "event" | "rank"> & Partial<AudioAsset>): AudioAsset =>
    ({ id: `sfx/${name}`, kind: "sfx", take: `sfx/${name}.mp3`, pack, text, seconds, ...more });
  return [
    ...Object.entries(EVENT_EFFECTS).map(([event, wish]) => make(event, "sfx/common", wish, { category: /^(swing|hit)-/.test(event) ? "weapon" : "event", event, rank: 3 })),
    ...Object.entries(RESONANCE_EFFECTS).map(([event, wish]) => make(`resonance-${event}`, "sfx/common", wish, { category: "resonance", event: "resonance", rank: 3 })),
    ...Object.entries(JUTSU_EFFECTS).flatMap(([jutsu, moments]) => Object.entries(moments as Record<string, readonly [string, number]>).map(([when, wish]) => {
      const element = elementOf(jutsu), own = jutsu in JUTSU_LINES && !["dirty-cut", "smoke-pellet", "raise-the-hammer", "anvil-drop", "slag-plate", "raking-coals", "glaze", "draw-breath", "open-the-kiln"].includes(jutsu);
      return make(`${jutsu}-${when}`, own ? (element ? `sfx/${element}` : "sfx/arts") : "sfx/foes", wish, { category: "jutsu", event: HEARD[when]!, jutsu, ...(element && { element }), rank: own ? 4 : 5 });
    })),
  ];
}

/** Everything, in the order in which it is asked for. */
export const MANIFEST: readonly AudioAsset[] = [...voices(), ...effects()].sort((a, b) => a.rank - b.rank);

/** What is sent to ElevenLabs. Two assets with the same fingerprint would sound the same. */
export function requestOf(a: AudioAsset): { path: string; body: Record<string, unknown> } {
  if (a.kind === "sfx") return { path: "/v1/sound-generation", body: { text: `${a.text}, no music, no voice`, duration_seconds: a.seconds, prompt_influence: 0.5 } };
  const { settings, language } = IDENTITIES[a.character!];
  return { path: `/v1/text-to-speech/${a.voiceId}`, body: { text: a.text, model_id: MODEL, voice_settings: settings, seed: 7, ...(language !== "en" && { language_code: language }) } };
}
export const fingerprint = (a: AudioAsset): string => createHash("sha256").update(JSON.stringify(requestOf(a))).digest("hex").slice(0, 12);

/** Credits, by the rates ElevenLabs publishes: one for each character of speech, 40 for each second of an effect. */
export const priceOf = (a: AudioAsset): number => (a.kind === "voice" ? a.text.length : Math.ceil(a.seconds! * 40));

export interface Entry { readonly status: "generated" | "failed"; readonly fingerprint?: string; readonly credits?: number; readonly tries?: number; readonly error?: string }
export type Log = Record<string, Entry>;
export const readLog = (): Log => (existsSync(LOG) ? (JSON.parse(readFileSync(LOG, "utf8")) as Log) : {});

const there = (path: string) => existsSync(path) && statSync(path).size > 400;
export type Status = "generated" | "outdated" | "failed" | "missing";
/** Whether a recording is there, and whether it still says what the screenplay says. */
export function statusOf(a: AudioAsset, log: Log = readLog()): Status {
  const entry = log[a.id];
  if (!there(join(TAKES, a.take))) return entry?.status === "failed" ? "failed" : "missing";
  return entry?.fingerprint && entry.fingerprint !== fingerprint(a) ? "outdated" : "generated";
}

/** What is wrong with the manifest itself, whatever has been recorded so far. */
export function problems(): string[] {
  const found: string[] = [], ids = new Set<string>(), actions = new Set(EVERY_ACTION.map((a) => a.id));
  for (const a of MANIFEST) {
    if (ids.has(a.id)) found.push(`${a.id} is there twice`);
    ids.add(a.id);
    if (!/^(voice\/[a-z]+|sfx)\/[a-z0-9-]+$/.test(a.id)) found.push(`${a.id} would make a strange file name`);
    if (a.jutsu && !actions.has(a.jutsu)) found.push(`${a.id} belongs to ${a.jutsu}, which no fighter can do`);
    if (a.kind === "voice" && a.text.replace(/\[.*?\]/g, "").trim().length > 34) found.push(`${a.id} takes too long to say`);
    if (a.kind === "sfx" && (a.seconds! < 0.5 || a.seconds! > 5)) found.push(`${a.id} has to last between 0.5 and 5 seconds`);
  }
  return found;
}
