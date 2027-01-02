import type { Body } from "../art/cast.ts";
import { castsFromAfar } from "../art/person.ts";
import type { Edge } from "../audio/sounds.ts";

/** What a fighter strikes with, for the ear. */
export const edgeOf = (look: Body): Edge => "creature" in look ? (look.creature === "hound" ? "claw" : look.creature === "moth" ? "paper" : "blunt")
  : castsFromAfar(look.person) ? "paper" : ["warden", "hammer", "staff", "cane", "none"].includes(look.person.tool) ? "blunt" : "blade";
