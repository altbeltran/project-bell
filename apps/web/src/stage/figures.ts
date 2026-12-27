import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { CREATURES, CREATURE_SIZE, HEARTH } from "../art/creatures.ts";
import type { CreatureId, Motion } from "../art/creatures.ts";
import { faceOf } from "../art/cast.ts";
import type { Body } from "../art/cast.ts";
import { GRID, dataUrl, svg } from "../art/pen.ts";
import type { Point } from "../art/pen.ts";
import { LAYERS, PIVOT, drawPerson } from "../art/person.ts";
import type { Layer, Mood, PersonLook } from "../art/person.ts";

// Drawn layers become sprites that turn around fixed points. Every figure stands with its feet at (0, 0) and faces right.

/** One unit of the drawing grid on the stage. A person is 610 units tall. */
const UNIT = 205 / 610;
const FEET: Point = [248, 700], HIP: Point = [248, 420];

export interface Figure {
  root: Container;
  /** Moves for falls and flinches; `root` moves for position. */
  body: Container;
  height: number;
  /** Forwards is positive. Set by whoever plays the fight, and added to the breathing. */
  lean: number;
  /** The striking arm, wing or jaw. Lifting it is negative. */
  swing: number;
  /** Legs apart, for a step or a leap. Positive when the far leg leads. */
  stride: number;
  /** Called every frame with seconds since the start. */
  idle(t: number): void;
  setHeat(level: number): void;
  /** A passing expression. Creatures keep the face they have. */
  setMood(mood: Mood | null): void;
  /** Pictures that are not on the stage right now, and would be forgotten when it closes. */
  spare: Texture[];
}

