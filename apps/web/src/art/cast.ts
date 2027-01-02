import { ARCHETYPES, DEFAULT_APPEARANCE, EVERYTHING, TEMPERS, dressAs } from "@bell/content";
import type { Discipline, Partner, PersonId } from "@bell/content";
import type { Element, FighterSetup } from "@bell/engine";
import { CREATURES, CREATURE_SIZE } from "./creatures.ts";
import type { CreatureId } from "./creatures.ts";
import type { ThroatId } from "../audio/voice.ts";
import { ELEMENT_COLOR } from "./palette.ts";
import { dataUrl, svg } from "./pen.ts";
import { LAYERS, drawPerson, portraitOf } from "./person.ts";
import type { Layer, PersonLook } from "./person.ts";

// Everyone who is not the player. Each has a build, a hairstyle, a posture and a tool of their own.

const who = (look: Partial<PersonLook>): PersonLook => ({ ...DEFAULT_APPEARANCE, hair: "windswept", hairColor: "ink", cloth: "indigo", headwear: "none", neck: "none", tool: "none", tier: 1, colors: ["#d2432f", "#e2a740"], ...look });

export const VILLAGERS: Record<PersonId, PersonLook> = {
  sae: who({ voice: "calm", hair: "undercut", hairColor: "snow", skin: "copper", eyes: "azure", ...TEMPERS.fierce, outfit: "duellist", cloth: "slate", tool: "edge", tier: 2, traits: ["scar", "captain"], colors: ["#d2432f", "#e2a740"] }),
  doju: who({ voice: "deep", frame: "broad", skin: "honey", eyes: "ash", ...TEMPERS.calm, hairColor: "ink", outfit: "sentinel", cloth: "sand", tool: "warden", traits: ["bald", "beard"], colors: ["#c98a3a", "#8c2f36"] }),
  homare: who({ voice: "rough", skin: "porcelain", hair: "topknot", hairColor: "snow", eyes: "amber", ...TEMPERS.bright, outfit: "mystic", cloth: "plum", tool: "cane", traits: ["white-beard", "old", "robe"], colors: ["#e2a740", "#b9a0ff"] }),
};

export const HUMAN_FOES = {
  rei: who({ voice: "bright", hair: "twin-tails", hairColor: "wine", skin: "porcelain", eyes: "violet", ...TEMPERS.bright, outfit: "duellist", cloth: "snow", headwear: "cord", ears: "bells", tool: "edge", tier: 2, colors: [ELEMENT_COLOR.storm, ELEMENT_COLOR.thorn] }),
  bandit: who({ voice: "rough", skin: "sand", eyes: "ash", ...TEMPERS.fierce, outfit: "pathfinder", cloth: "forest", tool: "dagger", traits: ["hood", "bandit-mask"], colors: ["#7a5a3c", "#5a4434"] }),
  smith: who({ frame: "broad", skin: "copper", ...TEMPERS.fierce, eyes: "amber", hair: "topknot", hairColor: "copper", outfit: "sentinel", cloth: "slate", tool: "hammer", traits: ["beard", "apron"], colors: ["#cdb595", "#8c4a2f"] }),
  acolyte: who({ outfit: "mystic", cloth: "slate", tool: "mute-bell", traits: ["mouthless", "hood", "robe"], colors: [ELEMENT_COLOR.storm, "#6a5a8a"] }),
} satisfies Record<string, PersonLook>;

/** People of the village who have no lines. */
export const TOWNSFOLK = {
  porter: who({ frame: "broad", skin: "honey", hair: "cropped", hairColor: "chestnut", ...TEMPERS.calm, eyes: "ash", outfit: "pathfinder", cloth: "teal", headwear: "cloth", colors: ["#e9d3a2", "#8c4a2f"] }),
  student: who({ skin: "sand", hair: "braid", hairColor: "copper", ...TEMPERS.bright, eyes: "jade", outfit: "mystic", cloth: "vermilion", neck: "scarf", colors: ["#f7c95a", "#3a8492"] }),
  potter: who({ frame: "broad", skin: "copper", hair: "topknot", hairColor: "ink", ...TEMPERS.calm, eyes: "amber", outfit: "sentinel", cloth: "slate", lower: "wide", traits: ["beard", "apron"], colors: ["#e9d3a2", "#c4492d"] }),
  trader: who({ skin: "honey", hair: "bob", hairColor: "wine", ...TEMPERS.bright, eyes: "violet", outfit: "mystic", cloth: "indigo", headwear: "hairpin", waist: "satchel", colors: ["#f08aa0", "#f7c95a"] }),
  guard: who({ skin: "sand", hair: "ponytail", hairColor: "indigo", ...TEMPERS.fierce, eyes: "azure", outfit: "sentinel", cloth: "snow", headwear: "cloth", shoes: "boots", colors: ["#d2432f", "#e2a740"] }),
  traveller: who({ skin: "porcelain", hair: "long", hairColor: "wheat", ...TEMPERS.calm, eyes: "jade", outfit: "pathfinder", cloth: "forest", headwear: "straw-hat", back: "scroll", colors: ["#e2a740", "#8c4a2f"] }),
  // Two pupils of the academy, who practise in the arena
  red: who({ skin: "honey", hair: "windswept", hairColor: "chestnut", ...TEMPERS.fierce, eyes: "crimson", outfit: "duellist", cloth: "vermilion", tool: "edge", colors: ["#f7c95a", "#d2432f"] }),
  blue: who({ skin: "sand", hair: "twin-tails", hairColor: "indigo", ...TEMPERS.bright, eyes: "azure", outfit: "duellist", cloth: "teal", tool: "short-sword", colors: ["#7fdcf2", "#e2a740"] }),
} satisfies Record<string, PersonLook>;

