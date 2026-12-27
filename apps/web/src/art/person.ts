import type { Appearance, Discipline } from "@bell/content";
import type { Element } from "@bell/engine";
import { CLOTH, ELEMENT_COLOR, EYES, HAIR, SKIN } from "./palette.ts";
import { GOLD, INK, PAPER, Pen, dark, light, mix, svg, tube } from "./pen.ts";
import type { Point } from "./pen.ts";

// Everyone with two arms and two legs. Drawn on a 480 × 720 grid, feet at y = 700, facing right, in layers
// that turn around fixed points. Painted artwork on the same grid could replace any layer.

export type Trait = "beard" | "white-beard" | "bald" | "scar" | "hood" | "mouthless" | "bandit-mask" | "apron" | "robe" | "patch" | "old" | "captain";
export type Tool = Discipline | "dagger" | "hammer" | "mute-bell" | "cane" | "none";

export interface PersonLook extends Appearance {
  tool: Tool;
  /** 1 to 3: from the academy, from the forge, from the Kiln Mother. */
  tier: number;
  colors: readonly [string, string];
  traits?: readonly Trait[];
}

export const LAYERS = ["back", "farArm", "legs", "torso", "head", "arm", "float"] as const;
export type Layer = (typeof LAYERS)[number];
export type Layers = Record<Layer, string>;

/** Where each layer turns. */
export const PIVOT: Record<Layer, Point> = { back: [240, 236], farArm: [290, 254], legs: [248, 400], torso: [248, 420], head: [248, 222], arm: [206, 256], float: [250, 320] };

export const playerLook = (appearance: Appearance, discipline: Discipline, elements: readonly Element[], tier = 1): PersonLook =>
  ({ ...appearance, tool: discipline, tier, colors: [ELEMENT_COLOR[elements[0] ?? "ember"], ELEMENT_COLOR[elements[1] ?? elements[0] ?? "ember"]] });

// ───────────── Hair: behind the head, and in front of it ─────────────

const HAIR_BACK: Record<Appearance["hair"], string> = {
  windswept: "M214 200L190 214L194 190L160 196L184 168L148 158L184 144L156 116L196 118L190 82L222 98L236 66L258 92L286 74L286 102L308 108L296 130L292 170L250 206Z",
  topknot: "M208 176C196 130 214 96 254 94C288 94 300 118 294 152L250 190Z M232 100C210 88 204 62 224 48C246 36 268 50 266 72C264 90 254 100 246 102Z",
  long: "M206 130C200 96 226 82 254 84C288 86 304 108 300 150C300 200 306 250 298 296L282 268L270 330C250 360 214 372 176 366L192 340L156 344C184 300 196 240 200 190Z",
  bob: "M200 214C188 180 188 120 214 98C240 78 286 84 300 116C308 146 304 190 296 218L280 204L250 214L220 206Z",
  braid: "M208 184C194 140 208 96 252 92C290 92 302 122 296 160L250 200Z",
  cropped: "M210 168C202 124 220 98 252 96C284 96 298 116 294 146L250 180Z",
  undercut: "M212 168C206 128 220 100 252 96C284 94 300 116 296 148L250 180Z",
  "twin-tails": "M206 170C192 128 212 94 252 92C290 92 304 120 298 156L250 190Z M214 128C176 118 146 152 150 204C152 250 132 286 112 310C150 310 190 280 192 232C194 196 208 170 222 156Z M294 124C326 122 340 156 334 200C332 236 346 262 362 278C330 284 302 256 304 214C304 184 296 160 288 148Z",
};

const HAIR_FRONT: Record<Appearance["hair"], { shape: string; strands: string }> = {
  windswept: { shape: "M206 172C196 126 214 92 252 90C290 88 306 116 298 150L290 134L287 154L276 126L268 150L256 122L246 156L236 128L226 158L220 142L214 178Z", strands: "M236 96C224 106 218 118 217 134M256 94C252 104 250 112 251 122M276 98C278 106 280 114 281 124" },
  topknot: { shape: "M207 170C198 128 218 92 254 91C290 92 302 118 296 148C290 128 278 118 262 116C244 116 226 124 220 144L216 176L211 178Z", strands: "M222 130C228 114 238 104 246 98M242 118C246 108 250 102 252 98M268 116C268 108 264 102 262 98" },
  long: { shape: "M206 236C196 200 194 128 220 102C244 82 286 86 298 116C302 140 300 170 298 196L290 178C292 160 290 146 284 134C276 128 268 122 264 112C256 132 236 142 226 148C220 168 222 206 214 240Z", strands: "M264 112C258 122 246 130 234 134M214 142C210 164 210 190 212 214M264 112C272 120 282 124 290 130" },
  bob: { shape: "M200 208C190 168 194 118 218 100C244 80 290 86 300 118C306 140 304 168 300 190L291 184C293 164 291 152 288 146L214 148C216 170 218 192 212 212Z", strands: "M232 104C224 116 222 130 222 146M252 98C248 112 246 130 247 146M274 102C274 116 272 130 272 146" },
  braid: { shape: "M206 176C196 130 214 92 252 90C292 90 304 120 298 160L290 146C286 132 276 122 260 114C246 130 228 138 222 146L216 184Z", strands: "M260 114C250 124 238 130 228 134M240 98C228 106 220 118 216 130" },
  cropped: { shape: "M208 164C202 122 220 96 252 94C286 94 300 116 295 144L286 128L276 132L268 122L256 130L246 122L236 132L226 128L220 146L214 166Z", strands: "M232 106L228 116M250 102L249 112M268 104L271 114M220 124L216 134" },
  undercut: { shape: "M228 130C212 108 228 84 262 84C300 84 314 112 300 152C296 138 288 130 278 126C262 130 244 130 228 130Z", strands: "M240 104C256 96 276 98 290 114M236 118C254 110 274 112 290 128" },
  "twin-tails": { shape: "M206 178C196 130 212 92 252 90C292 90 306 118 299 156L291 146C288 136 284 130 278 128L272 144L262 122L252 146L242 124L230 148L222 142L216 186Z", strands: "M252 92L252 120M230 100C222 112 218 124 217 138M276 98C284 108 288 118 289 130" },
};

