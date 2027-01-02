import type { CSSProperties } from "react";
import { ELEMENT_NAMES, STATUS_NAMES } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import type { Element, FighterState } from "@bell/engine";

/** Each element has its own shape as well as its own colour. */
const MARK: Record<Element, string> = {
  ember: "M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 1.500-4.500 2.500-6 .5 1.500 1 2 2 2.500C10 8 10.500 5 12 2z",
  thorn: "M4 20C4 10 10 4 21 3c-1 11-7 17-17 17zm3-3L15 9",
  stone: "M7 4h10l5 8-5 8H7l-5-8z",
  storm: "M13 2 4 14h6l-1 8 10-13h-7z",
  tide: "M2 9c3-4 6-4 9 0s7 4 11 0v4c-4 4-8 4-11 0s-6-4-9 0zm0 8c3-4 6-4 9 0s7 4 11 0v4H2z",
};

export const ElementMark = ({ element, label = false }: { element: Element; label?: boolean }) => (
  <span className={`element ${element}`}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={MARK[element]} /></svg>
    {label ? ELEMENT_NAMES[element] : <span className="sr-only">{ELEMENT_NAMES[element]}</span>}
  </span>
);

export function Bar({ kind, value, max, extra = 0, ghost = 0, label }: { kind: string; value: number; max: number; extra?: number; ghost?: number; label: string }) {
  const part = (n: number) => Math.max(0, Math.min(1, n / max)), pct = (n: number) => `${part(n) * 100}%`;
  return (
    <div className={`bar ${kind}`} role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i className="trail" style={{ scale: `${part(value)} 1` }} />
      <i className="fill" style={{ scale: `${part(value)} 1` }} />
      {ghost > 0 && <i className="ghost" style={{ left: pct(value - ghost), width: pct(Math.min(ghost, value)) }} />}
      {extra > 0 && <i className="ward" style={{ width: pct(extra) }} />}
    </div>
  );
}

/** Conditions that help whoever has them. */
export const GOOD = new Set<string>(["guard", "might", "evade", "riposte"]);

export const Conditions = ({ fighter }: { fighter: Omit<FighterState, "trail"> }) => (
  <ul className="conditions">
    {fighter.ring && <li className={`ringing ${fighter.ring}`}><ElementMark element={fighter.ring} /> Ringing</li>}
    {fighter.combo > 1 && <li className="good">Combo {fighter.combo}</li>}
    {fighter.shield > 0 && <li className="good">Shield {fighter.shield}</li>}
    {fighter.statuses.map((s) => <li key={s.id} className={GOOD.has(s.id) ? "good" : "bad"}>{STATUS_NAMES[s.id]} {s.turns}</li>)}
  </ul>
);

const step = (e: Element, by: number) => ELEMENTS[(ELEMENTS.indexOf(e) + by + ELEMENTS.length) % ELEMENTS.length]!;
/** Each element is strong against the next one in the circle. */
export const beats = (e: Element) => step(e, 1);
export const beatenBy = (e: Element) => step(e, -1);

export const tint = (element: Element | null) => ({ "--tint": `var(--${element ?? "paper"})` }) as CSSProperties;
