import { useState } from "react";
import type { ReactNode } from "react";
import { APPEARANCE, APPEARANCE_NAMES, DEFAULT_APPEARANCE, DISCIPLINES, DISCIPLINE_INFO, ELEMENT_NAMES, SECOND_ELEMENT_LEVEL, describe, jutsuPath } from "@bell/content";
import type { Appearance, AppearanceKey, Discipline } from "@bell/content";
import { CharacterName } from "@bell/contracts";
import type { Me } from "@bell/contracts";
import { ELEMENTS } from "@bell/engine";
import type { Element } from "@bell/engine";
import { RequestFailed, api } from "../api.ts";
import { outfitOf } from "../art/cast.ts";
import { CLOTH, EYES, HAIR, SKIN } from "../art/palette.ts";
import { playerLook } from "../art/person.ts";
import type { PersonLook } from "../art/person.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark, beatenBy, beats, tint } from "./bits.tsx";
import { Face, Failure, Leaves, Person, Scene, useTask } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

const STEPS = ["Path", "Face", "Dress", "Name"] as const;
const COLOURS: Partial<Record<AppearanceKey, Record<string, string>>> = { skin: SKIN, eyes: EYES, hairColor: HAIR, cloth: CLOTH };
const say = (option: string) => (option === "none" ? "None" : option[0]!.toUpperCase() + option.slice(1).replace("-", " "));
const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

