import type { Appearance } from "@bell/content";
import { GOLD, INK, PAPER, dark, light, mix } from "./pen.ts";
import type { Pen } from "./pen.ts";
import type { PersonLook } from "./rig.ts";

// What is worn on the head, drawn on the same grid as the head itself: the crown at (252, 74), the brow at y = 140 and
// the ear at (207, 172). Every sign on it belongs to these realms. The bell is the only one there is.

interface Headwear {
  draw: (p: Pen, look: PersonLook) => void;
  /** Its shadow on the forehead. */
  shadow?: string;
  /** Ends that wave behind the head. */
  back?: (p: Pen, look: PersonLook) => void;
  /** Lies over the crown, so that spikes have no room. */
  flat?: boolean;
  /** It lies over the locks beside the face, not under them. */
  brim?: boolean;
}
const BAND = "M200 131C226 114 272 106 299 117L300 134C274 123 228 130 202 148Z", UNDER = "M196 142C228 123 274 116 304 127V140H270L196 154Z", BAND_SHADOW = "M200 146C228 128 274 121 302 132V143C274 131 230 138 200 158Z";
const tails: Headwear["back"] = (p, { colors: [main] }) => { p.shape("M208 134C184 128 166 142 138 134C120 130 104 138 92 152C116 148 130 160 152 158C176 156 194 152 210 148Z M208 138C186 146 178 168 150 178C136 184 126 194 122 208C140 198 158 200 174 186C192 174 202 160 212 152Z", main, [["M212 146C186 150 168 168 122 208L90 156L150 150Z", dark(main, 0.4)]], 2.6); };

