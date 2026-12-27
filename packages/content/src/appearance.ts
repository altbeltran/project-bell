/** Every choice in character creation. The server accepts only these; the browser decides how they look. */
export const APPEARANCE = {
  frame: ["lithe", "broad"],
  skin: ["porcelain", "sand", "honey", "copper", "umber", "ebony"],
  face: ["calm", "fierce", "bright"],
  eyes: ["amber", "crimson", "jade", "azure", "violet", "ash"],
  hair: ["windswept", "topknot", "long", "bob", "braid", "cropped", "undercut", "twin-tails"],
  hairColor: ["ink", "chestnut", "copper", "wheat", "snow", "indigo", "wine", "moss"],
  outfit: ["pathfinder", "duellist", "mystic", "sentinel"],
  cloth: ["indigo", "vermilion", "forest", "slate", "plum", "sand", "teal", "snow"],
  headband: ["none", "crest", "cord", "cloth"],
  accessory: ["none", "scarf", "half-mask", "earrings", "face-paint"],
} as const;

export type AppearanceKey = keyof typeof APPEARANCE;
export type Appearance = { [K in AppearanceKey]: (typeof APPEARANCE)[K][number] };

export const APPEARANCE_NAMES: Record<AppearanceKey, string> = {
  frame: "Build", skin: "Skin", face: "Expression", eyes: "Eyes", hair: "Hairstyle", hairColor: "Hair colour",
  outfit: "Outfit", cloth: "Outfit colour", headband: "Headband", accessory: "Accessory",
};

export const DEFAULT_APPEARANCE: Appearance = {
  frame: "lithe", skin: "sand", face: "calm", eyes: "amber", hair: "windswept", hairColor: "ink",
  outfit: "pathfinder", cloth: "indigo", headband: "crest", accessory: "scarf",
};
