import type { Appearance } from "@bell/content";
import { drawBeardMouth, drawEyes, drawGaze, drawMouth, drawNose, skinShade } from "./face.ts";
import { BACK, BELL_TAILS, CAP, CROWN, FRINGE, IN_SHADE, drawLocks, drawOver, flatCap, hairPaint, lockPath, napeOf, onLock } from "./hair.ts";
import type { Lock } from "./hair.ts";
import { HEADWEAR } from "./headwear.ts";
import { CLOTH, HAIR, SKIN } from "./palette.ts";
import { GOLD, INK, dark, light, mix } from "./pen.ts";
import type { Pen, Point } from "./pen.ts";
import type { Has, PersonLook } from "./rig.ts";

// Heads in three-quarter view, looking right and bowed a little. Drawn around a chin at (255, 232), then moved onto the neck.

/** A little larger than in life, so that the face can be read when it is small. */
export const HEAD = { size: 0.87, chin: [250, 210] as const, drawn: [244, 222] as const };
const PLACE = `translate(${HEAD.chin.join(" ")}) scale(${HEAD.size}) translate(${HEAD.drawn.map((v) => -v).join(" ")})`;
/** Where a point of the head lies on the grid of the upper body. */
export const onHead = ([x, y]: Point): Point => [HEAD.chin[0] + (x - HEAD.drawn[0]) * HEAD.size, HEAD.chin[1] + (y - HEAD.drawn[1]) * HEAD.size];

/**
 * The face from the temple over the cheek and the chin back to the brow. It is taller than wide: the near cheek runs
 * straight down to the corner of the jaw, and only then in to the chin. Women have a finer jaw, men a stronger one.
 * Every shape keeps the ear, the nose and the chin where they are, so that masks, beards and scars fit all of them.
 */
const face = (cheek: string, chin: string, jaw: string) => `M208 134${cheek}${chin}${jaw}C290 153 291.500 142 290 130C284 96 213 95 208 134Z`;
const JAW: Record<Appearance["frame"], Record<Appearance["jaw"], string>> = {
  broad: {
    oval: face("C206 154 205.500 178 208 195", "C210 204.500 219 210.500 228.500 217C237 223 244 228.500 249.500 231Q255.500 233 261 230.500", "C270.500 224.500 280.500 213.500 285.500 203C289 195 291 188 291 181.500C291 176 288 172 287.500 166"),
    sharp: face("C206 154 205.500 176 207.500 191", "C210 201.500 221 209.500 230.500 217C239 224 246.500 231 251.500 234Q256 236 260.500 233.500", "C269 226 279 213.500 284.500 201.500C287.500 192 290 186.500 290 180.500C290 176 287.500 172 287 166"),
    round: face("C205 156 205 182 207.500 198", "C210 208 219.500 214.500 230 220C238.500 223.500 245.500 227.500 250.500 229Q256 230.500 261.500 228.500", "C272 223 282 213 286.500 202.500C290 194 291 187 291 181C291 176 288 172 287.500 166"),
  },
  lithe: {
    oval: face("C206.500 154 206.500 175 208.500 190.500", "C210.500 201 219.500 208 228.500 214.500C237 221 244.500 227.500 250.500 230Q255 232 259.500 229.500", "C268 223.500 278 212.500 283.500 201.500C286.500 192.500 289.500 186 290 180C290 175.500 287.500 171.500 287 166"),
    sharp: face("C206.500 154 206.500 173 208.500 186.500", "C211 198 221 206.500 230 214C238.500 221 246.500 229.500 252 232.500Q255.500 234.500 259 232", "C267 224.500 277 212.500 282.500 200C285.500 191 289 185.500 289.500 179.500C289.500 175.500 287 171.500 286.500 166"),
    round: face("C205.500 156 206 179 208.500 193.500", "C211 204 219.500 211 229.500 217C238 220.500 245.500 225.500 251 227.500Q255.500 229 260 227", "C270 221.500 280 211.500 285 201.500C289 194 290.500 186.500 290.500 180.500C290.500 175.500 288 171.500 287.500 166"),
  },
};

