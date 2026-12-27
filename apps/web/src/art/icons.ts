import { ITEMS } from "@bell/content";
import type { ItemDef, Slot } from "@bell/content";
import { GOLD, PAPER, Pen, dark, svg } from "./pen.ts";

// Small pictures. Signs are flat and take their colour from the page; items are drawn like everything else.

/**
 * A sign on a 48 × 48 grid. Parts are separated by "|" and each starts with how it is painted:
 * p pale, t tinted, d dark, s pale line, u tinted line, n fine pale line.
 */
export type Sign = string;

export const JUTSU_SIGN: Record<string, Sign> = {
  strike: "t:M24 3L28 15L40 9L34 20L46 24L34 28L40 39L28 33L24 45L20 33L8 39L14 28L2 24L14 20L8 9L20 15Z|p:M15 22Q15 17 19 17H31Q35 17 35 22V28Q35 33 30 33H20Q15 33 15 28Z|n:M20 17V25M25 17V25M30 17V25",
  guard: "t:M24 4L41 10V24C41 34 33 41 24 45C15 41 7 34 7 24V10Z|p:M24 9L36 13.500V24C36 31 30.500 36 24 39.500Z|n:M12 15L24 11M24 9V40",
  "final-toll": "u:M8 12Q2 22 8 32M40 12Q46 22 40 32|p:M12 36C16 32 17 27 17 21C17 13 20 9 24 9C28 9 31 13 31 21C31 27 32 32 36 36Z|t:M20 38H28L24 44Z|d:M16 28.500H32V31H16Z|s:M22 8Q24 4 26 8",
  quickdraw: "p:M7 36L38 8L45 4L42 12L12 40Z|t:M5 38L10 33L15 38L10 43Z|u:M4 24L16 14M14 30L20 25M26 42L40 30",
  lacerate: "p:M10 6Q22 18 18 42Q12 22 10 6Z|p:M22 4Q34 18 30 44Q24 22 22 4Z|p:M34 6Q45 18 41 40Q36 22 34 6Z|t:M14 44Q10 39 14 34Q18 39 14 44Z|t:M27 47Q24 43 27 40Q30 43 27 47Z",
  "crescent-rush": "t:M8 42A24 24 0 0 0 42 8A22 22 0 1 1 8 42Z|p:M6 34A24 24 0 0 0 34 5A19 19 0 0 1 6 34Z|n:M20 44L45 30M30 45L44 38",
  "read-the-blade": "p:M4 20Q24 2 44 20Q24 36 4 20Z|t:M24 11A9 9 0 1 0 24 29A9 9 0 1 0 24 11Z|d:M24 13L27 20L24 27L21 20Z|u:M10 42H38M16 37H32",
  "first-seal": "p:M14 4H34V44L30 41L26 44L22 41L18 44L14 41Z|t:M24 10L30 19L24 28L18 19Z|u:M19 34H29M24 28V37",
  "second-seal": "p:M6 6H22V38L18 35L14 38L10 35L6 38Z|p:M26 10H42V42L38 39L34 42L30 39L26 42Z|t:M24 8L27.500 18L38 16L30 24L38 32L27.500 30L24 41L20.500 30L10 32L18 24L10 16L20.500 18Z",
  cataclysm: "t:M24 1L29 12L41 6L36 18L47 23L36 29L42 41L29 35L24 47L19 35L6 41L12 29L1 23L12 18L7 6L19 12Z|p:M24 12L27 20L35 18L30 24L35 31L27 28.500L24 37L21 28.500L13 31L18 24L13 18L21 20Z",
  "paper-ward": "p:M3 14L13 9L18 34L8 38Z|p:M19 6H29V34H19Z|p:M35 9L45 14L40 38L30 34Z|u:M24 11V28M20 18H28M10 17L13 30M38 17L35 30|t:M10 43H38V46H10Z",
  "needle-fan": "p:M24 44L2 20L5 17Z|p:M24 44L11 9L15 7Z|p:M24 44L22 2H26Z|p:M24 44L33 7L37 9Z|p:M24 44L43 17L46 20Z|t:M24 45A6 6 0 1 0 24 33A6 6 0 1 0 24 45Z",
  "false-step": "t:M14 6A6 6 0 1 0 14 18A6 6 0 1 0 14 6ZM6 44L8 22H20L22 44H17L14 32L11 44Z|p:M31 4A6 6 0 1 0 31 16A6 6 0 1 0 31 4ZM22 42L24 20H38L40 42H35L31 30L27 42Z",
  "mirage-knot": "s:M24 24C12 6 2 14 6 24C10 34 18 32 24 24C30 16 38 14 42 24C46 34 36 42 24 24|u:M24 24C6 36 14 46 24 42C34 38 32 30 24 24C16 18 14 10 24 6C34 2 42 12 24 24",
  "thousand-petals": "p:M24 22Q14 10 24 2Q34 10 24 22ZM26 23Q37 12 45 21Q38 32 26 23ZM25 26Q39 31 35 42Q22 40 25 26ZM22 26Q26 40 13 42Q9 31 22 26ZM22 23Q10 32 3 21Q11 12 22 23Z|t:M24 19A5 5 0 1 0 24 29A5 5 0 1 0 24 19Z",
  sunder: "p:M14 24V11Q14 8 16.500 8T19 11V20V6Q19 3 21.500 3T24 6V20V7Q24 4 26.500 4T29 7V21V11Q29 8 31.500 8T34 11V28Q34 41 23 41Q16 41 12 33L7 25Q6 21 9 21Q12 21 14 26Z|u:M38 6L42 14L37 20L43 28L38 36M24 26L20 31L25 35",
  bulwark: "t:M24 2L43 13V35L24 46L5 35V13Z|p:M24 8L37.500 16V24L24 32L10.500 24V16Z|d:M22.500 9H25.500V31H22.500Z|n:M11 29L24 37L37 29",
  "answering-stance": "s:M8 18A17 17 0 0 1 38 14|p:M43 20L31 19L40 9Z|u:M40 30A17 17 0 0 1 10 34|t:M5 28L17 29L8 39Z|p:M24 17L29 24L24 31L19 24Z",
  "mountain-fall": "p:M2 42L17 14L23 23L30 10L46 42Z|t:M17 14L23 23L20 28L15 23L11 26ZM30 10L37 24L31 21L26 26L25 19Z|u:M24 2V9M16 3V8M32 2V5",
  "cinder-kiss": "t:M24 3C27 14 38 19 38 31A14 14 0 0 1 10 31C10 23 15 20 17 14C19 18 20 20 23 21C21 14 22 8 24 3Z|p:M24 23C26 29 31 31 31 36A7 7 0 0 1 17 36C17 31 22 29 24 23Z",
  "kiln-breath": "t:M4 20C16 22 20 8 34 6C28 12 32 16 44 12C38 20 40 24 46 26C38 28 38 32 44 38C32 36 28 38 34 44C20 42 16 28 4 30Z|p:M4 22C14 23 20 17 28 16C25 20 28 23 35 24C28 26 26 29 30 33C20 32 14 27 4 28Z",
  "briar-seal": "s:M4 18H28A7 7 0 1 0 21 11M4 26H37A7 7 0 1 1 30 33|u:M8 34H20A5 5 0 1 1 15 39",
  "splitting-root": "p:M4 10Q28 4 45 16Q28 12 4 10Z|p:M2 24Q26 17 46 28Q26 25 2 24Z|p:M6 38Q26 31 44 41Q26 39 6 38Z|u:M10 17H26M8 31H24",
  "pebble-omen": "p:M12 40Q8 32 18 30H32Q41 32 37 40Q32 44 24 44Q15 44 12 40Z|t:M16 28Q13 21 21 19H29Q36 21 33 28Q28 30 24 30Q19 30 16 28Z|p:M20 17Q18 11 24 10Q30 11 28 17Q24 19 20 17Z|u:M8 12A20 20 0 0 1 15 4M40 12A20 20 0 0 0 33 4",
  "falling-gate": "p:M4 8Q24 13 44 8L42 15Q24 19 6 15Z|p:M11 16H17L16 44H9ZM31 16H37L39 44H32Z|t:M8 22H40V26H8Z|u:M20 32L24 37L21 42M28 31L27 36",
  "static-thread": "s:M3 30L12 16L17 30L25 10L30 30L36 18L45 26|u:M8 40L16 34L22 41L30 35L38 40|p:M25 5A4 4 0 1 0 25 13A4 4 0 1 0 25 5Z",
  skybreak: "p:M27 14L13 30H22L18 46L36 25H26L31 14Z|t:M12 16A8 8 0 0 1 13 2A11 11 0 0 1 33 3A7 7 0 0 1 37 16Z",
  undertow: "s:M4 26C4 12 18 4 30 8C44 13 44 32 31 36C20 39 12 30 17 22C21 16 30 18 29 25|u:M4 42Q12 36 20 42T36 42T46 40",
  "drowned-moon": "p:M26 4A13 13 0 1 0 37 22A11 11 0 0 1 26 4Z|t:M2 32Q10 26 18 32T34 32T46 31V37Q38 42 30 37T14 37T2 38Z|u:M6 44Q14 40 22 44T38 44",
};

