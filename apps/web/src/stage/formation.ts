// Where everybody stands. It knows nothing about drawing, so that tests can check that no name hides a face.

/** Across and down the picture, as parts of it: where the feet are. */
export type Spot = readonly [x: number, y: number];

/** Foes stand near and far, as people do on a street. */
const FOES: Record<number, readonly Spot[]> = { 1: [[0.765, 0.63]], 2: [[0.745, 0.65], [0.875, 0.545]], 3: [[0.75, 0.635], [0.825, 0.5], [0.91, 0.66]] };
/** In a small window both sides stand further apart, because the jutsu between them take up more of it. */
const FOES_APART: typeof FOES = { 1: [[0.825, 0.63]], 2: [[0.765, 0.65], [0.895, 0.545]], 3: [[0.76, 0.635], [0.835, 0.48], [0.92, 0.66]] };

/**
 * Teams, by how many stand in front and behind, as the side on the left. First the front row and then the back row, each
 * from far to near. Each row is a slanted line. The places were searched by a program, so that on no phone a name lies on
 * somebody's face, on another name or under the jutsu at the bottom. `teams.test.ts` checks the same.
 */
const TEAMS: Record<string, readonly Spot[]> = {
  "1/0": [[0.215, 0.63]],
  "2/0": [[0.29, 0.5], [0.19, 0.68]],
  "1/1": [[0.275, 0.603], [0.12, 0.54]],
  "3/0": [[0.314, 0.461], [0.233, 0.573], [0.152, 0.683]],
  "2/1": [[0.315, 0.47], [0.205, 0.69], [0.1, 0.55]],
  "1/2": [[0.301, 0.566], [0.177, 0.461], [0.094, 0.672]],
  "4/0": [[0.32, 0.463], [0.181, 0.441], [0.25, 0.585], [0.109, 0.709]],
  "3/1": [[0.32, 0.436], [0.244, 0.571], [0.166, 0.701], [0.087, 0.558]],
  "2/2": [[0.302, 0.501], [0.208, 0.687], [0.135, 0.453], [0.065, 0.606]],
  "1/3": [[0.309, 0.577], [0.218, 0.447], [0.142, 0.571], [0.065, 0.688]],
  "5/0": [[0.32, 0.469], [0.182, 0.43], [0.254, 0.551], [0.108, 0.566], [0.18, 0.715]],
  "4/1": [[0.32, 0.456], [0.199, 0.468], [0.259, 0.55], [0.129, 0.667], [0.065, 0.552]],
  "3/2": [[0.32, 0.45], [0.262, 0.532], [0.194, 0.683], [0.124, 0.43], [0.065, 0.57]],
  "2/3": [[0.32, 0.512], [0.183, 0.646], [0.253, 0.431], [0.123, 0.565], [0.065, 0.658]],
  "1/4": [[0.32, 0.576], [0.253, 0.455], [0.128, 0.479], [0.187, 0.561], [0.065, 0.659]],
};

/** The bigger the team, the smaller everybody is drawn. */
const SIZE = [1, 1, 0.95, 0.86, 0.8, 0.75] as const;
export const sizeOf = (most: number): number => SIZE[Math.min(most, 5)]!;

/** What is far away is smaller. */
export const depth = (y: number): number => 1 + (y - 0.63) * 0.85;

interface Stander { id: string; side: 0 | 1; row?: "front" | "back" | undefined }

/** Everybody's place. `apart` is for small windows. One against a few keeps the places it always had. */
export function formation(all: readonly Stander[], apart: boolean): Record<string, Spot> {
  const places: Record<string, Spot> = {}, sides = ([0, 1] as const).map((s) => all.filter((a) => a.side === s));
  for (const [side, team] of sides.entries()) {
    if (sides[0]!.length === 1) {
      const foes = (apart ? FOES_APART : FOES)[team.length] ?? (apart ? FOES_APART : FOES)[3]!;
      team.forEach((a, i) => { places[a.id] = side === 0 ? [apart ? 0.2 : 0.235, 0.63] : foes[i % foes.length]!; });
      continue;
    }
    const back = team.filter((a) => a.row === "back"), front = team.filter((a) => a.row !== "back");
    // A whole team in the back row covers nobody, so it is its own front row
    const [near, far] = front.length ? [front, back] : [back, front], spots = TEAMS[`${near.length}/${far.length}`]!;
    [...near, ...far].forEach((a, i) => { const [x, y] = spots[i]!; places[a.id] = [side === 0 ? x : 1 - x, y]; });
  }
  return places;
}