function drawHead(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const skin = SKIN[look.skin], hair = HAIR[look.hairColor], shade = dark(skin, 0.3), covered = has("mouthless") || has("hood"), bald = has("bald");
  // Ear, then face
  p.shape("M214 160C202 154 199 170 206 180C210 188 216 188 218 184Z", skin, [["M210 164C206 168 208 178 214 180", shade]], 3);
  p.shape("M210 136C207 160 211 182 224 196C236 208 250 217 260 217C271 214 283 199 288 181C292 165 292 150 289 134C284 100 214 98 210 136Z", bald ? skin : skin, [
    ["M206 130L222 130C220 160 224 186 262 220L240 224C216 206 204 180 206 130Z", shade, 0.75],
    // The shadow the hair casts on the forehead
    ...(bald ? [] : [["M204 96H296V146C286 136 276 134 268 138C252 132 236 140 222 156L206 164Z", shade, 0.7] as const]),
  ]);
  if (bald) p.line("M232 112C240 104 256 102 268 106", 3, light(skin, 0.5), 0.7);

  if (!has("mouthless")) {
    drawEyes(p, look, has);
    p.line("M271 172C274 178 275 182 270 184", 2, dark(skin, 0.55));
    const mouth = { calm: "M255 198C260 200 266 199 270 197", fierce: "M253 199C259 195 266 195 271 198", bright: "M252 195C258 204 268 203 272 194Z" }[look.face];
    if (look.face === "bright") p.shape(mouth, "#8c2f36", [["M250 194H274V197H250Z", "#fff6ea"]], 2.2); else p.line(mouth, 2.6, dark(skin, 0.65));
    p.line("M222 186C226 188 230 188 232 187M280 186L284 185", 5, "#e8705a", 0.22);
  }
  if (has("old")) p.line("M228 180C232 186 234 190 233 196M278 178C278 184 277 188 275 190M226 142C232 139 240 139 246 141M228 176L222 180", 1.8, dark(skin, 0.45));
  if (has("scar")) p.line("M238 140L250 184", 3, "#b4584c").line("M240 152L247 150M243 166L251 163", 2, "#b4584c");

  if (look.accessory === "face-paint") p.shape("M224 178L238 176L226 188Z M282 176L289 174L284 186Z", look.colors[0], [], 0).line("M254 122L254 134M260 121L261 135", 3, look.colors[0]);
  if (has("beard") || has("white-beard")) {
    const b = has("white-beard") ? "#e4e1ea" : hair, long = has("white-beard") ? "M212 176C214 216 226 250 254 268C276 246 288 214 288 178C280 188 272 192 262 190C246 194 226 190 212 176Z" : "M212 174C214 206 232 230 258 234C278 226 287 202 288 178C282 190 272 192 262 190C246 194 226 190 212 174Z";
    p.shape(long, b, [["M210 170L232 196C240 220 250 240 254 270L226 250Z", dark(b, 0.3)]]).line("M252 199C258 201 266 200 270 198", 2.6, INK).line("M244 206C248 220 252 230 256 238M264 204C266 214 266 224 264 232", 1.8, dark(b, 0.4));
  }
  if (look.accessory === "half-mask" || has("bandit-mask")) {
    const c = has("bandit-mask") ? "#4a3b44" : dark(CLOTH[look.cloth], 0.25);
    p.shape("M211 172C228 184 258 184 290 170C290 190 276 214 260 220C240 220 214 206 211 172Z", c, [["M206 170L232 184C236 202 246 214 258 222H220Z", dark(c, 0.35)]]).line("M270 178L275 190M240 184C244 194 250 200 256 204", 1.8, dark(c, 0.5));
  }
  if (has("mouthless")) {
    p.shape("M208 134C204 176 222 214 258 222C284 210 296 172 291 132C280 98 216 98 208 134Z", "#ece7e6", [["M202 120L228 128C222 170 234 204 262 226H214Z", "#b5a9c4"]], 3.6);
    p.shape("M228 160C236 152 248 154 252 162C244 168 234 168 228 160Z M270 160C275 154 284 155 287 161C282 167 274 167 270 160Z", INK, [], 0);
    p.line("M262 112L258 132L264 146L259 160", 2.4, "#6a5a7a").line("M240 172L238 196M281 172L280 190", 3, "#b9a0ff", 0.9);
  }
  if (!bald && !has("hood")) {
    const h = HAIR_FRONT[look.hair], deep = dark(hair, 0.4);
    if (look.hair === "undercut") p.shape("M210 160C206 126 216 108 232 104L236 128C224 134 220 144 217 164Z", mix(skin, hair, 0.55), [], 2.6);
    p.shape(h.shape, hair, [["M196 90H222C212 120 210 150 214 190H196Z", deep, 0.8]]);
    p.line(h.strands, 2, deep).line("M226 112C240 101 264 99 282 108", 5, light(hair, 0.45), 0.55);
  }
  if (look.accessory === "earrings" && !covered) p.line("M210 186L209 194", 2, GOLD).shape("M203 194H215L213 206H205Z", GOLD, [], 2);
  drawHeadband(p, look, covered || bald);
  if (has("hood")) {
    const c = dark(CLOTH[look.cloth], 0.15);
    p.shape("M196 236C176 180 184 96 246 76C300 74 316 122 306 176C304 200 300 214 292 226C298 190 298 154 286 134C262 116 226 120 216 142C208 172 214 206 226 236Z", c, [["M190 240C172 170 186 100 246 76L236 96C204 120 202 180 214 240Z", dark(c, 0.35)]], 3.6).line("M216 142C226 120 262 116 286 134", 3, light(c, 0.3), 0.6);
  }
  if (has("patch")) p.shape("M224 156L254 154L250 178L232 180Z", INK).line("M210 144L226 158M253 156L292 146", 3);
}

