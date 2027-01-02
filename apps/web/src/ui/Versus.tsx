import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ELEMENT_NAMES } from "@bell/content";
import { setupOf } from "@bell/engine";
import type { Contender } from "@bell/contracts";
import type { BattleSetup, FighterSetup } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import type { Cast } from "../stage/stage.ts";
import { ElementMark, beatenBy } from "./bits.tsx";
import { Foe, Person } from "./pieces.tsx";

/** How long both sides are shown. Pressing anything ends it earlier. */
const LONG = 2600;
/** How long the picture takes to open. The same is in battle.css. */
export const PARTING = 460;

/** What helps in a fight, one of them each time. Some only hold for the foes of the story and of practice. */
const TIPS: readonly { say: string; story?: true }[] = [
  { say: "Whoever dodges an attack strikes back at once." },
  { say: "Change your attacks. Each new one in a row hits harder." },
  { say: "Charge gives back 35 chakra, and a plain attack 10." },
  { say: "Quick actions bring your next turn sooner. The bar below shows who is next." },
  { say: "Bleeding and burning go straight through a shield." },
  { say: "Press an action once to see what it does, and again to use it." },
  { say: "Everything you do fills the great jutsu in the middle." },
  { say: "Some jutsu leave a mark on a foe. One with a matching element sets it off." },
  { say: "Empty the golden bar of a foe, and they lose their balance.", story: true },
  { say: "Foes get a second wind at half their health. Keep something back for it.", story: true },
  { say: "An announced attack can be dodged, or stopped by breaking their stance.", story: true },
];

const listed = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(""));
/** An element that this side has attacks of, and that hurts somebody of the other one more than others do. */
const sting = (from: readonly FighterSetup[], to: readonly FighterSetup[]) => to.flatMap((t) => (t.elements[0] ? [{ e: beatenBy(t.elements[0]), name: t.name }] : [])).find(({ e }) => from.some((f) => f.actions.some((a) => a.element === e)));

interface Props {
  title: string;
  /** By the rules of the arena: then it says who is played by the AI. */
  arena: boolean;
  /** Against a person: who everybody is, by their seat. */
  people: Record<string, Contender> | null;
  setup: BattleSetup;
  cast: readonly Cast[];
  level: number;
  /** The field is ready, and the picture opens on it. */
  parting: boolean;
  onDone: () => void;
}

/** Both sides rush in and stop face to face, each in the colours of their element. Then the picture breaks in two, and the field lies behind it. */
export function Versus({ title, arena, people, setup, cast, level, parting, onDone }: Props) {
  const done = useRef(onDone), [on, setOn] = useState(false), [late, setLate] = useState(false);
  done.current = onDone;
  const [tip] = useState(() => { const all = TIPS.filter((t) => !t.story || setup.mode === "pve"); return all[Math.floor(Math.random() * all.length)]!.say; });
  useEffect(() => {
    let timer = 0;
    const end = () => { setLate(true); done.current(); }, begin = () => { setOn(true); timer = window.setTimeout(end, LONG); sound.play("versus"); };
    // The stage is built at the same time and may hold up the first picture. So the clock, the sound and the fighters start together, once the two halves can be seen
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(begin); });
    // A page in the background draws nothing at all
    const last = window.setTimeout(end, LONG * 3);
    addEventListener("keydown", end);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); clearTimeout(last); removeEventListener("keydown", end); };
  }, []);
  const sides = ([0, 1] as const).map((s) => { const all = cast.filter((c) => c.side === s), me = all.findIndex((c) => c.mine), middle = (all.length - 1) >> 1;
    // You stand in the middle of your team
    const team = me < 0 ? all : all.map((_, i) => all[(i + me - middle + all.length) % all.length]!); return { team, who: team.map((c) => setupOf(setup, c.id)) }; });
  const [ours, theirs] = sides as [(typeof sides)[0], (typeof sides)[0]], many = ours.team.length > 1, boss = theirs.who.some((f) => f.boss);
  const half = (s: 0 | 1) => {
    const { team, who } = s ? theirs : ours, lead = team.find((c) => c.mine) ?? team[0]!, first = lead.elements[0], twin = s === 1 && first !== undefined && first === (ours.team.find((c) => c.mine) ?? ours.team[0]!).elements[0];
    const names = [...new Set(who.map((f) => f.name))], elements = [...new Set(s || many ? who.flatMap((f) => f.elements) : lead.elements)], hurts = sting(s ? ours.who : theirs.who, who);
    return (
      <div className={`vs-half ${s ? "foe" : "ally"} ${first ?? "plain"}${twin ? " twin" : ""}${team.length > 1 ? " many" : ""}`} style={{ "--of": team.length } as CSSProperties}>
        <div className="vs-ground" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
        {team.map((c, i) => <div key={c.id} className={`vs-fighter${c.mine ? " mine" : ""}${"person" in c.look ? "" : ` beast ${c.look.creature}`}`} style={{ "--i": i } as CSSProperties}>{"person" in c.look ? <Person look={{ ...c.look.person, mood: "focus" }} /> : <Foe of={c.look} />}</div>)}
        <section className="vs-words" aria-label={s ? "The other side" : "Your side"}>
          <h2 className={!(many && arena) && (names.length > 1 || /\S{12}/.test(names[0]!)) ? "long" : ""}>{many && arena ? s ? "Rivals" : "Your team" : names.join(" and ")}{team.length > names.length && !many && ` × ${team.length}`}</h2>
          <p className="vs-facts">{s ? boss ? <b className="vs-boss">Boss</b> : people && <b>Level {people[lead.id]!.level}</b> : <b>Level {level}</b>}{elements.map((e) => <ElementMark key={e} element={e} label={elements.length < 3} />)}</p>
          {arena && (s === 1 || many) ? <small>{s ? "Played by AI" : `${listed(who.filter((f) => f.id !== lead.id).map((f) => f.name))}: played by AI`}</small>
            : hurts && <small className={s ? "good" : "bad"}>{s ? "Your" : "Their"} {ELEMENT_NAMES[hurts.e]} hits {names.length > 1 ? hurts.name : s ? "them" : "you"} harder</small>}
        </section>
      </div>
    );
  };
  return (
    <div className={`versus${on ? " on" : ""}${boss ? " boss" : ""}${ours.team.length + theirs.team.length > 2 ? " crowd" : ""}${parting ? " parting" : ""}`} onClick={onDone}>
      {half(0)}
      {half(1)}
      <i className="vs-edge" aria-hidden="true" />
      <div className="vs-mark" aria-hidden="true"><i /><i /><strong><span>V</span><span>S</span></strong></div>
      <p className="vs-title">{title}</p>
      <p className="vs-tip"><b>Tip</b><span>{tip}</span>{late && !parting && <img src="/art/loading/star.svg" alt="The field is almost ready" draggable={false} />}</p>
      <i className="vs-flash" aria-hidden="true" />
    </div>
  );
}
