import type { Element } from "@bell/engine";

// The manifest of everything a ninja can look like. A piece is data: what it is called, where it is drawn, what it
// does not go with and how it is earned. The server judges by it and the creator lists it. How a piece is drawn is
// up to the browser (apps/web/src/art). Nothing in this file can make anybody stronger.

/** Every drawing of a person shares this canvas, so that any piece fits any body. The feet stand at `ground`. */
export const CANVAS = { width: 480, height: 720, ground: 700 } as const;

/** From back to front. Each layer turns around a joint of its own, which is what makes the drawing move. */
export const LAYERS = ["aura", "back", "farArm", "farLeg", "nearLeg", "torso", "head", "arm", "float"] as const;
export type Layer = (typeof LAYERS)[number];

/** Any one of these is enough. So is owning the piece, which is recorded with the account and never with the looks. */
export interface Unlock {
  level?: number;
  /** Finished at least once. */
  mission?: string;
  element?: Element;
}
export interface Piece {
  name: string;
  /** Free for everybody when left out. */
  unlock?: Unlock;
  /** Where this piece is drawn, if it differs from the others in its place. */
  layers?: readonly Layer[];
  /** What it cannot be worn with, by place, and the reason that players read. With `only`, just while these are worn as well. */
  clashes?: readonly { with: Readonly<Record<string, readonly string[]>>; only?: Readonly<Record<string, readonly string[]>>; why: string }[];
}
interface Place {
  name: string;
  group: Group;
  layers: readonly Layer[];
  /** Shown as plain colours, not as pictures. */
  colour?: true;
  pieces: Readonly<Record<string, Piece>>;
}

export const GROUPS = { body: "Body", face: "Face", hair: "Hair", clothes: "Clothes", headwear: "Headwear", extras: "Extras", weapon: "Weapon", aura: "Aura" } as const;
export type Group = keyof typeof GROUPS;

const LIMBS = ["farArm", "farLeg", "nearLeg", "arm"] as const, LEGS = ["farLeg", "nearLeg"] as const, NONE: Piece = { name: "None", layers: [] };
const DYES = {
  indigo: { name: "Indigo" }, vermilion: { name: "Vermilion" }, forest: { name: "Forest" }, slate: { name: "Slate" }, plum: { name: "Plum" }, sand: { name: "Sand" }, teal: { name: "Teal" }, snow: { name: "Snow" },
  ink: { name: "Ink" }, rose: { name: "Rose" },
} as const satisfies Record<string, Piece>;
/** Two outfits bring armour for the shins, as long as their own lower half is worn. */
const GREAVES = { with: { outfit: ["sentinel", "kilnfire"] }, only: { lower: ["own"] }, why: "This outfit has leg armour of its own" } as const, SLEEVED = { with: { outfit: ["sentinel", "kilnfire"] }, why: "This outfit has arm guards of its own" } as const;
const COVERED = { with: { lower: ["wide"] }, why: "Wide trousers cover everything on the legs" } as const;

