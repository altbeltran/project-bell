import type { Appearance, Discipline } from "@bell/content";
import type { Element } from "@bell/engine";
import { CLOTH, ELEMENT_COLOR, EYES, HAIR, SKIN } from "./palette.ts";
import { GOLD, INK, PAPER, Pen, dark, light, limb, mix, svg } from "./pen.ts";
import type { Point } from "./pen.ts";

// Everyone with two arms and two legs. Drawn on a 480 × 720 grid, feet at y = 700, facing right, in layers
// that turn around fixed points. Painted artwork on the same grid could replace any layer.

export type Trait = "beard" | "white-beard" | "bald" | "scar" | "hood" | "mouthless" | "bandit-mask" | "apron" | "robe" | "patch" | "old" | "captain";
export type Tool = Discipline | "dagger" | "hammer" | "mute-bell" | "cane" | "none";
/** Passing expressions in a fight. Without one, the face is the player's own. */
export type Mood = "hurt" | "shout" | "joy";

export interface PersonLook extends Appearance {
  tool: Tool;
  /** 1 to 3: from the academy, from the forge, from the Kiln Mother. */
  tier: number;
  colors: readonly [string, string];
  traits?: readonly Trait[];
  mood?: Mood;
}

export const LAYERS = ["back", "farArm", "farLeg", "nearLeg", "torso", "head", "arm", "float"] as const;
export type Layer = (typeof LAYERS)[number];
export type Layers = Record<Layer, string>;

/** Where each layer turns. */
export const PIVOT: Record<Layer, Point> = { back: [240, 236], farArm: [294, 256], farLeg: [274, 408], nearLeg: [222, 410], torso: [246, 420], head: [248, 222], arm: [202, 258], float: [250, 320] };

export const playerLook = (appearance: Appearance, discipline: Discipline, elements: readonly Element[], tier = 1): PersonLook =>
  ({ ...appearance, tool: discipline, tier, colors: [ELEMENT_COLOR[elements[0] ?? "ember"], ELEMENT_COLOR[elements[1] ?? elements[0] ?? "ember"]] });

/** Men and women differ in shoulders, waist and hips. Half widths, measured from the middle of the body. */
interface Build { shoulder: number; waist: number; hip: number; arm: number; leg: number }
const BUILD: Record<Appearance["frame"], Build> = { lithe: { shoulder: 53, waist: 31, hip: 45, arm: 0.86, leg: 0.92 }, broad: { shoulder: 70, waist: 44, hip: 48, arm: 1.12, leg: 1.08 } };
const MID = 247;

// ───────────── Hair: behind the head, and in front of it ─────────────
// Heads are drawn small and then enlarged around the neck.

const HEAD_SIZE = 1.24;
const HEAD = `translate(248 214) scale(${HEAD_SIZE}) translate(-248 -214)`;

const HAIR_BACK: Record<Appearance["hair"], string> = {
  windswept: "M214 204L184 220L192 194L150 204L180 172L136 160L182 146L146 112L194 118L182 74L222 94L236 54L258 86L292 64L288 98L316 104L298 130L292 170L250 206Z",
  topknot: "M208 176C196 130 214 96 254 94C288 94 300 118 294 152L250 190Z M230 100C196 96 182 70 194 44C206 60 214 62 220 60C214 44 224 30 240 28C238 40 244 46 252 46C262 38 276 42 284 54C272 56 270 64 268 74C264 90 254 100 246 102Z",
  long: "M206 130C200 96 226 80 254 82C290 84 306 108 302 150C302 200 312 252 300 300L284 272L274 336C252 366 214 380 168 372L188 344L146 350C180 304 196 240 200 190Z",
  bob: "M196 218C182 180 186 118 214 96C240 76 288 84 302 116C312 146 306 194 298 224L282 208L250 218L218 212Z",
  braid: "M208 184C194 140 208 96 252 92C290 92 302 122 296 160L250 200Z",
  cropped: "M206 172C194 124 214 96 252 92C288 92 302 116 296 148L250 180Z",
  undercut: "M212 168C206 128 220 100 252 96C284 94 300 116 296 148L250 180Z",
  "twin-tails": "M206 170C192 128 212 94 252 92C290 92 304 120 298 156L250 190Z M212 122C168 104 128 142 134 200C138 248 118 284 92 306C138 312 184 284 190 236C194 200 208 172 224 156Z M294 122C334 114 352 152 344 200C340 236 356 264 378 282C340 292 304 260 304 216C304 184 296 160 288 148Z",
};

const HAIR_FRONT: Record<Appearance["hair"], { shape: string; strands: string }> = {
  windswept: { shape: "M204 178C190 126 212 88 252 86C294 84 312 116 300 152L291 132L288 158L276 124L267 154L256 120L244 162L235 126L224 164L219 140L213 184Z", strands: "M236 94C224 106 218 118 217 134M256 92C252 104 250 112 251 122M276 96C278 106 280 114 281 124" },
  topknot: { shape: "M207 172C196 126 216 90 254 89C292 90 304 118 297 150C291 128 278 116 262 114C244 114 226 124 220 146L216 178L210 180Z", strands: "M222 130C228 114 238 104 246 98M242 118C246 108 250 102 252 98M268 116C268 108 264 102 262 98" },
  long: { shape: "M206 244C194 200 192 126 219 99C244 79 288 83 300 115C304 142 302 176 300 206L291 180C293 160 291 146 285 133C277 126 268 120 264 109C256 132 236 142 225 149C219 170 222 212 214 250Z", strands: "M264 112C258 122 246 130 234 134M214 142C210 164 210 190 212 214M264 112C272 120 282 124 290 130" },
  bob: { shape: "M198 216C186 168 192 114 218 97C245 77 292 83 302 117C308 142 306 174 302 198L291 188C293 166 291 152 288 146L262 150L250 144L240 152L228 145L214 152C216 172 218 198 212 222Z", strands: "M232 104C224 116 222 130 222 146M252 98C248 112 246 130 247 146M274 102C274 116 272 130 272 146" },
  braid: { shape: "M205 180C193 128 212 89 252 87C294 87 306 119 299 164L290 146C286 132 276 122 260 112C246 130 228 138 222 148L216 188Z", strands: "M260 114C250 124 238 130 228 134M240 98C228 106 220 118 216 130" },
  cropped: { shape: "M206 168C198 120 210 104 214 96L222 100L230 82L240 92L252 76L262 90L278 80L282 94L296 98C304 118 302 134 296 148L286 128L276 134L268 122L256 132L246 122L236 134L226 128L220 148L213 170Z", strands: "M232 106L228 116M250 102L249 112M268 104L271 114M220 124L216 134" },
  undercut: { shape: "M226 134C206 106 224 78 264 78C306 78 322 112 302 158C298 140 288 130 278 126C262 132 244 134 226 134Z", strands: "M240 104C256 96 276 98 290 114M236 118C254 110 274 112 290 128" },
  "twin-tails": { shape: "M205 182C192 128 210 89 252 87C294 89 308 117 300 160L291 146C288 136 284 130 278 128L272 148L262 122L252 150L242 124L230 152L222 142L215 190Z", strands: "M252 92L252 120M230 100C222 112 218 124 217 138M276 98C284 108 288 118 289 130" },
};
/** Where the sun meets the hair: a few strokes that end in a point. Cut to the shape of each hairstyle. */
const SHINE = "M196 146C200 124 214 110 234 103C222 114 214 128 211 150C206 142 202 142 196 146Z M240 103C250 98 262 98 272 102C262 106 256 114 253 128C249 118 246 110 240 103Z M279 104C292 110 300 120 303 136C296 126 290 122 283 122C284 116 283 110 279 104Z";

