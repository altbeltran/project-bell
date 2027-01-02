import { useState } from "react";
import { DISCIPLINE_INFO, ELEMENT_NAMES, RESONANCES, SECOND_ELEMENT_LEVEL, describe, jutsuPath } from "@bell/content";
import { ELEMENTS, resonanceOf } from "@bell/engine";
import type { ActionDef, Element } from "@bell/engine";
import { api } from "../api.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark, tint } from "./bits.tsx";
import { say } from "./Notices.tsx";
import { Failure, Scroll, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

const KIND: Partial<Record<ActionDef["kind"], string>> = { strike: "Weapon", guard: "Defence", charge: "Focus", ultimate: "Ultimate" };
const waits = (n: number) => (n === 0 ? "None" : n === 1 ? "1 turn" : `${n} turns`);

/** The jutsu library: everything you know, everything your path will still teach you, and one of them opened beside it. */
export function Jutsu({ game: { hero, act } }: { game: Game }) {
  const { busy, error, run } = useTask(), [first, second] = hero.elements, [choice, setChoice] = useState<Element | null>(null);
  const choosing = !second && hero.level >= SECOND_ELEMENT_LEVEL, together = choice && resonanceOf(first!, choice);
  // Until it is chosen, the path shows what the element under consideration would teach
  const path = jutsuPath(hero.discipline, choice && !second ? [first!, choice] : hero.elements).toSorted((a, b) => a.level - b.level);
  const knows = (s: (typeof path)[number]) => s.level <= hero.level && !(s.action.element === choice && !second && s.level >= SECOND_ELEMENT_LEVEL);
  const known = path.filter(knows), ahead = path.filter((s) => !knows(s));
  const both = second && resonanceOf(first!, second);
  // The page opens at what waits for the player, or else at what was learned last
  const [opened, open] = useState(choosing ? "element" : ""), deciding = choosing && opened === "element";
  const shown = path.find((s) => s.action.id === opened) ?? known.at(-1)!, a = shown.action, learned = knows(shown);

  const Tile = ({ level, action }: (typeof path)[number], mine: boolean) => (
    <li key={action.id}><button className={`slot skill${mine ? "" : " unknown"}`} style={tint(action.element)} aria-pressed={!deciding && action === a} onClick={() => open(action.id)}>
      <JutsuSign id={action.id} /><small>{action.name}</small>{!mine && <span className="need"><Sign id="lock" />{level}<span className="sr-only">. Learned at level {level}</span></span>}
    </button></li>
  );

  return (
    <div className="jutsu-room">
      <section className="panel library" aria-label="Jutsu library">
        <header>
          <h2>{DISCIPLINE_INFO[hero.discipline].name}</h2>
          <p>{DISCIPLINE_INFO[hero.discipline].line}</p>
          <p className="mine">{hero.elements.map((e) => <ElementMark key={e} element={e} label />)}</p>
        </header>
        <Scroll>
          {choosing && <button className="choose-element" aria-pressed={deciding} onClick={() => open("element")}><Sign id="xp" /><span><b>Choose your second element</b><small>It teaches you two more jutsu</small></span></button>}
          <h3>You know <small>{known.length}</small></h3>
          <ul className="jutsu-tiles">{known.map((s) => Tile(s, true))}</ul>
          {ahead.length > 0 && <><h3>Still ahead <small>{ahead.length}</small></h3><ul className="jutsu-tiles">{ahead.map((s) => Tile(s, false))}</ul></>}
          {!second && !choosing && <p className="hint">At level {SECOND_ELEMENT_LEVEL} you choose a second element, which teaches two more jutsu.</p>}
          {both && <p className="hint">Together your elements set off <b>{RESONANCES[both].name}</b>. {RESONANCES[both].text}</p>}
        </Scroll>
      </section>
      <section className="panel detail-panel" aria-label={deciding ? "Your second element" : "Chosen jutsu"} aria-live="polite">
        {deciding ? <>
          <Scroll>
            <fieldset className="options second">
              <legend>Your second element</legend>
              <div className="elements">
                {ELEMENTS.filter((e) => e !== first).map((e) => <label key={e} className={`option ${e}`}><input type="radio" name="second" checked={choice === e} onChange={() => { setChoice(e); sound.play("ring", e); }} /><ElementMark element={e} label /></label>)}
              </div>
              <p className="hint">{!choice ? "The list shows what each of them teaches. This choice is final." : together ? <>With {ELEMENT_NAMES[first!]} it sets off <b>{RESONANCES[together].name}</b>. {RESONANCES[together].text}</> : `It does not resonate with ${ELEMENT_NAMES[first!]}. Using one element twice still sets off ${RESONANCES.overtone.name}.`}</p>
            </fieldset>
          </Scroll>
          <footer>
            <Failure>{error}</Failure>
            <button className="button gold" disabled={!choice || busy} onClick={() => run(async () => { await act(() => api.element({ element: choice! })); sound.play("resonance", first!, choice!); say(`You have learned ${ELEMENT_NAMES[choice!]}`); })}>{choice ? `Learn ${ELEMENT_NAMES[choice]} for good` : "Choose an element"}</button>
          </footer>
        </> : (
          <Scroll>
            <div className="item-head" style={tint(a.element)}><JutsuSign id={a.id} /><div><h2>{a.name}</h2><p className="kind">{a.element ? <ElementMark element={a.element} label /> : null}<span>{KIND[a.kind] ?? (a.target === "self" ? "Support" : "Attack")}</span></p></div></div>
            {!learned && <p className="why"><Sign id="lock" /> {shown.level > hero.level ? `You learn this at level ${shown.level}` : `Comes with ${ELEMENT_NAMES[a.element!]}`}</p>}
            <p className="what">{describe(a)}</p>
            <dl className="stats">
              <div><dt>Damage</dt><dd>{a.power > 0 ? `${a.power}%` : "None"}</dd></div>
              <div><dt>Chakra</dt><dd>{a.kind === "ultimate" ? "Full gauge" : a.chakra > 0 ? a.chakra : a.chakra < 0 ? `+${-a.chakra}` : "None"}</dd></div>
              <div><dt>Cooldown</dt><dd>{waits(a.cooldown)}</dd></div>
            </dl>
          </Scroll>
        )}
      </section>
    </div>
  );
}
