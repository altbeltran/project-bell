import type { Appearance } from "@bell/content";
import type { Element } from "@bell/engine";

export const ELEMENT_COLOR: Record<Element, string> = { ember: "#ff7a3d", thorn: "#8fd6a4", stone: "#cdb595", storm: "#b9a0ff", tide: "#55c0df" };

export const SKIN: Record<Appearance["skin"], string> = { porcelain: "#f8ddc6", sand: "#efc59d", honey: "#dba577", copper: "#bd8257", umber: "#8d5a3c", ebony: "#5f3b2a" };
export const HAIR: Record<Appearance["hairColor"], string> = { ink: "#2f2944", chestnut: "#6d4030", copper: "#b9582f", wheat: "#dcb468", snow: "#dfe0ec", indigo: "#4553a3", wine: "#8a2c48", moss: "#5a7550" };
export const EYES: Record<Appearance["eyes"], string> = { amber: "#e39a2c", crimson: "#d0382f", jade: "#3fa877", azure: "#3f8fd6", violet: "#8a62d6", ash: "#8890a6" };
export const CLOTH: Record<Appearance["cloth"], string> = { indigo: "#3f4280", vermilion: "#a5382e", forest: "#3d6250", slate: "#4e5568", plum: "#6c3a6b", sand: "#b1946a", teal: "#2c6f78", snow: "#cfcbd8" };
