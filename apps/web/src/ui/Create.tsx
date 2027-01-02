import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { APPEARANCE, APPEARANCE_KEYS, ARCHETYPES, DEFAULT_APPEARANCE, DISCIPLINES, DISCIPLINE_INFO, DRESS_KEYS, ELEMENT_NAMES, EVERYTHING, GROUPS, SECOND_ELEMENT_LEVEL, describe, dressAs, howToEarn, isArt, jutsuPath, partOf, pieceOf, placesIn, randomAppearance, settle, unlocked } from "@bell/content";
import type { Appearance, AppearanceKey, Archetype, Discipline, Group, Progress, Unlock } from "@bell/content";
import { CharacterName } from "@bell/contracts";
import type { Me } from "@bell/contracts";
import { ELEMENTS } from "@bell/engine";
import type { Element } from "@bell/engine";
import { RequestFailed, api } from "../api.ts";
import { figureOf } from "../art/cast.ts";
import type { SignId } from "../art/icons.ts";
import { CLOTH, EYES, HAIR, SKIN } from "../art/palette.ts";
import { playerLook } from "../art/person.ts";
import type { PersonLook } from "../art/person.ts";
import { pictureOf } from "../art/showcase.ts";
import { sound } from "../audio/sound.ts";
import { go } from "../route.ts";
import { ElementMark, beatenBy, beats, tint } from "./bits.tsx";
import { Mirror } from "./Mirror.tsx";
import { say } from "./Notices.tsx";
import { Failure, Leaves, Scene, Scroll, heroLook, progressOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

type Step = "path" | Group | "name";
const STEPS: Record<Step, { name: string; sign: SignId }> = {
  path: { name: "Path", sign: "wheel" }, body: { name: GROUPS.body, sign: "figure" }, face: { name: GROUPS.face, sign: "face" }, hair: { name: GROUPS.hair, sign: "hair" }, clothes: { name: GROUPS.clothes, sign: "body" },
  headwear: { name: GROUPS.headwear, sign: "head" }, extras: { name: GROUPS.extras, sign: "scarf" }, weapon: { name: GROUPS.weapon, sign: "weapon" }, aura: { name: GROUPS.aura, sign: "aura" }, name: { name: "Name", sign: "brush" },
};
const RACKS = Object.keys(GROUPS) as Group[], ON_THE_HEAD: readonly Step[] = ["face", "hair", "headwear"];
const COLOURS: Partial<Record<AppearanceKey, Record<string, string>>> = { skin: SKIN, eyes: EYES, hairColor: HAIR, cloth: CLOTH, lowerCloth: CLOTH };
const namesOf = (look: Appearance, keys: readonly AppearanceKey[]) => keys.map((key) => pieceOf(key, look[key])!.name);
const shortly = ({ element, mission, level }: Unlock) => (element ? ELEMENT_NAMES[element] : mission ? "Mission" : `Level ${level}`);

// ───────────── Dressing somebody ─────────────

/** What is chosen, what is only tried on, and the way back. Only what this player may wear is ever chosen. */
function useWardrobe(start: Appearance, progress: Progress) {
  const [past, setPast] = useState<readonly Appearance[]>([start]), [trying, setTrying] = useState<{ key: AppearanceKey; id: string } | null>(null), [notice, setNotice] = useState<string | null>(null);
  // Another element can close what the last one opened, also further back
  const chosen = useMemo(() => settle(past.at(-1)!, progress), [past, progress.elements.join()]);
  const wear = (next: Appearance, words: string | null = null) => { setPast((p) => [...p.slice(-60), next]); setTrying(null); setNotice(words); };
  return {
    chosen, trying, notice,
    shown: trying ? settle({ ...chosen, [trying.key]: trying.id }, EVERYTHING, trying.key) : chosen,
    choose(key: AppearanceKey, id: string) {
      if (!unlocked(key, id, progress)) { setTrying({ key, id }); setNotice(null); return; }
      const next = settle({ ...chosen, [key]: id }, progress, key), off = APPEARANCE_KEYS.filter((k) => k !== key && next[k] !== chosen[k]);
      wear(next, off.length ? `These do not go together, so you took this off: ${namesOf(chosen, off).join(", ")}` : null);
    },
    wear,
    takeOff: () => { setTrying(null); },
    undo: past.length > 1 || trying ? () => { setNotice(null); if (trying) setTrying(null); else setPast((p) => p.slice(0, -1)); } : null,
  };
}
type Wardrobe = ReturnType<typeof useWardrobe>;

/** The same value a moment later, once it has stopped changing. */
function useLate<T>(value: T): T {
  const [late, setLate] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setLate(value), 180); return () => clearTimeout(timer); }, [value]);
  return late;
}

