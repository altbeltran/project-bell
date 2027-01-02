import type { Place } from "@bell/content";
import type { Air, Stage } from "./stage.ts";

/**
 * What is in the air of a place, and the light that falls on whoever stands in it. Leaves blow over open country, and are
 * drawn by the stylesheet (`clear`). The rest belongs to the stage. A few places have a light that lives: fire flickers over
 * the ground, and lightning strikes behind it.
 */
const PLACE_LOOKS: Record<Place, readonly [air: Air, light?: number, lives?: "fire" | "storm"]> = {
  "training-yard": ["clear"], "ash-road": ["clear", 0xfff6ec], "withered-wood": ["clear", 0xfff2e4], "old-dojo": ["dust", 0xfff4e4], "bandit-camp": ["embers", 0xffe4dc, "fire"],
  forge: ["embers", 0xffeadc, "fire"], "lantern-valley": ["fireflies", 0xdfe8ff], "old-temple": ["fireflies", 0xe0f2ee], "kiln-heart": ["embers", 0xffe0d2, "fire"],
  "first-kilns": ["dust", 0xfff8e4], "wind-pass": ["gusts"], "stillfoot-falls": ["spray", 0xeefaff], "storm-rods": ["sparks", 0xdcd6ff, "storm"], "bell-quarry": ["dust", 0xfff4e2],
};
export const leavesFall = (place: Place): boolean => PLACE_LOOKS[place][0] === "clear";

/** The painted layers of a battlefield from back to front, and how the stylesheet knows them. The fighters stand before the last one. */
export function layersOf(place: Place): readonly (readonly [file: string, className: string])[] {
  const field = `field-${place}`, lives = PLACE_LOOKS[place][2];
  return [[`${field}-far`, "far"], ...(lives === "storm" ? [[`${field}-light`, "storm"] as const] : []), [field, "ground"], ...(lives === "fire" ? [[`${field}-light`, "fire"] as const] : []), [`${field}-front`, "front"]];
}
export function settle(stage: Stage, place: Place): void {
  const [air, light = 0xffffff] = PLACE_LOOKS[place];
  stage.air = air;
  stage.shine(light);
}
