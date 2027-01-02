import type { Container, Texture } from "pixi.js";
import { CREATURES, CREATURE_SIZE } from "../art/creatures.ts";
import type { CreatureId } from "../art/creatures.ts";
import { faceOf } from "../art/cast.ts";
import type { Body } from "../art/cast.ts";
import type { Point } from "../art/pen.ts";
import type { PersonLook } from "../art/person.ts";
import { createActor } from "../motion/actor.ts";
import type { Animator } from "../motion/animator.ts";
import { TOUCH } from "../motion/beasts.ts";
import { tipOf } from "../motion/blade.ts";
import { STYLES, STYLE_OF } from "../motion/clips.ts";
import type { Move } from "../motion/clips.ts";
import { createBeast } from "../motion/creature.ts";
import { sample } from "../motion/pose.ts";
import { solve } from "../motion/skeleton.ts";
import type { Aura } from "./aura.ts";
import { textureOf } from "./surface.ts";

// Who stands on the stage: people from motion/actor.ts and beasts from motion/creature.ts. The stage treats both alike.
// Every figure stands with its feet at (0, 0) and faces right.

/** One unit of the drawing grid on the stage. A person is 610 units tall. */
const UNIT = 205 / 610;
const FEET = [248, 700] as const;
/** From the front of somebody to their middle. */
const HALF = 38;

export interface Figure {
  root: Container;
  /** Everything but the shadow: for tints, and for pictures of somebody who has already moved on. */
  body: Container;
  height: number;
  /** One unit of a pose on the stage. */
  unit: number;
  /** Never touches the ground, so it raises no dust. */
  flies: boolean;
  /** Plays the movements. Beasts have the same list as people, so nobody has to ask who it is. */
  animator: Animator<Move>;
  /** What is alive around the body, if anything is. */
  aura: Aura | null;
  /** How far away the other one stands when this blow lands. */
  reach(clip: Move): number;
  /** Called every frame. `wind` is how fast the air goes by, and `clock` the seconds since the start. */
  update(dt: number, wind: number, clock: number): void;
  /** One moment of a movement, at rest. */
  seek(clip: Move, time: number): void;
  setHeat(level: number): void;
  /** The strength of an element in hands and weapon, or none. */
  light(color: number | null): void;
  /** The two ends of the blade as it is held now, seen from the feet. Null for whoever holds none. */
  blade(): readonly [from: Point, to: Point] | null;
  /** Draws what is not needed at once, piece by piece, with a `pause` before each. */
  finish(pause?: () => Promise<void>): Promise<void>;
  destroy(): void;
}

async function person(look: PersonLook, zoom: number): Promise<Figure> {
  const { root, body, animator, aura, update, seek, loadFaces, light, blade, destroy } = await createActor(look, UNIT, zoom), { reach, own } = STYLES[STYLE_OF[look.tool]];
  // Whoever has blows of their own lands them with the point of the weapon, wherever it is in that moment
  const lands = (clip: Move) => { const move = animator.move(clip), at = move.marks?.find((m) => m.mark === "impact")?.t; return own && at !== undefined ? tipOf(look, solve(sample(move, at), look.frame))[0] - FEET[0] + HALF : reach + (clip === "special" ? 60 : 0); };
  return { root, body, animator, aura, seek, light, blade, destroy, height: 205, unit: UNIT, flies: false, reach: (clip) => lands(clip) * UNIT, update: (dt, wind) => update(dt, wind), setHeat: () => {}, finish: loadFaces };
}

async function creature(id: CreatureId, zoom: number): Promise<Figure> {
  const size = CREATURE_SIZE[id], unit = UNIT * size, { root, body, animator, update, seek, setHeat, loadFaces, destroy } = await createBeast(id, unit, zoom * size);
  // Nobody has to guess how far away the foe is: the skeleton says where teeth and tongs are when the blow lands
  const reach = (clip: Move) => { const move = animator.move(clip), at = move.marks?.find((m) => m.mark === "impact")?.t ?? 0; return (TOUCH[id](sample(move, at), clip)[0] - FEET[0]) * unit; };
  return { root, body, animator, aura: null, seek, setHeat, light: () => {}, blade: () => null, destroy, reach, height: CREATURES[id]().height * unit, unit, flies: id === "moth", update: (dt, wind) => update(dt, wind), finish: loadFaces };
}

/** `zoom` is how many pixels one unit of the drawing grid covers on the screen. */
export const createFigure = (look: Body, scale: number): Promise<Figure> => {
  const zoom = Math.max(0.35, Math.min(2, UNIT * scale));
  return "person" in look ? person(look.person, zoom) : creature(look.creature, zoom);
};

/** A shouting face for the moment before a great jutsu. */
export async function createPortrait(look: Body, size: number): Promise<Texture> {
  const image = new Image();
  image.src = faceOf("person" in look ? { person: { ...look.person, mood: "shout" } } : look);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(size);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return textureOf(canvas);
}
