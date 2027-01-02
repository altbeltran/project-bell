/** Saved with every fight, so old fights can be explained after the numbers change. */
export const CONTENT_VERSION = "4";

export * from "./appearance.ts";
export * from "./archetypes.ts";
export * from "./character.ts";
export * from "./describe.ts";
export * from "./encounters.ts";
export * from "./formats.ts";
export * from "./items.ts";
export { DISCIPLINES, SECOND_ELEMENT_LEVEL, actionsFor, isArt, jutsuPath, knownActions } from "./jutsu.ts";
export type { Discipline, Step } from "./jutsu.ts";
export * from "./missions.ts";
export * from "./progression.ts";
export * from "./wardrobe.ts";
export * from "./world.ts";