export function drawHead(p: Pen, look: PersonLook, has: Has): void {
  p.group(PLACE, () => {
    const skin = SKIN[look.skin], hair = HAIR[look.hairColor], shade = skinShade(skin), bald = has("bald"), man = look.frame === "broad" || has("captain"), style = look.hair;
    // Foes keep everything under the hood. A player's fringe shows, or nobody would know them
    const veiled = has("mouthless") || (has("hood") && look.headwear !== "hood"), worn = veiled || bald ? undefined : HEADWEAR[look.headwear as keyof typeof HEADWEAR], hooded = has("hood"), fringe = bald || veiled ? [] : fringeOf(style, hooded);
    // Where the hair leaves it free, the ear is drawn over the hair and not under it
    const open = !bald && !veiled && !hooded && OPEN.includes(style);
    if (!open) drawEar(p, skin, shade);
    // Without hair the whole skull shows
    p.shape(bald ? JAW[look.frame][look.jaw].replace("C284 96 213 95 208 134Z", "C297 74 199 69 208 134Z") : JAW[look.frame][look.jaw], skin, [
      // A narrow shade along the cheek, and under the cheekbone of a man it reaches further in
      [man ? "M202 126L214.500 134C211 156 211 180 214.500 194L227 203C232 213 242 224 258 236H200Z" : "M202 126L213.500 134C210.500 156 210.500 178 213.500 192C221 205 238 218 257 234H200Z", mix(skin, shade, 0.72)],
      // The fringe throws its shadow on the forehead, and so does whatever is worn over it
      ...(fringe.length ? [[fringe.map((l) => lockPath(l, -3, 8)).join(""), shade] as const] : []),
      ...(bald ? [["M202 110L222 116C214 136 214 150 218 170H200Z", shade] as const] : []),
      ...(worn?.shadow ? [[worn.shadow, shade] as const] : []),
    ], 2.8);
    if (bald) p.shape("M232 108C238 97 251 93 265 96C254 98 244 103 239 111Z", light(skin, 0.6), [], 0);
    if (look.mask === "bone" && !has("mouthless")) { drawBoneMask(p, look); drawEyes(p, look, has); }
    else if (!has("mouthless")) {
      drawEyes(p, look, has);
      drawNose(p, skin, man);
      if (!has("beard") && !has("white-beard")) drawMouth(p, look, skin);
      if (!man && !has("old")) p.add(`<ellipse cx="225" cy="193" rx="7.500" ry="3.400" fill="#e4523f" opacity=".11"/>`);
    }
    if (look.mask !== "bone") drawMarks(p, look, has, skin, hair);
    if (has("mouthless")) drawBlankMask(p);
    if (look.mask === "eye-patch" || has("patch")) p.line("M205 143L224 160M249 160L294 140", 4.400, INK).shape("M214.500 161Q233 150 253 157.500Q254.500 178 241 188.500Q221 186 214.500 161Z", "#2b2030", [["M210 162L226 169L237 192H210Z", "#150d1a"], ["M238 157L251 160L250 169Z", "#5a4a63"]], 2.4);
    if (!bald && !veiled) {
      drawHair(p, look, fringe, skin, hair, worn?.flat ?? false);
      // The ear ends where the cheek begins
      if (open) { p.add(`<clipPath id="ear"><path d="M120 100H208L207.500 178Q208 188 212 200H120Z"/></clipPath><g clip-path="url(#ear)">`); drawEar(p, skin, shade); p.add("</g>"); drawOver(p, "burn", "M120 157H232", sideLocks(style).slice(-1), hairPaint(hair)); }
    }
    if (!has("mouthless")) drawGaze(p, look, has);
    if (!veiled && !hooded) drawEarring(p, look);
    if (worn) {
      worn.draw(p, look);
      // The locks beside the face fall over the band
      if (!hooded && !worn.brim && !SHORT.includes(style)) drawOver(p, "overBand", BAND_TOP, sideLocks(style), hairPaint(hair));
    }
    if (hooded) drawHood(p, look);
  });
}

/** The near ear. Hair that is combed back or stands up leaves it free. */
function drawEar(p: Pen, skin: string, shade: string): void {
  p.shape("M213 162C200 153 194 170 200.500 184C204.500 194 211 197 217 192Z", skin, [["M196 176L209 180L216 197H196Z", shade], ["M203 166C209 165 210.500 172 207.500 177C210.500 180 210 186 208 189L204 184Z", shade]], 2.6).line("M203 166.500C208.500 165 210.500 171 207.500 176.500C210 179 210 184 208 187.500", 1.4, dark(skin, 0.52));
}

function drawEarring(p: Pen, look: PersonLook): void {
  if (look.ears === "bells") p.line("M206 194L205 202", 1.8, GOLD).shape("M199 202H212L210 218H201Z", GOLD, [["M197 200H204V220H197Z", dark(GOLD, 0.35)]], 2);
  if (look.ears === "tassels") p.line("M206 193L204 203", 2, GOLD).dot(204, 205, 4.200, GOLD, 4.200, 1.8).shape("M199 209H209L213 242L207 238L204 245L200 238L194 242Z", look.colors[0], [["M192 208H202V246H192Z", dark(look.colors[0], 0.4)]], 2.2).line("M199 214H210", 2, GOLD);
}

