// Decides who may speak. A fight with ten people would otherwise be one long scream.

export interface Call {
  /** Whose mouth. Everybody has only one. */
  readonly mouth: string;
  /** The higher, the more important: a grunt is 1, the call of the great jutsu is 6. */
  readonly rank: number;
  /** Words need room around them. Two sentences at once are none. */
  readonly words: boolean;
  /** In seconds, by the clock of the sound. */
  readonly from: number;
  readonly to: number;
}

/** How many may be heard at the same time. */
export const MOST = 3;
/** From here on, small cries of others are left out while it is spoken. */
export const GREAT_LINE = 5;

export class VoiceDesk {
  private calls: Call[] = [];

  /** Whether this may be heard, and who has to stop for it. */
  ask(call: Call): { readonly heard: boolean; readonly silence: readonly string[] } {
    // What ends within the next tenth of a second is in nobody's way
    this.calls = this.calls.filter((c) => c.to > call.from + 0.1);
    const silence = new Set<string>(), no = { heard: false, silence: [] } as const, own = this.calls.find((c) => c.mouth === call.mouth);
    if (own) { if (own.rank > call.rank) return no; silence.add(own.mouth); }
    for (const c of this.calls) {
      if (c === own) continue;
      if (c.words && c.rank >= GREAT_LINE && call.rank < 2) return no;
      if (c.words && call.words) { if (c.rank >= call.rank) return no; silence.add(c.mouth); }
    }
    const left = this.calls.filter((c) => !silence.has(c.mouth)).sort((a, b) => a.rank - b.rank || a.from - b.from);
    while (left.length >= MOST) { if (left[0]!.rank >= call.rank) return no; silence.add(left.shift()!.mouth); }
    this.calls = [...left, call];
    return { heard: true, silence: [...silence] };
  }
  /** When this mouth can speak without interrupting itself or anybody's sentence. */
  gap(mouth: string, from: number): number { return Math.max(from, ...this.calls.filter((c) => c.mouth === mouth || c.words).map((c) => c.to)); }
  clear(): void { this.calls = []; }
}