export const WARDROBE = {
  // ───────────── Who you are ─────────────
  frame: { name: "Build", group: "body", layers: ["back", ...LIMBS, "torso", "head"], pieces: { lithe: { name: "Lithe" }, broad: { name: "Broad" } } },
  skin: {
    name: "Skin", group: "body", colour: true, layers: [...LIMBS, "torso", "head"],
    pieces: { porcelain: { name: "Porcelain" }, sand: { name: "Sand" }, honey: { name: "Honey" }, copper: { name: "Copper" }, umber: { name: "Umber" }, ebony: { name: "Ebony" } },
  },
  jaw: { name: "Face shape", group: "body", layers: ["head"], pieces: { oval: { name: "Oval" }, sharp: { name: "Sharp" }, round: { name: "Round" } } },
  // The names say how a voice sounds. Any build goes with any voice
  voice: { name: "Voice", group: "body", layers: [], pieces: { bright: { name: "Bright" }, soft: { name: "Soft" }, clear: { name: "Clear" }, calm: { name: "Calm" }, deep: { name: "Deep" }, rough: { name: "Rough" } } },
  eyeShape: {
    name: "Eyes", group: "face", layers: ["head"],
    pieces: { calm: { name: "Calm" }, fierce: { name: "Fierce" }, bright: { name: "Bright" }, gentle: { name: "Gentle" }, keen: { name: "Keen" }, sleepy: { name: "Sleepy" } },
  },
  eyes: {
    name: "Eye colour", group: "face", colour: true, layers: ["head"],
    pieces: { amber: { name: "Amber" }, crimson: { name: "Crimson" }, jade: { name: "Jade" }, azure: { name: "Azure" }, violet: { name: "Violet" }, ash: { name: "Ash" } },
  },
  brows: {
    name: "Eyebrows", group: "face", layers: ["head"],
    pieces: { level: { name: "Level" }, sharp: { name: "Sharp" }, raised: { name: "Raised" }, heavy: { name: "Heavy" }, short: { name: "Short" } },
  },
  mouth: {
    name: "Mouth", group: "face", layers: ["head"],
    pieces: { calm: { name: "Calm" }, stern: { name: "Stern" }, grin: { name: "Grin" }, smirk: { name: "Smirk" }, fang: { name: "Fang" } },
  },
  marks: {
    name: "Markings", group: "face", layers: ["head"],
    pieces: { none: NONE, paint: { name: "War paint" }, scar: { name: "Scar" }, freckles: { name: "Freckles" }, plaster: { name: "Plaster" }, "kiln-mark": { name: "Kiln mark", unlock: { mission: "kiln-mother" } } },
  },
  hair: {
    name: "Hairstyle", group: "hair", layers: ["back", "head"],
    pieces: {
      "bell-tails": { name: "Bell tails" }, windswept: { name: "Windswept" }, mane: { name: "Lion's mane" }, cropped: { name: "Cropped" }, tousled: { name: "Tousled" }, layered: { name: "Layered" }, undercut: { name: "Undercut" },
      long: { name: "Long" }, ponytail: { name: "Ponytail" }, topknot: { name: "Topknot" }, bob: { name: "Bob" }, braid: { name: "Braid" }, "twin-tails": { name: "Twin tails" },
    },
  },
  hairColor: {
    name: "Hair colour", group: "hair", colour: true, layers: ["back", "head"],
    pieces: { ink: { name: "Ink" }, chestnut: { name: "Chestnut" }, copper: { name: "Copper" }, wheat: { name: "Wheat" }, snow: { name: "Snow" }, indigo: { name: "Indigo" }, wine: { name: "Wine" }, moss: { name: "Moss" } },
  },

  // ───────────── What you wear ─────────────
  outfit: {
    name: "Upper clothing", group: "clothes", layers: ["back", ...LIMBS, "torso"],
    pieces: {
      pathfinder: { name: "Pathfinder" }, duellist: { name: "Duellist" }, mystic: { name: "Mystic" }, sentinel: { name: "Sentinel" },
      drifter: { name: "Drifter", unlock: { mission: "glass-cart" } },
      "lantern-night": { name: "Lantern night", unlock: { mission: "moth-lanterns" } },
      nightwatch: { name: "Night guard", unlock: { level: 10 } },
      kilnfire: { name: "Kilnfire", unlock: { mission: "kiln-mother" } },
    },
  },
  cloth: { name: "Upper colour", group: "clothes", colour: true, layers: ["back", ...LIMBS, "torso"], pieces: DYES },
  // `own` is whatever belongs to the upper clothing. That is how everybody was dressed before the two halves came apart
  lower: {
    name: "Lower clothing", group: "clothes", layers: ["back", ...LEGS, "torso"],
    pieces: {
      own: { name: "Matching" }, close: { name: "Close-fitting" }, wide: { name: "Wide trousers" }, short: { name: "Short trousers" }, wrap: { name: "Side wrap" }, split: { name: "Split skirt" },
      plated: { name: "Plated skirt", unlock: { level: 6 } },
    },
  },
  lowerCloth: { name: "Lower colour", group: "clothes", colour: true, layers: ["back", ...LEGS, "torso"], pieces: { own: { name: "Matching" }, ...DYES } },
  shoes: {
    name: "Footwear", group: "clothes", layers: LEGS,
    pieces: {
      sandals: { name: "Sandals" }, boots: { name: "Tall boots", clashes: [GREAVES] }, tabi: { name: "Split-toe shoes" }, clogs: { name: "Wooden clogs" }, wraps: { name: "Foot wraps" }, fur: { name: "Fur boots" },
      iron: { name: "Iron shoes", unlock: { level: 7 } },
    },
  },
  headwear: {
    name: "Headwear", group: "headwear", layers: ["head"],
    pieces: {
      none: NONE, crest: { name: "Moon crest", layers: ["back", "head"] }, cloth: { name: "Bell band", layers: ["back", "head"] }, cord: { name: "Bell cord" }, hairpin: { name: "Hairpin" },
      "straw-hat": { name: "Straw hat", unlock: { level: 3 } },
      hood: { name: "Hood", layers: ["back", "head"], unlock: { mission: "toll-thieves" } },
      "moth-mask": { name: "Moth mask", unlock: { mission: "moth-lanterns" } },
    },
  },
  mask: { name: "Mask", group: "headwear", layers: ["head"], pieces: { none: NONE, "half-mask": { name: "Half mask" }, "eye-patch": { name: "Eye patch" }, bone: { name: "White mask" } } },
  ears: {
    name: "Earrings", group: "headwear", layers: ["head"],
    pieces: { none: NONE, bells: { name: "Bells", clashes: [{ with: { headwear: ["hood"] }, why: "The hood covers earrings" }] }, tassels: { name: "Tassels", clashes: [{ with: { headwear: ["hood"] }, why: "The hood covers earrings" }] } },
  },
  neck: { name: "Neck", group: "extras", layers: ["back", "torso"], pieces: { none: NONE, scarf: { name: "Scarf" }, beads: { name: "Prayer beads", layers: ["torso"] }, streamer: { name: "Twin ribbons" } } },
  shoulders: {
    name: "Shoulders", group: "extras", layers: ["farArm", "arm"],
    pieces: { none: NONE, plates: { name: "Shoulder plates", unlock: { level: 5 }, clashes: [{ with: { outfit: ["sentinel", "kilnfire"] }, why: "This outfit has shoulder armour of its own" }] } },
  },
  arms: {
    name: "Arms", group: "extras", layers: ["farArm", "arm"],
    pieces: { none: NONE, gloves: { name: "Gloves" }, guards: { name: "Arm guards", unlock: { level: 2 }, clashes: [SLEEVED] } },
  },
  waist: { name: "Belt", group: "extras", layers: ["torso"], pieces: { none: { name: "Sash", layers: [] }, pouches: { name: "Pouches" }, rope: { name: "Bell rope" }, satchel: { name: "Satchel" } } },
  legs: {
    name: "Legs", group: "extras", layers: LEGS,
    pieces: {
      none: NONE, knees: { name: "Knee pads", clashes: [COVERED] },
      guards: { name: "Shin guards", unlock: { level: 4 }, clashes: [GREAVES, COVERED] },
    },
  },
  back: { name: "Back", group: "extras", layers: ["back", "torso"], pieces: { none: NONE, scroll: { name: "Great scroll" }, rods: { name: "Brass rods" }, rack: { name: "Weapon rack" }, cape: { name: "Cape", unlock: { level: 5 } } } },
  weapon: {
    name: "Weapon look", group: "weapon", layers: LAYERS.filter((l) => l !== "back" && l !== "head" && l !== "torso" && l !== "aura"),
    pieces: {
      own: { name: "As equipped" }, kunai: { name: "Kunai" }, "short-sword": { name: "Short sword" }, katana: { name: "Katana", unlock: { mission: "rivals-courtesy" } },
      staff: { name: "Staff", unlock: { level: 5 } }, "twin-blades": { name: "Twin blades", unlock: { level: 8 } },
    },
  },
  aura: {
    name: "Aura", group: "aura", layers: ["aura", "float"],
    pieces: {
      none: NONE, flames: { name: "Flames", unlock: { element: "ember", level: 10 } }, currents: { name: "Currents", unlock: { element: "tide", level: 10 } }, sparks: { name: "Lightning", unlock: { element: "storm", level: 10 } },
      stones: { name: "Stones", unlock: { element: "stone", level: 10 } }, leaves: { name: "Leaf wind", unlock: { element: "thorn", level: 10 } }, echoes: { name: "Bell echoes", unlock: { mission: "kiln-mother" } },
    },
  },
} as const satisfies Record<string, Place>;

export type AppearanceKey = keyof typeof WARDROBE;
/** Ids only, one for each place. Pictures are never stored. */
export type Appearance = { [K in AppearanceKey]: keyof (typeof WARDROBE)[K]["pieces"] & string };

/** Whatever can be seen. A voice is only heard. */
export type SeenKey = Exclude<AppearanceKey, "voice">;

export const APPEARANCE_KEYS = Object.keys(WARDROBE) as AppearanceKey[];
/** Every id that exists, by place. */
export const APPEARANCE = Object.fromEntries(APPEARANCE_KEYS.map((k) => [k, Object.keys(WARDROBE[k].pieces)])) as unknown as { [K in AppearanceKey]: readonly [Appearance[K], ...Appearance[K][]] };

export const partOf = (key: AppearanceKey): Place => WARDROBE[key];
export const pieceOf = (key: AppearanceKey, id: string): Piece | undefined => (Object.hasOwn(WARDROBE[key].pieces, id) ? (WARDROBE[key].pieces as Record<string, Piece>)[id] : undefined);
export const placesIn = (group: Group): AppearanceKey[] => APPEARANCE_KEYS.filter((k) => WARDROBE[k].group === group);
