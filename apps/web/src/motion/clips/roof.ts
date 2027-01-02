import type { Tool } from "../../art/rig.ts";
import { REST, compile } from "../pose.ts";
import type { Clip, Key, Pose } from "../pose.ts";
import { STANCE } from "./shared.ts";
import type { RoofClip } from "./shared.ts";
import { STYLES, STYLE_OF, movesOf } from "./styles.ts";
import type { Moves } from "./styles.ts";

// Over the roofs of the main menu: how somebody stands there when nobody attacks, and how they leap, turn over in the air,
// perch and land. What turns the whole body is written in stage/course.ts. Here is only what the body does meanwhile.

/** Tall and at ease. What the arms do is added for each weapon. */
const STAND: Pose = { ...REST, x: -4, y: 12, hip: 2, chest: 1, twist: -0.15, head: 1, footN: -66, heelN: 4, footF: 64 };
const stand = (arms: Pick<Pose, "armN" | "elbowN" | "handN" | "armF" | "elbowF">): Clip => ({
  length: 4.4, loop: true,
  keys: [
    { ...STAND, ...arms, t: 0, breath: -1 },
    { t: 1.1, breath: 1, chest: -2, y: 8, armN: arms.armN - 3, elbowN: arms.elbowN + 4, armF: arms.armF + 3 },
    { t: 1.9, head: -4, twist: 0 }, { t: 2.2, x: 5, y: 14, hip: 3.5, chest: 1, breath: -1, handN: arms.handN + 7 },
    { t: 3.3, breath: 1, chest: -1.5, y: 9, elbowF: arms.elbowF + 6, armN: arms.armN - 2 }, { t: 3.7, head: 4 },
  ],
});

/** From one roof to the next: a knee high in front, the other leg far behind. */
const vault: Clip = {
  length: 0.34, hold: true,
  keys: [
    { ...REST, t: 0, x: 10, y: -14, hip: 22, chest: 14, twist: -0.8, head: 2, armN: -84, elbowN: 34, handN: -96, armF: 98, elbowF: 26, footN: -196, liftN: 118, heelN: 80, footF: 108, liftF: 206, heelF: 24 },
    { t: 0.34, y: -20, hip: 16, chest: 10, armN: -96, elbowN: 24, armF: 112, elbowF: 14, footN: -206, liftN: 132, footF: 124, liftF: 176, heelF: 10 },
  ],
  faces: [{ from: 0, to: 99, face: "focus" }],
};
/** As small as possible, to turn over quickly. */
const tuck: Clip = {
  length: 0.2, hold: true,
  keys: [{ ...REST, t: 0, x: 0, y: -40, hip: 38, chest: 42, twist: -0.2, head: 30, armN: 26, elbowN: 92, handN: -130, armF: 44, elbowF: 104, footN: 6, liftN: 236, heelN: 44, footF: 66, liftF: 262, heelF: 36, grip: 0 }, { t: 0.2, hip: 42, chest: 46 }],
  faces: [{ from: 0, to: 99, face: "focus" }],
};
/** Open again, arms wide, feet looking for the ground. */
const drop: Clip = {
  length: 0.3, hold: true,
  keys: [
    { ...REST, t: 0, x: 0, y: -30, hip: 8, chest: 6, twist: 0.3, head: 12, armN: -104, elbowN: 26, handN: -70, armF: 118, elbowF: 18, footN: -104, liftN: 120, heelN: 48, footF: 96, liftF: 150, heelF: 24 },
    { t: 0.3, y: -14, hip: 12, armN: -112, armF: 126, footN: -116, liftN: 70, heelN: 40, footF: 110, liftF: 84, heelF: 10 },
  ],
  faces: [{ from: 0, to: 99, face: "shout" }],
};
/** On the very top, on the balls of both feet, and a look over the village. */
const perch: Clip = {
  length: 0.5, hold: true,
  keys: [
    { ...REST, t: 0, x: -14, y: 150, hip: 30, chest: 26, twist: -0.4, head: 10, armN: -92, elbowN: 30, handN: -72, armF: 40, elbowF: 58, footN: -62, heelN: 48, footF: 44, heelF: 34, grip: 0 },
    { t: 0.12, y: 158 }, { t: 0.5, y: 142, chest: 20, head: -6 },
  ],
};
/** One knee, one hand, and the blade out behind. Then up again, slowly enough to be seen. */
const touchdown: Clip = {
  length: 1.5,
  keys: [
    { ...REST, t: 0, x: -6, y: 104, hip: 30, chest: 34, twist: -0.5, head: 14, armN: -78, elbowN: 24, handN: -66, armF: 72, elbowF: 28, footN: -150, heelN: 44, footF: 84, grip: 0 },
    { t: 0.08, x: -2, y: 126, hip: 38, chest: 42, head: 22, armN: -98, elbowN: 18, armF: 70, elbowF: 16 },
    { t: 0.5, x: -4, y: 120, hip: 36, chest: 40, head: 4, armN: -102, elbowN: 18, handN: -66, armF: 71, elbowF: 18, footN: -150, heelN: 46, liftN: 0, footF: 84, grip: 0 },
    { t: 0.92, x: -8, y: 62, hip: 16, chest: 16, head: 0, twist: -0.3, armN: -60, elbowN: 60, handN: -40, armF: 40, elbowF: 70, footN: -150, heelN: 34, liftN: 0 },
    { t: 1.02, footN: -124, liftN: 18, heelN: 24 }, { t: 1.12, footN: -98, liftN: 0, heelN: 14 },
  ],
  faces: [{ from: 0, to: 0.62, face: "focus" }],
  marks: [{ t: 0, mark: "land" }, { t: 1.12, mark: "step" }],
};
/** Three times around the hand. Nobody needs to do this. */
const SPIN = 1080, twirl: Clip = {
  length: 1.34,
  keys: [
    { t: 0.16, x: -14, y: 30, hip: 4, chest: 4, twist: 0.4, head: 2, armN: 44, elbowN: 62, handN: -50, armF: -14, elbowF: 96, grip: 0 },
    { t: 0.3, armN: 66, elbowN: 40, handN: -20 }, { t: 0.56, armN: 84, elbowN: 26, handN: SPIN * 0.45, x: -2, y: 20, chest: 0 }, { t: 0.84, armN: 72, elbowN: 34, handN: SPIN * 0.9, x: 0, y: 22 },
    { t: 1, x: -4, y: 28, armN: 30, elbowN: 64, handN: SPIN - 16, chest: 6, armF: 10, elbowF: 94, grip: 0, twist: 0.1, sharp: true }, { t: 1.0004, handN: -16, sharp: true },
  ],
  faces: [{ from: 0.3, to: 1.1, face: "joy" }],
  marks: [{ t: 0.3, mark: "swing" }],
  trail: [0.3, 0.98],
};

