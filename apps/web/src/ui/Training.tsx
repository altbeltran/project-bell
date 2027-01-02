import { useState } from "react";
import type { ReactNode } from "react";
import { DISCIPLINE_INFO, ENCOUNTERS } from "@bell/content";
import { ELEMENTS } from "@bell/engine";
import { api } from "../api.ts";
import { ElementMark } from "./bits.tsx";
import { Failure, Person, Scroll, heroLook, scrollTo, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";
import { StyleFields } from "./Style.tsx";
import type { FightStyle } from "./Style.tsx";
import { TeamPractice } from "./Team.tsx";

/** Practice fights: every style at full strength, for nothing but the practice. */
export function Training({ game, tab }: { game: Game; tab: string | undefined }) {
  const teams = tab === "teams";
  const tabs = (
    <nav className="tabs" aria-label="Practice">
      <a href="#/training" aria-current={teams ? undefined : "page"}>Practice fights</a>
      <a href="#/training/teams" aria-current={teams ? "page" : undefined}>Teams</a>
    </nav>
  );
  return teams ? <TeamPractice game={game}>{tabs}</TeamPractice> : <PracticeFight game={game}>{tabs}</PracticeFight>;
}

function PracticeFight({ game, children }: { game: Game; children: ReactNode }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const [style, setStyle] = useState<FightStyle>({ discipline: hero.discipline, elements: [hero.elements[0]!, hero.elements[1] ?? ELEMENTS.find((e) => e !== hero.elements[0])!] });
  const [encounter, setEncounter] = useState(ENCOUNTERS[0]!.id);
  return (
    <form className="training-room" onSubmit={(e) => { e.preventDefault(); void run(() => game.fight(() => api.start({ encounter, ...style }))); }}>
      <section className="hero" aria-label="Practice style">
        <Person look={heroLook(me, hero, style)} />
        <button type="button" className="panel dark plate" onClick={() => scrollTo("style")}><b>{DISCIPLINE_INFO[style.discipline].name}</b><small>{style.elements.map((e) => <ElementMark key={e} element={e} label />)}<span className="change"><Sign id="brush" />Change</span></small></button>
      </section>
      <div className="panel folder">
        {children}
        <Scroll>
          <fieldset className="options">
            <legend>Who do you want to fight?</legend>
            <p className="hint brief">{ENCOUNTERS.find((e) => e.id === encounter)!.brief}</p>
            <div className="duels">
              {ENCOUNTERS.map((e) => (
                <label key={e.id} className="option duel">
                  <input type="radio" name="encounter" checked={encounter === e.id} onChange={() => setEncounter(e.id)} />
                  <img loading="lazy" src={`/art/scenes/${e.place}.svg`} alt="" /><b>{e.name}</b><span>{e.brief}{e.away && " You fight where your rival trained."}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <StyleFields style={style} onChange={setStyle} />
          <p className="hint">Here you can try any style at full strength. Practice pays nothing, and it does not change your ninja.</p>
        </Scroll>
        <footer><Failure>{error}</Failure><button className="button gold" disabled={busy}>{busy ? "Starting…" : `Practise: ${ENCOUNTERS.find((e) => e.id === encounter)!.name}`}</button></footer>
      </div>
    </form>
  );
}
