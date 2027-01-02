import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { setupOf } from "@bell/engine";
import type { BattleSetup } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import type { Cast } from "../stage/stage.ts";
import { Foe, Person } from "./pieces.tsx";

/** How long both sides are shown. Pressing anything ends it earlier. */
const LONG = 1900;

const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(""));

/** Both sides face each other on white paper, before the fight begins. The marks behind them are the sound of a bell. */
export function Versus({ title, arena, setup, cast, onDone }: { title: string; /** By the rules of the arena: then it says who is played by the AI. */ arena: boolean; setup: BattleSetup; cast: readonly Cast[]; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let timer = 0;
    const end = () => done.current(), begin = () => { timer = window.setTimeout(end, LONG); sound.play("versus"); };
    // The stage is built at the same time and may hold up the first picture, so the clock starts once this one can be seen
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(begin); });
    // A page in the background draws nothing at all
    const late = window.setTimeout(end, LONG * 3);
    addEventListener("keydown", end);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(late); removeEventListener("keydown", end); };
  }, []);
  const many = cast.filter((c) => c.side === 0).length > 1;
  const side = (s: 0 | 1) => {
    const all = cast.filter((c) => c.side === s), me = all.findIndex((c) => c.mine), middle = (all.length - 1) >> 1;
    // You stand in the middle of your team
    const team = me < 0 ? all : all.map((_, i) => all[(i + me - middle + all.length) % all.length]!), who = [...new Set(team.map((c) => setupOf(setup, c.id).name))];
    return (
      <div className={`team ${s === 0 ? "ally" : "foe"}${many ? " many" : ""}`} style={{ "--of": team.length } as CSSProperties}>
        <svg className="toll" viewBox="-100 -100 200 200" aria-hidden="true">{[92, 72, 52, 32].map((r, i) => <circle key={r} r={r} style={{ strokeWidth: 13 - i * 2, strokeDasharray: `${r * (4.6 - i * 0.3)} ${r * 0.5}`, rotate: `${i * 70}deg` }} />)}</svg>
        {team.map((c, i) => <div key={c.id} className={`fighter${c.mine ? " mine" : ""}`} style={{ "--i": i } as CSSProperties}>{"person" in c.look ? <Person look={c.look.person} /> : <Foe of={c.look} />}</div>)}
        <p>{many && arena ? s === 0 ? "Your team" : "Rivals" : who.join(" and ")}{team.length > who.length && !many && ` × ${team.length}`}
          {arena && (s === 1 || many) && <small>{s === 1 ? "Played by AI" : `${listed(team.filter((c) => !c.mine).map((c) => setupOf(setup, c.id).name))}: played by AI`}</small>}</p>
      </div>
    );
  };
  return (
    <div className="versus" onClick={onDone}>
      {side(0)}
      <strong aria-hidden="true">VS</strong>
      {side(1)}
      <p className="where">{title}</p>
    </div>
  );
}