function drawHead(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const skin = SKIN[look.skin], hair = HAIR[look.hairColor], shade = mix(dark(skin, 0.24), "#c0503c", 0.16), covered = has("mouthless") || has("hood"), bald = has("bald"), man = look.frame === "broad";
  p.shape("M214 158C200 150 196 168 204 180C209 190 216 189 218 184Z", skin, [["M210 164C205 168 207 178 214 181", shade]], 2.6);
  // Women have a finer chin, men a wider jaw
  p.shape(man ? "M209 136C206 160 209 180 221 194C232 208 248 217 260 217C273 214 285 200 290 182C293 165 293 150 290 134C284 98 213 96 209 136Z" : "M209 136C205 160 210 178 224 194C238 208 252 218 262 218C272 214 283 198 288 180C292 164 293 150 290 134C284 98 213 96 209 136Z", skin, [
    ["M204 130L220 130C218 160 224 188 264 222L238 226C214 208 202 180 204 130Z", shade, 0.8],
    ...(bald ? [] : [["M202 96H298V150C288 140 278 137 268 142C252 135 236 144 222 160L204 168Z", shade, 0.75] as const]),
  ], 3);
  if (bald) p.shape("M209 142C204 98 232 80 256 82C284 84 296 108 291 140C284 112 262 104 246 106C226 108 214 122 209 142Z", mix(skin, "#fff2dc", 0.12), [], 0).line("M232 104C242 96 258 95 270 100", 5, "#fff3de", 0.75);

  if (!has("mouthless")) {
    p.line("M218 190C224 193 231 193 235 191M279 188L285 186", 7, "#f0604a", look.skin === "ebony" ? 0.14 : 0.26);
    drawEyes(p, look, has);
    p.line("M273 172L277 182L271 184", 2, mix(dark(skin, 0.5), "#7a2a20", 0.3));
    drawMouth(p, look, skin);
  }
  if (has("old")) p.line("M226 184C230 190 232 194 231 200M281 181C281 188 280 192 278 194M224 136C232 132 242 132 248 135M226 142C234 139 241 139 247 141M224 180L217 184", 1.8, dark(skin, 0.45));
  if (has("scar")) p.line("M236 134L250 192", 3.4, "#b4584c").line("M239 148L247 146M243 176L251 173", 2, "#b4584c");
  if (look.accessory === "face-paint") p.shape("M222 186L238 183L225 199Z M281 183L290 180L284 195Z", look.colors[0], [], 0).line("M253 118L253 133M260 117L261 134", 3.4, look.colors[0]);
  if (has("beard") || has("white-beard")) {
    const b = has("white-beard") ? "#eceaf0" : hair, long = has("white-beard") ? "M209 176C210 222 222 272 256 300C286 266 296 220 291 178C282 192 272 195 262 193C246 197 224 192 209 176Z" : "M210 176C211 212 230 238 260 242C282 230 292 204 291 178C284 194 272 195 262 193C246 197 224 192 210 176Z";
    p.shape(long, b, [["M206 172L230 200C238 226 248 256 256 304L218 262Z", dark(b, 0.26)]]).line("M252 202C258 205 266 204 271 201", 2.8, INK).line("M240 212C244 232 250 250 256 264M268 208C271 224 270 240 266 254M228 206C230 222 236 238 242 250", 1.8, dark(b, 0.4));
    if (has("white-beard")) p.shape("M236 196C246 188 258 190 263 196C268 190 278 189 285 194C278 203 268 203 263 199C256 205 244 204 236 196Z", b, [], 2.2);
  }
  if (look.accessory === "half-mask" || has("bandit-mask")) {
    const c = has("bandit-mask") ? "#5a4038" : dark(CLOTH[look.cloth], 0.2);
    p.shape("M208 178C226 190 258 190 292 176C292 196 280 218 262 226C238 224 212 210 208 178Z", c, [["M204 174L230 190C234 208 246 220 262 228H214Z", dark(c, 0.35)]], 3).line("M271 184L277 198M238 190C242 202 250 210 256 214M226 200C230 208 236 214 242 218", 1.8, dark(c, 0.5));
  }
  if (has("mouthless")) {
    p.shape("M205 134C200 180 220 218 260 226C288 214 300 174 294 132C282 94 214 94 205 134Z", "#f1ebe6", [["M198 118L226 126C220 172 234 208 264 230H208Z", "#bcadc6"]], 3.8);
    p.shape("M224 160C234 148 250 152 256 164C246 173 232 172 224 160Z M271 163C276 152 287 152 291 161C286 172 276 172 271 163Z", INK, [], 0).dot(243, 163, 4, "#c69cff").dot(282, 163, 3.4, "#c69cff").dot(244, 162, 1.6, "#fff").dot(283, 162, 1.4, "#fff");
    p.line("M262 108L257 132L265 148L258 164", 2.6, "#6a5a7a").line("M240 176L237 206M282 176L281 198", 3.6, "#a98be8", 0.95).line("M248 206C256 209 268 209 275 205", 2.2, "#8f7f9c", 0.7);
  }
  if (!bald && !has("hood")) {
    const h = HAIR_FRONT[look.hair], deep = mix(dark(hair, 0.42), "#2a1a5a", 0.12), glint = light(hair, look.hairColor === "ink" ? 0.42 : 0.55);
    if (look.hair === "undercut") p.shape("M208 162C202 124 212 104 230 98L236 130C224 134 220 146 217 168Z", mix(skin, hair, 0.55), [], 2.6);
    p.shape(h.shape, hair, [["M180 80H222C210 116 208 150 214 252H180Z", deep, 0.85], ["M200 140L236 122L250 128L262 120L300 134V260H200Z", deep, 0.42], [SHINE, glint, 0.62]], 3.4);
    p.line(h.strands, 2.2, deep);
  }
  if (look.accessory === "earrings" && !covered) p.line("M208 188L207 196", 2, GOLD).shape("M200 196H214L212 211H202Z", GOLD, [], 2);
  drawHeadband(p, look, covered || bald);
  if (has("hood")) {
    const c = dark(CLOTH[look.cloth], 0.1);
    p.shape("M190 244C164 180 176 90 246 66C308 66 326 122 312 180C308 206 302 222 292 236C300 194 300 156 287 132C262 112 224 118 213 142C205 172 212 212 226 244Z", c, [["M180 250C160 170 176 94 246 66L236 92C200 118 198 184 214 250Z", dark(c, 0.38)], ["M246 66C308 66 326 122 312 180L306 176C312 128 296 88 246 80Z", light(c, 0.25), 0.8]], 3.8).line("M213 142C224 118 262 112 287 132", 3.4, light(c, 0.35), 0.7).line("M216 92C204 110 198 140 200 176", 2, dark(c, 0.5));
  }
  if (has("patch")) p.shape("M220 152L256 150L252 180L230 183Z", INK).line("M207 140L224 156M255 152L294 142", 3);
}

function drawMouth(p: Pen, look: PersonLook, skin: string) {
  const red = "#8c2730", lip = mix(dark(skin, 0.6), "#7a1f24", 0.35);
  const teeth = ["M238 190H282V199H238Z", "#fff8ee"] as const;
  if (look.mood === "shout") p.shape("M250 194C258 190 272 190 277 193C278 206 270 214 262 213C254 212 249 204 250 194Z", red, [teeth, ["M252 208C260 202 270 203 274 208L268 216H254Z", "#e8706a"]], 2.4);
  else if (look.mood === "hurt") p.shape("M252 197L276 195L274 205L255 206Z", "#fff8ee", [["M250 200.500H280V201.800H250Z", INK], ["M259 194H260.500V208H259ZM266 194H267.500V208H266Z", INK]], 2.4);
  else if (look.mood === "joy" || look.face === "bright") p.shape("M249 194C257 198 270 197 276 192C276 204 269 211 262 211C254 210 250 203 249 194Z", red, [teeth, ["M254 207C260 203 268 203 272 206L266 214H256Z", "#e8706a"]], 2.3);
  else p.line(look.face === "fierce" ? "M252 200C258 195 268 195 275 200" : "M254 199C260 202 268 201 273 198", 2.8, lip).line("M259 206H267", 1.8, lip, 0.45);
}

