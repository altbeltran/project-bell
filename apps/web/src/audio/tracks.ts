// Written by scripts/music.ts. Which parts each piece has, how many seconds pass until the next one begins, and in which order.
export interface Track { readonly mark: string; readonly opening: readonly string[]; readonly round: readonly string[]; readonly parts: Readonly<Record<string, number>> }
export const TRACKS = {
  title: { mark: "17451c65", opening: [], round: ["night","theme","roofs","theme"], parts: { night: 20.86957, theme: 20.86957, roofs: 20.86957 } },
  village: { mark: "01847c5e", opening: [], round: ["morning","market","shade","errands"], parts: { morning: 22.85714, market: 22.85714, shade: 22.85714, errands: 22.85714 } },
  battle: { mark: "6d6571d9", opening: ["drawn"], round: ["riff","theme","riff","drums","climb","answer"], parts: { drawn: 6.95652, riff: 13.91304, theme: 13.91304, drums: 13.91304, climb: 13.91304, answer: 13.91304 } },
  boss: { mark: "1abbb9a5", opening: ["awake"], round: ["tread","mountain","embers","storm"], parts: { awake: 4.44444, tread: 17.77778, mountain: 17.77778, embers: 17.77778, storm: 17.77778 } },
} as const satisfies Record<string, Track>;