function drawEyes(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const iris = EYES[look.eyes], fierce = look.face === "fierce", bright = look.face === "bright", hair = HAIR[look.hairColor];
  const brow = has("white-beard") ? "#dcd8e4" : has("bald") ? "#3a2c30" : dark(hair, 0.35);
  // Narrower when fierce, taller when bright
  const lid = fierce ? 5 : bright ? -1.5 : 1.5, y = 166;
  const eye = (l: number, r: number, inner: 1 | -1) => {
    const w = r - l, c = (l + r) / 2, top = y - 12 + lid, slant = fierce ? 3.5 * inner : 0;
    const white = `M${l} ${y + 1 - slant * 0.6}Q${l + w * 0.18} ${top - slant} ${c + 1} ${top}Q${r - w * 0.1} ${top + slant} ${r} ${y - 1 + slant * 0.6}Q${r - w * 0.16} ${y + 10} ${c} ${y + 10.5}Q${l + w * 0.14} ${y + 9} ${l} ${y + 1 - slant * 0.6}Z`;
    const rx = w * 0.31, x = c + 1.5, e = (cx: number, cy: number, a: number, b: number) => `M${cx - a} ${cy}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0Z`;
    p.shape(white, "#fffaf2", [
      [e(x, y, rx, 11), iris], [`M${x - 14} ${y - 14}H${x + 14}V${y - 2}Q${x} ${y + 2} ${x - 14} ${y - 2}Z`, dark(iris, 0.6), 0.85],
      [e(x, y + 0.5, rx * 0.42, 5), INK], [e(x, y + 6.5, rx * 0.6, 2.6), light(iris, 0.6), 0.9], [e(x - rx * 0.4, y - 4.5, rx * 0.36, 2.9), "#ffffff"],
    ], 0);
    p.line(`M${l - 1.5} ${y + 2 - slant * 0.6}Q${l + w * 0.18} ${top - 1.5 - slant} ${c + 1} ${top - 1}Q${r - w * 0.1} ${top - 0.5 + slant} ${r + 1} ${y - 1 + slant * 0.6}`, 4, INK);
    p.line(`M${l + w * 0.3} ${y + 11}Q${c} ${y + 12} ${r - w * 0.24} ${y + 10}`, 1.6, INK, 0.7);
  };
  eye(228, 254, -1);
  eye(271, 289, 1);
  const lift = bright ? -4 : 0;
  p.line(fierce ? "M224 142Q238 144 254 153" : `M224 ${147 + lift}Q236 ${139 + lift} 253 ${144 + lift}`, 4.6, brow);
  p.line(fierce ? "M271 153Q280 146 289 143" : `M271 ${144 + lift}Q280 ${139 + lift} 289 ${144 + lift}`, 4.2, brow);
}

function drawHeadband(p: Pen, look: PersonLook, hidden: boolean) {
  if (hidden || look.headband === "none") return;
  const [main] = look.colors, band = "M207 140C230 128 272 124 296 132L297 146C272 138 232 142 208 154Z";
  if (look.headband === "cloth") p.shape(band, main, [["M200 146C230 134 272 132 300 140V150H200Z", dark(main, 0.35)]], 2.8);
  if (look.headband === "cord") {
    p.line("M207 146C232 134 272 130 296 137", 8, INK).line("M207 146C232 134 272 130 296 137", 4.4, PAPER).line("M216 141L220 145M230 137L234 141M246 134L250 138M280 132L283 136", 2, "#b13a33");
    p.line("M266 136L266 142", 2, GOLD).shape("M260 142C260 136 272 136 272 142L274 152H258Z", GOLD, [], 2.2).dot(266, 153, 2, INK);
  }
  if (look.headband === "crest") {
    p.line("M207 147C232 135 272 131 296 138", 9, INK).line("M207 147C232 135 272 131 296 138", 5, dark(main, 0.15));
    // A crescent of forged brass, open at the top like the ring between the realms
    p.shape("M250 138C238 124 238 106 248 92C247 112 256 122 267 123C279 121 287 111 286 93C295 105 295 122 284 137L267 147Z", GOLD, [["M236 90H256C250 112 256 126 267 132V148H240Z", dark(GOLD, 0.4)], ["M267 123C279 121 287 111 286 93L290 100C292 116 284 128 268 130Z", light(GOLD, 0.6)]], 2.6).dot(267, 135, 4, main, 4, 2);
  }
}