export const SIGN = {
  village: "p:M4 20Q14 20 24 6Q34 20 44 20L41 25H7Z|p:M10 27H38V43H28V33H20V43H10Z",
  missions: "p:M10 6H36Q41 6 41 11V14H34V37Q34 42 29 42H12Q7 42 7 37V35H14V11Q14 6 10 6Z|d:M18 14H30V17H18ZM18 21H30V24H18ZM18 28H26V31H18Z",
  ninja: "p:M24 4C36 4 41 13 41 24C41 36 33 44 24 44C15 44 7 36 7 24C7 13 12 4 24 4Z|d:M11 19Q24 14 37 19Q38 25 35 28Q24 24 13 28Q10 25 11 19Z|p:M15 21L22 23L16 25ZM33 21L26 23L32 25Z",
  gear: "p:M30 4L44 18L38 24L34 20L18 36L12 30L28 14L24 10Z|p:M10 32L16 38L8 46L2 40Z",
  training: "s:M24 5A19 19 0 1 0 24 43A19 19 0 1 0 24 5ZM24 14A10 10 0 1 0 24 34A10 10 0 1 0 24 14Z|p:M24 20A4 4 0 1 0 24 28A4 4 0 1 0 24 20Z",
  settings: "p:M20 3H28L29.500 9L34 11.500L40 9.500L44 16.500L39.500 21V27L44 31.500L40 38.500L34 36.500L29.500 39L28 45H20L18.500 39L14 36.500L8 38.500L4 31.500L8.500 27V21L4 16.500L8 9.500L14 11.500L18.500 9Z|d:M24 17A7 7 0 1 0 24 31A7 7 0 1 0 24 17Z",
  lock: "s:M15 22V15A9 9 0 0 1 33 15V22|p:M9 21H39V42H9Z|d:M22 28H26V36H22Z",
  done: "s:M7 25L19 37L42 10",
  log: "s:M8 10H40M8 20H40M8 30H28M8 40H34",
  dice: "p:M9 9H39V39H9Z|d:M16 16A3 3 0 1 0 16.100 16ZM32 16A3 3 0 1 0 32.100 16ZM24 24A3 3 0 1 0 24.100 24ZM16 32A3 3 0 1 0 16.100 32ZM32 32A3 3 0 1 0 32.100 32Z",
  gold: "t:M24 3A21 21 0 1 0 24 45A21 21 0 1 0 24 3Z|d:M24 9A15 15 0 1 0 24 39A15 15 0 1 0 24 9Z|t:M16 33C19 30 19 27 19 23C19 17 21 14 24 14C27 14 29 17 29 23C29 27 29 30 32 33Z",
  xp: "t:M24 2L30 17L46 18L33 28L38 44L24 35L10 44L15 28L2 18L18 17Z",
  strength: "p:M10 20Q10 14 16 14H34Q40 14 40 20V28Q40 38 30 38H20Q10 38 10 28Z|d:M16.500 14H18.500V25H16.500ZM24 14H26V25H24ZM31.500 14H33.500V25H31.500Z|t:M18 38H32V45H18Z",
  vitality: "p:M24 43L7 26C0 17 7 6 16 7C20 7 23 10 24 13C25 10 28 7 32 7C41 6 48 17 41 26Z|d:M11 23H18L21 17L26 30L29 23H37V26H31L26 37L21 24L20 26H11Z",
  chakra: "s:M24 5A19 19 0 1 1 5 24|p:M24 12C34 14 36 26 28 32C32 24 26 20 24 24C22 20 16 24 20 32C12 26 14 14 24 12Z",
  resolve: "p:M24 4L41 10V24C41 34 33 41 24 45C15 41 7 34 7 24V10Z|d:M24 12L34 15.500V24C34 30 29 34.500 24 37Z",
  swiftness: "p:M18 4H30L28 22L40 32Q45 37 43 42H12Q9 34 14 28Z|s:M2 12H12M2 21H10M2 30H8",
  precision: "s:M24 8A16 16 0 1 0 24 40A16 16 0 1 0 24 8ZM24 1V13M24 35V47M1 24H13M35 24H47|p:M24 19A5 5 0 1 0 24 29A5 5 0 1 0 24 19Z",
  weapon: "p:M6 36L36 6L44 4L42 12L12 42Z|p:M4 34L14 44L10 47L1 38Z",
  head: "p:M5 28C5 12 14 5 24 5C34 5 43 12 43 28L38 30C30 24 18 24 10 30Z|p:M18 32H30L28 42H20Z",
  body: "p:M14 5L20 9H28L34 5L46 14L40 24L36 21V43H12V21L8 24L2 14Z",
  hands: "p:M12 22V9H18V20V5H24V20V7H30V21V12H36V30Q36 38 30 40V46H16V40Q8 36 6 24L10 20Z",
  feet: "p:M12 4H26V26L42 32Q46 35 45 40H8Q8 22 12 4Z|d:M12 14H26V17H12ZM12 21H26V24H12Z",
  charm: "s:M12 4Q24 20 36 4|p:M12 38C16 34 16 30 16 26C16 19 19 15 24 15C29 15 32 19 32 26C32 30 32 34 36 38Z|p:M20 41H28L24 47Z",
} as const satisfies Record<string, Sign>;
export type SignId = keyof typeof SIGN;
export const SLOT_SIGN: Record<Slot, SignId> = { weapon: "weapon", head: "head", body: "body", hands: "hands", feet: "feet", charm: "charm" };