/** Large eyes that carry the expression. The nearer one is wider. */
function drawEyes(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const iris = EYES[look.eyes], hair = HAIR[look.hairColor], man = look.frame === "broad", mood = look.mood;
  const fierce = mood ? mood === "shout" : look.face === "fierce", wide = mood === "shout" || (!mood && look.face === "bright");
  const brow = has("white-beard") ? "#e2dee8" : has("bald") ? "#33262c" : dark(hair, 0.3), y = 168;
  const eye = (l: number, w: number, near: boolean) => {
    const X = (t: number) => (l + w * t).toFixed(1), Y = (d: number) => (y + d).toFixed(1);
    if (mood === "hurt") { p.line(near ? `M${X(0.04)} ${Y(-8)}L${X(0.96)} ${Y(2)}L${X(0.1)} ${Y(9)}` : `M${X(0.96)} ${Y(-8)}L${X(0.06)} ${Y(2)}L${X(0.9)} ${Y(9)}`, 4.4, INK); return; }
    if (mood === "joy") { p.line(`M${X(0)} ${Y(5)}Q${X(0.5)} ${Y(-13)} ${X(1)} ${Y(4)}`, 4.8, INK); return; }
    // The lid falls towards the nose when fierce
    const top = fierce ? -9 : wide ? -17 : -13, outer = near ? (fierce ? -5 : 0) : fierce ? 5 : 0, inner = near ? (fierce ? 5 : 0) : fierce ? -5 : 0;
    const white = `M${X(0)} ${Y(4 + outer * 0.5)}C${X(0.04)} ${Y(top * 0.72 + outer)} ${X(0.26)} ${Y(top + outer * 0.6)} ${X(0.54)} ${Y(top)}C${X(0.82)} ${Y(top + inner * 0.7)} ${X(0.97)} ${Y(-5 + inner)} ${X(1)} ${Y(3 + inner * 0.4)}C${X(0.95)} ${Y(13)} ${X(0.72)} ${Y(16)} ${X(0.48)} ${Y(16)}C${X(0.24)} ${Y(16)} ${X(0.07)} ${Y(13)} ${X(0)} ${Y(4 + outer * 0.5)}Z`;
    const cx = l + w * 0.54, cy = y + 1.5, rx = w * 0.34, ry = 13.5, e = (x: number, yy: number, a: number, b: number) => `M${(x - a).toFixed(1)} ${yy.toFixed(1)}a${a.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(a * 2).toFixed(1)} 0a${a.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(-a * 2).toFixed(1)} 0Z`;
    p.shape(white, "#fffdf8", [
      [`M${l - 2} ${y - 20}H${l + w + 2}V${y - 7}Q${cx} ${y - 3} ${l - 2} ${y - 7}Z`, "#b9a6c4", 0.75],
      [e(cx, cy, rx + 1.3, ry + 1.3), dark(iris, 0.72)], [e(cx, cy, rx, ry), iris], [`M${cx - rx - 2} ${cy - ry - 2}H${cx + rx + 2}V${cy - 1}Q${cx} ${cy + 3} ${cx - rx - 2} ${cy - 1}Z`, dark(iris, 0.55), 0.9],
      [e(cx, cy + 0.5, rx * 0.44, 5.6), "#1c0f22"], [e(cx + rx * 0.12, cy + 8, rx * 0.6, 3.6), light(iris, 0.72), 0.95],
      [e(cx - rx * 0.36, cy - 6, rx * 0.42, 4.2), "#ffffff"], [e(cx + rx * 0.42, cy + 4.5, rx * 0.2, 1.9), "#ffffff"],
    ], 0);
    // The upper lid is a shape of its own: thin at the nose, heavy at the outer corner
    const out = near ? -1 : 1, a = near ? 0 : 1, b = 1 - a, oy = 4 + (near ? outer : outer) * 0.5;
    p.add(`<path d="M${X(b)} ${Y(1 + inner * 0.5)}C${X(near ? 0.9 : 0.1)} ${Y(top * 0.62 + inner * 0.7)} ${X(near ? 0.76 : 0.24)} ${Y(top - 1.5)} ${X(0.52)} ${Y(top - 3)}C${X(near ? 0.24 : 0.76)} ${Y(top - 3.5 + outer * 0.4)} ${X(near ? 0.03 : 0.97)} ${Y(top * 0.5 + outer)} ${(l + w * a + out * (near ? 4 : 1.5)).toFixed(1)} ${Y(oy - 2)}L${(l + w * a + out * (man || !near ? 1 : 3)).toFixed(1)} ${Y(oy + 3)}C${X(near ? 0.1 : 0.9)} ${Y(top * 0.5 + outer)} ${X(near ? 0.3 : 0.7)} ${Y(top + 2 + outer * 0.3)} ${X(0.52)} ${Y(top + 1.6)}C${X(near ? 0.76 : 0.24)} ${Y(top + 2.4)} ${X(near ? 0.9 : 0.1)} ${Y(top * 0.55 + inner * 0.7 + 1.5)} ${X(b)} ${Y(1 + inner * 0.5)}Z" fill="${INK}"/>`);
    if (!man) p.line(`M${(l + w * a).toFixed(1)} ${Y(oy - 5)}l${out * (near ? 8 : 3)} ${near ? -5 : -3.5}M${(l + w * a + out * 0.5).toFixed(1)} ${Y(oy - 1)}l${out * (near ? 8.5 : 2.5)} -1.5`, 2.6, INK);
    p.line(`M${X(0.26)} ${Y(17)}Q${X(0.5)} ${Y(18.5)} ${X(0.76)} ${Y(16.5)}`, 1.7, INK, 0.65);
  };
  eye(221, 34, true);
  eye(268, 23, false);
  const lift = mood === "joy" || wide ? -5 : 0, thick = man ? 6 : 3.8;
  if (mood === "hurt") p.line("M221 150Q236 140 252 143M270 144Q281 143 291 151", thick, brow);
  else if (fierce) p.line("M218 141Q236 142 256 155M268 155Q280 145 293 142", thick, brow);
  else p.line(`M218 ${146 + lift}Q234 ${136 + lift} 254 ${143 + lift}M268 ${143 + lift}Q280 ${136 + lift} 292 ${144 + lift}`, thick, brow);
}

function drawHeadband(p: Pen, look: PersonLook, hidden: boolean) {
  if (hidden || look.headband === "none") return;
  const [main] = look.colors, band = "M202 140C228 126 274 121 300 131L301 149C274 138 230 143 203 158Z";
  if (look.headband === "cloth") p.shape(band, main, [["M196 150C230 136 274 132 304 142V156H196Z", dark(main, 0.35)]], 3).line("M214 142L222 150M236 135L244 143M260 131L268 140M282 131L289 140", 2, dark(main, 0.45));
  if (look.headband === "cord") {
    p.line("M204 148C230 134 274 129 300 138", 10, INK).line("M204 148C230 134 274 129 300 138", 6, PAPER).line("M213 142L218 148M228 137L233 143M245 134L250 140M282 132L286 138", 2.4, "#c2402f");
    p.line("M267 138L267 146", 2, GOLD).shape("M260 146C260 139 274 139 274 146L277 158H257Z", GOLD, [], 2.4).dot(267, 159, 2.4, INK);
  }
  if (look.headband === "crest") {
    p.shape(band, dark(main, 0.1), [["M196 150C230 136 274 132 304 142V156H196Z", dark(main, 0.42)]], 3);
    // A crescent of forged brass, open at the top like the ring between the realms
    p.shape("M248 142C232 124 232 104 245 88C244 110 254 122 267 123C281 121 290 110 289 89C300 104 300 124 286 141L267 153Z", GOLD, [["M230 84H254C248 110 256 126 267 133V156H234Z", dark(GOLD, 0.36)], ["M267 123C281 121 290 110 289 89L295 98C297 117 286 131 268 133Z", light(GOLD, 0.75)]], 3).dot(267, 138, 5, main, 5, 2.4).dot(268.500, 136.500, 1.6, "#fff");
  }
}

// ───────────── Legs ─────────────

/** How somebody stands says how they fight: low and wide, light on their feet, or simply upright. Knee and ankle. */
const WIDE = { far: [[330, 506], [322, 640]], near: [[182, 522], [140, 648]] } as const, UPRIGHT = { far: [[300, 510], [292, 642]], near: [[208, 526], [182, 650]] } as const;
const STANCES: Record<Tool, { far: readonly [Point, Point]; near: readonly [Point, Point] }> = {
  edge: WIDE, dagger: { far: [[326, 500], [338, 640]], near: [[190, 516], [158, 648]] }, hammer: { far: [[326, 512], [330, 642]], near: [[178, 526], [146, 648]] },
  weaver: { far: [[304, 508], [300, 642]], near: [[202, 526], [170, 650]] }, veil: { far: [[318, 500], [330, 640]], near: [[212, 526], [196, 650]] },
  warden: { far: [[340, 502], [338, 640]], near: [[170, 516], [128, 648]] }, "mute-bell": UPRIGHT, cane: UPRIGHT, none: UPRIGHT,
};

