import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { APPEARANCE, APPEARANCE_KEYS, ARCHETYPES, DEFAULT_APPEARANCE, DISCIPLINES, DISCIPLINE_INFO, DRESS_KEYS, ELEMENT_NAMES, EVERYTHING, GROUPS, SECOND_ELEMENT_LEVEL, describe, dressAs, howToEarn, isArt, jutsuPath, partOf, pieceOf, placesIn, randomAppearance, settle, unlocked } from "@bell/content";
import type { Appearance, AppearanceKey, Archetype, Discipline, Group, Progress, SeenKey, Unlock } from "@bell/content";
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
import type { Cause, MirrorLife } from "../stage/mirror.ts";
import { ElementMark, beatenBy, beats, tint } from "./bits.tsx";
import { Mirror } from "./Mirror.tsx";
import type { Windows } from "./Mirror.tsx";
import { say } from "./Notices.tsx";
import { Failure, Leaves, Scene, Scroll, heroLook, progressOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

type Step = "path" | Group | "name";
const STEPS: Record<Step, { name: string; /** For a tab as wide as a finger. */ short?: string; sign: SignId }> = {
  path: { name: "Path", sign: "wheel" }, body: { name: GROUPS.body, sign: "figure" }, face: { name: GROUPS.face, sign: "face" }, hair: { name: GROUPS.hair, sign: "hair" }, clothes: { name: GROUPS.clothes, sign: "body" },
  headwear: { name: GROUPS.headwear, short: "Head", sign: "head" }, extras: { name: GROUPS.extras, sign: "scarf" }, weapon: { name: GROUPS.weapon, sign: "weapon" }, aura: { name: GROUPS.aura, sign: "aura" }, name: { name: "Name", sign: "brush" },
};
const RACKS = Object.keys(GROUPS) as Group[], ON_THE_HEAD: readonly Step[] = ["face", "hair", "headwear"];
const COLOURS: Partial<Record<AppearanceKey, Record<string, string>>> = { skin: SKIN, eyes: EYES, hairColor: HAIR, cloth: CLOTH, lowerCloth: CLOTH };
const namesOf = (look: Appearance, keys: readonly AppearanceKey[]) => keys.map((key) => pieceOf(key, look[key])!.name);
const shortly = ({ element, mission, level }: Unlock) => (element ? ELEMENT_NAMES[element] : mission ? "Mission" : `Level ${level}`);

// ───────────── Dressing somebody ─────────────

/** What is chosen, what is only tried on, and the way back. Only what this player may wear is ever chosen. */
function useWardrobe(start: Appearance, progress: Progress) {
  const [past, setPast] = useState<readonly Appearance[]>([start]), [trying, setTrying] = useState<{ key: AppearanceKey; id: string } | null>(null), [notice, setNotice] = useState<string | null>(null), [cause, setCause] = useState<Cause>(null);
  // Another element can close what the last one opened, also further back
  const chosen = useMemo(() => settle(past.at(-1)!, progress), [past, progress.elements.join()]);
  const wear = (next: Appearance, why: Cause = "all", words: string | null = null) => { setPast((p) => [...p.slice(-60), next]); setTrying(null); setNotice(words); setCause(why); };
  return {
    chosen, trying, notice, start,
    /** What the last change was about, for the ninja in the mirror. */
    cause, because: setCause,
    shown: trying ? settle({ ...chosen, [trying.key]: trying.id }, EVERYTHING, trying.key) : chosen,
    choose(key: AppearanceKey, id: string) {
      if (!unlocked(key, id, progress)) { setTrying({ key, id }); setNotice(null); setCause(key); return; }
      const next = settle({ ...chosen, [key]: id }, progress, key), off = APPEARANCE_KEYS.filter((k) => k !== key && next[k] !== chosen[k]);
      wear(next, key, off.length ? `These do not go together, so you took this off: ${namesOf(chosen, off).join(", ")}` : null);
    },
    wear,
    takeOff: () => { setTrying(null); setCause(null); },
    undo: past.length > 1 || trying ? () => { setNotice(null); setCause(null); if (trying) setTrying(null); else setPast((p) => p.slice(0, -1)); } : null,
  };
}
type Wardrobe = ReturnType<typeof useWardrobe>;

/** One piece on the player's own ninja. Drawing it takes a while, so it only happens when something about it is new, and React may stop between two of them. */
const PiecePicture = memo(({ look, place, id, tool }: { look: PersonLook; place: SeenKey; id: string; tool: PersonLook["tool"] }) => <img src={pictureOf(look, place, id as never, tool)} alt="" draggable={false} loading="lazy" decoding="async" />);

/** The same value a moment later, once it has stopped changing. */
function useLate<T>(value: T): T {
  const [late, setLate] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setLate(value), 420); return () => clearTimeout(timer); }, [value]);
  return late;
}

