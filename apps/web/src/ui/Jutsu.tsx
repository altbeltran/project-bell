import { useState } from "react";
import { DISCIPLINE_INFO, ELEMENT_NAMES, RESONANCES, SECOND_ELEMENT_LEVEL, describe, jutsuPath } from "@bell/content";
import { ELEMENTS, resonanceOf } from "@bell/engine";
import type { ActionDef, Element } from "@bell/engine";
import { api } from "../api.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark, tint } from "./bits.tsx";
import { Failure, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

const KIND: Partial<Record<ActionDef["kind"], string>> = { strike: "Weapon", guard: "Defence", ultimate: "Ultimate" };
const waits = (n: number) => (n === 0 ? "None" : n === 1 ? "1 turn" : `${n} turns`);

/** The jutsu library: everything you know, and everything your path will still teach you. */
export function Jutsu({ game: { hero, act } }: { game: Game }) {
  const { busy, error, run } = useTask(), [first, second] = hero.elements, [choice, setChoice] = useState<Element | null>(null);
  const choosing = !second && hero.level >= SECOND_ELEMENT_LEVEL, together = choice && resonanceOf(first!, choice);
  // Until it is chosen, the path shows what the element under consideration would teach
  const path = jutsuPath(hero.discipline, choice && !second ? [first!, choice] : hero.elements).toSorted((a, b) => a.level - b.level);
  const knows = (s: (typeof path)[number]) => s.level <= hero.level && !(s.action.element === choice && !second && s.level >= SECOND_ELEMENT_LEVEL);
  const known = path.filter(knows), ahead = path.filter((s) => !knows(s));
  const both = second && resonanceOf(first!, second);

  const Card = ({ level, action: a }: (typeof path)[number], learned: boolean) => (
    <li key={a.id} className={`jutsu-card${learned ? "" : " unknown"}`} style={tint(a.element)}>
      <JutsuSign id={a.id} />
      <h3>{a.name}</h3>
      <p className="kind">{a.element ? <ElementMark element={a.element} label /> : null}<span>{KIND[a.kind] ?? (a.target === "self" ? "Support" : "Attack")}</span></p>
      <p className="what">{describe(a)}</p>
      <dl>
        <div><dt>Damage</dt><dd>{a.power > 0 ? `${a.power}%` : "None"}</dd></div>
        <div><dt>Chakra</dt><dd>{a.kind === "ultimate" ? "Full gauge" : a.chakra > 0 ? a.chakra : `+${-a.chakra}`}</dd></div>
        <div><dt>Cooldown</dt><dd>{waits(a.cooldown)}</dd></div>
      </dl>
      {!learned && <p className="seal"><Sign id="lock" /> Level {level}</p>}
    </li>
  );

  return (
    <div className="jutsu-room">
      <header className="panel dark">
        <h2>{DISCIPLINE_INFO[hero.discipline].name}</h2>
        <p>{DISCIPLINE_INFO[hero.discipline].line}</p>
        <p className="mine">{hero.elements.map((e) => <ElementMark key={e} element={e} label />)}</p>
        {both && <p className="hint">Together they set off <b>{RESONANCES[both].name}</b>. {RESONANCES[both].text}</p>}
      </header>
      <section className="panel library" aria-label="Jutsu library">
        <div className="scroll">
          {choosing && (
            <fieldset className="options second">
              <legend>Choose your second element</legend>
              <div className="elements">
                {ELEMENTS.filter((e) => e !== first).map((e) => <label key={e} className={`option ${e}`}><input type="radio" name="second" checked={choice === e} onChange={() => { setChoice(e); sound.ring(e); }} /><ElementMark element={e} label /></label>)}
              </div>
              <p className="hint">{!choice ? "It teaches you two more jutsu. This choice is final." : together ? <>With {ELEMENT_NAMES[first!]} it sets off <b>{RESONANCES[together].name}</b>. {RESONANCES[together].text}</> : `It does not resonate with ${ELEMENT_NAMES[first!]}. Using one element twice still sets off ${RESONANCES.overtone.name}.`}</p>
              <Failure>{error}</Failure>
              <button className="button gold" disabled={!choice || busy} onClick={() => run(async () => { await act(() => api.element({ element: choice! })); sound.resonance(first!, choice!); })}>{choice ? `Learn ${ELEMENT_NAMES[choice]}` : "Choose an element"}</button>
            </fieldset>
          )}
          <h2>You know <small>{known.length}</small></h2>
          <ul className="jutsu-cards">{known.map((s) => Card(s, true))}</ul>
          {ahead.length > 0 && <><h2>Still ahead <small>{ahead.length}</small></h2><ul className="jutsu-cards">{ahead.map((s) => Card(s, false))}</ul></>}
          {!second && !choosing && <p className="hint">At level {SECOND_ELEMENT_LEVEL} you choose a second element, which teaches two more jutsu.</p>}
        </div>
      </section>
    </div>
  );
}
