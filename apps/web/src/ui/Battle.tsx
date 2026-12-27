import "../battle.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { PLAYER_ID, RESONANCES, describe, encounterById, missionById, placeOf } from "@bell/content";
import type { BattleView } from "@bell/contracts";
import { RULES, actionOf, blow, legalActions, setupOf, stateOf, timeline, whyNot } from "@bell/engine";
import type { ActionDef, BattleEvent, FighterSetup, FighterState, TimelineEntry } from "@bell/engine";
import { RequestFailed, api } from "../api.ts";
import { foeBody } from "../art/cast.ts";
import { sound } from "../audio/sound.ts";
import { disciplineOf, displayNames, numberIn, sentence, showEvent, untouched } from "../playback.ts";
import type { Cast, Stage } from "../stage/stage.ts";
import { Bar, Conditions, ElementMark, tint } from "./bits.tsx";
import { Face, heroLook } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Result } from "./Result.tsx";
import { isFast, setFast as saveFast } from "./Settings.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";
import { StageView } from "./StageView.tsx";

const AHEAD = 8;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "q", "w", "r"];
const pace = (time: number) => (time < 90 ? "Quick" : time > 110 ? "Slow" : "Normal speed");

/** Why an action cannot be used, in the player's words. */
function obstacle(f: FighterState, a: ActionDef): string | null {
  switch (whyNot(f, a)) {
    case "cooldown": { const n = f.cooldowns[a.id] ?? 0; return n === 1 ? "Ready next turn" : `Ready in ${n} turns`; }
    case "chakra": return `Needs ${a.chakra - f.chakra} more chakra`;
    case "gauge": return `Charging: ${f.gauge} of ${RULES.gaugeMax}`;
    case null: return null;
    default: return "Not available";
  }
}

/** One action and everything that followed from it. */
interface LogEntry {
  side: 0 | 1;
  lines: string[];
}

interface Props {
  game: Game;
  start: BattleView;
  opening: BattleEvent[];
  resumed: boolean;
  onLeave: (to: string) => Promise<void>;
}

/** What the fight is called, on the title card and in the log. */
function nameOf(encounter: string): string {
  const [mission = "", stage] = encounter.split("/");
  return missionById(mission)?.stages[Number(stage)]?.name ?? encounterById(encounter)?.name ?? "";
}