// ───────────── Items, 96 × 96 ─────────────

const FORGED = [{ metal: "#a9b0c2", grip: "#5a4a6e", trim: "#8a7350" }, { metal: "#c3cad8", grip: "#8c2f36", trim: GOLD }, { metal: "#ffd9a0", grip: "#7a2618", trim: "#ff7a2d" }] as const;
type Metal = (typeof FORGED)[number];

const WEAPON: Record<string, (p: Pen, m: Metal, tier: number) => void> = {
  edge: (p, m, tier) => p.group("translate(48 48) rotate(-45)", () => {
    const l = 26 + tier * 8;
    p.shape(`M-14 -6Q${l - 14} -9 ${l} 3Q${l - 14} 5 -14 6Z`, m.metal, [[`M-16 1Q${l - 14} 1 ${l + 2} 4V9H-16Z`, dark(m.metal, 0.38)], [`M-14 -4Q${l - 20} -6 ${l - 6} 0L-14 -2Z`, "#ffffff", 0.6]]);
    p.shape("M-20 -12H-13V12H-20Z", m.trim, [], 2.6).shape("M-46 -5H-20V5H-46Z", m.grip, [["M-46 1H-20V6H-46Z", dark(m.grip, 0.4)]], 2.8).line("M-42 -4L-36 4M-34 -4L-28 4M-26 -4L-21 3", 2, m.trim);
  }),
  weaver: (p, m) => {
    for (const [x, y, r] of [[34, 52, -20], [62, 52, 18], [48, 46, 0]] as const) p.group(`translate(${x} ${y}) rotate(${r})`, () => p.shape("M-13 -34H13V34L7 29L0 34L-7 29L-13 34Z", PAPER, [["M-14 -34H-5V36H-14Z", dark(PAPER, 0.28)]], 3));
    p.line("M48 20V60M40 30H56M42 42H54", 4, m.trim).shape("M48 46L56 56L48 66L40 56Z", m.grip, [], 2.2);
  },
  veil: (p, m) => {
    p.shape("M48 82L8 40C20 14 76 14 88 40Z", m.grip, [["M48 82L8 40C12 32 18 26 26 22Z", dark(m.grip, 0.42)], ["M12 42C26 22 70 22 84 42L78 48C66 32 30 32 18 48Z", m.trim]]);
    p.line("M48 82L22 26M48 82L36 21M48 82V20M48 82L60 21M48 82L74 26", 2.4).line("M48 82L10 41M48 82L86 41", 5).line("M48 82L10 41M48 82L86 41", 2.6, m.metal).dot(48, 82, 5, m.trim, 5, 2.4);
  },
  warden: (p, m) => {
    p.shape("M24 84L20 54Q18 44 26 38V22Q26 14 34 14H62Q74 14 76 26V44Q76 54 68 58L64 84Z", m.metal, [["M16 84V40Q24 44 28 58L32 88H16Z", dark(m.metal, 0.42)], ["M30 20Q34 16 40 16H60Q70 18 72 26Q60 20 30 26Z", "#ffffff", 0.45]]);
    p.line("M38 15V40M50 14V41M62 15V41M26 41H74", 3.2).shape("M22 62H67L66 70H23Z", m.grip, [], 2.6).shape("M22 76H66L65 83H24Z", m.grip, [], 2.6).dot(48, 52, 5, m.trim, 5, 2.4);
  },
};