/** With a blade in the other hand as well, nobody leans on that hand: it stays up, in front of the knee. */
const armed = (key: Key): Key => (key.armF !== undefined && key.armF >= 70 ? { ...key, armF: key.armF - 20, elbowF: key.elbowF! + 58 } : key);

/** A staff has a second end, which must not be in front of the face while the arm is raised behind. */
const aside = (key: Key): Key => (key.armN !== undefined && key.handN !== undefined && key.armN < -50 ? { ...key, handN: key.handN + 62 } : key);

const ROOF = { vault, tuck, drop, perch, touchdown, twirl } as const satisfies Record<Exclude<RoofClip, "stand">, Clip>;
export const ROOF_CLIPS = ["stand", ...Object.keys(ROOF)] as RoofClip[];
const made = new Map<string, Moves>();
const armsOf = (tool: Tool) => { const { armN, elbowN, handN, armF, elbowF } = { ...STANCE, ...STYLES[STYLE_OF[tool]].stance }; return { armN, elbowN, handN, armF, elbowF }; };
/** How somebody with this weapon stands who is at ease. */
export const standing = (tool: Tool): Pose => ({ ...STAND, ...armsOf(tool) });
/** Fits a pose that was written for a sword to another weapon. */
export const fitted = (tool: Tool) => (key: Key): Key => {
  const { turn } = STYLES[STYLE_OF[tool]], fit = tool === "twin-blades" ? armed(key) : tool === "staff" ? aside(key) : key;
  return fit.handN === undefined ? fit : { ...fit, handN: turn === null ? 0 : fit.handN + turn };
};
/** Everything that somebody with this weapon can do, and what it takes to get over the roofs. */
export function roofMoves(tool: Tool): Moves {
  const name = STYLE_OF[tool], known = made.get(name); if (known) return known;
  const ready: Pose = { ...STANCE, ...STYLES[name].stance }, moves: Moves = { ...movesOf(name), stand: compile("stand", stand(armsOf(tool)), standing(tool)) };
  for (const [id, clip] of Object.entries(ROOF) as [Exclude<RoofClip, "stand">, Clip][]) moves[id] = compile(id, { ...clip, keys: clip.keys.map(fitted(tool)) }, ready);
  made.set(name, moves);
  return moves;
}