// ───────────── Body ─────────────

function drawLegs(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const cloth = CLOTH[look.cloth], trousers = look.outfit === "mystic" ? mix(cloth, "#20183a", 0.55) : mix(cloth, "#2a2440", 0.68), wrap = has("captain") ? "#3a3146" : "#b7a88e";
  const leg = (hip: Point, knee: Point, ankle: Point, far: boolean) => {
    const t = far ? dark(trousers, 0.35) : trousers, w = far ? dark(wrap, 0.45) : wrap, [ax, ay] = ankle;
    p.shape(`M${ax - 17} ${ay - 22}L${ax + 16} ${ay - 22}L${ax + 17} ${ay + 10}Q${ax + 50} ${ay + 18} ${ax + 58} ${ay + 40}L${ax - 24} ${ay + 40}Q${ax - 24} ${ay + 10} ${ax - 17} ${ay - 22}Z`, far ? "#1d1728" : "#2b2238", [[`M${ax - 26} ${ay + 32}H${ax + 60}V${ay + 41}H${ax - 26}Z`, "#6b5a48"], [`M${ax - 24} ${ay - 8}H${ax + 20}V${ay}H${ax - 24}Z`, "#6b5a48", 0.8]]);
    p.shape(tube([[knee[0] - 3, knee[1] - 24], [(knee[0] + ax) / 2 - 4, (knee[1] + ay) / 2], ankle], [40, 38, 27]), w, [[tube([[knee[0] - 19, knee[1] - 20], [(knee[0] + ax) / 2 - 20, (knee[1] + ay) / 2], [ax - 14, ay]], [20, 20, 14]), dark(w, 0.35), 0.8]]);
    for (let i = 0; i < 5; i++) { const k = 0.24 + i * 0.17, x = knee[0] + (ax - knee[0]) * k - 3, y = knee[1] + (ay - knee[1]) * k; p.line(`M${x - 18 + i * 1.2} ${y - 5}Q${x} ${y + 7} ${x + 17 - i} ${y - 8}`, 1.8, dark(w, 0.5)); }
    p.shape(tube([hip, [(hip[0] + knee[0]) / 2 - (far ? -8 : 8), (hip[1] + knee[1]) / 2], [knee[0], knee[1] + 8]], [66, 64, 52]), t, [[tube([[hip[0] - 26, hip[1]], [(hip[0] + knee[0]) / 2 - 32, (hip[1] + knee[1]) / 2], [knee[0] - 20, knee[1] + 8]], [34, 30, 24]), dark(t, 0.4), 0.8]]);
    p.line(`M${knee[0] - 14} ${knee[1] - 16}Q${knee[0] + 2} ${knee[1] - 8} ${knee[0] + 18} ${knee[1] - 20}M${hip[0] - 4} ${hip[1] + 40}Q${hip[0] + 10} ${hip[1] + 56} ${hip[0] + 20} ${hip[1] + 58}`, 2, dark(t, 0.55));
  };
  leg([278, 398], [308, 520], [322, 660], true);
  leg([226, 398], [200, 526], [178, 660], false);
}