function drawLeg(p: Pen, look: PersonLook, far: boolean, has: (t: Trait) => boolean) {
  const cloth = CLOTH[look.cloth], b = BUILD[look.frame], k = b.leg, base = look.outfit === "mystic" ? mix(cloth, "#2a1a3c", 0.5) : look.outfit === "sentinel" ? mix(cloth, "#33263a", 0.74) : mix(cloth, "#2c2038", 0.6);
  const t = far ? dark(base, 0.28) : base, w0 = has("captain") ? "#5a4a5e" : "#e4d3b2", w = far ? dark(w0, 0.34) : w0, boot = far ? "#2c1c26" : "#43303a", sole = "#a98a5e";
  const [hip, knee, ankle]: [Point, Point, Point] = far ? [[272, 404], ...STANCES[look.tool].far] : [[222, 406], ...STANCES[look.tool].near];
  const [ax, ay] = ankle, tilt = far ? 0 : 9, between = (q: Point, r: Point, s: number): Point => [q[0] + (r[0] - q[0]) * s, q[1] + (r[1] - q[1]) * s];
  p.group(`rotate(${tilt} ${ax} ${ay})`, () => {
    p.shape(`M${ax - 20} ${ay - 18}L${ax + 20} ${ay - 18}C${ax + 21} ${ay + 6} ${ax + 34} ${ay + 16} ${ax + 58} ${ay + 26}Q${ax + 74} ${ay + 34} ${ax + 70} ${ay + 50}L${ax - 24} ${ay + 50}Q${ax - 30} ${ay + 14} ${ax - 20} ${ay - 18}Z`, boot, [[`M${ax - 32} ${ay + 40}H${ax + 78}V${ay + 52}H${ax - 32}Z`, sole], [`M${ax + 6} ${ay - 18}L${ax + 20} ${ay - 18}C${ax + 21} ${ay + 6} ${ax + 34} ${ay + 16} ${ax + 58} ${ay + 26}L${ax + 40} ${ay + 26}C${ax + 18} ${ay + 16} ${ax + 8} ${ay + 6} ${ax + 6} ${ay - 18}Z`, light(boot, 0.3), 0.7]], 3.4);
    // The split toe of a tabi, and its strap
    p.line(`M${ax + 48} ${ay + 24}Q${ax + 50} ${ay + 34} ${ax + 44} ${ay + 41}`, 2.4).line(`M${ax - 22} ${ay + 6}Q${ax} ${ay + 16} ${ax + 27} ${ay + 8}`, 6, INK).line(`M${ax - 22} ${ay + 6}Q${ax} ${ay + 16} ${ax + 27} ${ay + 8}`, 3, look.colors[0]);
  });
  const calf = between(knee, ankle, 0.42);
  p.shape(limb([between(knee, ankle, 0.08), [calf[0] - 5, calf[1]], [ax, ay - 2]], [46 * k, 52 * k, 33 * k]), w, [[limb([between(knee, ankle, 0.08), [calf[0] - 5, calf[1]], [ax, ay - 2]].map(([x, y]) => [x! - 18 * k, y!] as Point), [34 * k, 34 * k, 22 * k]), dark(w, 0.32), 0.85]], 3.2);
  for (let i = 0; i < 5; i++) { const [x, y] = between(knee, ankle, 0.3 + i * 0.155), h = (27 - i * 2) * k; p.line(`M${x - h} ${y - 5}Q${x - 2} ${y + 9} ${x + h - 3} ${y - 9}`, 2, dark(w, 0.55)); }
  if (look.outfit === "sentinel") { const s = between(knee, ankle, 0.5), c = far ? "#6d6680" : "#938ba6"; p.shape(limb([between(knee, ankle, 0.06).map((v, i) => (i ? v : v + 9)) as unknown as Point, [s[0] + 9, s[1]], between(knee, ankle, 0.9)], [34 * k, 36 * k, 22 * k]), c, [[limb([[knee[0] - 6, knee[1]], [s[0] - 8, s[1]], [ax - 9, ay]], [16, 16, 12]), dark(c, 0.4)]], 3); }
  // Trousers are wide at the knee and gathered below it
  const seat: Point = [hip[0] + (far ? 6 : -4), hip[1] - 8], mid = between(hip, knee, 0.55), cuff = between(knee, ankle, 0.24);
  p.shape(limb([seat, [mid[0] + (far ? 8 : -8), mid[1]], [knee[0] + (far ? 6 : -5), knee[1] + 2], cuff], [66 * k, 78 * k, 80 * k, 44 * k]), t, [
    [limb([[seat[0] - 30, seat[1]], [mid[0] - 34, mid[1]], [knee[0] - 34, knee[1]], [cuff[0] - 18, cuff[1]]], [44, 42, 40, 26]), dark(t, 0.42), 0.8],
    [limb([[seat[0] + 26, seat[1]], [mid[0] + 40, mid[1]], [knee[0] + 38, knee[1] - 4], [cuff[0] + 24, cuff[1]]], [10, 14, 14, 6]), light(t, 0.3), 0.6],
  ], 3.4);
  p.line(`M${cuff[0] - 14} ${cuff[1] - 6}Q${knee[0] - 10} ${knee[1] + 14} ${knee[0] - 20} ${knee[1] - 8}M${cuff[0] + 6} ${cuff[1] - 8}Q${knee[0] + 10} ${knee[1] + 10} ${knee[0] + 14} ${knee[1] - 16}M${hip[0]} ${hip[1] + 40}Q${mid[0] + 4} ${mid[1]} ${mid[0] + 24} ${mid[1] + 16}`, 2.4, dark(t, 0.6));
  p.line(`M${cuff[0] - 21 * k} ${cuff[1] - 6}Q${cuff[0]} ${cuff[1] + 7} ${cuff[0] + 21 * k} ${cuff[1] - 4}`, 8, INK).line(`M${cuff[0] - 21 * k} ${cuff[1] - 6}Q${cuff[0]} ${cuff[1] + 7} ${cuff[0] + 21 * k} ${cuff[1] - 4}`, 4.4, look.colors[0]);
}

// ───────────── Body ─────────────

