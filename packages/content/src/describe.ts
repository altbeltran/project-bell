import type { ActionDef, Effect, Element, ResonanceId, StatusId } from "@bell/engine";

/** Names as players see them. The ids are older and stay, because stored fights use them. */
export const ELEMENT_NAMES: Record<Element, string> = { ember: "Fire", thorn: "Wind", stone: "Earth", storm: "Lightning", tide: "Water" };

export const STATUS_NAMES: Record<StatusId, string> = {
  guard: "Guarding", might: "Might", evade: "Evasive", riposte: "Countering",
  bleed: "Bleeding", burn: "Burning", slow: "Slowed", sunder: "Sundered", blind: "Blinded",
};

export const RESONANCES: Record<ResonanceId, { name: string; text: string }> = {
  overtone: { name: "Overtone", text: "The hit lands 25% harder." },
  wildfire: { name: "Wildfire", text: "Burns the target and a second enemy." },
  rootbreak: { name: "Erosion", text: "Lowers the target's defence by 30%." },
  shatter: { name: "Shatter", text: "Destroys shields, or hits 25% harder if there is none." },
  conduction: { name: "Conduction", text: "Jumps to every other enemy, or hits 25% harder if alone." },
  steam: { name: "Steam", text: "The target misses a quarter of its attacks." },
};

const times = (n: number) => (n === 1 ? "1 turn" : `${n} turns`);

function effectText(e: Effect, a: ActionDef): string {
  switch (e.type) {
    case "ring": return `Leaves the target ringing with ${a.element ? ELEMENT_NAMES[a.element] : "sound"}.`;
    case "detonate": return "Sets off a ringing target.";
    case "delay": return "Pushes back the target's next turn.";
    case "exploit": return `${e.percent}% stronger against a weakened target.`;
    case "shield": return `Shields you for ${e.percent}% of your attack.`;
    case "announce": return "Prepares a heavy attack.";
    case "status": {
      // A status on yourself is used up by the turn you spend casting it
      const n = e.on === "self" ? Math.max(1, e.turns - 1) : e.turns;
      switch (e.status) {
        case "bleed": return `Bleeds for ${e.amount}% attack each turn, ${times(n)}.`;
        case "burn": return `Burns for ${e.amount}% attack each turn, ${times(n)}.`;
        case "slow": return `Slows by ${e.amount}% for ${times(n)}.`;
        case "sunder": return `Lowers defence by ${e.amount}% for ${times(n)}.`;
        case "blind": return `Attacks miss ${e.amount}% of the time for ${times(n)}.`;
        case "guard": return `Take ${e.amount}% less damage${a.effects.some((x) => x.type === "status" && x.status === "evade") ? " from the rest" : " until your next turn"}.`;
        case "might": return `Hit ${e.amount}% harder for your next ${times(n)}.`;
        case "evade": return `Dodge ${e.amount}% of attacks until your ${e.turns === 1 ? "next turn" : "turn after next"}, and strike back each time.`;
        case "riposte": return `Until your next turn, take 20% less and return ${e.amount}% of each hit.`;
      }
    }
  }
}

/** Player-facing rules text, built from the numbers themselves so the two can never disagree. */
export function describe(a: ActionDef): string {
  const parts = a.power > 0 ? [`Deals ${a.power}% damage.`] : [];
  for (const e of a.effects) parts.push(effectText(e, a));
  if (a.chakra < 0) parts.push(`Restores ${-a.chakra} chakra.`);
  return parts.join(" ");
}
