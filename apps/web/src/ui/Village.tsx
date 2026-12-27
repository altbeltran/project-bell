import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { HOME, MISSIONS, PEOPLE, RESTED, SECOND_ELEMENT_LEVEL, STORY, lineOf, missionById, rankOf } from "@bell/content";
import type { PersonId } from "@bell/content";
import { api } from "../api.ts";
import { TOWNSFOLK, VILLAGERS } from "../art/cast.ts";
import type { SignId } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark } from "./bits.tsx";
import { statusOf } from "./Missions.tsx";
import { Backdrop, Failure, Leaves, Person, at, heroLook, pointsLeft, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

/** The buildings that can be entered: left, top, width and height in the picture, which is 1600 × 900. */
const DOORS: readonly { to: string; sign: SignId; name: string; box: readonly [number, number, number, number] }[] = [
  { to: "map", sign: "map", name: "Village Gate", box: [946, 404, 196, 210] },
  { to: "jutsu", sign: "jutsu", name: "Jutsu Academy", box: [1128, 318, 220, 322] },
  { to: "missions", sign: "missions", name: "Mission Hall", box: [450, 278, 420, 412] },
  { to: "gear", sign: "gear", name: "Forge", box: [1290, 466, 310, 236] },
  { to: "training", sign: "training", name: "Training Yard", box: [1310, 760, 290, 130] },
];
const boxOf = ([x, y, w, h]: readonly [number, number, number, number]): CSSProperties => ({ left: `${x / 16}%`, top: `${y / 9}%`, width: `${w / 16}%`, height: `${h / 9}%` });

/** Where the people of the village stand, from the furthest to the nearest. */
const SPOTS: Record<PersonId, readonly [x: number, y: number, tall: number]> = { homare: [1004, 712, 190], sae: [792, 760, 236], doju: [1246, 846, 292] };
/** Some people look after a place. */
const LEADS: Partial<Record<PersonId, [href: string, label: string]>> = { sae: ["#/missions", "Show me the board"], doju: ["#/training", "Let me train"] };

export function Village({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const done = (id: string) => (me.missions[id]?.times ?? 0) > 0;
  const next = STORY.find((m) => !done(m.id)), told = STORY.filter((m) => done(m.id)).length;
  const active = me.run && missionById(me.run.mission), stage = active && active.stages[me.run!.stage];
  const [speaker, setSpeaker] = useState<PersonId | null>(null);
  const free = pointsLeft(hero), waiting = active ? null : next?.from;

  return (
    <div className="village-room">
      <Backdrop behind={[["village-sky", 5], ["village-clouds", 9], ["village", 0]]} front={[["village-front", 26]]}>
        {DOORS.map((d) => (
          <a key={d.to} className={`door to-${d.to}`} style={boxOf(d.box)} href={`#/${d.to}`} onClick={() => sound.press()}>
            <span className="signboard"><Sign id={d.sign} />{d.name}</span>
          </a>
        ))}
        <div className="passer one" style={at(480, 734, 150)}><Person look={TOWNSFOLK.porter} /></div>
        <div className="passer two" style={at(1130, 690, 126)}><Person look={TOWNSFOLK.student} /></div>
        {(["homare", "sae", "doju"] as const).map((p) => (
          <button key={p} className="npc" style={at(...SPOTS[p])} onClick={() => { setSpeaker(p); sound.press(); }}>
            <Person look={VILLAGERS[p]} />
            {waiting === p && <span className="wants"><Sign id="bell" /></span>}
            <span className="nameplate"><span className="sr-only">Talk to </span>{PEOPLE[p].name}{waiting === p && <span className="sr-only">, who has a mission for you</span>}</span>
          </button>
        ))}
        <a className="npc self" style={at(312, 872, 496)} href="#/ninja">
          <Person look={heroLook(me, hero)} />
          <span className="nameplate"><b>{me.name}</b><small>{hero.elements.map((e) => <ElementMark key={e} element={e} />)} {rankOf(hero.level)} of {HOME.name}</small></span>
        </a>
      </Backdrop>
      <Leaves />

      <section className="panel quest" aria-labelledby="quest">
        <p className="eyebrow">{active ? `On a mission, stage ${me.run!.stage + 1} of ${active.stages.length}` : `Story, ${told} of ${STORY.length} done`}</p>
        <h2 id="quest">{active ? active.name : next ? next.name : "The first chapter is told"}</h2>
        <p className="objective">{active ? active.objective : next ? next.objective : "Kagaribi is safe for now. Side missions stay open."}</p>
        <Failure>{error}</Failure>
        {active && stage ? <button className="button gold" disabled={busy} onClick={() => run(() => game.fight(api.setOut))}>{busy ? "Setting out…" : `Set out: ${stage.name}`}</button>
          : <a className="button gold" href={next ? `#/missions/${next.id}` : "#/missions"}>{next ? "See the mission" : "Mission board"}</a>}
      </section>

      <section className="panel dark today" aria-label="Today">
        {free > 0 && <a className="button gold small" href="#/ninja/attributes"><Sign id="strength" /> {free} {free === 1 ? "point" : "points"} to spend</a>}
        {hero.level >= SECOND_ELEMENT_LEVEL && hero.elements.length < 2 && <a className="button gold small" href="#/jutsu"><Sign id="xp" /> Choose your second element</a>}
        <ul>
          {MISSIONS.filter((m) => m.repeat === "daily").map((m) => { const s = statusOf(me, hero, m); return (
            <li key={m.id} className={s.state}><a href={`#/missions/${m.id}`}><Sign id={s.state === "rested" ? "done" : s.state === "locked" ? "lock" : "daily"} />{m.name}<span className="sr-only">, {s.state === "rested" ? "done today" : s.state === "locked" ? "locked" : "open today"}</span></a></li>
          ); })}
        </ul>
        <p className="hint" title={`${RESTED.perDay} more arrive every day`}>{me.rested > 0 ? <><b>Double pay</b> for {me.rested} side {me.rested === 1 ? "mission" : "missions"}</> : "Double pay returns tomorrow"}</p>
      </section>

      {speaker && <Talk key={speaker} who={speaker} line={lineOf(speaker, done)} offer={waiting === speaker && next ? { name: next.name, href: `#/missions/${next.id}` } : null} onClose={() => setSpeaker(null)} />}
    </div>
  );
}

/** A conversation: somebody comes close and speaks. */
function Talk({ who, line, offer, onClose }: { who: PersonId; line: string; offer: { name: string; href: string } | null; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), lead = LEADS[who];
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog ref={box} className="talk" aria-labelledby="speaker" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <div className="speaker"><Person look={VILLAGERS[who]} /></div>
      <div className="speech">
        <h2 id="speaker">{PEOPLE[who].name}<small>{PEOPLE[who].role}</small></h2>
        <p className="tale">{line.split(" ").map((word, i) => <span key={i} style={{ animationDelay: `${i * 45}ms` }}>{word} </span>)}</p>
        <div className="replies">
          {offer && <a className="button gold" href={offer.href}>Mission: {offer.name}</a>}
          {lead && <a className="button" href={lead[0]}>{lead[1]}</a>}
          <button className="button" onClick={() => box.current?.close()}>Farewell</button>
        </div>
      </div>
    </dialog>
  );
}