function drawTorso(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const cloth = CLOTH[look.cloth], deep = dark(cloth, 0.42), skin = SKIN[look.skin], [main, second] = look.colors, { outfit } = look;
  // Neck and the skin or undershirt behind the collar
  p.shape("M226 194L272 196L276 240L250 262L214 240Z", skin, [["M210 190H280V210C262 226 240 226 222 212Z", dark(skin, 0.4)]], 2.8);
  const body = "M188 252C196 236 214 230 230 228L250 256L270 228C286 230 300 236 308 250C306 290 296 322 288 352L292 408H206L210 352C200 322 190 290 188 252Z";
  if (outfit === "sentinel") p.shape(body, "#37304a", [["M180 230H222C214 290 222 350 222 410H180Z", "#211a33"]]);
  else p.shape(body, cloth, [["M180 230H224C212 290 222 352 220 410H180Z", deep], ["M300 240L262 300L284 330L292 300Z", light(cloth, 0.18), 0.6]]);

  if (outfit === "pathfinder") {
    p.shape("M206 398C200 420 196 440 190 462L232 470L250 420L270 466L306 454C302 434 298 414 292 398Z", cloth, [["M190 398H226C220 430 214 450 210 470H186Z", deep], ["M250 420L232 470L240 472L252 440Z", deep]]);
    p.shape("M224 228L234 226L254 268L286 354L268 360L236 280Z M276 226L268 226L246 270L222 344L238 352L262 290Z", PAPER, [["M262 290L238 352H222L246 270Z", "#c9b9b4"]], 2.8);
    // Strap across the chest with a pouch
    p.shape("M294 246L304 254L222 372L210 362Z", "#5a4434", [], 2.6).shape("M214 340L244 350L236 384L206 374Z", "#73573f", [["M206 366L240 376L236 386L204 376Z", "#4a3728"]], 2.6).dot(226, 362, 3, GOLD);
  } else if (outfit === "duellist") {
    p.shape("M204 396C196 450 176 510 150 560L206 572L246 430L262 432L300 540L336 524C320 480 304 440 294 396Z", cloth, [["M190 396H232C224 460 200 520 190 574H140Z", deep], ["M262 432L300 540L312 536L282 440Z", light(cloth, 0.15), 0.6]]);
    p.shape("M212 232C204 214 208 200 218 194L250 262L276 194C288 202 292 216 288 232L254 306Z", dark(cloth, 0.2), [["M206 190L250 262L250 306L210 240Z", dark(cloth, 0.55)]]);
    p.line("M254 306L250 396M196 268C204 300 212 330 214 352", 2.4, INK).dot(262, 324, 4, GOLD, 4, 2).dot(262, 346, 4, GOLD, 4, 2).dot(261, 368, 4, GOLD, 4, 2);
    p.line("M150 560L206 572M300 540L336 524", 5, main, 0.9);
  } else if (outfit === "mystic") {
    p.shape("M206 392C200 470 188 560 176 628L236 640L250 500L268 636L318 620C312 550 300 460 292 392Z", cloth, [["M190 392H228C222 480 214 560 206 640H166Z", deep], ["M250 440L236 640H252L256 480Z", dark(cloth, 0.6)]]);
    p.shape("M222 228L236 226L252 262L272 226L282 230L262 300L258 630L240 632L242 300Z", light(cloth, 0.62), [["M236 226L252 262L250 640H236Z", light(cloth, 0.3)]], 2.8);
    p.line("M249 330L249 350M244 340H254M249 440L249 470M243 450H255M244 462H254M249 540V566M243 552H255", 3, main);
    p.line("M176 628L236 640M268 636L318 620", 5, main, 0.9);
  } else {
    p.shape("M206 398L196 452L224 446L228 462L252 450L274 462L280 444L304 448L292 398Z", "#4b4562", [["M190 398H222V470H190Z", "#2d2744"]]);
    // Layered plates in the player's colour
    p.shape("M194 256C210 244 226 240 238 238L250 258L264 238C278 240 292 246 302 256L292 316L250 330L206 316Z", cloth, [["M188 250H224L218 322L204 318Z", deep], ["M194 286H304V296H194Z", dark(cloth, 0.3)], ["M250 258L300 256L296 270L252 276Z", light(cloth, 0.25), 0.7]], 3.4);
    p.shape("M208 324L250 338L290 324L288 350L250 364L210 350Z", dark(cloth, 0.15), [["M200 320H224V366H200Z", dark(cloth, 0.55)]]).line("M216 262L212 306M286 262L282 306", 3, GOLD, 0.9);
    p.shape("M184 238C176 252 174 272 178 290L218 282C220 264 218 248 212 236Z", dark(cloth, 0.1), [["M172 270L218 262V292H172Z", dark(cloth, 0.5)]], 3.2).line("M180 262L216 256", 2.6, GOLD);
  }
  if (outfit !== "sentinel" || !has("apron")) {
    // Sash with the small bell that every shinobi of these realms carries
    p.shape("M204 372C230 384 268 384 294 372L296 402C268 412 230 412 202 402Z", main, [["M198 390C230 402 268 400 300 388V414H198Z", dark(main, 0.4)]]);
    p.shape("M276 392L292 390L300 452L286 462L280 448Z", main, [["M276 392L284 392L288 460L280 450Z", dark(main, 0.4)]], 2.8);
    p.line("M232 402L228 420", 2.2, second).shape("M220 420C220 410 236 410 236 420L240 438H216Z", GOLD, [["M214 418H224V440H214Z", dark(GOLD, 0.4)]], 2.4).dot(228, 440, 3, INK);
  }
  if (has("apron")) p.shape("M218 280L282 280L300 520L196 524Z", "#6b4630", [["M196 280H232L222 524H190Z", "#432a20"]]).line("M218 280L206 240M282 280L296 240", 5, "#432a20").line("M236 420L268 418M238 440L258 440", 3, "#2e1c16");
  if (has("captain")) p.shape("M178 244C196 228 214 226 226 226L232 262L196 288C182 284 176 262 178 244Z M274 226C292 228 308 234 318 248C318 262 312 276 302 284L272 262Z", "#efe6dc", [["M176 262L230 250V292H176Z", "#a99cb4"], ["M272 252L320 262V290H272Z", "#c3b6bd"]]).line("M184 270L226 254M276 256L312 268", 3, GOLD);
  if (look.accessory === "scarf") {
    const c = light(main, 0.05);
    p.shape("M208 218C224 236 268 238 288 214C300 226 300 246 288 256C262 274 224 270 206 252C198 240 200 226 208 218Z", c, [["M196 236C222 262 270 262 302 238V280H196Z", dark(c, 0.4)]]).line("M222 236C240 246 266 246 284 234M216 250C234 260 250 262 262 260", 2.2, dark(c, 0.6));
  }
}

