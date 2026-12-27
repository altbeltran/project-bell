import { useState } from "react";
import { ATTRIBUTES, ATTRIBUTE_INFO, DISCIPLINE_INFO, ELEMENT_NAMES, LEVEL_CAP, MISSIONS, NO_POINTS, POINTS_PER_LEVEL, POINT_LIMIT, RESONANCES, SECOND_ELEMENT_LEVEL, characterStats, describe, jutsuPath, nextRank, pointsAt, rankOf, spent } from "@bell/content";
import type { Attribute, Attributes } from "@bell/content";
import { ELEMENTS, resonanceOf } from "@bell/engine";
import type { Element, Stats } from "@bell/engine";
import { api } from "../api.ts";
import type { SignId } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark, tint } from "./bits.tsx";
import { Failure, Person, heroLook, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

const STATS: readonly [keyof Stats, string, SignId, string][] = [["hp", "Health", "vitality", ""], ["attack", "Attack", "weapon", ""], ["defence", "Defence", "resolve", ""], ["speed", "Speed", "swiftness", ""], ["crit", "Critical", "precision", "%"]];

/** Stats now, and what they would become. */
export const StatTable = ({ now, then = now }: { now: Stats; then?: Stats }) => (
  <dl className="stats">
    {STATS.map(([key, name, sign, unit]) => (
      <div key={key} className={then[key] > now[key] ? "up" : then[key] < now[key] ? "down" : ""}>
        <dt><Sign id={sign} />{name}</dt><dd>{now[key]}{unit}{then[key] !== now[key] && <><span className="sr-only"> becomes </span><b>{then[key]}{unit}</b></>}</dd>
      </div>
    ))}
  </dl>
);

export function Ninja({ game, tab }: { game: Game; tab: string | undefined }) {
  const { me, hero } = game, rank = nextRank(hero.level), done = MISSIONS.filter((m) => me.missions[m.id]).length;
  return (
    <div className="ninja-room">
      <section className="hero" aria-label="Your ninja">
        <Person look={heroLook(me, hero)} />
        <div className="plate"><b>{me.name}</b>
          <small>{DISCIPLINE_INFO[hero.discipline].name} {hero.elements.map((e) => <ElementMark key={e} element={e} />)}</small>
          <small>{rankOf(hero.level)}{rank && `. ${rank.name} at level ${rank.level}`}</small>
          <small>{done} of {MISSIONS.length} missions done. {me.record.won} fights won, {me.record.lost} lost</small></div>
      </section>
      <section className="panel folder">
        <nav className="tabs" aria-label="Your ninja">
          <a href="#/ninja" aria-current={tab !== "jutsu" ? "page" : undefined}>Attributes</a>
          <a href="#/ninja/jutsu" aria-current={tab === "jutsu" ? "page" : undefined}>Jutsu</a>
        </nav>
        {tab === "jutsu" ? <JutsuPath game={game} /> : <Points key={hero.level} game={game} />}
      </section>
    </div>
  );
}

function Points({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const [draft, setDraft] = useState<Attributes>(hero.attributes);
  const left = pointsAt(hero.level) - spent(draft), changed = ATTRIBUTES.some((a) => draft[a] !== hero.attributes[a]);
  const add = (a: Attribute, by: number) => { setDraft((d) => ({ ...d, [a]: d[a] + by })); sound.press(); };
  return <>
    <div className="scroll">
      <p className="points"><b>{left}</b> {left === 1 ? "point" : "points"} to spend <small>{hero.level < LEVEL_CAP ? `${POINTS_PER_LEVEL} more at every level` : "You are at the highest level"}</small></p>
      <ul className="attributes">
        {ATTRIBUTES.map((a) => (
          <li key={a}><Sign id={a} /><div><b>{ATTRIBUTE_INFO[a].name}</b><p>{ATTRIBUTE_INFO[a].line}</p></div>
            <span className="stepper">
              <button className="button" aria-label={`Less ${ATTRIBUTE_INFO[a].name}`} disabled={draft[a] <= 0} onClick={() => add(a, -1)}>−</button>
              <output aria-label={ATTRIBUTE_INFO[a].name}>{draft[a]}</output>
              <button className="button" aria-label={`More ${ATTRIBUTE_INFO[a].name}`} disabled={left <= 0 || draft[a] >= POINT_LIMIT} onClick={() => add(a, 1)}>+</button>
            </span>
          </li>
        ))}
      </ul>
      <StatTable now={characterStats(hero, me.items)} then={characterStats({ ...hero, attributes: draft }, me.items)} />
    </div>
    <footer>
      <Failure>{error}</Failure>
      <button className="button" disabled={busy || spent(draft) === 0} onClick={() => setDraft(NO_POINTS)}>Take all back</button>
      <button className="button gold" disabled={busy || !changed} onClick={() => run(async () => { await game.act(() => api.attributes(draft)); sound.seal(hero.elements[0]!); })}>{busy ? "Saving…" : "Save"}</button>
    </footer>
  </>;
}

function JutsuPath({ game: { hero, act } }: { game: Game }) {
  const { busy, error, run } = useTask(), [first, second] = hero.elements, [choice, setChoice] = useState<Element | null>(null);
  const choosing = !second && hero.level >= SECOND_ELEMENT_LEVEL, together = choice && resonanceOf(first!, choice);
  // Until it is chosen, the path shows what the element under consideration would teach
  const path = jutsuPath(hero.discipline, choice && !second ? [first!, choice] : hero.elements).toSorted((a, b) => a.level - b.level);
  return <>
    <div className="scroll">
      {choosing && (
        <fieldset className="options second">
          <legend>Choose your second element</legend>
          <div className="elements">
            {ELEMENTS.filter((e) => e !== first).map((e) => <label key={e} className={`option ${e}`}><input type="radio" name="second" checked={choice === e} onChange={() => { setChoice(e); sound.ring(e); }} /><ElementMark element={e} label /></label>)}
          </div>
          <p className="hint">{!choice ? "It teaches you two more jutsu. This choice is final." : together ? <>With {ELEMENT_NAMES[first!]} it sets off <b>{RESONANCES[together].name}</b>. {RESONANCES[together].text}</> : `It does not resonate with ${ELEMENT_NAMES[first!]}. Using one element twice still sets off ${RESONANCES.overtone.name}.`}</p>
        </fieldset>
      )}
      <ul className="jutsu-list">
        {path.map(({ level, action }) => {
          const known = level <= hero.level && !(action.element === choice && !second && level >= SECOND_ELEMENT_LEVEL);
          return (
            <li key={action.id} className={known ? "" : "unknown"} style={tint(action.element)}>
              <JutsuSign id={action.id} />
              <div><b>{action.name}</b>{action.element && <ElementMark element={action.element} />}{!known && <small>Level {level}</small>}
                <p>{describe(action)}{action.chakra > 0 && ` Costs ${action.chakra} chakra.`}</p></div>
            </li>
          );
        })}
      </ul>
      {!second && !choosing && <p className="hint">At level {SECOND_ELEMENT_LEVEL} you choose a second element, which teaches two more jutsu.</p>}
    </div>
    {choosing && <footer><Failure>{error}</Failure><button className="button gold" disabled={!choice || busy} onClick={() => run(async () => { await act(() => api.element({ element: choice! })); sound.resonance(first!, choice!); })}>{choice ? `Learn ${ELEMENT_NAMES[choice]}` : "Choose an element"}</button></footer>}
  </>;
}