export function Battle({ game, start, opening, resumed, onLeave }: Props) {
  const { setup } = start;
  const you = setupOf(setup, PLAYER_ID), enemies = setup.fighters.filter((f) => f.side === 1);
  const names = useMemo(() => displayNames(setup), [setup]);
  const cast = useMemo(() => setup.fighters.map((f): Cast => {
    const discipline = disciplineOf(f);
    return { id: f.id, side: f.side, elements: f.elements, look: f.side === 0 ? { person: heroLook(game.me, game.hero, { discipline: discipline ?? game.hero.discipline, elements: f.elements }) } : foeBody(f.id, discipline) };
  }), [setup]);
  const actions = useMemo(() => {
    const of = (...kinds: ActionDef["kind"][]) => you.actions.filter((a) => kinds.includes(a.kind));
    return [...of("jutsu"), ...of("strike"), ...of("guard"), ...of("ultimate")];
  }, [you]);

  /** The server's word on the fight. `shown` trails behind it while events play. */
  const [battle, setBattle] = useState(start);
  const [shown, setShown] = useState(() => (opening.length ? untouched(setup) : start.state.fighters));
  const [queue, setQueue] = useState<TimelineEntry[]>(() => timeline(setup, start.state, AHEAD));
  const [busy, setBusy] = useState(true);
  const [over, setOver] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [aim, setAim] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(resumed ? "Welcome back. Your fight continues." : null);
  const [spoken, setSpoken] = useState("");
  const [fast, setFast] = useState(isFast);
  const [log, setLog] = useState<LogEntry[]>([]), [reading, setReading] = useState(false);
  const [audible, setAudible] = useState(sound.enabled);
  const stage = useRef<Stage | null>(null), gone = useRef(false), leaving = useRef<HTMLDialogElement>(null), panels = useRef<HTMLDivElement>(null), vitals = useRef<HTMLElement>(null);

  const { state } = battle;
  const alive = enemies.filter((e) => (shown.find((f) => f.id === e.id)?.hp ?? 0) > 0);
  const target = alive.find((e) => e.id === aim)?.id ?? alive[0]?.id ?? null;
  const me = shown.find((f) => f.id === PLAYER_ID)!;
  const warned = shown.find((f) => f.id !== PLAYER_ID && f.announced);
  const choosing = !busy && state.active === PLAYER_ID;
  const selected = actions.find((a) => a.id === (hovered ?? picked)) ?? null;
  const aimedAt = (a: ActionDef) => (a.target === "self" ? PLAYER_ID : target);
  const usable = (a: ActionDef) => choosing && legalActions(setup, state).some((x) => x.action === a.id && x.target === aimedAt(a));
  const forecast = (a: ActionDef) => (choosing && target && a.target === "enemy" && a.power > 0 ? blow(setup, state, PLAYER_ID, a, target) : null);
  const expected = selected && forecast(selected);
  const ahead = choosing && selected && usable(selected) ? timeline(setup, state, AHEAD, { actor: PLAYER_ID, action: selected.id, target: aimedAt(selected)! }) : queue;

  // ───────────── Showing what happened ─────────────

  const show = async (events: readonly BattleEvent[], next: BattleView) => {
    setBusy(true);
    setPicked(null);
    setBattle(next);
    const said: string[] = [];
    for (const e of events) {
      if (gone.current) return;
      setShown((f) => showEvent(f, e));
      if (e.type === "turn") setQueue((q) => { const i = q.findIndex((x, at) => at > 0 && x.fighter === e.fighter); return i > 0 ? q.slice(i) : q; });
      if (e.type === "defeat") setQueue((q) => q.filter((x) => x.fighter !== e.target));
      const line = sentence(setup, names, e);
      if (line) said.push(line);
      if (line && e.type !== "turn") setLog((l) => (e.type === "action" ? [...l, { side: setupOf(setup, e.actor).side, lines: [line] }] : l.length ? [...l.slice(0, -1), { ...l.at(-1)!, lines: [...l.at(-1)!.lines, line] }] : [{ side: 1, lines: [line] }]));
      // A hidden tab has no animation frames to wait for
      if (stage.current && !document.hidden) await stage.current.play(e);
    }
    if (gone.current) return;
    setSpoken(said.join(" "));
    settle(next);
  };

  /** Shows a state directly, with nothing left to animate. */
  const settle = (next: BattleView) => {
    setBattle(next);
    setShown(next.state.fighters);
    setQueue(timeline(setup, next.state, AHEAD));
    stage.current?.sync(next.state.fighters);
    setBusy(false);
    if (next.result) {
      setOver(true);
      if (next.result.winner === 0) sound.won(); else sound.lost();
    }
  };

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; };
  }, []);
  const onReady = async (s: Stage | null) => {
    stage.current = s;
    if (s) {
      s.covered = () => {
        const foes = panels.current?.getBoundingClientRect(), mine = vitals.current?.getBoundingClientRect(), scene = panels.current?.parentElement?.getBoundingClientRect();
        return foes && mine && scene ? { heights: [mine.bottom - scene.top, foes.bottom - scene.top], left: mine.right - scene.left, right: foes.left - scene.left } : null;
      };
      s.layout();
      s.speed = fast ? 1.8 : 1;
      s.onPick = setAim;
      if (resumed) s.sync(start.state.fighters);
      else if (!document.hidden) await s.enter(nameOf(start.encounter));
      if (gone.current) return;
    }
    if (opening.length) void show(opening, start);
    else settle(start);
  };
  // Notices clear by themselves, because on a phone they lie over the scene
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => { stage.current?.setTarget(choosing && enemies.length > 1 ? target : null); }, [target, choosing]);

  // ───────────── Acting ─────────────

  const use = async (a: ActionDef) => {
    const at = aimedAt(a);
    if (!usable(a) || !at) return;
    setBusy(true);
    setNotice(null);
    setQueue(timeline(setup, state, AHEAD, { actor: PLAYER_ID, action: a.id, target: at }));
    try {
      const { battle: next, events } = await api.turn(battle.id, { turn: battle.turn, action: a.id, target: at });
      await show(events, next);
    } catch (e) {
      const body = e instanceof RequestFailed ? e.body : null;
      if (body?.error === "signed_out") return location.reload();
      // Safe to repeat after a lost reply: the server ignores a turn it has already played
      setNotice(body?.battle ? "The fight had already moved on. This is where it stands now." : (e as Error).message);
      settle(body?.battle ?? battle);
    }
  };
  /** The first tap explains an action and the second uses it. A mouse explains by pointing. */
  const press = (a: ActionDef) => {
    if (selected?.id === a.id) return void use(a);
    setPicked(a.id);
    sound.press();
  };
  const giveUp = async () => {
    leaving.current?.close();
    setBusy(true);
    try { settle(await api.forfeit(battle.id)); } catch (e) {
      setNotice((e as Error).message);
      settle((e instanceof RequestFailed ? e.body?.battle : undefined) ?? battle);
    }
  };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    // Nothing may happen unseen while the player is asked to turn the phone
    if (panels.current?.offsetParent === null) return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || over || leaving.current?.open) return;
    const a = actions[KEYS.indexOf(e.key.toLowerCase())];
    if (a) {
      // Focus follows, so that Enter then uses this action and not the one clicked last
      document.getElementById(`action-${a.id}`)?.focus();
      setHovered(null);
      return press(a);
    }
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && alive.length > 1) {
      const step = e.key === "ArrowRight" ? 1 : -1, i = alive.findIndex((x) => x.id === target);
      e.preventDefault();
      setAim(alive[(i + step + alive.length) % alive.length]!.id);
    }
    if (e.key === "Escape") setPicked(null);
  };
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keys.current(e);
    addEventListener("keydown", listen);
    return () => removeEventListener("keydown", listen);
  }, []);

  return (
    <main className="battle" aria-busy={busy}>
      <Timeline entries={ahead} setup={setup.fighters} cast={cast} names={names} preview={ahead !== queue}>
        <button className="tool" aria-pressed={fast} title="Animation speed" onClick={() => { const f = !fast; setFast(f); saveFast(f); if (stage.current) stage.current.speed = f ? 1.8 : 1; }}>
          <span aria-hidden="true">{fast ? "2×" : "1×"}</span><span className="sr-only">Fast animations</span>
        </button>
        <button className="tool" aria-pressed={audible} title="Sound" onClick={() => setAudible(sound.toggle())}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" />{audible ? <path className="line" d="M16 9q2 3 0 6m3-9q4 6 0 12" /> : <path className="line" d="m16 9 6 6m0-6-6 6" />}</svg>
          <span className="sr-only">Sound</span>
        </button>
        <button className="tool" aria-pressed={reading} title="Fight log" onClick={() => setReading(!reading)}><Sign id="log" /><span className="sr-only">Fight log</span></button>
        <button className="tool" title="Give up" disabled={busy} onClick={() => leaving.current?.showModal()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path className="line" d="M6 21V4h11l-2 4 2 4H6" /></svg><span className="sr-only">Give up</span>
        </button>
      </Timeline>

      <StageView cast={cast} setup={setup} place={placeOf(start.encounter)} onReady={onReady}>
        <div className="enemies" ref={panels} data-count={enemies.length}>
          {enemies.map((e) => (
            <Enemy key={e.id} setup={e} look={cast.find((c) => c.id === e.id)!.look} state={shown.find((f) => f.id === e.id)!} name={names[e.id]!} aimed={enemies.length > 1 && e.id === target}
              ghost={expected && e.id === target && selected && usable(selected) ? expected.damage : 0}
              threat={(heavy) => blow(setup, { ...state, fighters: shown }, e.id, heavy, PLAYER_ID).damage} onAim={() => setAim(e.id)} />
          ))}
        </div>
        {notice && <p className="toast" role="status">{notice}</p>}
        {reading && <Log entries={log} onClose={() => setReading(false)} />}
      </StageView>

      <section className="you" ref={vitals} aria-label="You">
        <Face of={cast.find((c) => c.id === PLAYER_ID)!.look} />
        <b className="you-name">{game.me.name}<small>Level {game.hero.level}</small></b>
        <div className="vital"><span>Health</span><b>{me.hp}<small> / {you.stats.hp}</small></b><Bar kind="hp" value={me.hp} max={you.stats.hp} extra={me.shield} label="Your health" /></div>
        <div className="vital"><span>Chakra</span><b>{me.chakra}</b><Bar kind="chakra" value={me.chakra} max={RULES.chakraMax} ghost={selected && choosing ? Math.max(0, Math.min(selected.chakra, me.chakra)) : 0} label="Your chakra" /></div>
        <Conditions fighter={me} />
      </section>

      <section className={`detail${selected || choosing ? "" : " quiet"}`} aria-live="off" style={tint(selected?.element ?? null)}>
        {selected ? (
          <>
            <h2>{selected.element && <ElementMark element={selected.element} />} {selected.name}<small>{selected.chakra > 0 ? `${selected.chakra} chakra, ` : ""}{pace(selected.time).toLowerCase()}</small></h2>
            <p className="rule">{describe(selected)}</p>
            <p className="forecast">
              {!usable(selected) ? choosing ? obstacle(stateOf(state, PLAYER_ID), selected) : "Wait for your turn"
                : expected ? <>
                  About <b>{expected.damage}</b> to {names[target!]}
                  {expected.matchup && (expected.matchup === "strong" ? ", strong element" : ", weak element")}
                  {expected.resonance && <>. Sets off <b>{RESONANCES[expected.resonance].name}</b></>}
                </> : null}
            </p>
          </>
        ) : <p className="idle">{over || !choosing ? log.at(-1)?.lines.at(-1) ?? "" : warned ? `${names[warned.id]} is preparing a heavy attack. Guard against it, or empty the poise bar to stop it.` : game.me.record.won + game.me.record.lost > 0 ? "Your turn. Choose an action." : "Your turn. Choose an action to see what it does, then press it again to use it."}</p>}
      </section>

      <div className="actions" style={{ "--half": Math.ceil(actions.filter((a) => a.kind === "jutsu").length / 2) } as CSSProperties}>
        {actions.map((a, i) => {
          const why = obstacle(me, a), resonance = forecast(a)?.resonance ?? null, on = selected?.id === a.id;
          const wait = me.cooldowns[a.id] ?? 0;
          return (
            <button key={a.id} id={`action-${a.id}`} className={`action ${a.kind}${on ? " on" : ""}${resonance && !why ? " resonant" : ""}`} style={tint(a.element)}
              aria-disabled={!usable(a)} aria-describedby={on ? undefined : `why-${a.id}`}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(a.id); }} onPointerLeave={() => setHovered(null)}
              onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPicked(a.id); }} onClick={() => press(a)}>
              {a.kind === "ultimate" && <i className="charge" style={{ height: `${me.gauge}%` }} />}
              <JutsuSign id={a.id} />
              <span className="name">{a.name}</span>
              <span className="cost">
                {a.element && <ElementMark element={a.element} />}
                {a.kind === "ultimate" ? `${me.gauge}%` : a.chakra > 0 ? a.chakra : `+${-a.chakra}`}
              </span>
              {resonance && !why && <svg className="bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c-4 0-6 3-6 8 0 4-1 5-3 7h18c-2-2-3-3-3-7 0-5-2-8-6-8zm-2 17a2 2 0 0 0 4 0z" /></svg>}
              {wait > 0 && <span className="wait">{wait}</span>}
              <kbd>{KEYS[i]!.toUpperCase()}</kbd>
              <span className="sr-only" id={`why-${a.id}`}>{why ?? (resonance ? `Sets off ${RESONANCES[resonance].name}` : "")}</span>
            </button>
          );
        })}
      </div>

      <p className="sr-only" aria-live="polite">{spoken}</p>

      <dialog ref={leaving} aria-labelledby="give-up">
        <h2 id="give-up">Give up this fight?</h2>
        <p>{missionById(battle.encounter.split("/")[0]!) && battle.encounter.includes("/") ? "It counts as a loss, but the mission stays yours." : "It counts as a loss."} If you only need a break, close the page. The fight waits for 24 hours.</p>
        <div className="row"><button className="button" onClick={() => leaving.current?.close()}>Keep fighting</button><button className="button red" onClick={giveUp}>Give up</button></div>
      </dialog>

      {over && battle.result && <Result battle={battle} game={game} onLeave={onLeave} />}
    </main>
  );
}