/** What waves behind: long hair, scarf ends, coat tails of a cloak. */
function drawBack(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const hair = HAIR[look.hairColor], [main, second] = look.colors;
  if (look.accessory === "scarf") {
    p.shape("M222 232C180 236 150 262 108 254C80 250 62 262 40 284C76 282 96 296 130 290C168 284 196 268 230 256Z", second, [["M230 256C190 264 160 280 130 290C96 296 76 282 40 284C80 270 120 280 222 244Z", dark(second, 0.4)]]);
    p.shape("M224 238C186 252 164 292 122 304C98 312 84 328 74 352C104 336 132 342 160 324C192 302 210 276 236 262Z", main, [["M236 262C208 280 190 304 160 324C132 342 104 336 74 352C110 322 170 300 232 250Z", dark(main, 0.4)]]);
  }
  if (has("robe")) p.shape("M196 246C168 340 150 480 134 640L352 640C340 480 322 340 304 246Z", dark(CLOTH[look.cloth], 0.3), [["M190 240C160 340 150 480 130 644H200L220 260Z", dark(CLOTH[look.cloth], 0.6)]]);
  if (has("bald") || has("hood")) return;
  const deep = dark(hair, 0.45);
  p.shape(HAIR_BACK[look.hair], look.hair === "long" || look.hair === "twin-tails" || look.hair === "topknot" ? hair : deep, [["M140 60H214C196 150 190 260 170 380H100V60Z", deep, 0.75]]);
  if (look.hair === "topknot") p.line("M228 100C236 104 248 104 256 100", 7, INK).line("M228 100C236 104 248 104 256 100", 3.6, main);
  if (look.hair === "long") p.line("M214 200C212 260 204 310 188 348M284 190C284 230 280 262 272 296M240 220C240 270 236 310 228 350", 2, deep);
  if (look.hair === "twin-tails") p.line("M170 160C164 210 160 250 138 290M318 156C318 200 324 236 338 262", 2.2, deep).shape("M206 128L222 122L226 142L210 148Z M288 122L302 122L302 140L290 142Z", main, [], 2.4);
}

// ───────────── Arms and what they hold ─────────────

interface Pose { near: readonly [Point, Point, Point]; far: readonly [Point, Point, Point] }
const near = (elbow: Point, hand: Point) => [[206, 256], elbow, hand] as const;
const far = (elbow: Point, hand: Point) => [[292, 254], elbow, hand] as const;
const POSES: Record<Tool, Pose> = {
  edge: { near: near([214, 340], [290, 366]), far: far([330, 320], [300, 390]) },
  weaver: { near: near([200, 338], [272, 308]), far: far([326, 330], [284, 316]) },
  veil: { near: near([204, 340], [292, 340]), far: far([326, 328], [316, 402]) },
  warden: { near: near([196, 344], [286, 330]), far: far([344, 330], [350, 262]) },
  dagger: { near: near([208, 340], [292, 350]), far: far([332, 322], [326, 396]) },
  hammer: { near: near([198, 340], [280, 368]), far: far([334, 326], [318, 388]) },
  "mute-bell": { near: near([206, 340], [290, 322]), far: far([330, 324], [306, 380]) },
  cane: { near: near([204, 344], [284, 386]), far: far([326, 330], [304, 386]) },
  none: { near: near([190, 344], [198, 424]), far: far([322, 340], [318, 418]) },
};

function drawArm(p: Pen, look: PersonLook, joints: readonly [Point, Point, Point], isFar: boolean, has: (t: Trait) => boolean) {
  const [s, e, h] = joints, base = has("captain") ? "#efe6dc" : CLOTH[look.cloth], cloth = isFar ? dark(base, 0.3) : base, skin = isFar ? dark(SKIN[look.skin], 0.25) : SKIN[look.skin];
  const { outfit, tool } = look, wrap = isFar ? "#8a7c74" : "#cbbda6", mid = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const shadeOf = (d: readonly [Point, Point, Point], w: readonly [number, number, number], c: string) => [tube(d.map(([x, y]) => [x - 9, y + 8]) as unknown as [Point, Point, Point], w), dark(c, 0.42), 0.75] as const;
  const wrist = mid(e, h, 0.86);
  if (outfit === "sentinel") {
    p.shape(tube([s, mid(s, e, 0.5), mid(e, h, 0.1)], [44, 40, 34]), skin, [shadeOf([s, mid(s, e, 0.5), mid(e, h, 0.1)], [26, 24, 20], skin)]);
    p.shape(tube([mid(s, e, 0.86), mid(e, h, 0.3), wrist], [36, 38, 28]), "#5b5470", [[tube([mid(s, e, 0.86), mid(e, h, 0.3), wrist], [10, 10, 8]), "#8a84a0"]]);
  } else {
    p.shape(tube([mid(e, h, 0.05), mid(e, h, 0.5), wrist], [32, 30, 25]), wrap, [shadeOf([mid(e, h, 0.05), mid(e, h, 0.5), wrist], [18, 16, 12], wrap)]);
    for (const k of [0.45, 0.6, 0.75]) { const [x, y] = mid(e, h, k); p.line(`M${x - 5} ${y - 13}L${x + 6} ${y + 13}`, 1.8, dark(wrap, 0.45)); }
    const wide = outfit === "mystic", cuff = mid(e, h, wide ? 0.62 : outfit === "duellist" ? 0.7 : 0.22), widths = wide ? ([52, 62, 96] as const) : outfit === "duellist" ? ([50, 46, 44] as const) : ([50, 46, 48] as const);
    p.shape(tube([s, e, cuff], widths), cloth, [shadeOf([s, e, cuff], [widths[0] * 0.6, widths[1] * 0.6, widths[2] * 0.6], cloth)]);
    p.line(`M${s[0] - 4} ${(s[1] + e[1]) / 2}Q${s[0] + 10} ${(s[1] + e[1]) / 2 + 12} ${s[0] + 16} ${(s[1] + e[1]) / 2 + 8}`, 2, dark(cloth, 0.6));
  }
  drawHand(p, look, h, skin, isFar);
  if (!isFar && tool === "weaver") p.line(`M${h[0] + 2} ${h[1] - 8}L${h[0] + 6} ${h[1] - 34}M${h[0] + 10} ${h[1] - 6}L${h[0] + 14} ${h[1] - 32}`, 11, INK).line(`M${h[0] + 2} ${h[1] - 8}L${h[0] + 6} ${h[1] - 34}M${h[0] + 10} ${h[1] - 6}L${h[0] + 14} ${h[1] - 32}`, 6.4, skin);
}

