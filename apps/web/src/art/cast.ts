import { DEFAULT_APPEARANCE } from "@bell/content";
import type { Discipline, PersonId } from "@bell/content";
import { CREATURES, CREATURE_SIZE } from "./creatures.ts";
import type { CreatureId } from "./creatures.ts";
import { ELEMENT_COLOR } from "./palette.ts";
import { dataUrl, svg } from "./pen.ts";
import { LAYERS, drawPerson, portraitOf } from "./person.ts";
import type { PersonLook } from "./person.ts";

// Everyone who is not the player. Each has a build, a hairstyle, a posture and a tool of their own.

const who = (look: Partial<PersonLook>): PersonLook => ({ ...DEFAULT_APPEARANCE, headband: "none", accessory: "none", tool: "none", tier: 1, colors: ["#d2432f", "#e2a740"], ...look });

export const VILLAGERS: Record<PersonId, PersonLook> = {
  sae: who({ hair: "undercut", hairColor: "snow", skin: "copper", eyes: "azure", face: "fierce", outfit: "duellist", cloth: "slate", tool: "edge", tier: 2, traits: ["scar", "captain"], colors: ["#d2432f", "#e2a740"] }),
  doju: who({ frame: "broad", skin: "honey", eyes: "ash", face: "calm", hairColor: "ink", outfit: "sentinel", cloth: "sand", tool: "warden", traits: ["bald", "beard"], colors: ["#c98a3a", "#8c2f36"] }),
  homare: who({ skin: "porcelain", hair: "topknot", hairColor: "snow", eyes: "amber", face: "bright", outfit: "mystic", cloth: "plum", tool: "cane", traits: ["white-beard", "old", "robe"], colors: ["#e2a740", "#b9a0ff"] }),
};

export const HUMAN_FOES = {
  rei: who({ hair: "twin-tails", hairColor: "wine", skin: "porcelain", eyes: "violet", face: "bright", outfit: "duellist", cloth: "snow", headband: "cord", accessory: "earrings", tool: "edge", tier: 2, colors: [ELEMENT_COLOR.storm, ELEMENT_COLOR.thorn] }),
  bandit: who({ skin: "sand", eyes: "ash", face: "fierce", outfit: "pathfinder", cloth: "forest", tool: "dagger", traits: ["hood", "bandit-mask"], colors: ["#7a5a3c", "#5a4434"] }),
  smith: who({ frame: "broad", skin: "copper", face: "fierce", eyes: "amber", hair: "topknot", hairColor: "copper", outfit: "sentinel", cloth: "slate", tool: "hammer", traits: ["beard", "apron"], colors: ["#cdb595", "#8c4a2f"] }),
  acolyte: who({ outfit: "mystic", cloth: "slate", tool: "mute-bell", traits: ["mouthless", "hood", "robe"], colors: [ELEMENT_COLOR.storm, "#6a5a8a"] }),
} satisfies Record<string, PersonLook>;

/** People who only pass by. */
export const TOWNSFOLK = {
  porter: who({ frame: "broad", skin: "honey", hair: "cropped", hairColor: "chestnut", face: "calm", eyes: "ash", outfit: "pathfinder", cloth: "teal", headband: "cloth", colors: ["#e9d3a2", "#8c4a2f"] }),
  student: who({ skin: "sand", hair: "braid", hairColor: "copper", face: "bright", eyes: "jade", outfit: "mystic", cloth: "vermilion", accessory: "scarf", colors: ["#f7c95a", "#3a8492"] }),
} satisfies Record<string, PersonLook>;

const RIVAL = who({ hair: "bob", hairColor: "indigo", skin: "honey", eyes: "crimson", face: "calm", outfit: "sentinel", cloth: "plum", headband: "cloth", tier: 2 });

/** What stands on the stage: somebody with arms and legs, or something else. */
export type Body = { person: PersonLook } | { creature: CreatureId };

/** The part of a foe's id before the number says who it is. A rival may practise any discipline. */
export function foeBody(id: string, discipline: Discipline | null = null): Body {
  const kind = id.replace(/-\d+$/, "");
  if (kind in CREATURES) return { creature: kind as CreatureId };
  if (kind in HUMAN_FOES) return { person: HUMAN_FOES[kind as keyof typeof HUMAN_FOES] };
  return { person: { ...RIVAL, tool: discipline ?? "none" } };
}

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
/** A square portrait. */
export const faceOf = (body: Body): string => kept(JSON.stringify(body), () => {
  if ("person" in body) return portraitOf(body.person);
  const c = CREATURES[body.creature]();
  return svg(c.parts.map((p) => p.art).join(""), c.face);
});
/** Somebody from head to foot, in one piece. `size` is how tall the picture should be beside that of a person. */
export function figureOf(body: Body): { src: string; size: number } {
  const src = kept(`whole ${JSON.stringify(body)}`, () => {
    if ("creature" in body) return svg(CREATURES[body.creature]().parts.map((p) => p.art).join(""));
    const l = drawPerson(body.person);
    return svg(LAYERS.map((k) => l[k]).join(""));
  });
  return { src, size: "creature" in body ? CREATURE_SIZE[body.creature] : 1 };
}
/** Clothes without a tool in front of them, from the neck to the knees. */
export const outfitOf = (look: PersonLook): string => kept(`outfit ${JSON.stringify(look)}`, () => {
  const l = drawPerson({ ...look, tool: "none" });
  return svg(LAYERS.map((k) => l[k]).join(""), "106 196 290 290");
});