function drawTorso(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const cloth = CLOTH[look.cloth], deep = mix(dark(cloth, 0.42), "#2a1a5a", 0.1), pale = light(cloth, 0.32), skin = SKIN[look.skin], [main, second] = look.colors, { outfit } = look;
  const { shoulder: s, waist: w, hip: h } = BUILD[look.frame], c = MID, L = c - s, R = c + s;
  // Neck, and the mesh that every shinobi wears underneath
  p.shape("M228 196L272 198L278 244L250 262L214 244Z", skin, [["M210 190H282V214C262 230 240 230 222 216Z", dark(skin, 0.38)]], 3);
  const body = `M${L} 258Q${L + 6} 236 ${c - 24} 228L${c + 26} 228Q${R - 6} 236 ${R} 258C${R - 2} 296 ${c + w + 8} 328 ${c + w} 366L${c + h} 418H${c - h}L${c - w} 366C${c - w - 8} 328 ${L + 2} 296 ${L} 258Z`;
  const side = `M${L - 10} 226H${c - 16}C${c - 30} 290 ${c - 14} 350 ${c - 20} 422H${L - 10}Z`, glow = `M${R + 6} 236L${R - 18} 246C${R - 22} 300 ${c + w - 12} 330 ${c + w - 14} 372L${c + h + 6} 418L${R + 10} 300Z`;

  if (outfit === "sentinel") p.shape(body, "#43364e", [[side, "#291d36"]], 3.4);
  else if (outfit === "duellist") {
    p.shape(body, "#4b3e58", [[side, "#2c2138"]], 3.4);
    p.line(`M${c - 2} 262C${c + 12} 300 ${c + 12} 340 ${c + 6} 372M${c - 26} 300C${c} 312 ${c + 24} 310 ${c + 34} 302M${c - 24} 334C${c} 346 ${c + 20} 344 ${c + 32} 336`, 2, "#241930");
  } else p.shape(body, cloth, [[side, deep], [glow, pale, 0.55]], 3.4);

  if (outfit === "pathfinder") {
    p.shape(`M${c - 24} 228L${c + 4} 286L${c + 28} 228Z`, "#3a2c40", [], 2.6).line(`M${c - 14} 234L${c + 14} 262M${c - 2} 230L${c + 20} 250M${c + 18} 232L${c - 8} 262M${c + 6} 230L${c - 16} 252`, 1.4, "#8d7c94");
    // Jacket fronts cross, left over right
    p.shape(`M${c + 24} 226L${c + 40} 232L${c + 12} 292L${c - 26} 372L${c - 42} 366L${c - 8} 286Z`, PAPER, [[`M${c - 8} 286L${c - 42} 366L${c - 34} 370L${c + 2} 290Z`, "#c9ab8e"]], 3);
    p.shape(`M${c - 26} 226L${c - 42} 232L${c - 8} 296L${c + 34} 368L${c + 44} 356L${c + 10} 288Z`, PAPER, [[`M${c - 42} 232L${c - 8} 296L${c + 34} 368L${c + 28} 372L${c - 20} 296Z`, "#c9ab8e"]], 3);
    p.line(`M${L + 14} 292C${L + 26} 306 ${L + 34} 312 ${L + 46} 314M${R - 12} 290C${R - 20} 304 ${R - 26} 310 ${R - 36} 312`, 2.4, dark(cloth, 0.55));
    p.shape(`M${R - 26} 238L${R - 8} 246L${c - w + 4} 366L${c - w - 6} 350Z`, "#7a4a2c", [[`M${R - 26} 238L${c - w - 6} 350L${c - w - 2} 358L${R - 18} 242Z`, "#a86d40"]], 3).shape(`M${c - 36} 316L${c - 4} 330L${c - 14} 366L${c - 46} 352Z`, "#8f5a34", [[`M${c - 50} 344L${c - 8} 362L${c - 14} 370H${c - 52}Z`, "#5c351f"], [`M${c - 36} 316L${c - 4} 330L${c - 7} 340L${c - 39} 326Z`, "#b57845"]], 3).dot(c - 24, 336, 4, GOLD, 4, 2);
    p.shape(`M${c - h - 4} 404C${c - h - 10} 440 ${c - h - 24} 470 ${c - h - 36} 500L${c - 14} 486L${c - 2} 440L${c + 20} 484L${c + h + 22} 470C${c + h + 14} 446 ${c + h + 8} 424 ${c + h + 4} 404Z`, cloth, [[`M${c - h - 40} 400H${c - 20}C${c - 24} 440 ${c - 30} 470 ${c - 34} 504H${c - h - 44}Z`, deep], [`M${c - 2} 440L${c + 20} 484L${c + 30} 482L${c + 6} 436Z`, deep], [`M${c - h - 36} 500L${c - 14} 486L${c - 12} 476L${c - h - 32} 490ZM${c + 20} 484L${c + h + 22} 470L${c + h + 19} 460L${c + 16} 474Z`, main]], 3.4);
  } else if (outfit === "duellist") {
    // A coat with a high collar, open in front
    p.shape(`M${c - 22} 222C${c - 34} 230 ${L + 4} 236 ${L - 2} 258C${L} 300 ${c - w - 8} 336 ${c - w - 3} 372L${c - h - 6} 420L${c - 16} 420C${c - 20} 360 ${c - 26} 290 ${c - 8} 256Z`, cloth, [[side, deep], [`M${c - 22} 222L${c - 8} 256C${c - 26} 290 ${c - 20} 360 ${c - 16} 420H${c - 26}C${c - 32} 350 ${c - 36} 290 ${c - 22} 254Z`, pale, 0.8]], 3.4);
    p.shape(`M${c + 28} 222C${c + 40} 230 ${R - 4} 236 ${R + 2} 258C${R} 300 ${c + w + 8} 336 ${c + w + 3} 372L${c + h + 6} 420L${c + 26} 420C${c + 32} 360 ${c + 36} 296 ${c + 18} 258Z`, cloth, [[glow, pale, 0.6], [`M${c + 28} 222L${c + 18} 258C${c + 36} 296 ${c + 32} 360 ${c + 26} 420H${c + 34}C${c + 40} 356 ${c + 44} 296 ${c + 28} 258Z`, deep]], 3.4);
    p.shape(`M${c - 34} 246C${c - 42} 222 ${c - 40} 200 ${c - 30} 188L${c - 6} 258Z`, dark(cloth, 0.1), [[`M${c - 44} 250L${c - 38} 196L${c - 20} 250Z`, deep]], 3.2).shape(`M${c + 36} 246C${c + 46} 222 ${c + 46} 204 ${c + 38} 192L${c + 14} 258Z`, light(cloth, 0.14), [], 3.2);
    p.shape(`M${c - h - 6} 414C${c - h - 14} 480 ${c - h - 40} 548 ${c - h - 74} 604L${c - 40} 612L${c - 8} 430L${c + 22} 430L${c + 54} 560L${c + h + 48} 538C${c + h + 30} 494 ${c + h + 12} 450 ${c + h + 6} 414Z`, cloth, [[`M${c - h - 90} 400H${c - 26}C${c - 34} 480 ${c - 50} 560 ${c - 66} 620H${c - h - 90}Z`, deep], [`M${c + 22} 430L${c + 54} 560L${c + 66} 556L${c + 34} 426Z`, deep], [`M${c - h - 74} 604L${c - 40} 612L${c - 38} 598L${c - h - 66} 590ZM${c + 54} 560L${c + h + 48} 538L${c + h + 43} 526L${c + 51} 546Z`, main]], 3.6);
    p.line(`M${c - h - 30} 540C${c - h - 10} 500 ${c - h + 2} 470 ${c - h + 4} 440M${c + 60} 500C${c + 50} 470 ${c + 44} 450 ${c + 42} 436`, 2.4, dark(cloth, 0.55));
  } else if (outfit === "mystic") {
    p.shape(`M${c - h - 4} 396C${c - h - 14} 470 ${c - h - 50} 560 ${c - h - 66} 634L${c - 34} 652L${c} 500L${c + 40} 648L${c + h + 58} 624C${c + h + 44} 550 ${c + h + 16} 470 ${c + h + 4} 396Z`, cloth, [[`M${c - h - 80} 390H${c - 24}C${c - 30} 480 ${c - 60} 570 ${c - 70} 656H${c - h - 80}Z`, deep], [`M${c} 500L${c + 40} 648L${c + 56} 644L${c + 12} 480Z`, deep], [`M${c - h - 66} 634L${c - 34} 652L${c - 31} 636L${c - h - 62} 618ZM${c + 40} 648L${c + h + 58} 624L${c + h + 54} 608L${c + 36} 632Z`, main]], 3.6);
    p.shape(`M${c - 26} 226L${c - 6} 240L${c + 2} 268L${c + 10} 240L${c + 28} 226L${c + 36} 234L${c + 26} 300L${c + 30} 604L${c + 4} 632L${c - 26} 606L${c - 20} 300L${c - 38} 234Z`, mix(cloth, PAPER, 0.82), [[`M${c - 38} 226L${c - 6} 240L${c + 2} 268V640H${c - 30}Z`, mix(cloth, "#cdb9a4", 0.7)], [`M${c - 30} 590L${c + 4} 616L${c + 34} 588V640H${c - 30}Z`, main]], 3.2);
    // The bell, stitched in the element's colour
    p.shape(`M${c - 14} 498C${c - 8} 490 ${c - 9} 480 ${c - 8} 472C${c - 7} 456 ${c + 13} 456 ${c + 14} 472C${c + 15} 480 ${c + 14} 490 ${c + 20} 498Z`, main, [], 0).dot(c + 3, 503, 4, main).line(`M${c + 2} 304V340M${c - 7} 318H${c + 11}M${c + 2} 430V446M${c - 6} 536H${c + 12}M${c + 3} 522V560M${c - 4} 550H${c + 10}`, 4, main);
    p.shape(`M${L - 6} 262C${L + 2} 232 ${c - 34} 222 ${c - 24} 224L${c - 6} 258C${c - 36} 288 ${L + 26} 296 ${L + 4} 292Z M${R + 6} 262C${R - 2} 232 ${c + 38} 222 ${c + 28} 224L${c + 12} 258C${c + 40} 286 ${R - 22} 294 ${R - 2} 290Z`, dark(cloth, 0.12), [[`M${L - 10} 226H${c - 40}V300H${L - 10}Z`, deep]], 3.4).line(`M${L + 4} 288C${L + 28} 290 ${c - 38} 282 ${c - 12} 256M${R - 2} 286C${R - 24} 288 ${c + 42} 280 ${c + 18} 256`, 3, main);
  } else {
    // Skirt of plates, breastplate and shoulder guard, laced with cord
    for (const [x, y, wide, turn, far] of [[c + 34, 402, 46, -12, true], [c - 2, 408, 52, -1, false], [c - 40, 404, 48, 12, false]] as const) p.group(`translate(${x} ${y}) rotate(${turn})`, () => {
      const plate = far ? dark(cloth, 0.2) : cloth;
      for (let i = 2; i >= 0; i--) p.shape(`M${-wide / 2 - i * 2} ${i * 24}H${wide / 2 + i * 2}V${i * 24 + 28}Q0 ${i * 24 + 36} ${-wide / 2 - i * 2} ${i * 24 + 28}Z`, plate, [[`M${-wide} ${i * 24 - 4}H${-wide * 0.18}V${i * 24 + 40}H${-wide}Z`, dark(plate, 0.42)], [`M${-wide} ${i * 24 + 22}H${wide}V${i * 24 + 25.500}H${-wide}Z`, GOLD]], 2.8);
    });
    p.shape(`M${L + 8} 254C${L + 22} 240 ${c - 26} 236 ${c - 16} 236Q${c + 2} 252 ${c + 20} 236C${c + 36} 238 ${R - 18} 244 ${R - 6} 254L${c + w + 6} 330L${c + w + 4} 372Q${c} 392 ${c - w - 4} 372L${c - w - 6} 330Z`, cloth, [[side, deep], [glow, pale, 0.8], [`M${L} 324Q${c} 346 ${R} 322V334Q${c} 358 ${L} 336Z`, dark(cloth, 0.62)], [`M${L} 352Q${c} 374 ${R} 350V358Q${c} 382 ${L} 360Z`, dark(cloth, 0.62)], [`M${c - 24} 268C${c - 12} 284 ${c + 18} 284 ${c + 32} 266L${c + 26} 298Q${c + 4} 314 ${c - 18} 298Z`, light(cloth, 0.24), 0.8]], 3.6);
    p.shape(`M${c - 9} 312C${c - 4} 306 ${c - 5} 299 ${c - 4} 293C${c - 3} 281 ${c + 13} 281 ${c + 14} 293C${c + 15} 299 ${c + 14} 306 ${c + 19} 312Z`, GOLD, [], 2.2).dot(c + 5, 316, 3.4, GOLD, 3.4, 1.8);
    p.line(`M${L + 24} 262L${c - w + 6} 326M${R - 18} 262L${c + w - 4} 326`, 4, GOLD);
    for (let i = 2; i >= 0; i--) p.shape(`M${L + 24} ${238 + i * 20}C${L} ${232 + i * 20} ${L - 20} ${244 + i * 22} ${L - 24} ${264 + i * 24}L${L - 20} ${280 + i * 23}C${L - 4} ${268 + i * 20} ${L + 12} ${268 + i * 20} ${L + 30} ${272 + i * 18}Z`, light(cloth, 0.08), [[`M${L - 30} ${256 + i * 24}L${L + 34} ${258 + i * 19}V${300 + i * 20}H${L - 30}Z`, dark(cloth, 0.4)]], 3).line(`M${L - 18} ${275 + i * 23}C${L - 4} ${263 + i * 20} ${L + 12} ${263 + i * 20} ${L + 28} ${267 + i * 18}`, 3, GOLD);
  }

  if (outfit !== "sentinel" || has("apron")) {
    // Sash with the small bell that every shinobi of these realms carries
    p.shape(`M${c - w - 8} 366C${c - 20} 380 ${c + 20} 380 ${c + w + 8} 366L${c + w + 14} 402C${c + 22} 418 ${c - 24} 418 ${c - w - 14} 402Z`, main, [[`M${c - w - 16} 390C${c - 20} 404 ${c + 20} 404 ${c + w + 16} 388V420H${c - w - 16}Z`, dark(main, 0.36)], [`M${c - w - 16} 360H${c - 22}V420H${c - w - 16}Z`, dark(main, 0.36), 0.8]], 3.2).line(`M${c - w - 8} 382C${c - 20} 394 ${c + 18} 394 ${c + w + 10} 380`, 2, dark(main, 0.5));
    p.shape(`M${c + 18} 384C${c + 30} 376 ${c + 44} 380 ${c + 44} 394C${c + 40} 406 ${c + 26} 408 ${c + 18} 400Z`, light(main, 0.12), [], 2.8).shape(`M${c + 26} 402L${c + 44} 398L${c + 60} 470L${c + 40} 480L${c + 34} 460Z M${c + 22} 402L${c + 34} 404L${c + 32} 456L${c + 12} 458Z`, main, [[`M${c + 22} 402H${c + 28}L${c + 24} 460H${c + 10}Z`, dark(main, 0.4)]], 3);
    p.line(`M${c - 24} 406L${c - 28} 426`, 3, second).shape(`M${c - 40} 428C${c - 40} 414 ${c - 18} 414 ${c - 18} 428L${c - 13} 450H${c - 45}Z`, GOLD, [[`M${c - 50} 410H${c - 32}V456H${c - 50}Z`, dark(GOLD, 0.4)], [`M${c - 26} 416H${c - 22}V450H${c - 24}Z`, "#fff0c0"]], 2.6).dot(c - 29, 453, 4, INK);
  }
  if (has("apron")) p.shape(`M${c - 34} 282L${c + 38} 282L${c + 58} 540L${c - 66} 546Z`, "#8a5836", [[`M${c - 70} 276H${c - 14}L${c - 30} 550H${c - 80}Z`, "#5a3420"], [`M${c + 30} 282H${c + 40}L${c + 60} 540H${c + 46}Z`, "#b47c4e", 0.8]]).line(`M${c - 34} 282L${c - 48} 240M${c + 38} 282L${c + 52} 240`, 7, "#5a3420").line(`M${c - 20} 430L${c + 22} 428M${c - 18} 456L${c + 6} 456`, 3.4, "#3a2014");
  if (has("captain")) p.shape(`M${L - 10} 252C${L + 4} 226 ${c - 34} 222 ${c - 22} 224L${c - 14} 270L${L + 10} 304C${L - 14} 300 ${L - 20} 272 ${L - 10} 252Z M${c + 28} 224C${c + 44} 224 ${R + 2} 230 ${R + 12} 252C${R + 14} 274 ${R + 6} 296 ${R - 6} 304L${c + 24} 270Z`, "#f8efe2", [[`M${L - 20} 262L${c - 14} 252V310H${L - 20}Z`, "#c3aec0"], [`M${c + 20} 252L${R + 16} 266V310H${c + 20}Z`, "#dcc9c8"]], 3.4).line(`M${L - 6} 280L${c - 16} 254M${c + 28} 256L${R + 6} 276`, 4, GOLD);
  if (look.accessory === "scarf") {
    const k = light(main, 0.06);
    p.shape("M202 218C220 240 270 242 294 214C308 228 308 254 292 266C262 286 220 280 200 260C190 244 192 228 202 218Z", k, [["M188 238C220 268 272 268 308 240V290H188Z", dark(k, 0.36)], ["M250 238C270 238 284 230 294 218L300 226C288 242 270 248 252 248Z", light(k, 0.5), 0.7]], 3.4).line("M216 238C236 250 268 250 288 236M210 254C230 266 252 268 266 264", 2.4, dark(k, 0.55));
  }
}

