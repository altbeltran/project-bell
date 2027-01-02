import type { Appearance } from "@bell/content";
import type { Element } from "@bell/engine";

export const ELEMENT_COLOR: Record<Element, string> = { ember: "#ff7a3d", thorn: "#8fd6a4", stone: "#cdb595", storm: "#b9a0ff", tide: "#55c0df" };

export const SKIN: Record<Appearance["skin"], string> = { porcelain: "#ffe3cc", sand: "#f8cda2", honey: "#e6ad7a", copper: "#c98a5a", umber: "#98623f", ebony: "#6b432e" };
export const HAIR: Record<Appearance["hairColor"], string> = { ink: "#37305a", chestnut: "#96522f", copper: "#e26f2c", wheat: "#f8cb52", snow: "#eceefa", indigo: "#4a6ad2", wine: "#b92e58", moss: "#64a05a" };
export const EYES: Record<Appearance["eyes"], string> = { amber: "#eca02a", crimson: "#d8342c", jade: "#36b07a", azure: "#3593e2", violet: "#8f60e0", ash: "#8e98b2" };
export const CLOTH: Record<Appearance["cloth"], string> = { indigo: "#3c59c4", vermilion: "#dd4630", forest: "#36935c", slate: "#5d76a8", plum: "#9a45a6", sand: "#dcb064", teal: "#149aa8", snow: "#eceaf6", ink: "#403a68", rose: "#e5748f" };