const crest: Headwear = {
  shadow: BAND_SHADOW, back: tails,
  draw: (p, { colors: [main] }) => {
    p.shape(BAND, mix(main, "#1b1430", 0.3), [[UNDER, dark(main, 0.6)]], 2.6);
    // A crescent of forged brass, open at the top like the ring between the realms
    p.shape("M249 125C233 107 232 84 246 66C244 90 254 104 267 105C281 103 290 90 289 67C301 84 301 107 286 124L267 136Z", GOLD, [["M230 62H252C246 92 256 108 267 115V140H234Z", dark(GOLD, 0.4)], ["M267 105C281 103 290 90 289 67L296 78C297 99 286 113 268 115Z", "#ffeaa8"]], 2.6).dot(267, 120, 4.6, main, 4.6, 2.2).dot(268.500, 118.500, 1.4, "#fff");
  },
};
const cloth: Headwear = {
  shadow: BAND_SHADOW, back: tails,
  draw: (p, { colors: [main] }) => {
    // A woven band with a bright edge, and a badge of lacquered wood that carries the bell
    const weave = mix(main, "#1b1430", 0.3), lacquer = "#5a1f2c";
    p.shape(BAND, weave, [[UNDER, dark(weave, 0.45)], ["M198 131C226 112 272 104 300 115V119C272 109 226 117 200 137Z", light(main, 0.45)], ["M200 148C228 130 274 123 302 134V130C274 119 228 125 198 143Z", light(main, 0.3), 0.8]], 2.6);
    p.shape("M254 112L272 107L286 116L285 131L268 138L253 129Z", GOLD, [["M248 104H262L258 142H248Z", dark(GOLD, 0.4)]], 2.4).shape("M258 114.500L271.500 111L281.500 118L281 129L268 134L258 127Z", lacquer, [["M254 108H265L262 138H254Z", dark(lacquer, 0.45)]], 0);
    p.shape("M263 128C266 125 265 121 265.500 118.500C266.500 113.500 274.500 113.500 275 118.500C275.500 121 275 125 278 127Z", "#ffd884", [], 0).dot(270.500, 129.500, 1.8, "#ffd884");
  },
};
const cord: Headwear = {
  shadow: BAND_SHADOW,
  draw: (p) => {
    p.line("M202 139C228 122 274 114 299 125", 9, INK).line("M202 139C228 122 274 114 299 125", 5.6, PAPER).line("M212 131L217 137M227 124.500L232 130.500M244 120L249 126M281 118L285 124", 2, "#c2402f");
    p.shape("M259 132C259 124 274 124 274 132L277 145H256Z", GOLD, [["M252 122H263V148H252Z", dark(GOLD, 0.35)]], 2.2).dot(266, 146.500, 2.2, INK);
  },
};
const hairpin: Headwear = {
  brim: true,
  draw: (p, { colors: [main, second] }) => {
    p.line("M182 84L246 112", 7, INK).line("M182 84L246 112", 3.6, GOLD).dot(181, 83.5, 4.6, main, 4.6, 2);
    // Three strings of glass drops
    for (const [x, len] of [[206, 40], [214, 52], [222, 36]] as const) p.line(`M${x} 122L${x - 2} ${122 + len}`, 1.6, GOLD).dot(x - 1, 122 + len * 0.5, 2.6, second, 2.6, 1.2).dot(x - 2, 122 + len, 3.6, second, 4.6, 1.5);
    p.group("translate(214 112)", () => {
      for (let i = 0; i < 5; i++) p.group(`rotate(${i * 72 - 14})`, () => p.shape("M0 -3C-11 -9 -11 -22 -4 -25Q0 -21 4 -25C11 -22 11 -9 0 -3Z", light(main, 0.18), [["M-13 -28H-2V0H-13Z", dark(main, 0.22), 0.8]], 2));
      p.dot(0, 0, 5, GOLD, 5, 1.8);
    });
  },
};
const strawHat: Headwear = {
  flat: true, brim: true, shadow: "M196 100H306V152C276 138 232 142 198 162Z",
  draw: (p, { colors: [main] }) => {
    const straw = "#e6c47c", seam = "#a87c3e";
    // The far edge, seen from below, then the cone
    p.shape("M146 128C176 112 214 100 252 100C294 100 330 106 358 116C332 132 296 141 254 143C212 145 172 140 146 128Z", dark(straw, 0.46), [], 3.2);
    p.shape("M142 126C176 100 222 58 250 34C282 54 328 92 362 114C330 128 294 134 254 136C212 138 172 136 142 126Z", straw, [["M136 126C176 96 222 56 250 30C226 70 206 108 204 142H136Z", dark(straw, 0.34)], ["M250 34C282 54 328 92 362 114L336 121C312 96 276 62 250 34Z", light(straw, 0.55), 0.8]], 3.4);
    p.line("M250 36C226 70 200 106 182 133M250 36C240 74 228 108 222 136M250 36C254 74 260 108 264 135M250 36C272 72 294 104 306 130M250 36C288 66 318 98 338 122", 1.8, seam, 0.8).line("M196 84C226 92 282 90 312 78M172 106C214 118 296 114 336 98", 1.6, seam, 0.6);
    p.shape("M206 74C228 82 274 80 298 68L306 76C278 90 226 92 198 82Z", main, [["M196 72H232V94H196Z", dark(main, 0.4)]], 2.6);
    p.shape("M244 40Q250 28 257 38L258 46Q250 50 243 46Z", main, [], 2.4);
    p.line("M206 142C214 176 232 208 256 226", 2.6, INK).line("M206 142C214 176 232 208 256 226", 1.3, main);
  },
};
const mothMask: Headwear = {
  brim: true,
  draw: (p, { colors: [main] }) => {
    p.line("M206 140C228 122 274 114 299 124", 6, INK).line("M206 140C228 122 274 114 299 124", 3.2, main);
    p.group("translate(206 112) rotate(-20) scale(1.06)", () => {
      // Feelers like combs
      for (const k of [-1, 1]) p.line(`M${k * 6} -26C${k * 12} -44 ${k * 24} -52 ${k * 36} -50`, 5, INK).line(`M${k * 6} -26C${k * 12} -44 ${k * 24} -52 ${k * 36} -50M${k * 13} -40l${k * -3} -9M${k * 19} -46l${k * -1} -10M${k * 26} -49l${k * 2} -9M${k * 15} -42l${k * 8} 5M${k * 22} -48l${k * 6} 7`, 2.2, "#f4e6c4");
      p.shape("M-27 -16C-22 -32 22 -32 27 -16C30 6 16 28 0 34C-16 28 -30 6 -27 -16Z", "#f7f0e6", [["M-34 -34H-8C-14 0 -8 22 2 38H-34Z", "#bfaebb"], ["M6 -27C20 -24 27 -14 26 0C22 -12 16 -20 6 -27Z", "#ffffff"]], 2.8);
      // Eyes on its wings, as the great moths have
      for (const k of [-1, 1]) p.shape(`M${k * 3} -4C${k * 10} -16 ${k * 21} -16 ${k * 23} -7C${k * 20} 4 ${k * 9} 6 ${k * 3} -4Z`, INK, [], 0).dot(k * 14, -6.5, 3.4, "#ff9a3a").dot(k * 14, -6.5, 1.3, "#ffe9a0").line(`M${k * 8} 12Q${k * 15} 12 ${k * 19} 5M${k * 6} 19Q${k * 12} 19 ${k * 15} 13`, 2.4, main);
      p.line("M0 -24V-13M-4 25Q0 27.500 4 25", 2.4, main);
    });
  },
};
const hood: Headwear = { flat: true, shadow: "M196 100H306V144C276 126 232 132 198 156Z", draw: () => {} };

/** A hood is drawn with the head, because it goes around the hair and the neck. */
export const HEADWEAR: Record<Exclude<Appearance["headwear"], "none">, Headwear> = { crest, cloth, cord, hairpin, "straw-hat": strawHat, hood, "moth-mask": mothMask };