/** What waves behind: long hair, scarf ends, the tails of a headband or a cloak. */
function drawBack(p: Pen, look: PersonLook, has: (t: Trait) => boolean) {
  const hair = HAIR[look.hairColor], [main, second] = look.colors, cloth = CLOTH[look.cloth], bare = has("bald") || has("hood");
  if (has("robe")) p.shape("M196 240C160 340 120 480 92 640L200 660L300 652L392 636C372 480 330 340 300 240Z", dark(cloth, 0.24), [["M180 230C140 340 110 480 80 660H190L226 250Z", dark(cloth, 0.52)]], 3.6);
  if (look.accessory === "scarf") {
    p.shape("M222 232C176 236 146 268 100 256C68 248 46 262 16 292C58 286 84 306 124 298C170 288 200 270 234 258Z", second, [["M234 258C196 268 166 284 124 298C84 306 58 286 16 292C60 270 116 284 222 246Z", dark(second, 0.36)], ["M222 232C176 236 146 268 100 256L96 262C140 274 176 250 224 240Z", light(second, 0.45), 0.8]], 3.4);
    p.shape("M224 238C184 254 162 300 116 314C88 324 70 344 56 374C92 354 122 360 154 338C190 312 210 280 238 264Z", main, [["M238 264C210 284 190 312 154 338C122 360 92 354 56 374C98 336 168 304 232 252Z", dark(main, 0.36)], ["M224 238C184 254 162 300 116 314L112 322C160 308 186 268 228 246Z", light(main, 0.45), 0.8]], 3.4);
  }
  if (!bare) p.group(HEAD, () => {
    const deep = mix(dark(hair, 0.45), "#2a1a5a", 0.12), flows = look.hair === "long" || look.hair === "twin-tails" || look.hair === "topknot";
    if (look.headband === "crest" || look.headband === "cloth") p.shape("M208 150C186 150 170 166 142 160C126 158 114 164 104 176C126 174 140 184 160 180C182 176 196 168 210 162Z M208 152C190 160 182 180 158 188C146 192 138 200 134 212C150 204 166 206 180 194C196 182 202 170 212 164Z", main, [["M212 158C186 166 170 180 134 212L104 180L160 178Z", dark(main, 0.36)]], 2.8);
    p.shape(HAIR_BACK[look.hair], flows || look.hair === "windswept" ? hair : deep, [["M90 20H214C196 150 190 260 170 390H90V20Z", deep, look.hair === "windswept" ? 0.95 : 0.72], ...(flows ? [["M200 40L240 34L246 60L214 70ZM300 180L340 190L336 214L304 206ZM140 190L190 184L190 206L138 214ZM176 300L206 286L204 306L176 322Z", light(hair, 0.5), 0.45] as const] : [])], 3.2);
    if (look.hair === "topknot") p.line("M226 102C236 107 250 107 258 102", 9, INK).line("M226 102C236 107 250 107 258 102", 5, main);
    if (look.hair === "long") p.line("M214 200C212 260 204 310 184 354M284 190C286 230 284 262 276 300M240 220C240 270 234 316 224 356", 2.4, deep);
    if (look.hair === "twin-tails") p.line("M160 156C152 210 148 252 122 292M322 154C322 200 328 238 348 266", 2.6, deep).shape("M204 126L224 118L229 142L210 148Z M288 120L304 118L305 140L290 143Z", main, [], 2.8);
  });
}

// ───────────── Arms and what they hold ─────────────

type Joints = readonly [Point, Point, Point];
interface Pose { near: readonly [elbow: Point, hand: Point]; far: readonly [elbow: Point, hand: Point] }
const POSES: Record<Tool, Pose> = {
  edge: { near: [[196, 340], [280, 372]], far: [[346, 326], [304, 398]] },
  weaver: { near: [[190, 334], [280, 300]], far: [[340, 332], [294, 310]] },
  veil: { near: [[194, 336], [296, 326]], far: [[340, 330], [366, 402]] },
  warden: { near: [[180, 338], [282, 330]], far: [[356, 324], [364, 244]] },
  dagger: { near: [[194, 340], [292, 340]], far: [[344, 326], [350, 400]] },
  hammer: { near: [[186, 338], [276, 366]], far: [[348, 330], [324, 394]] },
  "mute-bell": { near: [[194, 336], [292, 316]], far: [[340, 328], [312, 384]] },
  cane: { near: [[194, 340], [292, 380]], far: [[336, 332], [308, 390]] },
  none: { near: [[180, 346], [198, 430]], far: [[334, 344], [328, 426]] },
};
const jointsOf = (look: PersonLook, side: "near" | "far"): Joints => {
  const { shoulder } = BUILD[look.frame], [elbow, hand] = POSES[look.tool][side], out = shoulder - 62;
  return side === "near" ? [[MID - shoulder + 14, 262], [elbow[0] - out, elbow[1]], hand] : [[MID + shoulder - 16, 260], [elbow[0] + out, elbow[1]], hand];
};