/** Hairstyles that show the ear. */
const OPEN: readonly Appearance["hair"][] = ["bell-tails", "windswept", "cropped", "tousled", "topknot", "ponytail"];
/** Hair that is held down by a band. Longer locks fall over it. */
const SHORT: readonly Appearance["hair"][] = ["bell-tails", "windswept", "cropped", "tousled", "mane", "topknot", "undercut"];
/** Hair that stands up. All other hair lies smooth around the head. */
const SPIKY: readonly Appearance["hair"][] = ["bell-tails", "windswept", "cropped", "tousled", "mane", "undercut"];
/** Just inside the upper edge of a band. */
const BAND_TOP = "M120 128.500L199 128.500C225 111 272 103 301 114.500L340 117";
/** A hood has no room for what hangs beside the far cheek. */
const fringeOf = (style: Appearance["hair"], hooded: boolean): readonly Lock[] => (hooded ? FRINGE[style].filter((l) => Math.max(l[4], l[6]) < 299) : FRINGE[style]);
const sideLocks = (style: Appearance["hair"]): readonly Lock[] => (style === "undercut" ? [] : FRINGE[style].filter((l) => l[7] > 172).sort((a, b) => b[6] - a[6]));

/** `flat` leaves out the spikes of the crown, for hats that would not fit over them. */
function drawHair(p: Pen, look: PersonLook, fringe: readonly Lock[], skin: string, hair: string, flat: boolean): void {
  const style = look.hair, paint = hairPaint(hair), crown = flat ? [] : CROWN[style];
  if (style === "undercut") p.shape("M206 164C199 126 208 100 232 90L240 122C226 128 219 144 216.500 178Z", mix(skin, hair, 0.84), [["M196 90H214C206 120 207 150 213 180H196Z", mix(skin, paint.shade, 0.88)]], 2.4).line("M214 118L211 126M213 132L211 141M215 146L212.500 155M221 110L218 117M222 124L219 131", 1.3, paint.deep, 0.7);
  drawLocks(p, [...crown, ...fringe], paint, { cap: flat ? flatCap(style) : CAP[style], free: crown.length, ring: !SPIKY.includes(style) });
  // Wound three times around the foot of the tuft
  if (style === "topknot" && !flat) p.shape("M205 99C209 84 221 70 237 65L244 75C232 80 222 90 216 105Z", look.colors[0], [["M203 92L213 97C219 86 228 78 240 72L246 80L214 112Z", dark(look.colors[0], 0.36)]], 2.6).line("M211 86L219 94M220 76L227 85", 1.6, dark(look.colors[0], 0.6));
}

/** A tail wound with cord, and the bell at its end. Everybody in these realms knows who is coming. */
function drawCord(p: Pen, tail: Lock, look: PersonLook, i: number): void {
  const tx = tail[6], ty = tail[7], cord = look.colors[0];
  let wound = "";
  for (const t of [0.42, 0.485, 0.55, 0.8, 0.85]) {
    const { at: [x, y], half } = onLock(tail, t), [x2, y2] = onLock(tail, t + 0.02).at, l = Math.hypot(x2 - x, y2 - y), nx = -(y2 - y) / l, ny = (x2 - x) / l, w = half + 1.6;
    wound += `M${(x + nx * w).toFixed(1)} ${(y + ny * w).toFixed(1)}L${(x - nx * w).toFixed(1)} ${(y - ny * w).toFixed(1)}`;
  }
  p.line(wound, 7.4, INK).line(wound, 4.6, cord);
  p.group(`translate(${tx} ${ty}) rotate(${i ? 8 : 20}) scale(${i ? 0.92 : 1.05})`, () => p.line("M0 -8V4", 5.4, INK).line("M0 -8V4", 2.6, cord).shape("M-13 22C-8 17 -9 11 -8 5C-7 -6 7 -6 8 5C9 11 8 17 13 22Z", GOLD, [["M-16 -8H-3V26H-16Z", dark(GOLD, 0.42)], ["M3 -4H7V20H4Z", "#fff0c0"]], 2.6).dot(0, 25, 3.6, INK));
}