/** Every press lets this voice be heard, also the one that is already chosen. */
function Voices({ chosen, choose }: { chosen: Appearance["voice"]; choose: (id: Appearance["voice"]) => void }) {
  return (
    <fieldset className="options" data-place="voice">
      <legend>Voice</legend>
      <div className="words">
        {APPEARANCE.voice.map((id) => <label key={id} className="option voice"><input type="radio" name="voice" checked={chosen === id} onChange={() => choose(id)} onClick={() => { sound.press(); sound.introduce(id); }} /><Sign id="voice" /><span>{pieceOf("voice", id)!.name}</span></label>)}
      </div>
      {!sound.voices && <p className="hint">Voices are switched off in the settings.</p>}
    </fieldset>
  );
}

/** Every place in one part of the wardrobe, each piece drawn on the player's own ninja. */
function Rack({ group, wardrobe: { chosen, shown, choose }, progress, lookOf, windows }: { group: Group; wardrobe: Wardrobe; progress: Progress; lookOf: (a: Appearance) => PersonLook; windows: Windows }) {
  // The mirror answers at once. The small pictures follow, so that nobody waits for forty drawings to see one
  const late = useLate(chosen), now = lookOf(late), look = useDeferredValue(useMemo(() => now, [JSON.stringify(now)])), own = lookOf({ ...chosen, weapon: "own" }).tool;
  return placesIn(group).map((key) => {
    if (key === "voice") return <Voices key={key} chosen={shown.voice} choose={(id) => choose(key, id)} />;
    const { name, colour } = partOf(key), open = APPEARANCE[key].filter((id) => unlocked(key, id, progress)).length, all = APPEARANCE[key].length;
    return (
      <fieldset key={key} className="options" data-place={key}>
        <legend>{name}{open < all && <small> {open} of {all} earned</small>}</legend>
        <div className={colour ? "swatches" : `thumbs${key === "aura" ? " tall" : all > 6 ? " many" : ""}`}>
          {APPEARANCE[key].map((id) => {
            const piece = pieceOf(key, id)!, locked = !unlocked(key, id, progress);
            return (
              <label key={id} className={`option${locked ? " locked" : ""}`} title={piece.name}>
                <input type="radio" name={key} checked={shown[key] === id} onChange={() => choose(key, id)} />
                {colour ? <><i style={{ background: COLOURS[key]![id] ?? `linear-gradient(90deg, ${CLOTH[shown.cloth]} 50%, var(--well) 50%)` }} /><span className="sr-only">{piece.name}</span></>
                  : <>
                    <span className="face window">
                      <PiecePicture look={look} place={key as SeenKey} id={id} tool={id === "own" ? own : key === "weapon" ? (id as PersonLook["tool"]) : look.tool} />
                      {/* Auras are alive here too: the stage draws the ninja of the mirror into each of these */}
                      {key === "aura" && <canvas ref={(c) => { if (c) windows.set(id, c); else windows.delete(id); }} />}
                    </span>
                    <span>{piece.name}</span><i className="worn-mark"><Sign id="done" /></i>
                  </>}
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
    <fieldset className="options ready" data-place="ready">
      <legend>{name}</legend>
      <div className="thumbs tall">
        {all.map((r) => (
          <label key={r.kind.id} className="option" title={r.kind.line}>
            <input type="radio" name="ready-made" checked={r === on} onChange={() => onPick(r)} />
            <img className="face" src={figureOf({ person: r.picture }).src} alt="" draggable={false} decoding="async" /><span>{r.kind.name}</span><i className="worn-mark"><Sign id="done" /></i>
          </label>
        ))}
      </div>
      <p className="hint">{!on ? "Take one as a start, or none. Everything can be changed afterwards." : [on.kind.line, on.kind.note, on.later.length > 0 && `Still to earn: ${on.later.map(({ key, id }) => { const piece = pieceOf(key, id)!; return `${piece.name} (${shortly(piece.unlock!).toLowerCase()})`; }).join(", ")}.`].filter(Boolean).join(" ")}</p>
    </fieldset>
  );
}

type Spot = readonly [id: string, name: string];
/** The parts of a long page, as a row of words that lead to them. The one that is being read is lit. */
function Jumps({ spots }: { spots: readonly Spot[] }) {
  const row = useRef<HTMLElement>(null), [here, setHere] = useState(spots[0]![0]), [needed, setNeeded] = useState(true);
  const boxOf = () => row.current!.parentElement!.querySelector<HTMLElement>(".scroll")!, placeOf = (id: string) => boxOf().querySelector<HTMLElement>(`[data-place="${id}"]`);
  useEffect(() => {
    const box = boxOf(), look = () => {
      const top = box.getBoundingClientRect().top + 24, low = box.scrollTop + box.clientHeight > box.scrollHeight - 4, seen = spots.filter(([id]) => (placeOf(id)?.getBoundingClientRect().top ?? Infinity) <= top);
      // The last one may be too short to ever reach the top
      setHere((low && box.scrollTop > 0 ? spots.at(-1)! : seen.at(-1) ?? spots[0]!)[0]);
    };
    box.addEventListener("scroll", look, { passive: true });
    return () => box.removeEventListener("scroll", look);
  }, [spots.join()]);
  // Where everything is in sight already, nobody needs a way to it. The row itself takes room, which counts as well
  useLayoutEffect(() => {
    const box = boxOf(), measure = () => setNeeded(box.scrollHeight > box.clientHeight + (row.current?.offsetHeight ?? 0) + 8), watch = new ResizeObserver(measure);
    for (const e of [box, ...box.children]) watch.observe(e);
    measure();
    return () => watch.disconnect();
  }, [spots.join()]);
  useEffect(() => { const chip = row.current!.querySelector<HTMLElement>("[aria-current]"); if (chip) row.current!.scrollTo({ left: chip.offsetLeft - 40 }); }, [here]);
  const jump = (id: string) => { const place = placeOf(id), box = boxOf(); if (place) box.scrollTo({ top: box.scrollTop + place.getBoundingClientRect().top - box.getBoundingClientRect().top - 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  return <nav ref={row} className={`jumps${needed ? "" : " idle"}`} aria-label="On this page">{spots.map(([id, name]) => <button key={id} type="button" aria-current={id === here || undefined} onClick={() => jump(id)}>{name}</button>)}</nav>;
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
  element: Element;
  /** What fills the panel when the step is not a part of the wardrobe. */
  children?: ReactNode;
  /** The parts of the page in `children`. */
  spots?: readonly Spot[];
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
function Creator({ title, steps, step, onStep, wardrobe, progress, lookOf, name, element, children, spots, ready, cancel, onRandom, onSave, last, busy, error, idle = false }: CreatorProps) {
  const { shown, chosen, start, cause, trying, notice, wear, takeOff, undo } = wardrobe, at = steps.indexOf(step), tabs = useRef<HTMLOListElement>(null), form = useRef<HTMLFormElement>(null);
  const windows = useRef<Windows>(new Map()).current, life = useRef<MirrorLife | null>(null), dressing = step !== "path" && step !== "name";
  const jumps: readonly Spot[] = dressing ? [...(step === "clothes" && ready ? [["ready", "Outfits"] as const] : []), ...placesIn(step).map((key) => [key, partOf(key).name] as const)] : spots ?? [];
  /** Where something is different from what they came in with. */
  const changed = new Set<Step>(APPEARANCE_KEYS.filter((k) => chosen[k] !== start[k]).map((k) => partOf(k).group));
  const piece = trying && pieceOf(trying.key, trying.id)!;
  useEffect(() => { document.title = `${title} · Shadowtoll`; form.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { tabs.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [step]);
  const turn = (by: number) => { onStep(steps[at + by]!); };
  const worn = namesOf(shown, APPEARANCE_KEYS.filter((k) => ["clothes", "headwear", "extras", "weapon", "aura"].includes(partOf(k).group) && !partOf(k).colour && shown[k] !== "none" && shown[k] !== "own"));
  return (
    <main className="create">
      <Scene name="academy" /><Leaves />
      <form ref={form} tabIndex={-1} onSubmit={(e) => { e.preventDefault(); if (last) onSave(); else turn(1); }}>
        <Mirror look={lookOf(shown)} element={element} cause={cause} near={ON_THE_HEAD.includes(step)} name={name} note={worn.join(" · ")} voice={shown.voice} windows={windows} life={life}>
          <a className="button small leave" href={cancel}><Sign id="more" />{title === "Change looks" ? "Back" : "Cancel"}</a>
        </Mirror>
        <section className="panel rack">
          <header>
            <h1>{title}</h1>
            <ol className="steps" ref={tabs}>{steps.map((s) => <li key={s}><button type="button" aria-current={s === step ? "step" : undefined} title={STEPS[s].name} onClick={() => onStep(s)}><Sign id={STEPS[s].sign} /><span>{STEPS[s].short ?? STEPS[s].name}</span>{changed.has(s) && <i className="touched"><span className="sr-only">Changed</span></i>}</button></li>)}</ol>
          </header>
          {jumps.length > 1 && <Jumps key={`${step}-jumps`} spots={jumps} />}
          <Scroll className={`on-${step}`} key={step}>{dressing ? <>{step === "clothes" && ready}<Rack group={step} wardrobe={wardrobe} progress={progress} lookOf={lookOf} windows={windows} /></> : children}</Scroll>
          <Failure>{error}</Failure>
          <div role="status">{piece ? <p className="trying"><Sign id="lock" /><span>Only trying on: <b>{piece.name}</b>. {howToEarn(piece.unlock!)} to earn it.</span><button type="button" className="button small" onClick={takeOff}>Take off</button></p> : notice && <p className="trying"><span>{notice}</span></p>}</div>
        </section>
        <footer className="tray">
          <button type="button" className="button extra" title="Randomize" onClick={onRandom}><Sign id="dice" /><span>Randomize</span></button>
          <button type="button" className="button extra" title="Undo" disabled={!undo} onClick={() => undo?.()}><Sign id="undo" /><span>Undo</span></button>
          <button type="button" className="button extra" title="Reset" onClick={() => wear(DEFAULT_APPEARANCE)}><Sign id="reset" /><span>Reset</span></button>
          <span className="gap" />
          {at === 0 && steps.includes("name") ? <button type="button" className="button" onClick={() => onStep("name")}>Skip to name</button> : steps.includes("path") && <button type="button" className="button back" title="Previous" onClick={() => turn(-1)}><Sign id="more" /><span>Previous</span></button>}
          <button className="button gold" disabled={busy || (last && idle)}>{busy ? "Saving…" : last ? "Save character" : <span>Next<span className="whither">: {STEPS[steps[at + 1]!].name}</span></span>}</button>
        </footer>
      </form>
    </main>
  );
}

// ───────────── A new ninja ─────────────

const NEW: readonly Step[] = ["path", ...RACKS, "name"];
export function Create({ me, first = "ember", onDone }: { me: Me; /** The element that was chosen on the first screen. */ first?: Element | undefined; onDone: (me: Me) => void }) {
  const [step, setStep] = useState<Step>("path");
  const [discipline, setDiscipline] = useState<Discipline>("edge"), [element, setElement] = useState<Element>(first);
  const [name, setName] = useState(""), [touched, setTouched] = useState(false), [taken, setTaken] = useState<string | null>(null);
  const progress: Progress = { level: 1, elements: [element], done: () => false, owned: me.cosmetics }, wardrobe = useWardrobe(DEFAULT_APPEARANCE, progress), { busy, error, run } = useTask();
  const checked = CharacterName.safeParse(name.trim()), wrong = taken === name.trim() ? "Another ninja already has that name" : checked.success ? null : checked.error.issues[0]!.message;
  const complain = (touched || taken === name.trim()) && wrong;

  const save = () => {
    setTouched(true);
    if (wrong) return;
    void run(async () => {
      try { onDone(await api.create({ name: name.trim(), discipline, element, appearance: wardrobe.chosen })); sound.play("levelUp"); sound.greet(wardrobe.chosen.voice, "won"); } catch (e) {
        if (e instanceof RequestFailed && e.body?.error === "name_taken") return setTaken(name.trim());
        throw e;
      }
    });
  };

  const readyMade = step !== "path" ? [] : ARCHETYPES.map((kind): Ready => {
    const d = kind.discipline ?? discipline, e = kind.element ?? element, { look, later } = dressAs(kind, { ...wardrobe.chosen, frame: kind.frame }, { ...progress, elements: [e] });
    return { kind, look, later, picture: playerLook(look, d, [e]), worn: d === discipline && e === element && APPEARANCE_KEYS.every((k) => look[k] === wardrobe.chosen[k]) };
  });

  return (
    <Creator title="Create your ninja" steps={NEW} step={step} onStep={setStep} wardrobe={wardrobe} progress={progress} lookOf={(a) => playerLook(a, discipline, [element])} name={name.trim() || "Your ninja"} element={element} cancel="#/"
      spots={step === "path" ? [["ready", "Ready-made"], ["discipline", "Discipline"], ["element", "Element"], ["jutsu", "Jutsu"]] : []}
      onRandom={() => { wardrobe.wear(randomAppearance(progress, (n) => Math.floor(Math.random() * n))); sound.play("seal", element); }} onSave={save} last={step === "name"} busy={busy} error={error}>
      {step === "path" ? <>
        <ReadyMade name="Ready-made ninjas" all={readyMade} onPick={({ kind, look }) => { const e = kind.element ?? element; if (kind.discipline) setDiscipline(kind.discipline); setElement(e); wardrobe.wear(look); sound.play("ring", e); }} />
        <fieldset className="options" data-place="discipline">
          <legend>Discipline</legend>
          <div className="cards">
            {DISCIPLINES.map((d) => (
              <label key={d} className="option card" style={tint(element)}>
                <input type="radio" name="discipline" checked={discipline === d} onChange={() => { wardrobe.because("path"); setDiscipline(d); }} />
                <JutsuSign id={jutsuPath(d, [element]).find((j) => isArt(j.action.id))!.action.id} /><b>{DISCIPLINE_INFO[d].name}</b><span>{DISCIPLINE_INFO[d].line}</span>
              </label>
            ))}
          </div>
          <p className="hint chosen-path">{DISCIPLINE_INFO[discipline].line}</p>
        </fieldset>
        <fieldset className="options" data-place="element">
          <legend>First element</legend>
          <div className="elements">
            {ELEMENTS.map((e) => (
              <label key={e} className={`option ${e}`}>
                <input type="radio" name="element" checked={element === e} onChange={() => { wardrobe.because(null); setElement(e); sound.play("ring", e); }} /><ElementMark element={e} label />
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
        <dl className="stays">
          <div><dt>Discipline</dt><dd style={tint(element)}><JutsuSign id={jutsuPath(discipline, [element]).find((j) => isArt(j.action.id))!.action.id} /><b>{DISCIPLINE_INFO[discipline].name}</b></dd></div>
          <div><dt>First element</dt><dd><ElementMark element={element} label /></dd></div>
          <button type="button" className="button small" onClick={() => setStep("path")}>Change</button>
        </dl>
        <p className="hint">Both stay with this ninja for good. Looks can be changed at any time in the Ninja room.</p>
        <p className="tale">You came down the Ash Road on the night the great bell of Kagaribi rang backwards. You remember your village, Hoshigane. Nobody else does.</p>
      </>}
    </Creator>
  );
}

const FirstJutsu = ({ discipline, element }: { discipline: Discipline; element: Element }) => (
  <section data-place="jutsu"><h2>You start with</h2>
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
  const readyMade = step !== "clothes" ? [] : ARCHETYPES.map((kind): Ready => { const { look, later } = dressAs(kind, wardrobe.chosen, progress); return { kind, look, later, picture: lookOf(look), worn: DRESS_KEYS.every((k) => look[k] === wardrobe.chosen[k]) }; });
  const save = () => void run(async () => { await game.act(() => api.looks({ appearance: wardrobe.chosen })); sound.play("seal", hero.elements[0]!); say("Your new look is saved"); go("ninja"); });
  return (
    <Creator title="Change looks" steps={RACKS} step={step} onStep={setStep} wardrobe={wardrobe} progress={progress} lookOf={lookOf} ready={<ReadyMade name="Ready-made outfits" all={readyMade} onPick={({ look }) => { wardrobe.wear(look); sound.play("seal", hero.elements[0]!); }} />} name={me.name ?? "Your ninja"} element={hero.elements[0]!} cancel="#/ninja"
      onRandom={() => { wardrobe.wear(randomAppearance(progress, (n) => Math.floor(Math.random() * n))); sound.play("seal", hero.elements[0]!); }} onSave={save} last busy={busy} error={error} idle={APPEARANCE_KEYS.every((k) => wardrobe.chosen[k] === hero.appearance[k])} />
  );
}