function drawArm(p: Pen, look: PersonLook, side: "near" | "far", has: (t: Trait) => boolean) {
  const isFar = side === "far", [s, e, h] = jointsOf(look, side), base = has("captain") ? "#f8efe2" : CLOTH[look.cloth], cloth = isFar ? dark(base, 0.26) : base, skin = isFar ? dark(SKIN[look.skin], 0.2) : SKIN[look.skin];
  const { outfit } = look, k = BUILD[look.frame].arm, wrap = isFar ? "#b39c80" : "#ecdcbc", mid = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], wrist = mid(e, h, 0.88);
  /** Shadow under the arm, and light on top of it. */
  const sides = (points: readonly Point[], widths: readonly number[], c: string) => [
    [limb(points.map(([x, y]) => [x - 7, y + 11] as Point), widths.map((v) => v * 0.8)), dark(c, 0.4), 0.8] as const,
    [limb(points.map(([x, y], i) => [x + 6, y - widths[i]! * 0.4] as Point), widths.map((v) => v * 0.2)), light(c, 0.5), 0.55] as const,
  ];
  const upper = [s, mid(s, e, 0.55), e] as const, lower = [e, mid(e, h, 0.4), wrist] as const, uw = [42 * k, 40 * k, 32 * k], lw = [32 * k, 35 * k, 23 * k];
  if (outfit === "sentinel" || (outfit === "pathfinder" && !isFar)) p.shape(limb(upper, uw), skin, sides(upper, uw, skin), 3.2);
  // Forearm: wound with linen, or in a metal guard
  const guard = outfit === "sentinel" ? (isFar ? "#6d6680" : "#938ba6") : wrap;
  p.shape(limb(lower, lw), guard, sides(lower, lw, guard), 3.2);
  if (outfit === "sentinel") p.line(`M${mid(e, h, 0.2)[0]} ${mid(e, h, 0.2)[1] - 14}L${mid(e, h, 0.7)[0]} ${mid(e, h, 0.7)[1] - 9}`, 3, "#e8e3f0", 0.9).line(`M${mid(e, h, 0.26)[0] - 9} ${mid(e, h, 0.26)[1] - 15}l12 32M${mid(e, h, 0.66)[0] - 8} ${mid(e, h, 0.66)[1] - 12}l10 24`, 4, look.colors[0]);
  else for (const t of [0.34, 0.5, 0.66, 0.8]) { const [x, y] = mid(e, h, t), w = 17 * k * (1.1 - t * 0.35); p.line(`M${x - 6} ${y - w}Q${x + 2} ${y} ${x + 5} ${y + w}`, 2, dark(guard, 0.5)); }
  if (outfit !== "sentinel") {
    const loose = outfit === "mystic", short = outfit === "pathfinder" && !isFar, end = short ? mid(s, e, 0.72) : mid(e, h, loose ? 0.6 : outfit === "duellist" ? 0.5 : 0.18);
    const path = short ? [s, mid(s, e, 0.4), end] : [s, mid(s, e, 0.6), e, end], widths = short ? [50 * k, 56 * k, 60 * k] : loose ? [54 * k, 62 * k, 78 * k, 118 * k] : outfit === "duellist" ? [48 * k, 46 * k, 44 * k, 50 * k] : [50 * k, 52 * k, 50 * k, 48 * k];
    p.shape(limb(path, widths), cloth, sides(path, widths, cloth), 3.4);
    const [x, y] = mid(s, e, short ? 0.3 : 0.7);
    p.line(`M${x - 12} ${y - 4}Q${x + 2} ${y + 14} ${x + 15} ${y + 6}`, 2.4, dark(cloth, 0.6));
    // A trim in the element's colour closes the sleeve
    const [ex, ey] = end, [bx, by] = path[path.length - 2]!, l = Math.hypot(ex - bx, ey - by) || 1, nx = -(ey - by) / l, ny = (ex - bx) / l, w = widths.at(-1)! / 2 - 1.5;
    p.line(`M${ex + nx * w} ${ey + ny * w}L${ex - nx * w} ${ey - ny * w}`, 9, INK).line(`M${ex + nx * w} ${ey + ny * w}L${ex - nx * w} ${ey - ny * w}`, 5, isFar ? dark(look.colors[0], 0.25) : look.colors[0]);
  }
  drawHand(p, look, h, skin, isFar);
}

const METAL = ["#dfe5f0", "#a9b9d6", "#6a4b60"] as const;
function drawHand(p: Pen, look: PersonLook, [x, y]: Point, skin: string, isFar: boolean) {
  const line = mix(dark(skin, 0.6), "#7a2a20", 0.2);
  if (look.tool === "warden") {
    const c = look.tier === 1 ? "#d8b98a" : look.tier === 2 ? "#8b97b4" : "#6a4256", hot = look.tier === 3 ? "#ff9a4a" : look.colors[0], k = isFar ? dark(c, 0.2) : c;
    p.group(`translate(${x} ${y}) rotate(${isFar ? -68 : -12}) scale(1.12)`, () => {
      p.shape("M-58 -23L-6 -32L0 32L-56 25Z", k, [["M-64 5H4V36H-64Z", dark(k, 0.4)], ["M-54 -18L-6 -26V-18L-54 -11Z", light(k, 0.6), 0.8]], 3.6).line("M-44 -24L-43 24M-24 -27L-22 28", 6, INK).line("M-44 -24L-43 24M-24 -27L-22 28", 3.6, hot);
      p.shape("M-8 -28C6 -44 38 -44 50 -28C60 -12 58 16 48 31C30 42 6 40 -6 28C-12 9 -12 -11 -8 -28Z", k, [["M-12 7H62V44H-12Z", dark(k, 0.4)], ["M-2 -30C12 -40 34 -40 44 -28L42 -21C28 -31 14 -31 0 -21Z", light(k, 0.6), 0.8]], 3.8);
      p.line("M32 -22C41 -20 50 -20 56 -15M32 -4L58 -2M32 13L56 15M32 -33V31", 3).line("M4 -33C11 -11 11 13 4 35", 4.4, hot).dot(20, -2, 8, GOLD, 8, 2.6).dot(22, -4, 3, "#fff3cf");
    });
    return;
  }
  if (look.tool === "weaver" && !isFar) {
    // Two fingers raised: the seal
    p.shape(`M${x - 15} ${y + 14}C${x - 20} ${y - 4} ${x - 12} ${y - 14} ${x - 5} ${y - 14}L${x + 1} ${y - 48}Q${x + 6} ${y - 54} ${x + 10} ${y - 47}L${x + 8} ${y - 18}L${x + 14} ${y - 46}Q${x + 20} ${y - 50} ${x + 22} ${y - 43}L${x + 17} ${y - 8}C${x + 22} ${y + 2} ${x + 16} ${y + 16} ${x + 6} ${y + 19}Z`, skin, [[`M${x - 22} ${y - 10}L${x - 6} ${y - 14}L${x - 2} ${y + 22}H${x - 22}Z`, dark(skin, 0.28), 0.8]], 3).line(`M${x + 4} ${y - 2}L${x + 17} ${y - 5}M${x + 5} ${y + 6}L${x + 17} ${y + 4}M${x - 8} ${y - 4}Q${x} ${y + 2} ${x + 2} ${y + 10}`, 2, line);
    return;
  }
  if (isFar && (look.tool === "veil" || look.tool === "dagger" || look.tool === "none")) {
    p.shape(`M${x - 13} ${y - 14}C${x + 2} ${y - 18} ${x + 13} ${y - 10} ${x + 14} ${y + 2}L${x + 18} ${y + 22}L${x + 9} ${y + 18}L${x + 8} ${y + 28}L${x} ${y + 18}L${x - 5} ${y + 26}L${x - 10} ${y + 12}L${x - 19} ${y + 14}Q${x - 18} ${y - 4} ${x - 13} ${y - 14}Z`, skin, [], 2.8);
    return;
  }
  p.shape(`M${x - 17} ${y - 12}Q${x - 2} ${y - 21} ${x + 13} ${y - 14}Q${x + 22} ${y - 3} ${x + 17} ${y + 11}Q${x + 4} ${y + 20} ${x - 12} ${y + 14}Q${x - 21} ${y + 2} ${x - 17} ${y - 12}Z`, skin, [[`M${x - 22} ${y + 3}H${x + 24}V${y + 22}H${x - 22}Z`, dark(skin, 0.28), 0.8]], 3).line(`M${x + 2} ${y - 8}L${x + 17} ${y - 6}M${x + 2} ${y}L${x + 19} ${y + 2}M${x + 2} ${y + 8}L${x + 15} ${y + 10}M${x - 12} ${y - 10}Q${x - 2} ${y - 6} ${x} ${y + 6}`, 2, line);
}

