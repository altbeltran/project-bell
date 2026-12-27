import { useState } from "react";
import { DISCIPLINES, DISCIPLINE_INFO, ELEMENT_NAMES, ENCOUNTERS, PLACES, RESONANCES, actionsFor, describe } from "@bell/content";
import type { StartBattle } from "@bell/contracts";
import { ELEMENTS, resonanceOf } from "@bell/engine";
import type { Element } from "@bell/engine";
import { api } from "../api.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark, beatenBy, tint } from "./bits.tsx";
import { Failure, Person, heroLook, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign } from "./Sign.tsx";

/** Practice fights: every style at full strength, for nothing but the practice. */
export function Training({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const [discipline, setDiscipline] = useState(hero.discipline);
  const [elements, setElements] = useState<StartBattle["elements"]>([hero.elements[0]!, hero.elements[1] ?? ELEMENTS.find((e) => e !== hero.elements[0])!]);
  const [encounter, setEncounter] = useState(ENCOUNTERS[0]!.id);
  const [first, second] = elements, together = resonanceOf(first, second);

  // Choosing the element that the other place holds swaps the two
  const choose = (place: 0 | 1, e: Element) => {
    const other = elements[place === 0 ? 1 : 0];
    setElements(place === 0 ? [e, e === other ? first : second] : [e === other ? second : first, e]);
    sound.ring(e);
  };

  return (
    <form className="training-room" onSubmit={(e) => { e.preventDefault(); void run(() => game.fight(() => api.start({ encounter, discipline, elements }))); }}>
      <section className="hero" aria-label="Practice style">
        <Person look={heroLook(me, hero, { discipline, elements })} />
        <div className="panel dark plate"><b>{DISCIPLINE_INFO[discipline].name}</b><small>{elements.map((e) => <ElementMark key={e} element={e} label />)}</small></div>
      </section>
      <div className="panel folder">
        <div className="scroll">
          <p className="hint">Try any style at full strength. Practice pays nothing, and it does not change your ninja.</p>
          <fieldset className="options">
            <legend>Fight</legend>
            <div className="cards">
              {ENCOUNTERS.map((e) => (
                <label key={e.id} className="option card fight">
                  <input type="radio" name="encounter" checked={encounter === e.id} onChange={() => { setEncounter(e.id); sound.press(); }} />
                  <img loading="lazy" src={`/art/scenes/${e.place}.svg`} alt="" /><b>{e.name}</b><span>{e.brief}</span><small>{PLACES[e.place]}</small>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="options">
            <legend>Discipline</legend>
            <div className="cards">
              {DISCIPLINES.map((d) => (
                <label key={d} className="option card" style={tint(first)}>
                  <input type="radio" name="discipline" checked={discipline === d} onChange={() => { setDiscipline(d); sound.press(); }} />
                  <JutsuSign id={actionsFor(d, elements)[2]!.id} /><b>{DISCIPLINE_INFO[d].name}</b><span>{DISCIPLINE_INFO[d].line}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {([0, 1] as const).map((place) => (
            <fieldset key={place} className="options">
              <legend>{place === 0 ? "First element" : "Second element"}</legend>
              <div className="elements">
                {ELEMENTS.map((e) => (
                  <label key={e} className={`option ${e}`}><input type="radio" name={`element-${place}`} checked={elements[place] === e} onChange={() => choose(place, e)} /><ElementMark element={e} label /></label>
                ))}
              </div>
              {place === 0 && <p className="hint">Your discipline jutsu use {ELEMENT_NAMES[first]}. {ELEMENT_NAMES[beatenBy(first)]} attacks hurt you more.</p>}
            </fieldset>
          ))}
          <p className="hint">
            {together
              ? <>Strike a target that rings with one element using the other to set off <b>{RESONANCES[together].name}</b>. {RESONANCES[together].text}</>
              : <>These two do not resonate with each other. Using the same element twice sets off <b>{RESONANCES.overtone.name}</b>. {RESONANCES.overtone.text}</>}
          </p>
          <details>
            <summary>Jutsu of this style</summary>
            <ul className="jutsu-list">{actionsFor(discipline, elements).filter((a) => a.kind === "jutsu" || a.kind === "ultimate").map((a) => <li key={a.id} style={tint(a.element)}><JutsuSign id={a.id} /><div><b>{a.name}</b>{a.element && <ElementMark element={a.element} />}<p>{describe(a)}</p></div></li>)}</ul>
          </details>
        </div>
        <footer><Failure>{error}</Failure><button className="button gold" disabled={busy}>{busy ? "Starting…" : `Practise: ${ENCOUNTERS.find((e) => e.id === encounter)!.name}`}</button></footer>
      </div>
    </form>
  );
}
