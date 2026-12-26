import { useState } from "react";
import { DISCIPLINES, DISCIPLINE_INFO, ELEMENT_NAMES, ENCOUNTERS, RESONANCES, actionsFor, describe } from "@bell/content";
import type { Me, StartBattle } from "@bell/contracts";
import { ELEMENTS, resonanceOf } from "@bell/engine";
import type { Element } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import { ElementMark, StageView } from "./bits.tsx";

const beatenBy = (e: Element) => ELEMENTS[(ELEMENTS.indexOf(e) + ELEMENTS.length - 1) % ELEMENTS.length]!;

export function Home({ me, onStart }: { me: Me; onStart: (request: StartBattle) => Promise<void> }) {
  const [discipline, setDiscipline] = useState(me.build?.discipline ?? "edge");
  const [elements, setElements] = useState<StartBattle["elements"]>(me.build?.elements ?? ["ember", "thorn"]);
  const [encounter, setEncounter] = useState(ENCOUNTERS[0]!.id);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [first, second] = elements;
  const together = resonanceOf(first, second)!;
  const jutsu = actionsFor(discipline, elements).filter((a) => a.kind === "jutsu" || a.kind === "ultimate");

  // Choosing the element that the other slot holds swaps the two
  const choose = (slot: 0 | 1, e: Element) => {
    const other = elements[slot === 0 ? 1 : 0];
    setElements(slot === 0 ? [e, e === other ? first : second] : [e === other ? second : first, e]);
    sound.ring(e);
  };
  const begin = async () => {
    setStarting(true);
    setError(null);
    try { await onStart({ encounter, discipline, elements }); } catch (e) { setError((e as Error).message); setStarting(false); }
  };

  return (
    <main className="home">
      <StageView cast={[{ id: "you", look: discipline, side: 0, elements }]}>
        <header>
          <h1>Project Bell</h1>
          <p>Combat prototype. The characters are placeholders.</p>
        </header>
        <p className="purse">{me.name}<b>{me.mon} mon</b></p>
      </StageView>

      <form onSubmit={(e) => { e.preventDefault(); void begin(); }}>
        <fieldset>
          <legend>Discipline</legend>
          <div className="choices two">
            {DISCIPLINES.map((d) => (
              <label key={d} className="choice">
                <input type="radio" name="discipline" checked={discipline === d} onChange={() => { setDiscipline(d); sound.press(); }} />
                <b>{DISCIPLINE_INFO[d].name}</b><span>{DISCIPLINE_INFO[d].line}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {([0, 1] as const).map((slot) => (
          <fieldset key={slot}>
            <legend>{slot === 0 ? "First element" : "Second element"}</legend>
            <div className="choices five">
              {ELEMENTS.map((e) => (
                <label key={e} className={`choice small ${e}`}>
                  <input type="radio" name={`element-${slot}`} checked={elements[slot] === e} onChange={() => choose(slot, e)} />
                  <ElementMark element={e} label />
                </label>
              ))}
            </div>
            {slot === 0 && <p className="hint">Your discipline jutsu use {ELEMENT_NAMES[first]}. {ELEMENT_NAMES[beatenBy(first)]} attacks hurt you more.</p>}
          </fieldset>
        ))}
        <p className="hint">
          {together
            ? <>Strike a target that rings with one element using the other to set off <b>{RESONANCES[together].name}</b>. {RESONANCES[together].text}</>
            : <>These two do not resonate with each other. Using the same element twice sets off <b>{RESONANCES.overtone.name}</b>. {RESONANCES.overtone.text}</>}
        </p>

        <details>
          <summary>Your jutsu</summary>
          <dl>{jutsu.map((a) => <div key={a.id}><dt>{a.element && <ElementMark element={a.element} />} {a.name}</dt><dd>{describe(a)}</dd></div>)}</dl>
        </details>

        <fieldset>
          <legend>Fight</legend>
          <div className="choices">
            {ENCOUNTERS.map((e) => (
              <label key={e.id} className="choice wide">
                <input type="radio" name="encounter" checked={encounter === e.id} onChange={() => { setEncounter(e.id); sound.press(); }} />
                <b>{e.name}</b><em>{e.reward} mon</em><span>{e.brief}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="begin">
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={starting}>{starting ? "Starting…" : `Fight: ${ENCOUNTERS.find((e) => e.id === encounter)!.name}`}</button>
        </div>
      </form>
    </main>
  );
}
