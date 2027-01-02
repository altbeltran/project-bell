import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { DISCIPLINES, DISCIPLINE_INFO, ELEMENT_NAMES, RESONANCES, actionsFor, describe, isArt } from "@bell/content";
import type { StartBattle } from "@bell/contracts";
import { ELEMENTS, resonanceOf } from "@bell/engine";
import type { Element } from "@bell/engine";
import { sound } from "../audio/sound.ts";
import type { PersonLook } from "../art/person.ts";
import { ElementMark, beatenBy, tint } from "./bits.tsx";
import { Person, Scroll } from "./pieces.tsx";
import { JutsuSign } from "./Sign.tsx";

/** How somebody fights: one discipline and two different elements. */
export type FightStyle = Pick<StartBattle, "discipline" | "elements">;

/** A window for choosing a style, with whoever gets it beside it. Every choice counts at once, so closing it in any way is fine. */
export function StyleWindow({ title, look, children, onClose, ...fields }: { title: string; look: PersonLook; children?: ReactNode; onClose: () => void } & Parameters<typeof StyleFields>[0]) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); box.current?.querySelector("h2")?.focus(); }, []);
  const outside = (x: number, y: number) => { const r = box.current!.getBoundingClientRect(); return x < r.left || x > r.right || y < r.top || y > r.bottom; };
  return (
    <dialog ref={box} className="style-window" aria-labelledby="styling" onClose={onClose} onClick={(e) => { if (e.target === box.current && outside(e.clientX, e.clientY)) box.current.close(); }}>
      <div className="hero"><Person look={look} /></div>
      <div className="folder">
        <h2 id="styling" tabIndex={-1}>{title}</h2>
        <Scroll>{children}<StyleFields {...fields} /></Scroll>
        <footer><button type="button" className="button gold" onClick={() => box.current?.close()}>Done</button></footer>
      </div>
    </dialog>
  );
}

/** Choosing a style for practice. `whose` is "Your", or the name of an ally. */
function StyleFields({ style: { discipline, elements }, whose = "Your", onChange }: { style: FightStyle; whose?: string; onChange: (style: FightStyle) => void }) {
  const [first, second] = elements, together = resonanceOf(first, second);
  // Choosing the element that the other place holds swaps the two
  const choose = (place: 0 | 1, e: Element) => {
    const other = elements[place === 0 ? 1 : 0];
    onChange({ discipline, elements: place === 0 ? [e, e === other ? first : second] : [e === other ? second : first, e] });
    sound.play("ring", e);
  };
  return (
    <>
      <fieldset className="options">
        <legend>Discipline <small className="chosen-line">{DISCIPLINE_INFO[discipline].line}</small></legend>
        <div className="cards">
          {DISCIPLINES.map((d) => (
            <label key={d} className="option card" style={tint(first)}>
              <input type="radio" name="discipline" checked={discipline === d} onChange={() => onChange({ discipline: d, elements })} />
              <JutsuSign id={actionsFor(d, elements).find((a) => isArt(a.id))!.id} /><b>{DISCIPLINE_INFO[d].name}</b><span>{DISCIPLINE_INFO[d].line}</span>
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
          {place === 0 && <p className="hint">{whose} discipline jutsu use {ELEMENT_NAMES[first]}. {ELEMENT_NAMES[beatenBy(first)]} attacks hurt {whose === "Your" ? "you" : "them"} more.</p>}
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
    </>
  );
}