/** Who fills the places of a practice fight. Each can be told from the others by hair, build and clothes, whatever they fight with. */
const PARTNER_LOOKS: Record<Partner, Partial<PersonLook>> = {
  Aoi: { voice: "bright", skin: "porcelain", hair: "ponytail", hairColor: "indigo", eyes: "azure", ...TEMPERS.bright, outfit: "duellist", cloth: "snow", neck: "streamer" },
  Benji: { voice: "rough", frame: "broad", skin: "honey", hair: "cropped", hairColor: "chestnut", eyes: "jade", ...TEMPERS.bright, marks: "plaster", outfit: "pathfinder", cloth: "forest", waist: "pouches" },
  Daigo: { voice: "deep", frame: "broad", skin: "umber", hair: "topknot", hairColor: "ink", eyes: "amber", ...TEMPERS.fierce, outfit: "sentinel", cloth: "slate", shoes: "boots" },
  Emi: { voice: "bright", skin: "sand", hair: "bob", hairColor: "copper", eyes: "jade", ...TEMPERS.bright, marks: "freckles", outfit: "mystic", cloth: "vermilion", waist: "satchel" },
  Fuyu: { voice: "soft", skin: "porcelain", hair: "long", hairColor: "snow", eyes: "violet", ...TEMPERS.calm, outfit: "mystic", cloth: "teal", neck: "beads", headwear: "hairpin" },
  Genta: { voice: "rough", frame: "broad", skin: "copper", hair: "mane", hairColor: "wine", eyes: "amber", ...TEMPERS.fierce, marks: "paint", outfit: "drifter", cloth: "sand", waist: "rope" },
  Hisa: { voice: "calm", skin: "copper", hair: "braid", hairColor: "wheat", eyes: "violet", ...TEMPERS.calm, outfit: "duellist", cloth: "plum", headwear: "cord", ears: "tassels" },
  Isamu: { voice: "clear", skin: "honey", hair: "windswept", hairColor: "ink", eyes: "azure", ...TEMPERS.fierce, outfit: "pathfinder", cloth: "indigo", headwear: "cloth", arms: "gloves" },
  Kaede: { voice: "clear", skin: "sand", hair: "twin-tails", hairColor: "moss", eyes: "amber", ...TEMPERS.fierce, outfit: "drifter", cloth: "forest", neck: "scarf", legs: "knees" },
  Mako: { voice: "calm", skin: "ebony", hair: "undercut", hairColor: "indigo", eyes: "jade", ...TEMPERS.calm, outfit: "duellist", cloth: "teal", lower: "wide", ears: "bells" },
  Nagi: { voice: "soft", skin: "sand", hair: "layered", hairColor: "wheat", eyes: "ash", ...TEMPERS.calm, outfit: "mystic", cloth: "slate", headwear: "straw-hat" },
  Suzu: { voice: "bright", skin: "honey", hair: "bell-tails", hairColor: "ink", eyes: "violet", ...TEMPERS.bright, outfit: "lantern-night", cloth: "rose", headwear: "crest" },
  Toma: { voice: "clear", skin: "ebony", hair: "tousled", hairColor: "chestnut", eyes: "amber", ...TEMPERS.bright, outfit: "nightwatch", cloth: "ink", neck: "scarf" },
  Yori: { voice: "deep", frame: "broad", skin: "porcelain", hair: "layered", hairColor: "copper", eyes: "jade", ...TEMPERS.fierce, marks: "scar", outfit: "sentinel", cloth: "plum", mask: "eye-patch" },
};
export const partnerLook = (name: Partner, discipline: Discipline, elements: readonly Element[]): PersonLook =>
  who({ ...PARTNER_LOOKS[name], tool: discipline, tier: 2, colors: [ELEMENT_COLOR[elements[0]!], ELEMENT_COLOR[elements[1] ?? elements[0]!]] });