const PIECE: Record<string, (p: Pen) => void> = {
  "wardens-hood": (p) => p.shape("M14 82C10 40 22 10 50 10C76 10 88 40 82 82L64 74C70 52 64 36 50 34C34 36 28 54 34 76Z", "#3d6250", [["M8 84C8 40 20 12 44 10C24 28 22 60 34 80Z", dark("#3d6250", 0.45)]]).shape("M34 76C28 54 34 36 50 34C64 36 70 52 64 74L49 84Z", "#1b1226").line("M42 80L49 88L58 79", 3.4, GOLD),
  "travel-coat": (p) => p.shape("M34 12L48 20L62 12L88 30L78 50L68 44L72 86H24L28 44L18 50L8 30Z", "#7a5136", [["M8 30L34 12L40 16L34 88H20V44L16 52Z", dark("#7a5136", 0.42)]]).shape("M34 12L48 20L62 12L58 30L48 40L38 30Z", "#d9c49a", [], 2.8).line("M48 40V86", 3).dot(54, 52, 2.6, GOLD).dot(54, 64, 2.6, GOLD).shape("M26 60H70L71 68H25Z", "#4a2f22", [], 2.4),
  "forge-wraps": (p) => { for (const [x, r] of [[34, -12], [64, 10]] as const) p.group(`translate(${x} 50) rotate(${r})`, () => p.shape("M-13 -34H13L15 -4Q17 12 10 20V34H-10V20Q-17 10 -15 -4Z", "#8c5a3a", [["M-18 -36H-4V36H-18Z", dark("#8c5a3a", 0.42)]]).line("M-13 -24L13 -18M-14 -12L14 -6M-14 0L14 6M-10 14L10 18", 3, "#ff8a3d")); },
  "ash-sandals": (p) => { for (const [x, y] of [[32, 42], [64, 54]] as const) p.shape(`M${x - 14} ${y - 26}Q${x} ${y - 38} ${x + 14} ${y - 26}Q${x + 18} ${y} ${x + 12} ${y + 24}Q${x} ${y + 34} ${x - 12} ${y + 24}Q${x - 18} ${y} ${x - 14} ${y - 26}Z`, "#cbb07a", [[`M${x - 20} ${y - 34}H${x - 5}V${y + 34}H${x - 20}Z`, dark("#cbb07a", 0.4)]]).line(`M${x} ${y - 22}L${x - 14} ${y + 2}M${x} ${y - 22}L${x + 14} ${y + 2}`, 7).line(`M${x} ${y - 22}L${x - 14} ${y + 2}M${x} ${y - 22}L${x + 14} ${y + 2}`, 3.6, "#a5382e"); },
  "moth-lantern": (p) => p.line("M48 6V18", 4).shape("M34 34C20 20 8 22 6 34C6 52 20 60 36 58Z M62 34C76 20 88 22 90 34C90 52 76 60 60 58Z", "#c4553a", [["M20 36A6 6 0 1 0 20.100 36Z M76 36A6 6 0 1 0 76.100 36Z", "#ffd27a"]]).shape("M34 26H62L68 44L62 70H34L28 44Z", "#ffd27a", [["M26 26H40L36 72H28Z", "#ff9d45"]]).line("M48 26V70M30 44H66", 2.6, "#a8481f").shape("M32 18H64V27H32Z M34 69H62V77H34Z", "#4a2f3b", [], 2.8).line("M48 78V90", 4, "#d2432f"),
  "cracked-bell": (p) => p.line("M34 16Q48 -2 62 16", 4.6, "#6c4a80").shape("M16 74C26 64 26 52 27 42C28 26 36 16 48 16C60 16 68 26 69 42C70 52 70 64 80 74Z", "#b9832f", [["M12 76C24 64 24 50 26 40C28 26 34 18 42 16C36 34 38 60 34 76Z", dark("#b9832f", 0.45)]]).line("M27 56H69M22 66H74", 3.4, dark("#b9832f", 0.5)).line("M56 18L50 32L60 42L52 54L58 72", 4).line("M56 18L50 32L60 42L52 54L58 72", 1.6, "#b9a0ff").shape("M42 76H54L48 88Z", GOLD, [], 2.8),
};

function drawItem(item: ItemDef): string {
  const p = new Pen(item.id);
  if (item.discipline) { const tier = { common: 0, fine: 1, rare: 2 }[item.rarity]; WEAPON[item.discipline]!(p, FORGED[tier]!, tier); } else PIECE[item.id]?.(p);
  return svg(p.out, "0 0 96 96");
}
/** Every item as a picture, drawn the first time it is needed. */
const drawn = new Map<string, string>();
export function itemArt(id: string): string {
  const known = drawn.get(id);
  if (known) return known;
  const item = ITEMS.find((i) => i.id === id), art = item ? drawItem(item) : svg("", "0 0 96 96");
  drawn.set(id, art);
  return art;
}
