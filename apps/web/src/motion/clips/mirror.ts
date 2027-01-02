import type { Tool } from "../../art/rig.ts";
import { compile } from "../pose.ts";
import type { Clip } from "../pose.ts";
import { fitted, roofMoves, standing } from "./roof.ts";
import type { MirrorClip } from "./shared.ts";
import type { Moves } from "./styles.ts";

// In front of the mirror: what somebody does who is being dressed, and has time. They look at what they wear, put their hair
// right, stretch, and wave at whoever is watching. All of it begins and ends in the easy stance of roof.ts. The near arm holds
// the weapon, so it is the other one that has something to say.

/** A short look down, and a smile. It hides nothing, for somebody who tries on one thing after the other. */
const nod: Clip = {
  length: 0.95,
  keys: [{ t: 0.16, y: 22, chest: 7, head: 13, breath: -0.6 }, { t: 0.4, y: 3, hip: 0, chest: -5, twist: -0.4, head: -8, breath: 1 }, { t: 0.64, y: 8, chest: -2, head: -3 }],
  faces: [{ from: 0.1, to: 0.22, face: "blink" }, { from: 0.22, to: 0.88, face: "joy" }],
};
/** Down at the cloth, over one shoulder, over the other one, and content with all of it. */
const admire: Clip = {
  length: 2.3,
  keys: [
    { t: 0.3, x: -8, y: 18, hip: 4, chest: 9, twist: 0.35, head: 24, armF: 46, elbowF: 34, grip: 0 }, { t: 0.62, x: -6, y: 18, chest: 8, twist: 0.3, head: 26, armF: 52, elbowF: 28 },
    { t: 0.95, x: 2, y: 12, hip: 1, chest: 1, twist: -0.95, head: 15, armF: 74, elbowF: 22 }, { t: 1.3, x: 4, chest: 0, twist: -1, head: 12, armF: 78, elbowF: 18 },
    { t: 1.68, x: -2, y: 5, hip: 0, chest: -6, twist: 0.3, head: -6, breath: 1, armF: 12, elbowF: 78, grip: 0 }, { t: 1.95, y: 7, chest: -4, head: -4 },
  ],
  faces: [{ from: 0.2, to: 0.9, face: "focus" }, { from: 1.3, to: 2.15, face: "joy" }],
};
/** The free hand goes through the hair, twice. */
const preen: Clip = {
  length: 2.1,
  keys: [
    { t: 0.32, x: -6, y: 15, chest: -1, twist: -0.3, head: 8, armF: 98, elbowF: 128, grip: 0 }, { t: 0.6, armF: 112, elbowF: 120, head: -5, chest: -4 }, { t: 0.86, armF: 100, elbowF: 130, head: 5 },
    { t: 1.16, armF: 120, elbowF: 112, head: -8, chest: -6, y: 6, breath: 1 }, { t: 1.45, grip: 0, armF: 104, elbowF: 64, head: -6, chest: -4, twist: -0.2 },
  ],
  faces: [{ from: 0.3, to: 1.1, face: "blink" }, { from: 1.1, to: 1.85, face: "joy" }],
};
/** Up on the toes with both arms in the sky, over to one side, and down again with a long breath. */
const stretch: Clip = {
  length: 2.7,
  keys: [
    { t: 0.35, x: -6, y: 34, hip: 9, chest: 18, head: 16, breath: -1, armF: 18, elbowF: 50, grip: 0, heelN: 4, heelF: 0 },
    { t: 0.95, x: -2, y: -5, hip: -4, chest: -14, twist: -0.1, head: -13, breath: 1, armN: 168, elbowN: 20, handN: -84, armF: 172, elbowF: 16, heelN: 26, heelF: 18, grip: 0 },
    { t: 1.35, x: 8, y: -5, hip: -8, chest: -18, twist: 0.3, head: -16, armN: 176, elbowN: 14, handN: -84, armF: 180, elbowF: 10, heelN: 27, heelF: 18 },
    { t: 1.7, x: -6, y: -4, hip: 0, chest: -8, twist: -0.3, head: -8, armN: 164, elbowN: 24, handN: -84, armF: 166, elbowF: 22, heelN: 24, heelF: 16, grip: 0 },
    { t: 2.15, x: -4, y: 24, hip: 5, chest: 10, head: 8, breath: -1, armF: 20, elbowF: 54, heelN: 4, heelF: 0 },
  ],
  faces: [{ from: 0.5, to: 1.85, face: "blink" }, { from: 1.95, to: 2.5, face: "joy" }],
};
/** An arm in the air for whoever is watching. */
const wave: Clip = {
  length: 2,
  keys: [
    { t: 0.26, x: 0, y: 8, hip: 0, chest: -4, twist: -0.5, head: -5, breath: 1, armF: 118, elbowF: 40, grip: 0 },
    { t: 0.44, elbowF: 74 }, { t: 0.62, elbowF: 28 }, { t: 0.8, elbowF: 74 }, { t: 0.98, elbowF: 28 }, { t: 1.16, elbowF: 74 }, { t: 1.36, x: 2, chest: -4, head: -6, twist: -0.5, armF: 114, elbowF: 36 }, { t: 1.66, armF: 70, elbowF: 70, grip: 0 },
  ],
  faces: [{ from: 0.16, to: 1.75, face: "joy" }],
};
/** Three small leaps on the spot, to wake up the legs. */
const hop: Clip = {
  length: 1.5,
  keys: [
    { t: 0.14, y: 46, hip: 6, chest: 10, head: 4, heelN: 12, liftN: 0, liftF: 0 },
    ...[0, 1, 2].flatMap((n) => [
      { t: 0.3 + n * 0.34, y: -34, hip: 2, chest: 0, head: -4, liftN: 42, heelN: 34, liftF: 40, heelF: 26, armF: 44 - n * 4, elbowF: 70 },
      { t: 0.48 + n * 0.34, y: 42, hip: 6, chest: 9, head: 4, liftN: 0, heelN: 10, liftF: 0, heelF: 0, armF: 20, elbowF: 96 },
    ]),
  ],
  faces: [{ from: 0, to: 0.3, face: "focus" }, { from: 0.3, to: 1.4, face: "joy" }],
  marks: [0.48, 0.82, 1.16].map((t) => ({ t, mark: "step" as const })),
};
/** With respect, and not too short. */
const bow: Clip = {
  length: 1.8,
  keys: [
    { t: 0.42, x: -34, y: 20, hip: 32, chest: 34, twist: 0, head: 34, breath: -1, armF: 30, elbowF: 96 }, { t: 0.95, x: -35, y: 21, hip: 33, chest: 35, head: 36, armF: 30, elbowF: 98 },
    { t: 1.4, x: -2, y: 7, hip: 0, chest: -4, head: -4, breath: 1 },
  ],
  faces: [{ from: 0.2, to: 1.1, face: "blink" }, { from: 1.2, to: 1.7, face: "joy" }],
};
/** The front foot up on its heel, and down: once to see the shoe, and twice more because nothing happens. */
const tap: Clip = {
  length: 1.8,
  keys: [
    { t: 0.24, x: -18, y: 20, hip: 2, chest: 5, twist: 0.2, head: 20, footF: 92, liftF: 16, heelF: -14, armF: -6, elbowF: 64 }, { t: 0.34, footF: 96, liftF: 0, heelF: -24 },
    { t: 0.62, heelF: -26, footF: 96, liftF: 0 }, { t: 0.74, heelF: 0, head: 21 }, { t: 0.88, heelF: -22 }, { t: 1, heelF: 0 }, { t: 1.14, heelF: -22 }, { t: 1.26, heelF: 0, footF: 96, liftF: 0, head: 12, x: -14, armF: -4, elbowF: 66 },
    { t: 1.42, footF: 80, liftF: 14, heelF: -4, head: 0, chest: 0 }, { t: 1.56, footF: 64, liftF: 0, heelF: 0 },
  ],
  faces: [{ from: 0.16, to: 1.2, face: "focus" }],
  marks: [0.74, 1, 1.26].map((t) => ({ t, mark: "step" as const })),
};
/** Something is up there. No, nothing. */
const glance: Clip = {
  length: 2,
  keys: [{ t: 0.3, x: 2, y: 9, chest: -4, twist: -0.6, head: -15 }, { t: 0.9, chest: -4, twist: -0.55, head: -14 }, { t: 1.25, x: -6, y: 14, chest: 3, twist: 0.35, head: 10 }, { t: 1.6, chest: 2, twist: 0.3, head: 9 }],
};

const MIRROR = { nod, admire, preen, stretch, wave, hop, bow, tap, glance } as const satisfies Record<MirrorClip, Clip>;
export const MIRROR_CLIPS = Object.keys(MIRROR) as MirrorClip[];
const made = new Map<Tool, Moves>();
/** Everything that somebody with this weapon can do in front of the mirror: all of a fight, all of the roofs, and this. */
export function mirrorMoves(tool: Tool): Moves {
  const known = made.get(tool); if (known) return known;
  const fit = fitted(tool), rest = standing(tool), moves: Moves = { ...roofMoves(tool) };
  for (const [id, own] of Object.entries(MIRROR) as [MirrorClip, Clip][]) {
    // Nobody tidies their hair with a sword in that hand. They look around instead
    const clip = id === "preen" && tool === "twin-blades" ? glance : own; moves[id] = compile(id, { ...clip, keys: clip.keys.map(fit) }, rest);
  }
  made.set(tool, moves);
  return moves;
}
