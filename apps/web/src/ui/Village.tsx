import { useState } from "react";
import { HOME, MISSIONS, PEOPLE, RESTED, SECOND_ELEMENT_LEVEL, STORY, characterStats, lineOf, missionById, rankOf } from "@bell/content";
import type { PersonId } from "@bell/content";
import { RULES } from "@bell/engine";
import { api } from "../api.ts";
import { VILLAGERS } from "../art/cast.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark } from "./bits.tsx";
import { statusOf } from "./Missions.tsx";
import { Face, Failure, Panel, Person, heroLook, pointsLeft, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

/** Some people look after a place. */
const LEADS: Partial<Record<PersonId, [href: string, label: string]>> = { sae: ["#/missions", "Mission board"], doju: ["#/training", "Training yard"] };

export function Village({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const done = (id: string) => (me.missions[id]?.times ?? 0) > 0;
  const next = STORY.find((m) => !done(m.id)), told = STORY.filter((m) => done(m.id)).length;
  const active = me.run && missionById(me.run.mission), stage = active && active.stages[me.run!.stage];
  const [speaker, setSpeaker] = useState<PersonId>(active?.from ?? next?.from ?? "homare");
  const stats = characterStats(hero, me.items), free = pointsLeft(hero);

  return (
    <div className="village-room">
      <div className="side">
        <Panel className="quest" title={active ? active.name : next ? next.name : "The first chapter is told"}>
          <p className="eyebrow">{active ? `On a mission, stage ${me.run!.stage + 1} of ${active.stages.length}` : `Story, ${told} of ${STORY.length} done`}</p>
          <p>{active ? active.objective : next ? next.objective : "Kagaribi is safe for now. Side missions and daily duties stay open. The next chapter comes with a later version."}</p>
          <Failure>{error}</Failure>
          {active && stage ? <button className="button gold" disabled={busy} onClick={() => run(() => game.fight(api.setOut))}>{busy ? "Setting out…" : `Set out: ${stage.name}`}</button>
            : <a className="button gold" href={next ? `#/missions/${next.id}` : "#/missions"}>{next ? "See the mission" : "Mission board"}</a>}
        </Panel>
        {(free > 0 || (hero.level >= SECOND_ELEMENT_LEVEL && hero.elements.length < 2)) && (
          <div className="todo">
            {free > 0 && <a className="button small" href="#/ninja"><Sign id="strength" /> {free} {free === 1 ? "point" : "points"} to spend</a>}
            {hero.level >= SECOND_ELEMENT_LEVEL && hero.elements.length < 2 && <a className="button small" href="#/ninja/jutsu"><Sign id="xp" /> Choose your second element</a>}
          </div>
        )}
        <Panel className="duties" title="Today">
          <ul>
            {MISSIONS.filter((m) => m.repeat === "daily").map((m) => { const s = statusOf(me, hero, m); return (
              <li key={m.id} className={s.state}><Sign id={s.state === "rested" ? "done" : s.state === "locked" ? "lock" : "missions"} /><a href={`#/missions/${m.id}`}>{m.name}</a><small>{s.state === "rested" ? "Done" : s.state === "locked" ? "Locked" : "Open"}</small></li>
            ); })}
          </ul>
          <p className="hint">{me.rested > 0 ? <><b>Double pay</b> for your next {me.rested} side {me.rested === 1 ? "mission" : "missions"}. {RESTED.perDay} more every day.</> : `Side missions pay normally now. ${RESTED.perDay} with double pay arrive tomorrow.`}</p>
        </Panel>
      </div>

      <section className="hero" aria-label="Your ninja">
        <Person look={heroLook(me, hero)} />
        <p className="plate"><b>{me.name}</b><small>{hero.elements.map((e) => <ElementMark key={e} element={e} />)} {rankOf(hero.level)} of {HOME.name}</small>
          <span><Sign id="vitality" />{stats.hp}<span className="sr-only"> health</span> <Sign id="chakra" />{RULES.chakraMax}<span className="sr-only"> chakra at most</span></span></p>
      </section>

      <div className="people">
        <ul>
          {(Object.keys(PEOPLE) as PersonId[]).map((p) => (
            <li key={p}><button aria-pressed={speaker === p} onClick={() => { setSpeaker(p); sound.press(); }}><Face of={{ person: VILLAGERS[p] }} /><span className="sr-only">Talk to {PEOPLE[p].name}</span></button></li>
          ))}
        </ul>
        <Panel className="speech" title={PEOPLE[speaker].name}>
          <p className="eyebrow">{PEOPLE[speaker].role}</p>
          <p aria-live="polite">{lineOf(speaker, done)}</p>
          {LEADS[speaker] && <a className="button small" href={LEADS[speaker][0]}>{LEADS[speaker][1]}</a>}
        </Panel>
      </div>
    </div>
  );
}