/** Drawn under the hand that holds it. */
function drawTool(p: Pen, look: PersonLook) {
  const [x, y] = POSES[look.tool].near[1], { tier, tool, colors: [main] } = look, metal = METAL[tier - 1] ?? METAL[0], hot = tier === 3;
  if (tool === "edge") p.group(`translate(${x} ${y}) rotate(-34) scale(1.12)`, () => {
    p.shape("M22 -8C80 -11 146 -22 200 -52C188 -14 124 14 22 10Z", metal, [["M22 1C92 2 158 -16 204 -50V24H22Z", hot ? "#ff8a3d" : "#ffffff"], ["M22 4C92 5 156 -12 200 -44L196 -36C150 -8 92 9 22 8Z", hot ? "#ffe0a0" : mix(metal, "#8ea2c8", 0.6)]], 3.2);
    p.line("M-52 10L18 0", 16, INK).line("M-52 10L18 0", 10, tier === 1 ? "#8a5a3c" : main).line("M-42 3L-35 13M-28 1L-21 11M-14 -1L-7 9M0 -3L6 7", 2.6, INK);
    p.shape("M12 -20L25 -21L30 19L16 22Z", tier === 1 ? "#8e93a6" : GOLD, [], 3);
    if (tier > 1) p.line("M-50 12C-62 22 -58 40 -70 50", 4, main).dot(-70, 52, 5, GOLD, 5, 2.4);
  });
  if (tool === "dagger") p.group(`translate(${x} ${y}) rotate(-14)`, () => { p.shape("M12 -9L88 -15L112 2L14 10Z", "#c2cadc", [["M12 0L112 0V14H12Z", "#f6f9ff"]], 3).line("M-26 3L12 0", 14, INK).line("M-26 3L12 0", 8, "#8a5a3c").line("M12 -14L14 15", 6, INK); });
  if (tool === "veil") p.group(`translate(${x + 4} ${y}) rotate(-4) scale(1.12)`, () => {
    const silk = tier === 1 ? "#f0d9a8" : tier === 2 ? "#7d63a8" : "#c23a2c", at = (a: number, r: number): Point => [Math.cos(a) * r, Math.sin(a) * r], n = 9, from = -1.75, step = 0.235;
    const rim = Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 122 + (i % 2 ? 4 : 0)).map((v) => v.toFixed(1)).join(" "));
    const low = Array.from({ length: n + 1 }, (_, i) => at(from + (n - i) * step, 44).map((v) => v.toFixed(1)).join(" "));
    p.shape(`M${rim.join("L")}L${low.join("L")}Z`, silk, [...Array.from({ length: Math.ceil(n / 2) }, (_, i) => { const a = from + i * 2 * step; return [`M0 0L${at(a, 144).join(" ")}L${at(a + step, 144).join(" ")}Z`, dark(silk, 0.24), 0.8] as const; })], 3.2);
    p.line(`M${Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 106).map((v) => v.toFixed(1)).join(" ")).join("L")}`, 7, hot ? "#ffc46b" : main, 0.95).line(`M${Array.from({ length: n + 1 }, (_, i) => at(from + i * step, 90).map((v) => v.toFixed(1)).join(" ")).join("L")}`, 2.4, hot ? "#ffc46b" : main, 0.8);
    // A crescent moon painted across the folds
    p.add(`<path d="M${at(-0.95, 84).join(" ")}A20 20 0 1 1 ${at(-0.45, 66).join(" ")}A15 15 0 1 0 ${at(-0.95, 84).join(" ")}Z" fill="${hot ? "#ffe3a3" : dark(main, 0.25)}" opacity=".85"/>`);
    for (let i = 0; i <= n; i++) p.line(`M0 0L${at(from + i * step, 122).map((v) => v.toFixed(1)).join(" ")}`, 2.8, tier === 1 ? "#8a5a3c" : INK);
    p.dot(0, 0, 7, GOLD, 7, 2.6);
  });
  if (tool === "hammer") p.group(`translate(${x} ${y}) rotate(-26) scale(1.1)`, () => { p.line("M-64 6L132 0", 19, INK).line("M-64 6L132 0", 12, "#96623a").line("M-50 5L-20 4M20 2L50 1", 12, "#c9b48c").shape("M100 -48L164 -52L174 -34L172 38L160 52L102 48Z", "#8f99b4", [["M94 4H180V58H94Z", "#535b76"], ["M106 -41L158 -45L161 -36L106 -31Z", "#dfe6f4"]], 4).line("M117 -46V46M148 -48V48", 3.8); });
  if (tool === "mute-bell") p.group(`translate(${x + 6} ${y})`, () => { p.line("M-8 6L10 -86", 15, INK).line("M-8 6L10 -86", 8, "#5d4a72").shape("M-34 -92C-32 -154 52 -158 54 -96L68 -62H-46Z", "#8577a4", [["M-54 -170H-10L-18 -54H-54Z", "#54467a"], ["M28 -146C40 -136 44 -116 46 -92L36 -92C34 -114 32 -132 28 -146Z", "#c5b6e4"]], 3.8).line("M-40 -76L62 -78", 4, "#c69cff").line("M10 -142L18 -120L8 -104L16 -82", 3, INK).shape("M-16 -63C-11 -46 30 -46 34 -64Z", PAPER, [], 2.8); });
  if (tool === "cane") p.group(`translate(${x} ${y})`, () => { p.line("M0 -64C-4 40 2 180 4 318", 16, INK).line("M0 -64C-4 40 2 180 4 318", 9, "#96623a").line("M0 -64C0 -104 50 -104 46 -70", 14, INK).line("M0 -64C0 -104 50 -104 46 -70", 8, "#96623a").shape("M34 -62C34 -78 60 -78 60 -62L66 -36H28Z", GOLD, [["M24 -80H44V-32H24Z", dark(GOLD, 0.35)]], 2.8).dot(47, -33, 4, INK); });
}

export function drawPerson(look: PersonLook): Layers {
  const has = (t: Trait) => look.traits?.includes(t) ?? false;
  const layer = (name: Layer, draw: (p: Pen) => void) => { const p = new Pen(name); draw(p); return p.out; };
  const braid = (p: Pen) => {
    if (look.hair !== "braid" || has("bald") || has("hood")) return;
    const c = HAIR[look.hairColor];
    p.shape("M210 178C192 190 188 210 194 226L214 236L224 202Z", c);
    for (let i = 0; i < 6; i++) p.shape(`M${190 - i} ${220 + i * 25}C${178 - i} ${234 + i * 25} ${186 - i} ${252 + i * 25} ${203 - i} ${254 + i * 25}C${220 - i} ${250 + i * 25} ${222 - i} ${232 + i * 25} ${210 - i} ${220 + i * 25}Z`, i % 2 ? dark(c, 0.16) : c, [[`M${200 - i} ${222 + i * 25}L${214 - i} ${226 + i * 25}L${206 - i} ${240 + i * 25}Z`, light(c, 0.5), 0.5]], 3);
    p.shape("M184 372L206 372L210 386L181 386Z", look.colors[0], [], 2.8).shape("M184 386L208 386L195 422Z", c, [], 2.8);
  };
  return {
    back: layer("back", (p) => drawBack(p, look, has)),
    farArm: layer("farArm", (p) => {
      if (look.tool === "edge") p.group("translate(306 404) rotate(156) scale(1.1)", () => p.shape("M-16 -9L158 -24L165 -8L-16 11Z", mix(CLOTH[look.cloth], "#1d1230", 0.55), [["M-16 2L170 -14V18H-16Z", "#170e26"]], 3.2).line("M20 -11L22 8M118 -20L120 -4", 5, GOLD));
      drawArm(p, look, "far", has);
    }),
    farLeg: layer("farLeg", (p) => drawLeg(p, look, true, has)),
    nearLeg: layer("nearLeg", (p) => drawLeg(p, look, false, has)),
    torso: layer("torso", (p) => drawTorso(p, look, has)),
    head: layer("head", (p) => { p.group(HEAD, () => drawHead(p, look, has)); braid(p); }),
    arm: layer("arm", (p) => { drawTool(p, look); drawArm(p, look, "near", has); }),
    float: look.tool === "weaver" ? layer("float", (p) => {
      const ink = look.tier === 3 ? "#d2432f" : look.colors[0], paper = look.tier === 2 ? "#f0d5a4" : "#fff6e2";
      for (const [x, y, r, s] of [[372, 196, 14, 1.15], [422, 304, -10, 1.25], [366, 412, 18, 1.05], [92, 208, -18, 0.95]] as const) p.group(`translate(${x} ${y}) rotate(${r}) scale(${s})`, () => {
        p.add(`<ellipse rx="42" ry="54" fill="${ink}" opacity=".16"/>`).shape("M-18 -38H18V38H-18Z", paper, [["M-18 -38H-7V38H-18Z", dark(paper, 0.18)]], 3).line("M0 -27V25M-10 -16H10M-8 -2L8 -4M-10 13C-2 6 4 6 10 13", 4, ink);
        if (look.tier > 1) p.line("M-13 -33H13V33H-13Z", 1.8, ink);
      });
    }) : "",
  };
}

/** Everyone's face, for lists, conversations and the turn order. */
export function portraitOf(look: PersonLook): string {
  const l = drawPerson({ ...look, tool: "none" });
  return svg(l.back + l.farArm + l.torso + l.arm + l.head, "134 28 236 236");
}