const METAL = ["#c9cfdd", "#8f9bb8", "#5a4258"] as const;
function drawHand(p: Pen, look: PersonLook, [x, y]: Point, skin: string, isFar: boolean) {
  if (look.tool === "warden") {
    const c = look.tier === 1 ? "#cbbda6" : look.tier === 2 ? "#717a93" : "#54394a", hot = look.tier === 3 ? "#ff9a4a" : look.colors[0], k = isFar ? dark(c, 0.25) : c;
    p.group(`translate(${x} ${y}) rotate(${isFar ? -62 : -14})`, () => {
      p.shape("M-54 -22L-6 -30L0 30L-52 24Z", k, [["M-60 4H4V34H-60Z", dark(k, 0.42)], ["M-50 -17L-6 -24V-17L-50 -11Z", light(k, 0.5), 0.6]], 3.4).line("M-40 -23L-39 23M-22 -26L-20 26", 4.6, hot);
      p.shape("M-8 -26C4 -40 34 -40 46 -26C56 -10 54 14 44 28C28 38 6 36 -6 26C-12 8 -12 -10 -8 -26Z", k, [["M-12 6H58V40H-12Z", dark(k, 0.42)], ["M-2 -28C10 -36 30 -36 40 -26L38 -20C26 -28 12 -28 0 -20Z", light(k, 0.5), 0.6]], 3.6);
      p.line("M30 -20C38 -18 46 -18 52 -14M30 -4L54 -2M30 11L52 13M30 -30V28", 2.8).line("M4 -30C10 -10 10 12 4 32", 3.4, hot);
    });
    return;
  }
  p.shape(`M${x - 14} ${y - 10}Q${x - 2} ${y - 17} ${x + 11} ${y - 11}Q${x + 18} ${y - 2} ${x + 14} ${y + 9}Q${x + 3} ${y + 16} ${x - 10} ${y + 11}Q${x - 17} ${y + 2} ${x - 14} ${y - 10}Z`, skin, [[`M${x - 18} ${y + 2}H${x + 20}V${y + 18}H${x - 18}Z`, dark(skin, 0.35), 0.7]]).line(`M${x + 2} ${y - 5}L${x + 13} ${y - 4}M${x + 2} ${y + 2}L${x + 14} ${y + 3}`, 1.8, dark(skin, 0.6));
}

/** Drawn under the hand that holds it. */
function drawTool(p: Pen, look: PersonLook) {
  const [x, y] = POSES[look.tool].near[2], { tier, tool, colors: [main] } = look, metal = METAL[tier - 1] ?? METAL[0], hot = tier === 3;
  if (tool === "edge") p.group(`translate(${x} ${y}) rotate(-24)`, () => {
    p.shape("M22 -7C80 -10 140 -20 188 -46C176 -14 120 12 22 9Z", metal, [["M22 1C90 2 150 -14 190 -44V20H22Z", hot ? "#ff8a3d" : light(metal, 0.7)], ...(hot ? [["M22 5C90 7 150 -8 188 -40V20H22Z", "#ffe0a0"] as const] : [])], 3);
    p.line("M-44 8L18 0", 13, INK).line("M-44 8L18 0", 7.5, tier === 1 ? "#6d5a4a" : main).line("M-34 3L-28 11M-20 1L-14 9M-6 -1L0 7", 2, INK);
    p.shape("M14 -16L24 -17L28 16L18 18Z", tier === 1 ? "#6e7488" : GOLD, [], 2.8);
  });
  if (tool === "dagger") p.group(`translate(${x} ${y}) rotate(-12)`, () => { p.shape("M12 -7L78 -12L96 2L14 8Z", "#a9b1c5", [["M12 0L96 0V12H12Z", "#e6ebf4"]], 3).line("M-22 2L12 0", 11, INK).line("M-22 2L12 0", 6, "#7a5a3c"); });
  if (tool === "veil") p.group(`translate(${x + 4} ${y}) rotate(-6)`, () => {
    const silk = tier === 1 ? "#d9c7a8" : tier === 2 ? "#6a5a86" : "#a8362c", at = (a: number, r: number): Point => [Math.cos(a) * r, Math.sin(a) * r], n = 9, from = -1.75, step = 0.235;
    const rim = Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 118 + (i % 2 ? 4 : 0)).map((v) => v.toFixed(1)).join(" "));
    const low = Array.from({ length: n + 1 }, (_, i) => at(from + (n - i) * step, 44).map((v) => v.toFixed(1)).join(" "));
    p.shape(`M${rim.join("L")}L${low.join("L")}Z`, silk, Array.from({ length: Math.ceil(n / 2) }, (_, i) => { const a = from + i * 2 * step; return [`M0 0L${at(a, 140).join(" ")}L${at(a + step, 140).join(" ")}Z`, dark(silk, 0.28), 0.8] as const; }), 3);
    p.line(`M${Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 102).map((v) => v.toFixed(1)).join(" ")).join("L")}`, 5, hot ? "#ffc46b" : main, 0.95);
    for (let i = 0; i <= n; i++) p.line(`M0 0L${at(from + i * step, 118).map((v) => v.toFixed(1)).join(" ")}`, 2.6, tier === 1 ? "#6d5a4a" : INK);
    p.dot(0, 0, 6, GOLD, 6, 2.4);
  });
  if (tool === "hammer") p.group(`translate(${x} ${y}) rotate(-20)`, () => { p.line("M-60 6L128 0", 17, INK).line("M-60 6L128 0", 10, "#7a5a3c").shape("M100 -42L160 -46L168 -30L166 34L156 46L102 42Z", "#7b8399", [["M96 4H172V50H96Z", "#474d62"], ["M106 -36L154 -40L156 -32L106 -28Z", "#b9c1d4"]], 4).line("M116 -40V40M146 -42V42", 3.4); });
  if (tool === "mute-bell") p.group(`translate(${x + 6} ${y})`, () => { p.line("M-8 6L10 -86", 13, INK).line("M-8 6L10 -86", 7, "#4b3f5e").shape("M-30 -92C-28 -148 48 -152 50 -96L62 -66H-42Z", "#6f6588", [["M-50 -160H-8L-16 -60H-50Z", "#453b5e"]], 3.6).line("M-36 -78L56 -80", 3, "#b9a0ff").line("M10 -138L18 -118L8 -104L16 -84", 2.8, INK).shape("M-14 -66C-10 -52 26 -52 30 -67Z", PAPER, [], 2.6); });
  if (tool === "cane") p.group(`translate(${x} ${y})`, () => { p.line("M0 -60C-4 40 2 180 4 312", 14, INK).line("M0 -60C-4 40 2 180 4 312", 7.5, "#7a5a3c").line("M0 -60C0 -96 44 -96 40 -66", 12, INK).line("M0 -60C0 -96 44 -96 40 -66", 6, "#7a5a3c").shape("M30 -58C30 -70 50 -70 50 -58L55 -38H25Z", GOLD, [], 2.6); });
}