const RIVAL = who({ hair: "bob", hairColor: "indigo", skin: "honey", eyes: "crimson", ...TEMPERS.calm, outfit: "sentinel", cloth: "plum", headwear: "cloth", tier: 2 });

/** What stands on the stage: somebody with arms and legs, or something else. */
export type Body = { person: PersonLook } | { creature: CreatureId };

/** Whose voice it is. Beasts have throats of their own, and somebody without a mouth can only hum. */
const BEASTS: Record<CreatureId, ThroatId> = { hound: "hound", moth: "moth", sentinel: "straw", "kiln-mother": "kiln" };
export const throatOf = (body: Body): ThroatId => ("creature" in body ? BEASTS[body.creature] : body.person.traits?.includes("mouthless") ? "hushed" : body.person.tool === "hammer" ? "smith" : body.person.voice);
/** Rivals differ in their voices as well. */
const RIVAL_VOICE: Record<Element, PersonLook["voice"]> = { ember: "rough", tide: "soft", storm: "bright", stone: "deep", thorn: "calm" };

/** A rival dresses like their element, and always holds the weapon they fight with. */
function rivalOf(discipline: Discipline | null, elements: readonly Element[]): PersonLook {
  const kind = ARCHETYPES.find((a) => a.element === elements[0]), tool = discipline ?? "none";
  if (!kind) return { ...RIVAL, tool };
  return { ...RIVAL, ...dressAs(kind, RIVAL, EVERYTHING).look, weapon: "own", voice: RIVAL_VOICE[elements[0]!], tool, colors: [ELEMENT_COLOR[elements[0]!], ELEMENT_COLOR[elements[1] ?? elements[0]!]] };
}
/** The part of a foe's id before the number says who it is. A rival may practise any discipline and element. */
export function foeBody(id: string, discipline: Discipline | null = null, elements: readonly Element[] = []): Body {
  const kind = id.replace(/-\d+$/, "");
  if (kind in CREATURES) return { creature: kind as CreatureId };
  if (kind in HUMAN_FOES) return { person: HUMAN_FOES[kind as keyof typeof HUMAN_FOES] };
  return { person: rivalOf(discipline, elements) };
}
/** Whoever is not the player: a partner is known by name, and everybody else by what they are. */
export const bodyOf = (f: FighterSetup, discipline: Discipline | null): Body =>
  discipline && f.controller === "ai" && /^[ab]\d$/.test(f.id) && f.name in PARTNER_LOOKS ? { person: partnerLook(f.name as Partner, discipline, f.elements) } : foeBody(f.id, discipline, f.elements);

const pictures = new Map<string, string>();
/** Kept after the first time, because lists show the same faces again and again. */
function kept(key: string, draw: () => string): string {
  const known = pictures.get(key);
  if (known) return known;
  const url = dataUrl(draw());
  // Choosing a hairstyle draws many faces that are never needed again
  if (pictures.size > 300) pictures.clear();
  pictures.set(key, url);
  return url;
}
/** A square portrait, or only the face when it is shown small. */
export const faceOf = (body: Body, near = false): string => kept((near ? "near " : "") + JSON.stringify(body), () => {
  if ("person" in body) return portraitOf(body.person, near);
  const c = CREATURES[body.creature]();
  return svg(c.still, c.face);
});
/** Somebody from head to foot, in one piece. `size` is how tall the picture should be beside that of a person. */
export function figureOf(body: Body): { src: string; size: number } {
  const src = kept(`whole ${JSON.stringify(body)}`, () => {
    if ("creature" in body) return svg(CREATURES[body.creature]().still);
    const l = drawPerson(body.person);
    return svg(LAYERS.map((k) => l[k]).join(""));
  });
  return { src, size: "creature" in body ? CREATURE_SIZE[body.creature] : 1 };
}
/** Any part of somebody, such as one shoulder. The view is a square on the drawing grid; only layers that reach into it are needed. */
export const detailOf = (look: PersonLook, view: string, layers: readonly Layer[] = LAYERS): string => kept(`${view} ${JSON.stringify(look)}`, () => {
  const l = drawPerson(look, 0);
  return svg(layers.map((k) => l[k]).join(""), view);
});