function Timeline({ entries, setup, cast, names, preview, children }: { entries: TimelineEntry[]; setup: readonly FighterSetup[]; cast: Cast[]; names: Record<string, string>; preview: boolean; children: React.ReactNode }) {
  const seen: Record<string, number> = {};
  const returning = preview ? entries.findIndex((e, i) => i > 0 && e.fighter === PLAYER_ID) : -1;
  return (
    <header className="timeline">
      <ol aria-label="Turn order">
        {entries.map((e, i) => {
          const f = setup.find((x) => x.id === e.fighter)!, n = (seen[e.fighter] = (seen[e.fighter] ?? 0) + 1);
          const name = names[e.fighter]!;
          return (
            <li key={`${e.fighter}-${n}`} className={`token ${f.side === 0 ? "ally" : "foe"}${i === 0 ? " now" : ""}${e.certain ? "" : " unsure"}${i === returning ? " return" : ""}`} style={tint(f.elements[0] ?? null)}
              title={e.certain ? name : `${name}, if everyone acts at normal speed`}>
              <Face of={cast.find((c) => c.id === e.fighter)!.look} />{numberIn(name) && f.side === 1 && <i aria-hidden="true">{numberIn(name)}</i>}<span className="sr-only">{name}{e.certain ? "" : ", likely"}</span>
            </li>
          );
        })}
      </ol>
      <div className="tools">{children}</div>
    </header>
  );
}