export function drawPerson(look: PersonLook): Layers {
  const has = (t: Trait) => look.traits?.includes(t) ?? false, pose = POSES[look.tool];
  // Broad people are wider in body and limbs, but keep the same head
  const wide = look.frame === "broad" ? "translate(248 0) scale(1.13 1) translate(-248 0)" : "";
  const layer = (name: Layer, draw: (p: Pen) => void, body = true) => { const p = new Pen(name); if (body && wide) p.group(wide, () => draw(p)); else draw(p); return p.out; };
  const braid = (p: Pen) => {
    if (look.hair !== "braid" || has("bald") || has("hood")) return;
    const c = HAIR[look.hairColor];
    p.shape("M212 178C196 190 192 208 198 222L214 230L222 200Z", c);
    for (let i = 0; i < 6; i++) p.shape(`M${196 - i} ${218 + i * 24}C${186 - i} ${232 + i * 24} ${192 - i} ${246 + i * 24} ${206 - i} ${248 + i * 24}C${220 - i} ${244 + i * 24} ${222 - i} ${228 + i * 24} ${212 - i} ${218 + i * 24}Z`, i % 2 ? dark(c, 0.18) : c, [], 2.8);
    p.shape("M190 364L208 364L212 376L188 376Z", look.colors[0], [], 2.6).shape("M190 376L210 376L200 404Z", c, [], 2.6);
  };
  return {
    back: layer("back", (p) => drawBack(p, look, has), false),
    farArm: layer("farArm", (p) => {
      if (look.tool === "edge") p.group("translate(300 396) rotate(158)", () => p.shape("M-14 -8L150 -20L156 -6L-14 9Z", mix(CLOTH[look.cloth], "#17112a", 0.6), [["M-14 2L160 -12V14H-14Z", "#120c20"]], 3).line("M20 -9L22 6M112 -16L114 -2", 4, GOLD));
      drawArm(p, look, pose.far, true, has);
    }),
    legs: layer("legs", (p) => drawLegs(p, look, has)),
    torso: layer("torso", (p) => drawTorso(p, look, has)),
    head: layer("head", (p) => { drawHead(p, look, has); braid(p); }, false),
    arm: layer("arm", (p) => { drawTool(p, look); drawArm(p, look, pose.near, false, has); }),
    float: look.tool === "weaver" ? layer("float", (p) => {
      const ink = look.tier === 3 ? "#d2432f" : look.colors[0], paper = look.tier === 2 ? "#e9d3b0" : PAPER;
      for (const [x, y, r, s] of [[356, 214, 14, 1], [398, 308, -10, 1.12], [352, 398, 18, 0.95], [120, 196, -18, 0.85]] as const) p.group(`translate(${x} ${y}) rotate(${r}) scale(${s})`, () => {
        p.shape("M-17 -36H17V36H-17Z", paper, [["M-17 -36H-6V36H-17Z", dark(paper, 0.22)]], 2.8).line("M0 -26V24M-9 -16H9M-7 -2L7 -4M-9 12C-2 6 4 6 9 12", 3.6, ink);
        if (look.tier > 1) p.line("M-13 -32H13V32H-13Z", 1.6, ink);
      });
    }, false) : "",
  };
}

/** Everyone's face, for lists, conversations and the turn order. */
export function portraitOf(look: PersonLook): string {
  const l = drawPerson({ ...look, tool: "none" });
  return svg(l.back + l.farArm + l.torso + l.arm + l.head, "150 56 200 200");
}
