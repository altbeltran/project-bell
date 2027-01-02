import { open, word } from "./brand.ts";
import { runner } from "./runner.ts";

// The loading screen: the village from above with the name of the game in front of it, and somebody who runs along a roof
// until everything is here. The village is the same picture that the game shows, so that nobody waits for it twice.

/** The ridge of a roof close to the viewer, 1600 wide. Its right end goes on where its left end begins, so it can roll by without end. */
function roof(): string {
  const W = 1600, H = 150, tile = 50, ink = "#2b1628", n = W / tile, all = (draw: (x: number) => string) => Array.from({ length: n }, (_, i) => draw(i * tile)).join("");
  const rows = [64, 108], bell = (x: number) => `<circle cx="${x}" cy="19" r="15" fill="#f2b33d" stroke="${ink}" stroke-width="4"/><path d="M${x - 8} 24Q${x - 5} 20 ${x - 5} 15Q${x - 4} 9 ${x} 9Q${x + 4} 9 ${x + 5} 15Q${x + 5} 20 ${x + 8} 24ZM${x - 3} 26H${x + 3}L${x} 30Z" fill="#8a3a1c"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path d="M0 20H${W}V${H}H0Z" fill="#2f6f86"/>`
    // Every second row of tiles lies round, the others lie hollow between them
    + `<path d="${all((x) => `M${x + 30} 36h20v114h-20Z`)}" fill="#22536c"/><path d="${all((x) => `M${x + 6} 36h7v114h-7Z`)}" fill="#5aa0ae"/>`
    + `<path d="${all((x) => `M${x + 30} 36V150M${x} 36V150`)}" stroke="${ink}" stroke-width="2.5" opacity=".7"/><path d="${rows.map((y) => all((x) => `M${x} ${y}q15 9 30 0h20`)).join("")}" fill="none" stroke="${ink}" stroke-width="2.5" opacity=".7"/>`
    + `<path d="M-9 5H${W + 9}V36H-9Z" fill="#3c8799" stroke="${ink}" stroke-width="5"/><path d="M0 11H${W}" stroke="#8fd0d2" stroke-width="5"/><path d="M0 30.500H${W}" stroke="#225a70" stroke-width="6"/><path d="${all((x) => (x % 200 === 100 ? `M${x} 8V34` : ""))}" stroke="${ink}" stroke-width="3" opacity=".8"/>${bell(400)}${bell(1200)}</svg>\n`;
}
/** A throwing star with four blades and the hole in the middle, turning while the game loads. */
const star = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${[["#2b1628", ' stroke="#2b1628" stroke-width="13" stroke-linejoin="round"'], ["#e9edf7", ""]].map(([fill, more]) => `<path d="M60 4L73 42L116 60L78 73L60 116L47 78L4 60L42 47Z" fill="${fill}"${more}/>`).join("")}<path d="M60 4L73 42L60 60ZM116 60L78 73L60 60ZM60 116L47 78L60 60ZM4 60L42 47L60 60Z" fill="#8c97b8"/><circle cx="60" cy="60" r="12" fill="#2b1628"/><circle cx="60" cy="60" r="7.500" fill="#e2622c"/></svg>\n`;

export const LOADING: Record<string, () => string> = { runner, roof, star, word: () => { const w = word("LOADING", 24, 30, 100, 10, "#ffffff", "#ffd9a0", 26); return open(Math.ceil(w.width + 48), 164, w.svg); } };
