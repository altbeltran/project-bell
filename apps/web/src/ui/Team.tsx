import { useState } from "react";
import type { ReactNode } from "react";
import { DISCIPLINE_INFO, FORMATS, PARTNERS, formatById } from "@bell/content";
import { ELEMENTS, RULES } from "@bell/engine";
import { api } from "../api.ts";
import { partnerLook } from "../art/cast.ts";
import { change, mayStepBack, resize, shuffled } from "../team.ts";
import type { Plan } from "../team.ts";
import { ElementMark, tint } from "./bits.tsx";
import { Face, Failure, Person, Scroll, heroLook, scrollTo, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";
import { StyleFields } from "./Style.tsx";

/** What was chosen last, until the page is closed. */
let last: { hero: string; plan: Plan } | null = null;

/** Practice by the rules of the arena, in every format. Everybody but the player is played by the AI, and the screen says so. */
export function TeamPractice({ game, children }: { game: Game; children: ReactNode }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const [plan, show] = useState<Plan>(() => (last?.hero === me.name ? last.plan : resize({ discipline: hero.discipline, elements: [hero.elements[0]!, hero.elements[1] ?? ELEMENTS.find((e) => e !== hero.elements[0])!], allies: [] }, "3v3")));
  const [chosen, setChosen] = useState(0);
  const set = (next: Plan) => { last = { hero: me.name, plan: next }; show(next); };
  const format = formatById(plan.format)!, team = [{ partner: null, ...plan }, ...plan.allies], who = Math.min(chosen, team.length - 1), one = team[who]!, name = one.partner ?? "You";
  const lookOf = (m: (typeof team)[number]) => (m.partner ? partnerLook(m.partner, m.discipline, m.elements) : heroLook(me, hero, m));
  const edit = (to: Parameters<typeof change>[2]) => set(change(plan, who, to));
  return (
    <form className="training-room" onSubmit={(e) => { e.preventDefault(); void run(() => game.fight(() => api.startTeam(plan))); }}>
      <section className="hero" aria-label={one.partner ?? "Your style"}>
        <Person look={lookOf(one)} />
        <button type="button" className="panel dark plate" onClick={() => scrollTo("style")}><b>{one.partner ?? DISCIPLINE_INFO[one.discipline].name}{one.partner && <i className="ai">AI</i>}</b><small>{one.partner && <span>{DISCIPLINE_INFO[one.discipline].name}</span>}{one.elements.map((e) => <ElementMark key={e} element={e} label={!one.partner} />)}<span className="change"><Sign id="brush" />Change</span></small></button>
      </section>
      <div className="panel folder">
        {children}
        <Scroll>
          <fieldset className="options">
            <legend>Format <small>Everybody but you is played by the AI</small></legend>
            <div className="formats">
              {FORMATS.map((f) => <label key={f.id} className="option"><input type="radio" name="format" checked={plan.format === f.id} onChange={() => set(resize(plan, f.id))} /><b>{f.id}</b><span>{f.name}</span></label>)}
            </div>
          </fieldset>
          {format.size > 1 && (
            <fieldset className="options">
              <legend>Your team</legend>
              <div className="members">
                {team.map((m, i) => (
                  <label key={i} className={`option ${m.row}`} style={tint(m.elements[0])}>
                    <input type="radio" name="member" checked={who === i} onChange={() => setChosen(i)} aria-label={`${m.partner ? `${m.partner}, played by AI` : "You"}, ${DISCIPLINE_INFO[m.discipline].name}, ${m.row} row`} />
                    <Face of={{ person: lookOf(m) }} /><b>{m.partner ?? "You"}{m.partner && <i className="ai">AI</i>}</b><small>{m.row === "front" ? "Front" : "Back"}</small>
                  </label>
                ))}
              </div>
              <p className="hint">Press somebody to change them. In the back row you take up to {RULES.cover.percent}% less damage, while somebody in front still stands. Each of them covers two.</p>
              <button type="button" className="button shuffle" onClick={() => set(shuffled(plan, (n) => Math.floor(Math.random() * n)))}><Sign id="dice" />Other allies</button>
            </fieldset>
          )}
          {format.size > 1 && (
            <fieldset className="options">
              <legend>{one.partner ? `${name}'s place` : "Your place"}</legend>
              <div className="words">
                {(["front", "back"] as const).map((row) => <label key={row} className="option"><input type="radio" name="row" checked={one.row === row} disabled={row === "back" && !mayStepBack(plan, who)} onChange={() => edit({ row })} />{row === "front" ? "Front row" : "Back row"}</label>)}
              </div>
              {!mayStepBack(plan, who) && <p className="hint">Somebody has to stand in front.</p>}
            </fieldset>
          )}
          {one.partner && (
            <fieldset className="options">
              <legend>Who fights beside you</legend>
              <div className="members">
                {PARTNERS.map((p) => <label key={p} className="option"><input type="radio" name="partner" checked={one.partner === p} onChange={() => edit({ partner: p })} /><Face of={{ person: partnerLook(p, one.discipline, one.elements) }} /><b>{p}</b></label>)}
              </div>
            </fieldset>
          )}
          <StyleFields style={one} {...(one.partner && { whose: `${name}'s` })} onChange={edit} />
          <p className="hint">These are the rules of the arena: everybody has full strength, whatever their level. Practice pays nothing.</p>
        </Scroll>
        <footer><Failure>{error}</Failure><button className="button gold" disabled={busy}>{busy ? "Starting…" : `Practise: ${format.id}`}</button></footer>
      </div>
    </form>
  );
}