function Enemy({ setup, look, state, name, aimed, ghost, threat, onAim }: { setup: FighterSetup; look: Cast["look"]; state: FighterState; name: string; aimed: boolean; ghost: number; threat: (heavy: ActionDef) => number; onAim: () => void }) {
  const heavy = state.announced ? actionOf(setup, state.announced) : null, heat = setup.boss?.heat;
  const fallen = state.hp <= 0;
  const aim = (e: MouseEvent) => { e.stopPropagation(); onAim(); };
  return (
    <button className={`enemy${aimed ? " aimed" : ""}`} aria-pressed={aimed} disabled={fallen} aria-label={`${name}, ${state.hp} health`} onClick={aim}>
      <span className="who"><Face of={look} /><b>{setup.name}{numberIn(name) && ` ${numberIn(name)}`}</b>{setup.elements[0] && <ElementMark element={setup.elements[0]} />}<small>{fallen ? "Fallen" : state.hp}</small></span>
      <Bar kind="hp foe" value={state.hp} max={setup.stats.hp} extra={state.shield} ghost={ghost} label={`${name} health`} />
      {setup.boss && <span className="boss"><span>Poise</span><Bar kind="poise" value={state.poise} max={setup.boss.poise} label="Poise" />{heat && <span className="heat" role="img" aria-label={`Heat ${state.heat} of ${heat.max}`}>Heat{Array.from({ length: heat.max }, (_, i) => <i key={i} className={i < state.heat ? "on" : ""} />)}</span>}</span>}
      {!fallen && <Conditions fighter={state} />}
      {heavy && <span className="threat">Next: <b>{heavy.name}</b>, about {threat(heavy)} damage</span>}
    </button>
  );
}

function Log({ entries, onClose }: { entries: LogEntry[]; onClose: () => void }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [entries]);
  return (
    <aside className="panel log" aria-label="Fight log">
      <header><h2>Fight log</h2><button className="tool" onClick={onClose}><span aria-hidden="true">×</span><span className="sr-only">Close the log</span></button></header>
      <ol className="scroll" tabIndex={0}>
        {entries.map((e, i) => <li key={i} className={e.side === 0 ? "ally" : "foe"}><b>{e.lines[0]}</b> {e.lines.slice(1).join(" ")}</li>)}
        {!entries.length && <li>Nothing has happened since you arrived.</li>}
        <li ref={end} className="end" />
      </ol>
    </aside>
  );
}