/** Every press lets this voice be heard, also the one that is already chosen. */
function Voices({ chosen, choose }: { chosen: Appearance["voice"]; choose: (id: Appearance["voice"]) => void }) {
  return (
    <fieldset className="options">
      <legend>Voice</legend>
      <div className="words">
        {APPEARANCE.voice.map((id) => <label key={id} className="option voice"><input type="radio" name="voice" checked={chosen === id} onChange={() => choose(id)} onClick={() => { sound.press(); sound.introduce(id); }} /><Sign id="voice" /><span>{pieceOf("voice", id)!.name}</span></label>)}
      </div>
      {!sound.voices && <p className="hint">Voices are switched off in the settings.</p>}
    </fieldset>
  );
}

/** Every place in one part of the wardrobe, each piece drawn on the player's own ninja. */
function Rack({ group, wardrobe: { chosen, shown, choose }, progress, lookOf }: { group: Group; wardrobe: Wardrobe; progress: Progress; lookOf: (a: Appearance) => PersonLook }) {
  // The mirror answers at once. The small pictures follow, so that nobody waits for forty drawings to see one
  const look = lookOf(useLate(chosen)), own = lookOf({ ...chosen, weapon: "own" }).tool;
  return placesIn(group).map((key) => {
    if (key === "voice") return <Voices key={key} chosen={shown.voice} choose={(id) => choose(key, id)} />;
    const { name, colour } = partOf(key), open = APPEARANCE[key].filter((id) => unlocked(key, id, progress)).length, all = APPEARANCE[key].length;
    return (
      <fieldset key={key} className="options">
        <legend>{name}{open < all && <small> {open} of {all} earned</small>}</legend>
        <div className={colour ? "swatches" : `thumbs${key === "aura" ? " tall" : all > 6 ? " many" : ""}`}>
          {APPEARANCE[key].map((id) => {
            const piece = pieceOf(key, id)!, locked = !unlocked(key, id, progress);
            return (
              <label key={id} className={`option${locked ? " locked" : ""}`} title={piece.name}>
                <input type="radio" name={key} checked={shown[key] === id} onChange={() => choose(key, id)} />
                {colour ? <><i style={{ background: COLOURS[key]![id] ?? `linear-gradient(90deg, ${CLOTH[shown.cloth]} 50%, var(--well) 50%)` }} /><span className="sr-only">{piece.name}</span></>
                  : <><img className="face" src={pictureOf(look, key, id as never, id === "own" ? own : (id as PersonLook["tool"]))} alt="" draggable={false} loading="lazy" decoding="async" /><span>{piece.name}</span></>}
                {locked && <small className="need"><Sign id="lock" />{shortly(piece.unlock!)}<span className="sr-only">. Locked. {howToEarn(piece.unlock!)}</span></small>}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  });
}

interface Ready { kind: Archetype; look: Appearance; later: readonly { key: AppearanceKey; id: string }[]; picture: PersonLook; worn: boolean }
/** Eight ready-made ninjas with the player's own face. Each is only a start: what is not earned yet is left out, and said. */
function ReadyMade({ name, all, onPick }: { name: string; all: readonly Ready[]; onPick: (choice: Ready) => void }) {
  const on = all.find((r) => r.worn);
  return (
    <fieldset className="options ready">
      <legend>{name}</legend>
      <div className="thumbs tall">
        {all.map((r) => (
          <label key={r.kind.id} className="option" title={r.kind.line}>
            <input type="radio" name="ready-made" checked={r === on} onChange={() => onPick(r)} />
            <img className="face" src={figureOf({ person: r.picture }).src} alt="" draggable={false} decoding="async" /><span>{r.kind.name}</span>
          </label>
        ))}
      </div>
      <p className="hint">{!on ? "Take one as a start, or none. Everything can be changed afterwards." : [on.kind.line, on.kind.note, on.later.length > 0 && `Still to earn: ${on.later.map(({ key, id }) => { const piece = pieceOf(key, id)!; return `${piece.name} (${shortly(piece.unlock!).toLowerCase()})`; }).join(", ")}.`].filter(Boolean).join(" ")}</p>
    </fieldset>
  );
}

interface CreatorProps {
  title: string;
  steps: readonly Step[];
  step: Step;
  onStep: (step: Step) => void;
  wardrobe: Wardrobe;
  progress: Progress;
  lookOf: (a: Appearance) => PersonLook;
  name: string;
  /** What fills the panel when the step is not a part of the wardrobe. */
  children?: ReactNode;
  /** Shown above the clothes. */
  ready?: ReactNode;
  cancel: string;
  onRandom: () => void;
  onSave: () => void;
  /** Whether saving is what comes next, and not another step. */
  last: boolean;
  busy: boolean;
  error: string | null;
  idle?: boolean;
}
/** The frame of the creator: the mirror, the racks, and what can be done with the whole. */
function Creator({ title, steps, step, onStep, wardrobe, progress, lookOf, name, children, ready, cancel, onRandom, onSave, last, busy, error, idle = false }: CreatorProps) {
  const { shown, trying, notice, wear, takeOff, undo } = wardrobe, at = steps.indexOf(step), tabs = useRef<HTMLOListElement>(null), form = useRef<HTMLFormElement>(null);
  const piece = trying && pieceOf(trying.key, trying.id)!;
  useEffect(() => { document.title = `${title} · Shadowtoll`; form.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { tabs.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [step]);
  const turn = (by: number) => { onStep(steps[at + by]!); };
  const worn = namesOf(shown, APPEARANCE_KEYS.filter((k) => ["clothes", "headwear", "extras", "weapon", "aura"].includes(partOf(k).group) && !partOf(k).colour && shown[k] !== "none" && shown[k] !== "own"));
  return (
    <main className="create">
      <Scene name="academy" /><Leaves />
      <form ref={form} tabIndex={-1} onSubmit={(e) => { e.preventDefault(); if (last) onSave(); else turn(1); }}>
        <Mirror look={lookOf(shown)} near={ON_THE_HEAD.includes(step)} name={name} note={worn.join(" · ")} />
        <section className="panel rack">
          <header>
            <h1>{title}</h1>
            <ol className="steps" ref={tabs}>{steps.map((s) => <li key={s}><button type="button" aria-current={s === step ? "step" : undefined} title={STEPS[s].name} onClick={() => onStep(s)}><Sign id={STEPS[s].sign} /><span>{STEPS[s].name}</span></button></li>)}</ol>
          </header>
          <Scroll className={`on-${step}`} key={step}>{step === "path" || step === "name" ? children : <>{step === "clothes" && ready}<Rack group={step} wardrobe={wardrobe} progress={progress} lookOf={lookOf} /></>}</Scroll>
          <Failure>{error}</Failure>
          <div role="status">{piece ? <p className="trying"><Sign id="lock" /><span>Only trying on: <b>{piece.name}</b>. {howToEarn(piece.unlock!)} to earn it.</span><button type="button" className="button small" onClick={takeOff}>Take off</button></p> : notice && <p className="trying"><span>{notice}</span></p>}</div>
        </section>
        <footer className="tray">
          <a className="button" href={cancel}>Cancel</a>
          <button type="button" className="button" title="Randomize" onClick={onRandom}><Sign id="dice" /><span>Randomize</span></button>
          <button type="button" className="button" title="Reset" onClick={() => wear(DEFAULT_APPEARANCE)}><Sign id="reset" /><span>Reset</span></button>
          <button type="button" className="button" title="Undo" disabled={!undo} onClick={() => undo?.()}><Sign id="undo" /><span>Undo</span></button>
          {at === 0 && steps.includes("name") ? <button type="button" className="button" onClick={() => onStep("name")}>Skip to name</button> : <button type="button" className="button" disabled={at === 0} onClick={() => turn(-1)}>Previous</button>}
          {!last || steps.includes("path") || at === steps.length - 1 ? null : <button type="button" className="button" onClick={() => turn(1)}>Next</button>}
          <button className="button gold" disabled={busy || (last && idle)}>{busy ? "Saving…" : last ? "Save character" : `Next: ${STEPS[steps[at + 1]!].name}`}</button>
        </footer>
      </form>
    </main>
  );
}

// ───────────── A new ninja ─────────────

const NEW: readonly Step[] = ["path", ...RACKS, "name"];
export function Create({ me, onDone }: { me: Me; onDone: (me: Me) => void }) {
  const [step, setStep] = useState<Step>("path");
  const [discipline, setDiscipline] = useState<Discipline>("edge"), [element, setElement] = useState<Element>("ember");
  const [name, setName] = useState(""), [touched, setTouched] = useState(false), [taken, setTaken] = useState<string | null>(null);
  const progress: Progress = { level: 1, elements: [element], done: () => false, owned: me.cosmetics }, wardrobe = useWardrobe(DEFAULT_APPEARANCE, progress), { busy, error, run } = useTask();
  const checked = CharacterName.safeParse(name.trim()), wrong = taken === name.trim() ? "Another ninja already has that name" : checked.success ? null : checked.error.issues[0]!.message;
  const complain = (touched || taken === name.trim()) && wrong;

  const save = () => {
    setTouched(true);
    if (wrong) return;
    void run(async () => {
      try { onDone(await api.create({ name: name.trim(), discipline, element, appearance: wardrobe.chosen })); sound.play("levelUp"); sound.call(wardrobe.chosen.voice, "won"); } catch (e) {
        if (e instanceof RequestFailed && e.body?.error === "name_taken") return setTaken(name.trim());
        throw e;
      }
    });
  };

  const readyMade = ARCHETYPES.map((kind): Ready => {
    const d = kind.discipline ?? discipline, e = kind.element ?? element, { look, later } = dressAs(kind, { ...wardrobe.chosen, frame: kind.frame }, { ...progress, elements: [e] });
    return { kind, look, later, picture: playerLook(look, d, [e]), worn: d === discipline && e === element && APPEARANCE_KEYS.every((k) => look[k] === wardrobe.chosen[k]) };
  });

  return (
    <Creator title="Create your ninja" steps={NEW} step={step} onStep={setStep} wardrobe={wardrobe} progress={progress} lookOf={(a) => playerLook(a, discipline, [element])} name={name.trim() || "Your ninja"} cancel="#/"
      onRandom={() => { wardrobe.wear(randomAppearance(progress, (n) => Math.floor(Math.random() * n))); sound.play("seal", element); }} onSave={save} last={step === "name"} busy={busy} error={error}>
      {step === "path" ? <>
        <ReadyMade name="Ready-made ninjas" all={readyMade} onPick={({ kind, look }) => { const e = kind.element ?? element; if (kind.discipline) setDiscipline(kind.discipline); setElement(e); wardrobe.wear(look); sound.play("ring", e); }} />
        <fieldset className="options">
          <legend>Discipline</legend>
          <div className="cards">
            {DISCIPLINES.map((d) => (
              <label key={d} className="option card" style={tint(element)}>
                <input type="radio" name="discipline" checked={discipline === d} onChange={() => setDiscipline(d)} />
                <JutsuSign id={jutsuPath(d, [element]).find((j) => isArt(j.action.id))!.action.id} /><b>{DISCIPLINE_INFO[d].name}</b><span>{DISCIPLINE_INFO[d].line}</span>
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
                <input type="radio" name="element" checked={element === e} onChange={() => { setElement(e); sound.play("ring", e); }} /><ElementMark element={e} label />
              </label>
            ))}
          </div>
          <p className="hint">{ELEMENT_NAMES[element]} is strong against {ELEMENT_NAMES[beats(element)]} and weak against {ELEMENT_NAMES[beatenBy(element)]}. You choose a second element at level {SECOND_ELEMENT_LEVEL}.</p>
        </fieldset>
        <FirstJutsu discipline={discipline} element={element} />
      </> : <>
        <label className="field">Name
          <input value={name} maxLength={16} autoComplete="off" spellCheck={false} aria-invalid={!!complain} aria-describedby="name-help" onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(name !== "")} />
        </label>
        <p id="name-help" className={complain ? "failure" : "hint"}>{complain || "3 to 16 letters and numbers. Other players will see it, and it cannot be changed yet."}</p>
        <p className="tale">You came down the Ash Road on the night the great bell of Kagaribi rang backwards. You remember your village, Hoshigane. Nobody else does.</p>
        <p className="hint">{DISCIPLINE_INFO[discipline].name} and {ELEMENT_NAMES[element]} stay with this ninja for good. Looks can be changed at any time in the Ninja room.</p>
      </>}
    </Creator>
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

// ───────────── New looks for somebody who is already known ─────────────

export function Looks({ game }: { game: Game }) {
  const { me, hero } = game, [step, setStep] = useState<Step>("clothes"), progress = useMemo(() => progressOf(me, hero), [me, hero]);
  const wardrobe = useWardrobe(hero.appearance, progress), { busy, error, run } = useTask();
  const lookOf = (appearance: Appearance) => heroLook(me, { ...hero, appearance });
  const readyMade = ARCHETYPES.map((kind): Ready => { const { look, later } = dressAs(kind, wardrobe.chosen, progress); return { kind, look, later, picture: lookOf(look), worn: DRESS_KEYS.every((k) => look[k] === wardrobe.chosen[k]) }; });
  const save = () => void run(async () => { await game.act(() => api.looks({ appearance: wardrobe.chosen })); sound.play("seal", hero.elements[0]!); say("Your new look is saved"); go("ninja"); });
  return (
    <Creator title="Change looks" steps={RACKS} step={step} onStep={setStep} wardrobe={wardrobe} progress={progress} lookOf={lookOf} ready={<ReadyMade name="Ready-made outfits" all={readyMade} onPick={({ look }) => { wardrobe.wear(look); sound.play("seal", hero.elements[0]!); }} />} name={me.name ?? "Your ninja"} cancel="#/ninja"
      onRandom={() => { wardrobe.wear(randomAppearance(progress, (n) => Math.floor(Math.random() * n))); sound.play("seal", hero.elements[0]!); }} onSave={save} last busy={busy} error={error} idle={APPEARANCE_KEYS.every((k) => wardrobe.chosen[k] === hero.appearance[k])} />
  );
}