export function Create({ onDone }: { onDone: (me: Me) => void }) {
  const [step, setStep] = useState(0);
  const [discipline, setDiscipline] = useState<Discipline>("edge"), [element, setElement] = useState<Element>("ember");
  const [appearance, setAppearance] = useState<Appearance>(DEFAULT_APPEARANCE);
  const [name, setName] = useState(""), [touched, setTouched] = useState(false), [taken, setTaken] = useState<string | null>(null);
  const { busy, error, run } = useTask();
  const look = playerLook(appearance, discipline, [element]);
  const checked = CharacterName.safeParse(name.trim()), wrong = taken === name.trim() ? "Another ninja already has that name" : checked.success ? null : checked.error.issues[0]!.message;

  const set = <K extends AppearanceKey>(key: K, value: Appearance[K]) => { setAppearance((a) => ({ ...a, [key]: value })); sound.press(); };
  const surprise = () => {
    setAppearance(Object.fromEntries(Object.entries(APPEARANCE).map(([key, options]) => [key, any(options)])) as Appearance);
    sound.seal(element);
  };
  const finish = () => {
    setTouched(true);
    if (wrong) return;
    void run(async () => {
      try { onDone(await api.create({ name: name.trim(), discipline, element, appearance })); sound.won(); } catch (e) {
        if (e instanceof RequestFailed && e.body?.error === "name_taken") return setTaken(name.trim());
        throw e;
      }
    });
  };

  const options = <K extends AppearanceKey>(key: K, show?: (option: Appearance[K]) => ReactNode) => (
    <fieldset className="options">
      <legend>{APPEARANCE_NAMES[key]}</legend>
      <div className={show ? "thumbs" : COLOURS[key] ? "swatches" : "words"}>
        {(APPEARANCE[key] as readonly string[] as readonly Appearance[K][]).map((o) => (
          <label key={o} className="option" title={say(o)}>
            <input type="radio" name={key} checked={appearance[key] === o} onChange={() => set(key, o)} />
            {COLOURS[key] ? <><i style={{ background: COLOURS[key][o] }} /><span className="sr-only">{say(o)}</span></> : <>{show?.(o)}<span>{say(o)}</span></>}
          </label>
        ))}
      </div>
    </fieldset>
  );
  const face = (change: Partial<PersonLook>) => <Face of={{ person: { ...look, ...change } }} />;
  const bare = { headband: "none", accessory: "none" } as const;

  return (
    <main className="create">
      <Scene name="academy" /><Leaves />
      <section className="mirror" aria-label="Your ninja">
        <Person look={look} />
        <button type="button" className="button small" onClick={surprise}><Sign id="dice" /> Surprise me</button>
      </section>
      <form className="panel" onSubmit={(e) => { e.preventDefault(); if (step < 3) setStep(step + 1); else finish(); }}>
        <header>
          <h1>Create your ninja</h1>
          <ol className="steps">{STEPS.map((s, i) => <li key={s}><button type="button" aria-current={i === step ? "step" : undefined} onClick={() => setStep(i)}>{s}</button></li>)}</ol>
        </header>
        <div className="scroll" key={step}>
          {step === 0 && <>
            <fieldset className="options">
              <legend>Discipline</legend>
              <div className="cards">
                {DISCIPLINES.map((d) => (
                  <label key={d} className="option card" style={tint(element)}>
                    <input type="radio" name="discipline" checked={discipline === d} onChange={() => { setDiscipline(d); sound.press(); }} />
                    <JutsuSign id={jutsuPath(d, [element])[2]!.action.id} /><b>{DISCIPLINE_INFO[d].name}</b><span>{DISCIPLINE_INFO[d].line}</span>
                  </label>
                ))}
              </div>
              <p className="hint chosen-path">{DISCIPLINE_INFO[discipline].line}</p>
            </fieldset>
            <fieldset className="options">
              <legend>First element</legend>
              <div className="elements">
                {ELEMENTS.map((e) => (
                  <label key={e} className={`option ${e}`}>
                    <input type="radio" name="element" checked={element === e} onChange={() => { setElement(e); sound.ring(e); }} /><ElementMark element={e} label />
                  </label>
                ))}
              </div>
              <p className="hint">{ELEMENT_NAMES[element]} is strong against {ELEMENT_NAMES[beats(element)]} and weak against {ELEMENT_NAMES[beatenBy(element)]}. You choose a second element at level {SECOND_ELEMENT_LEVEL}.</p>
            </fieldset>
            <FirstJutsu discipline={discipline} element={element} />
          </>}
          {step === 1 && <>
            {options("hair", (hair) => face({ hair, ...bare }))}
            {options("hairColor")}
            {options("face", (f) => face({ face: f, ...bare }))}
            {options("eyes")}
            {options("skin")}
            {options("frame")}
          </>}
          {step === 2 && <>
            {options("outfit", (outfit) => <img className="face" src={outfitOf({ ...look, outfit })} alt="" />)}
            {options("cloth")}
            {options("headband", (headband) => face({ headband, accessory: "none" }))}
            {options("accessory", (accessory) => face({ accessory, headband: "none" }))}
          </>}
          {step === 3 && <>
            <label className="field">Name
              <input value={name} maxLength={16} autoComplete="off" spellCheck={false} aria-invalid={touched && !!wrong} aria-describedby="name-help" onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(name !== "")} />
            </label>
            <p id="name-help" className={(touched || taken === name.trim()) && wrong ? "failure" : "hint"}>{((touched || taken === name.trim()) && wrong) || "3 to 16 letters and numbers. Other players will see it, and it cannot be changed yet."}</p>
            <p className="tale">You came down the Ash Road on the night the great bell of Kagaribi rang backwards. You remember your village, Hoshigane. Nobody else does.</p>
            <p className="hint">{DISCIPLINE_INFO[discipline].name} and {ELEMENT_NAMES[element]} stay with this ninja for good. At the Training Yard you can try every other style.</p>
          </>}
        </div>
        <footer>
          <Failure>{error}</Failure>
          {step === 0 ? <a className="button" href="#/">Back</a> : <button type="button" className="button" onClick={() => setStep(step - 1)}>Back</button>}
          <button className="button gold" disabled={busy}>{step < 3 ? `Next: ${STEPS[step + 1]}` : busy ? "One moment…" : "Enter the village"}</button>
        </footer>
      </form>
    </main>
  );
}

const FirstJutsu = ({ discipline, element }: { discipline: Discipline; element: Element }) => (
  <section><h2>You start with</h2>
    <ul className="jutsu-list">
      {jutsuPath(discipline, [element]).filter((s) => s.level === 1 && s.action.kind === "jutsu").map(({ action }) => (
        <li key={action.id} style={tint(action.element)}><JutsuSign id={action.id} /><div><b>{action.name}</b><p>{describe(action)}</p></div></li>
      ))}
    </ul>
  </section>
);
