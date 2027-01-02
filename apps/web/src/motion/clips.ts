import { STYLE_OF, movesOf } from "./clips/styles.ts";
import type { Moves } from "./clips/styles.ts";
import type { Tool } from "../art/rig.ts";

// The way into the movements: shared.ts has what everybody does, styles.ts what each weapon does, beasts.ts the rest.

export { BLOCK, SHARED, STANCE } from "./clips/shared.ts";
export type { ClipName, Move, OwnClip } from "./clips/shared.ts";
export { STYLES, STYLE_OF, movesOf } from "./clips/styles.ts";
export type { Moves, Style, StyleName } from "./clips/styles.ts";
export { beastMoves } from "./clips/beasts.ts";
/** The movements of whoever holds this. */
export const movesFor = (tool: Tool): Moves => movesOf(STYLE_OF[tool]);
