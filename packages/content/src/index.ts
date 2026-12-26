/** Saved with every fight, so old fights can be explained after the numbers change. */
export const CONTENT_VERSION = "1";

export { DISCIPLINES, actionsFor } from "./jutsu.ts";
export type { Discipline } from "./jutsu.ts";
export { DISCIPLINE_INFO, DISCIPLINE_STATS, ENCOUNTERS, PLAYER_ID, encounterById, playerFighter, setupEncounter } from "./encounters.ts";
export type { Build, Encounter } from "./encounters.ts";
export { ELEMENT_NAMES, RESONANCES, STATUS_NAMES, describe } from "./describe.ts";