/** Hair behind the neck, and the ends of a headband. Goes to the layer that waves. */
export function drawHairBack(p: Pen, look: PersonLook, has: Has): void {
  if (has("bald") || has("hood")) return;
  const [main] = look.colors, paint = hairPaint(HAIR[look.hairColor]), style = look.hair;
  p.group(PLACE, () => {
    HEADWEAR[look.headwear as keyof typeof HEADWEAR]?.back?.(p, look);
    drawLocks(p, BACK[style], paint, { all: IN_SHADE.includes(style), cap: napeOf(style), heavy: true });
    if (style === "ponytail") p.shape("M196 100L222 84L230 118L206 134Z", main, [["M192 112L230 104V138H192Z", dark(main, 0.4)]], 2.6);
    if (style === "bell-tails") for (const [i, tail] of BELL_TAILS.entries()) drawCord(p, tail, look, i);
    if (style === "twin-tails") p.shape("M192 106L222 92L232 146L202 156Z M280 92L310 104L304 152L276 146Z", main, [["M190 130L240 118V160H190ZM270 122L314 130V160H270Z", dark(main, 0.4)]], 2.6);
  });
}

/** Everything a life leaves on a face: wrinkles, scars, paint, beards and masks. */
function drawMarks(p: Pen, look: PersonLook, has: Has, skin: string, hair: string): void {
  if (has("old")) p.line("M219 189C224 195 227 200 226 208M284 189C284.500 197 282.500 202 280 205M224 133C232 129 244 128 252 131M228 140C234 137 242 136 248 138M214 181L208 178M215 185L209 185", 1.5, dark(skin, 0.48));
  if (has("scar") || look.marks === "scar") p.line("M235 138L246 203", 2.8, "#a8483e").line("M236.500 139L247 202", 1, "#f0b8a0").line("M237 152L244.500 150M240.500 194L248 191.500", 1.5, "#a8483e");
  if (look.marks === "paint") p.shape("M214 191L237 195L217 198Z M216 201L235 202.500L221 209Z M279 194L289 191L286 198Z M278 202L286 200L281 207Z", look.colors[0], [], 0).line("M253 126L254 142M260 125L260.500 141", 2.8, look.colors[0]);
  if (look.marks === "freckles") for (const [x, y] of [[219, 193], [226, 197], [233, 193], [224, 189.500], [239, 198], [232, 200.500], [280, 193], [284, 197], [281, 189.500]] as const) p.dot(x, y, 1.4, mix(dark(skin, 0.4), "#a8482e", 0.4));
  if (look.marks === "plaster") p.group("translate(257 189) rotate(6)", () => p.shape("M-18 -5H17Q20 0 17 5H-18Q-21 0 -18 -5Z", "#f2dcb8", [["M-24 1H24V8H-24Z", "#c9a883"]], 1.8).line("M-7 -4V4M7 -4V4", 1.3, "#b08e6c"));
  if (look.marks === "kiln-mark") for (const [w, c, o] of [[5, "#ff7b2e", 0.5], [2, "#ffd884", 1]] as const) p.line("M220 187L226 196L222 204L232 213M226 196L236 200M214 177L220 187M283 189L286 197L281 204", w, c, o);
  if (has("beard") || has("white-beard")) {
    const white = has("white-beard"), b = white ? "#efedf4" : hair, { shade, shine } = white ? { shade: "#b3a9c6", shine: "#ffffff" } : hairPaint(hair);
    p.shape(white ? "M207 180C207 222 212 268 224 288L228 270L238 316L248 292L256 334L266 294L276 308L278 270L286 276C292 242 293 208 290.500 184C282 200 272 205 262 202C244 207 220 199 207 180Z" : "M206.500 180C208 214 219 236 231 245L234 234L245 257L254 243L264 251L270 235C282 223 291 206 290.500 183C284 201 273 205 262 202C245 207 220 199 206.500 180Z", b, [
      [white ? "M202 176L223 205C229 238 235 270 253 340L210 298Z" : "M202 176L222 205C226 222 233 238 245 262L208 246Z", shade], [white ? "M257 216C259 250 257 280 255 310L249 264Z" : "M252 219L255 243L248 232Z", shade],
      [white ? "M272 212C277 226 279 240 277 256L271 232Z" : "M273 210C279 210 284 205 287 199C286 210 281 219 274 225Z", shine, 0.6],
    ], 2.8);
    drawBeardMouth(p, look);
    p.line(white ? "M235 222C239 246 243 266 247 286M265 218C268 236 269 256 267 276M221 212C224 232 227 252 231 268" : "M231 217L240 238M264 218L263 234M220 207L229 226M276 212L272 224", 1.4, shade);
    if (white) p.shape("M228 207C238 197 250 198 256 205C261 199 272 198.500 281 206C272 213 262 212 256 208C249 214 238 212 228 207Z", b, [["M226 207C240 208 249 208 255 205.500L249 216H226Z", shade]], 2);
  }
  if (look.mask === "half-mask" || has("bandit-mask")) {
    const c = has("bandit-mask") ? "#4e3a38" : mix(CLOTH[look.cloth], "#1b1430", 0.52);
    // Follows the bridge of the nose
    p.shape("M206.500 181C220 190 243 191 261 185L268.500 182.500C275 186.500 284 187 290.500 182C291 203 276 223 260.500 234Q255 237 249 233.500C226 222 206 208 206.500 181Z", c, [["M202 178L219 188C222 207 236 222 258 237H202Z", dark(c, 0.45)], ["M270 187L287 187C285 197 281 206 275 213Z", light(c, 0.22), 0.7]], 2.6).line("M266 187L273 198M227 193C234 206 246 216 256 220M216 196C222 207 231 216 241 222", 1.5, dark(c, 0.6));
  }
}