/** Turns a layer into a texture that is sharp at the size it will be shown. */
async function raster(art: string, zoom: number): Promise<Texture> {
  const image = new Image();
  await new Promise<void>((done, fail) => {
    image.onload = () => done();
    image.onerror = () => fail(new Error("A layer could not be drawn"));
    image.src = dataUrl(svg(art, undefined, zoom));
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(GRID.width * zoom);
  canvas.height = Math.ceil(GRID.height * zoom);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return Texture.from(canvas, true);
}

/** A sprite that turns around `turn`, placed relative to `origin`. */
function piece(texture: Texture, turn: Point, origin: Point, unit: number): Sprite {
  const s = new Sprite(texture);
  s.anchor.set(turn[0] / GRID.width, turn[1] / GRID.height);
  s.position.set((turn[0] - origin[0]) * unit, (turn[1] - origin[1]) * unit);
  s.scale.set((unit * GRID.width) / texture.width);
  return s;
}

const shadow = (width: number, alpha = 0.42) => new Graphics().ellipse(0, 0, width, width * 0.16).fill({ color: 0x07050f, alpha }).ellipse(0, 0, width * 0.68, width * 0.1).fill({ color: 0x07050f, alpha });

async function person(look: PersonLook, zoom: number): Promise<Figure> {
  const moods = look.traits?.includes("mouthless") ? [] : (["hurt", "shout", "joy"] as const);
  const faces = Object.fromEntries(await Promise.all(moods.map(async (mood) => [mood, await raster(drawPerson({ ...look, mood }).head, zoom)]))) as Partial<Record<Mood, Texture>>;
  const art = drawPerson(look), texture = Object.fromEntries(await Promise.all(LAYERS.filter((k) => art[k]).map(async (k) => [k, await raster(art[k], zoom)]))) as Partial<Record<Layer, Texture>>;
  const root = new Container(), body = new Container(), behind = new Container(), front = new Container();
  for (const c of [behind, front]) c.position.set((HIP[0] - FEET[0]) * UNIT, (HIP[1] - FEET[1]) * UNIT);
  const put = (to: Container, k: Layer, origin: Point) => { const t = texture[k]; if (!t) return null; const s = piece(t, PIVOT[k], origin, UNIT); to.addChild(s); return s; };
  const back = put(behind, "back", HIP), farArm = put(behind, "farArm", HIP);
  body.addChild(behind);
  const farLeg = put(body, "farLeg", FEET), nearLeg = put(body, "nearLeg", FEET);
  const torso = put(front, "torso", HIP), head = put(front, "head", HIP), arm = put(front, "arm", HIP), float = put(front, "float", HIP);
  body.addChild(front);
  root.addChild(shadow(58), body);
  const headY = head?.y ?? 0, floatY = float?.y ?? 0, size = torso?.scale.y ?? 1;
  const figure: Figure = {
    root, body, height: 205, lean: 0, swing: 0, stride: 0, spare: [...Object.values(faces), ...(texture.head ? [texture.head] : [])], setHeat: () => {},
    setMood(mood) { const t = mood ? faces[mood] : texture.head; if (head && t) head.texture = t; },
    idle(t) {
      const breath = Math.sin(t * 2.1);
      behind.rotation = front.rotation = figure.lean + breath * 0.008;
      if (torso) torso.scale.y = size * (1 + breath * 0.007);
      if (head) { head.y = headY + breath * 1.1; head.rotation = -figure.lean * 0.5 + Math.sin(t * 1.3) * 0.012; }
      if (arm) arm.rotation = figure.swing + breath * 0.022;
      if (farArm) farArm.rotation = -figure.swing * 0.3 - breath * 0.02;
      if (farLeg) farLeg.rotation = -figure.stride;
      if (nearLeg) nearLeg.rotation = figure.stride;
      // Hair and scarves follow late
      if (back) back.rotation = Math.sin(t * 2.6 - 0.8) * 0.035 - figure.lean * 0.35;
      if (float) { float.y = floatY + Math.sin(t * 1.4) * 5; float.rotation = Math.sin(t * 0.9) * 0.05 + figure.swing * 0.2; }
    },
  };
  return figure;
}

async function creature(id: CreatureId, zoom: number): Promise<Figure> {
  const { parts, height } = CREATURES[id](), unit = UNIT * CREATURE_SIZE[id];
  const textures = await Promise.all(parts.map((p) => raster(p.art, zoom * CREATURE_SIZE[id])));
  const root = new Container(), body = new Container(), aura = new Graphics(), fire = new Graphics(), steam = new Graphics();
  const boss = id === "kiln-mother", flying = id === "moth", phase = Math.random() * 6;
  body.addChild(aura);
  const moving: { s: Sprite; motion: Motion; sx: number; sy: number }[] = parts.map((p, i) => {
    const s = piece(textures[i]!, p.turn, FEET, unit);
    body.addChild(s);
    // The live fire burns in the mouth of the kiln, behind her arm and head
    if (boss && p.motion === "breathe") { fire.position.set((HEARTH.x - FEET[0]) * unit, (HEARTH.y - FEET[1]) * unit); body.addChild(fire); }
    return { s, motion: p.motion, sx: s.scale.x, sy: s.scale.y };
  });
  body.addChild(steam);
  root.addChild(shadow(boss ? 150 : flying ? 40 : 74, flying ? 0.25 : 0.42), body);
  let heat = 0;
  const tall = height * unit;
  const figure: Figure = {
    root, body, height: tall, lean: 0, swing: 0, stride: 0, spare: [], setMood: () => {},
    setHeat(level) { heat = level; },
    idle(t) {
      const breath = Math.sin(t * (boss ? 1.6 : 2.6) + phase);
      for (const { s, motion, sx, sy } of moving) {
        if (motion === "breathe") s.scale.y = sy * (1 + breath * 0.012);
        if (motion === "nod") s.rotation = breath * 0.03 - figure.lean * 0.3;
        if (motion === "swing") s.rotation = -breath * 0.05;
        if (motion === "sway") { s.rotation = Math.sin(t * 5 + phase) * 0.06; s.scale.y = sy * (1 + Math.sin(t * 7 + phase) * 0.05); }
        if (motion === "flap") s.scale.x = sx * (0.8 + Math.sin(t * 9 + phase) * 0.24);
        if (motion === "arm") s.rotation = figure.swing * (id === "hound" ? 0.4 : 0.6) + breath * 0.025;
      }
      body.skew.x = -figure.lean * 0.7;
      if (flying) body.y = -10 + Math.sin(t * 2 + phase) * 8;
      if (!boss) return;
      const h = (62 + heat * 17) * unit * 1.5, wide = (HEARTH.width / 2) * unit;
      fire.clear();
      for (const [i, color] of [[0, 0xd8431f], [1, 0xff8a3d], [2, 0xffd27a]] as const) {
        const k = 1 - i * 0.27, w = wide * k;
        fire.moveTo(-w, 0);
        for (let x = 0; x <= 6; x++) fire.lineTo(-w + (w * x) / 3, -(x % 2 ? h * k * (1 + Math.sin(t * 11 + x * 2 + i) * 0.22) : h * k * 0.42) * Math.sin(((x + 1) / 8) * Math.PI) ** 0.4);
        fire.lineTo(w, 0).closePath().fill(color);
      }
      aura.clear();
      if (heat > 0) for (let i = 3; i > 0; i--) aura.ellipse(0, -tall * 0.42, 96 + heat * 9 + i * 16 + Math.sin(t * 5) * 3, 130 + heat * 7 + i * 16).fill({ color: 0xff5a1f, alpha: 0.03 * heat });
      steam.clear();
      if (heat >= 3) for (let i = 0; i < 4; i++) { const k = (t * 0.6 + i / 4) % 1; steam.circle(-50 + i * 32 + Math.sin(t * 2 + i) * 8, -tall * 0.78 - k * 80, 8 + k * 14).fill({ color: 0xffffff, alpha: 0.14 * (1 - k) }); }
    },
  };
  return figure;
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
  return Texture.from(canvas, true);
}
