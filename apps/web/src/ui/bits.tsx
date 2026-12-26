import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ELEMENT_NAMES, STATUS_NAMES } from "@bell/content";
import type { Element, FighterState } from "@bell/engine";
import { Stage } from "../stage/stage.ts";
import type { Cast } from "../stage/stage.ts";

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
  const pct = (n: number) => `${Math.max(0, Math.min(100, (n / max) * 100))}%`;
  return (
    <div className={`bar ${kind}`} role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <i className="trail" style={{ width: pct(value) }} />
      <i className="fill" style={{ width: pct(value) }} />
      {ghost > 0 && <i className="ghost" style={{ left: pct(value - ghost), width: pct(Math.min(ghost, value)) }} />}
      {extra > 0 && <i className="ward" style={{ width: pct(extra) }} />}
    </div>
  );
}

const GOOD = new Set(["guard", "might", "evade", "riposte"]);

export const Conditions = ({ fighter }: { fighter: FighterState }) => (
  <ul className="conditions">
    {fighter.ring && <li className={`ringing ${fighter.ring}`}><ElementMark element={fighter.ring} /> Ringing</li>}
    {fighter.shield > 0 && <li className="good">Shield {fighter.shield}</li>}
    {fighter.statuses.map((s) => <li key={s.id} className={GOOD.has(s.id) ? "good" : "bad"}>{STATUS_NAMES[s.id]} {s.turns}</li>)}
  </ul>
);

export function StageView({ cast, onReady, children }: { cast: Cast[]; onReady?: (stage: Stage | null) => void; children?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), latest = useRef(cast);
  latest.current = cast;
  useEffect(() => {
    let gone = false;
    Stage.create(host.current!).then((s) => {
      if (gone) return s.destroy();
      stage.current = s;
      s.show(latest.current);
      onReady?.(s);
    }, (error) => {
      // Without graphics support the fight is still fully playable from the panels
      console.warn("The battle scene could not start", error);
      if (!gone) onReady?.(null);
    });
    return () => { gone = true; stage.current?.destroy(); stage.current = null; };
  }, []);
  const key = JSON.stringify(cast);
  useEffect(() => { stage.current?.show(latest.current); }, [key]);
  return <div className="stage"><div className="canvas" ref={host} />{children}</div>;
}

export const tint = (element: Element | null) => ({ "--tint": `var(--${element ?? "paper"})` }) as CSSProperties;