/** White and smooth, with holes for the eyes, so that a shout or a wink still shows. A cracked bell where the mouth would be. */
function drawBoneMask(p: Pen, look: PersonLook): void {
  p.shape("M207 134C204 158 205 180 208 194C212 208 230 222 249 234Q255 237.500 261 233.500C272 224 284 210 288.500 196C292 180 293 160 291 138C284 110 214 108 207 134Z", "#f6f1ec", [["M200 124L217 134C212 162 217 190 234 212L257 240H200Z", "#b7a9c6"], ["M264 230C278 216 288 196 291 172L300 166V236Z", "#dcd2df"]], 3);
  // A closed lid fills its hole with skin, or nobody could see the wink
  const lid = skinShade(SKIN[look.skin]), shut = look.mood === "blink" || look.mood === "joy";
  p.dot(233.500, 170.500, 20, shut || look.mood === "hurt" ? lid : "#3a2a44", 14).dot(280, 174.500, 13, shut ? lid : "#3a2a44", 13);
  p.line("M264 184Q267 190 270 195L265 198", 1.8, "#8f7fa0").line("M286 148L280 156L284 160L278 164", 1.8, "#5a4a6a");
  p.shape("M243 220C247 216.500 246 212.500 246.500 209.500C247.500 202.500 260 202 261 209C261.500 212.500 261 216 265 219.500Z", look.colors[0], [], 1.8).dot(254.500, 222, 2, look.colors[0], 2, 1.2).line("M255 204L252 209L256.500 212.500L253.500 219", 1.8, INK);
}

function drawBlankMask(p: Pen): void {
  p.shape("M206 132C201 182 216 218 254 235C284 220 298 176 293 130C282 94 214 94 206 132Z", "#f4eff0", [["M198 118L221 126C214 176 228 212 258 240H200Z", "#ad9dbf"], ["M258 224C276 208 288 180 288 150L300 150V230Z", "#d5cbd9"]], 3.2);
  p.shape("M218 165C230 155 245 158 253 169.500C242 176 228 174.500 218 165Z M268 172C274 162 286 160 291.500 167C285 177 274 179 268 172Z", INK, [], 0).dot(239, 167, 3.4, "#c69cff").dot(281, 170, 2.8, "#c69cff").dot(240, 166, 1.3, "#fff").dot(282, 169, 1.1, "#fff");
  p.line("M261 106L256 131L265 148L258 163", 2, "#5a4a6a").line("M234 176L230 214M283 178L280 208", 2.8, "#8c62dc").line("M240 213C248 216 260 216.500 268 214", 1.6, "#7f6f8c", 0.7);
}

function drawHood(p: Pen, look: PersonLook): void {
  const c = mix(CLOTH[look.cloth], "#1b1430", 0.18), deep = mix(dark(c, 0.5), "#1b1040", 0.2);
  p.shape("M186 246C160 184 170 92 244 60C300 56 330 116 314 178C312 206 304 224 292 238C302 196 302 156 288 130C262 108 224 116 212 142C204 172 210 212 224 246Z", c, [
    ["M176 252C156 172 172 94 244 60L238 84C202 112 198 186 214 252Z", deep], ["M288 130C302 156 302 196 292 238L300 236C312 196 312 150 294 124Z", deep], ["M250 62C296 66 318 104 312 156C304 112 286 86 246 78Z", light(c, 0.34)],
  ], 3.2).line("M218 88C202 108 194 140 198 180M232 78C226 84 220 92 216 100", 1.6, deep).line("M212 142C224 116 262 108 288 130", 2.4, light(c, 0.42));
}
