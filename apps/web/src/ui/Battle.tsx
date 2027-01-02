import "../battle.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { ELEMENT_NAMES, PLAYER_ID, RESONANCES, describe, encounterById, formatById, isArt, missionById, placeOf, rankOf } from "@bell/content";
import type { BattleView, FightNews } from "@bell/contracts";
import { RULES, actionOf, blow, comboBonus, coverOf, legalActions, poiseDamage, setupOf, stateOf, timeline, whyNot } from "@bell/engine";
import type { ActionDef, BattleEvent, BattleSetup, FighterSetup, FighterState, TimelineEntry } from "@bell/engine";
import { RequestFailed, api } from "../api.ts";
import { bodyOf, figureOf } from "../art/cast.ts";
import { playerLook } from "../art/person.ts";
import { sound } from "../audio/sound.ts";
import { line, unheard } from "../live.ts";
import { disciplineOf, displayNames, numberIn, sentence, showEvent, untouched } from "../playback.ts";
import type { PersonLook } from "../art/person.ts";
import type { Cast, Place, Stage } from "../stage/stage.ts";
import { Bar, Conditions, ElementMark, GOOD, tint } from "./bits.tsx";
import { Face, Gold, Person, heroLook } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Result } from "./Result.tsx";
import { useAudible } from "./Settings.tsx";
import { Gauge } from "./Shell.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";
import { StageView } from "./StageView.tsx";
import { PARTING, Versus } from "./Versus.tsx";

/** How many turns ahead the bar looks. In a big team it has to reach past everybody. */
const aheadOf = (setup: BattleSetup) => Math.max(8, setup.fighters.length + 4);
/** The more people take a turn before you do, the faster they move. */
const paceOf = (setup: BattleSetup) => 1 + Math.max(0, setup.fighters.length - 4) * 0.14;
/** The key of an action depends on its place on the screen, so it stays the same when more jutsu are learned. */
const ART_KEYS = "1234", GIFT_KEYS = "5678", KIND_KEYS: Partial<Record<ActionDef["kind"], string>> = { strike: "q", guard: "w", charge: "e", ultimate: "r" };
/** What everybody can always do. Fights that began before Dodge and Charge existed still have Guard. */
const BASIC: readonly ActionDef["kind"][] = ["strike", "guard", "charge"];
const pace = (time: number) => (time < 90 ? " Quick." : time > 110 ? " Slow." : "");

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

/** What is written on the banner across the top while a jutsu is used. */
interface Call { n: number; side: 0 | 1; lead: string; name: string; element: ActionDef["element"] }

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
  const format = formatById(encounter);
  return missionById(mission)?.stages[Number(stage)]?.name ?? encounterById(encounter)?.name ?? (format ? `${format.name} ${format.id}` : "");
}

export function Battle({ game, start, opening, resumed, onLeave }: Props) {
  const { setup } = start;
  // A server from before there were teams does not say which fighter is yours
  const seat = start.seat ?? PLAYER_ID, you = setupOf(setup, seat), enemies = setup.fighters.filter((f) => f.side !== you.side);
  const team = setup.fighters.length - enemies.length > 1, reach = aheadOf(setup);
  /** In practice by the rules of the arena everybody else is played by the AI, and nobody should take them for people. */
  const arena = formatById(start.encounter) !== undefined;
  /** Against a person: who they are, and the one who waits for your turn. */
  const people = start.rivals?.people ?? null, rival = people && enemies[0]!.name;
  /** Your side is always shown on the left, whichever it is for the server. */
  const sideOf = (id: string): 0 | 1 => (setupOf(setup, id).side === you.side ? 0 : 1);
  const names = useMemo(() => displayNames(setup, seat), [setup]);
  const cast = useMemo(() => setup.fighters.map((f): Cast => {
    const discipline = disciplineOf(f);
    return { id: f.id, side: sideOf(f.id), row: f.row, mine: f.id === seat, elements: f.elements, look: f.id === seat ? { person: heroLook(game.me, game.hero, { discipline: discipline ?? game.hero.discipline, elements: f.elements }) } : people ? { person: playerLook(people[f.id]!.appearance, discipline!, f.elements, people[f.id]!.tier) } : bodyOf(f, discipline) };
  }), [setup]);
  const actions = useMemo(() => {
    const of = (...kinds: ActionDef["kind"][]) => you.actions.filter((a) => kinds.includes(a.kind));
    return [...of("jutsu"), ...of(...BASIC), ...of("ultimate")];
  }, [you]);

  /** The server's word on the fight. `shown` trails behind it while events play. */
  const [battle, setNow] = useState(start), latest = useRef(start);
  const setBattle = (next: BattleView) => { latest.current = next; setNow(next); setDue(dueOf(next)); };
  /** When the time for this turn is up, on the clock of this page. */
  const [due, setDue] = useState(() => dueOf(start));
  /** Something is being shown or asked for, so news have to wait. */
  const working = useRef(true);
  const [shown, setShown] = useState(() => (opening.length ? untouched(setup) : start.state.fighters));
  const [queue, setQueue] = useState<TimelineEntry[]>(() => {
    // Whoever acts before the player's first choice is still on the way when the fight opens
    const line = timeline(setup, start.state, reach), order = opening.flatMap((e) => (e.type === "turn" ? [e.fighter] : [])), now = line[0]?.at ?? 0;
    return [...order.slice(0, -1).map((fighter, i) => ({ fighter, at: now - (order.length - 1 - i) * 45, certain: true })), ...line];
  });
  /** How often everybody has reached the end of the bar, and whether they are running now. */
  const [laps, setLaps] = useState<Record<string, number>>({}), [racing, setRacing] = useState(false);
  const [busy, setBusy] = useState(true);
  const [over, setOver] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [aim, setAim] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(resumed ? "Welcome back. Your fight continues." : null);
  const [spoken, setSpoken] = useState("");
  const [log, setLog] = useState<LogEntry[]>([]), [reading, setReading] = useState(false);
  const audible = useAudible();
  const [places, setPlaces] = useState<Record<string, Place>>({}), [called, setCalled] = useState<Call | null>(null);
  /** The fighters are presented first, while the stage gets ready behind the picture. */
  // Who returns to a fight sees the field at once, and the fighters as soon as they are drawn
  const [presenting, setPresenting] = useState(!resumed), [returning, setReturning] = useState(resumed), presented = useRef<() => void>(() => {});
  /** The picture is opening, and the field can already be seen through it. */
  const [parting, setParting] = useState(false);
  const stage = useRef<Stage | null>(null), gone = useRef(false), skipped = useRef(false), leaving = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLElement>(null), vitals = useRef<HTMLElement>(null), corner = useRef<HTMLDivElement>(null);

  const { state } = battle;
  const alive = enemies.filter((e) => (shown.find((f) => f.id === e.id)?.hp ?? 0) > 0);
  /** Percent less damage that somebody takes because others stand in front of them. */
  const cover = (id: string) => coverOf(setup, { ...state, fighters: shown }, id);
  // Without a choice you aim at somebody who has nobody in front of them
  const target = (alive.find((e) => e.id === aim) ?? alive.find((e) => !cover(e.id)) ?? alive[0])?.id ?? null;
  const me = shown.find((f) => f.id === seat)!;
  const warned = shown.find((f) => f.id !== seat && f.announced);
  /** Your team fights on without you. */
  const watching = team && busy && !over && me.hp <= 0 && battle.result !== null;
  const choosing = !busy && !over && state.active === seat;
  const selected = actions.find((a) => a.id === (hovered ?? picked)) ?? null;
  const aimedAt = (a: ActionDef) => (a.target === "self" ? seat : target);
  const usable = (a: ActionDef) => choosing && legalActions(setup, state).some((x) => x.action === a.id && x.target === aimedAt(a));
  const forecast = (a: ActionDef) => (choosing && target && a.target === "enemy" && a.power > 0 ? blow(setup, state, seat, a, target) : null);
  const expected = selected && forecast(selected);
  const pressure = (a: ActionDef) => (choosing && target && a.target === "enemy" ? poiseDamage(setup, state, a, target) : 0);
  const breaks = (a: ActionDef) => pressure(a) > 0 && pressure(a) >= stateOf(state, target!).poise;
  /** Using one of the last attacks again would end the combo. */
  const repeats = (a: ActionDef) => choosing && me.combo > 1 && a.power > 0 && me.trail.includes(a.id);
  const ahead = choosing && selected && usable(selected) ? timeline(setup, state, reach, { actor: seat, action: selected.id, target: aimedAt(selected)! }) : queue;

  // ───────────── Showing what happened ─────────────

  const show = async (events: readonly BattleEvent[], next: BattleView) => {
    const before = latest.current;
    working.current = true;
    setBusy(true);
    setPicked(null);
    setBattle(next);
    const said: string[] = [];
    // Nobody has acted yet when a fight opens
    let acting = events === opening ? null : before.state.active;
    const last = events.findLast((e) => e.type === "turn");
    for (const [i, e] of events.entries()) {
      if (gone.current) return;
      setShown((f) => showEvent(f, e));
      if (e.type === "turn") {
        if (acting) {
          const done = acting;
          setLaps((l) => ({ ...l, [done]: (l[done] ?? 0) + 1 }));
          // The last turn leads to the state that the server sent, so from there the places are exact
          setQueue((q) => { if (e === last) return timeline(setup, next.state, reach); const i = q.findIndex((x, at) => at > 0 && x.fighter === e.fighter); return i > 0 ? q.slice(i) : q; });
        }
        acting = e.fighter;
        setRacing(true);
      }
      if (e.type === "defeat") setQueue((q) => q.filter((x) => x.fighter !== e.target));
      if (e.type === "action") {
        const a = actionOf(setupOf(setup, e.actor), e.action);
        // The next turn brings the exact number. Until then the bar already shows what this costs or gives
        setShown((f) => f.map((x) => (x.id === e.actor ? { ...x, chakra: Math.max(0, Math.min(RULES.chakraMax, x.chakra - a.chakra)) } : x)));
        if (!BASIC.includes(a.kind)) setCalled((c) => ({ n: (c?.n ?? 0) + 1, side: sideOf(e.actor), lead: a.element ? `${ELEMENT_NAMES[a.element]} jutsu: ` : "", name: a.name, element: a.element }));
      }
      if (e.type === "rally") setCalled((c) => ({ n: (c?.n ?? 0) + 1, side: sideOf(e.target), lead: `${names[e.target]!}: `, name: e.name, element: null }));
      const line = sentence(setup, names, e, seat);
      if (line) said.push(line);
      if (line && e.type !== "turn") setLog((l) => (e.type === "action" ? [...l, { side: sideOf(e.actor), lines: [line] }] : l.length ? [...l.slice(0, -1), { ...l.at(-1)!, lines: [...l.at(-1)!.lines, line] }] : [{ side: 1, lines: [line] }]));
      // A hidden tab has no animation frames to wait for
      if (stage.current && !document.hidden && !skipped.current) await stage.current.play(e, events.slice(i + 1));
      setRacing(false);
    }
    if (gone.current) return;
    setSpoken(said.join(" "));
    settle(next, before);
  };

  /** Shows a state directly, with nothing left to animate. */
  const settle = (next: BattleView, before = latest.current) => {
    setBattle(next);
    setShown(next.state.fighters);
    setQueue(timeline(setup, next.state, reach));
    stage.current?.sync(next.state.fighters);
    setBusy(false);
    if (next.result) {
      setOver(true);
      // The fight is over, so the village can already be heard. It goes on when they get there
      sound.setMood("village");
      if (next.result.winner !== "draw") sound.play(next.result.winner === you.side ? "won" : "lost");
    } else if (next.state.active === seat) {
      const full = (b: BattleView) => b.state.fighters.some((f) => f.id === seat && f.gauge >= RULES.gaugeMax);
      sound.play(full(next) && !full(before) ? "charged" : "turn");
    }
    working.current = false;
    void hear();
  };

  // ───────────── News from a fight against a person ─────────────

  /** Shows what has arrived in the meantime, one after the other. Nothing is shown twice, and a gap is not pretended away. */
  const hear = async () => {
    while (!working.current && !gone.current) {
      const news = line.inbox.shift(), now = latest.current;
      if (!news) return;
      const next = news.battle;
      if (next.id !== now.id || now.result || (next.turn <= now.turn && !next.result)) continue;
      if (news.missed) setNotice(late(news));
      if (news.from === now.turn) await show(news.events, next);
      else settle(next);
    }
  };
  /** What happened to somebody whose time was up. */
  const late = ({ missed, events, battle: { result } }: FightNews) => {
    const mine = missed === seat, a = events.find((e) => e.type === "action"), did = a && actionOf(setupOf(setup, missed!), a.action).name;
    if (result?.reason === "left") return mine ? "You missed 3 turns in a row." : `${rival} has left the fight.`;
    return mine ? `Your time was up. You used ${did}.` : `${rival} ran out of time and used ${did}.`;
  };
  useEffect(() => {
    if (!people) return;
    line.wake = () => void hear();
    // News can get lost on the way. Then the fight is asked for, instead of waiting for ever
    const timer = setInterval(() => {
      const end = dueOf(latest.current);
      if (!working.current && !latest.current.result && !document.hidden && (!line.now.connected || (end !== null && lastDue.current !== null && performance.now() > lastDue.current + 5000))) line.refresh().catch(() => {});
    }, 4000);
    return () => { line.wake = () => {}; clearInterval(timer); };
  }, []);
  const lastDue = useRef(due);
  lastDue.current = due;

  useEffect(() => {
    gone.current = false;
    sound.setMood(setup.fighters.some((f) => f.boss) ? "boss" : "battle");
    return () => { gone.current = true; };
  }, []);
  const onReady = async (s: Stage | null) => {
    stage.current = s;
    if (s) {
      s.covered = () => {
        const all = field.current?.getBoundingClientRect(), [mine, other] = [vitals, corner].map((r) => r.current?.getBoundingClientRect());
        // On a wide screen the tools lie at the bottom, and nothing covers that side
        return all && mine && other ? [mine.bottom - all.top, other.top - all.top < all.height / 2 ? other.bottom - all.top : 0] : [0, 0];
      };
      s.onNight = (dark) => { field.current?.toggleAttribute("data-night", dark); };
      s.onLayout = setPlaces;
      s.layout();
      s.speed = paceOf(setup);
      s.onPick = (id) => { setAim(id); sound.play("press"); };
    }
    if (presenting && !document.hidden) await new Promise<void>((done) => { presented.current = done; if (shut.current) done(); });
    setPresenting(false);
    if (gone.current) return;
    if (presenting && !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches) { setParting(true); setTimeout(() => setParting(false), PARTING); }
    setReturning(false);
    if (s) {
      if (resumed) s.sync(start.state.fighters);
      else if (!document.hidden) await s.enter();
      if (gone.current) return;
    }
    if (opening.length) void show(opening, start);
    else settle(start);
  };
  const shut = useRef(false);
  // Notices clear by themselves, because on a phone they lie over the scene
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  // Taken away by a clock and not by its animation, because some players switch animations off
  useEffect(() => {
    if (!called) return;
    const timer = setTimeout(() => setCalled(null), 1900);
    return () => clearTimeout(timer);
  }, [called]);
  useEffect(() => { stage.current?.setTarget(choosing && enemies.length > 1 ? target : null); }, [target, choosing]);

  // ───────────── Acting ─────────────

  const use = async (a: ActionDef) => {
    const at = aimedAt(a);
    if (!usable(a) || !at) return sound.play("deny");
    setBusy(true);
    working.current = true;
    setNotice(null);
    setQueue(timeline(setup, state, reach, { actor: seat, action: a.id, target: at }));
    // The answer takes a moment. Until then they are seen getting ready, and nothing more
    stage.current?.brace(seat);
    try {
      const { battle: next, events } = await api.turn(battle.id, { turn: battle.turn, action: a.id, target: at });
      await show(events, next);
    } catch (e) {
      const body = e instanceof RequestFailed ? e.body : null;
      if (body?.error === "signed_out") return location.reload();
      // Safe to repeat after a lost reply: the server ignores a turn it has already played
      setNotice(body?.battle ? "The fight had already moved on. This is where it stands now." : (e as Error).message);
      // Without an answer nobody knows whether it has arrived. The time goes on in any case
      if (people && unheard(e)) void line.refresh().catch(() => {});
      settle(body?.battle ?? latest.current);
    }
  };
  /** The first tap explains an action and the second uses it. A mouse explains by pointing. */
  const press = (a: ActionDef) => {
    if (selected?.id === a.id) return void use(a);
    setPicked(a.id);
  };
  const giveUp = async () => {
    leaving.current?.close();
    setBusy(true);
    working.current = true;
    try { settle(await api.forfeit(battle.id)); } catch (e) {
      setNotice((e as Error).message);
      settle((e instanceof RequestFailed ? e.body?.battle : undefined) ?? latest.current);
    }
  };

  // The arts of a discipline surround the seal. The gifts of the elements wait on the ground, one element on each side
  const jutsu = actions.filter((a) => a.kind === "jutsu"), arts = jutsu.filter((a) => isArt(a.id)), gifts = jutsu.filter((a) => !isArt(a.id)), ultimate = actions.find((a) => a.kind === "ultimate");
  const keyOf = (a: ActionDef) => KIND_KEYS[a.kind] ?? (arts.includes(a) ? ART_KEYS[arts.indexOf(a)] : GIFT_KEYS[gifts.indexOf(a)]);

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    // Nothing may happen unseen while the player is asked to turn the phone
    if (field.current?.offsetParent === null) return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || over || presenting || leaving.current?.open) return;
    const a = actions.find((x) => keyOf(x) === e.key.toLowerCase());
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

  /** What is worth knowing right now. In the first fights each turn also explains one thing. */
  const advice = (): string => {
    const reeling = alive.find((f) => shown.find((x) => x.id === f.id)!.broken > 0), foe = enemies.find((f) => f.id === target);
    if (warned) return `${names[warned.id]} is preparing ${actionOf(setupOf(setup, warned.id), warned.announced!).name}. Dodge it, or break their poise to stop it.`;
    if (reeling) return `${names[reeling.id]} is off balance and takes ${RULES.poise.broken - 100}% more damage. Strike now!`;
    const lessons = [
      "Your turn. Choose an action to see what it does, then press it again to use it.",
      foe?.poise ? "The golden bar is their poise. Every blow wears it down, and strong elements and great attacks do it faster." : null,
      "Do not repeat yourself: every new attack makes your combo stronger.",
      foe?.poise ? "Break their poise and you get your breath back. Then your blows do far more damage." : null,
      team && enemies.some((f) => f.row === "back") ? `A shield beside a name means cover: ${RULES.cover.percent}% less damage, while others stand in front.` : null,
      "Dodge makes half of all attacks miss, and you strike back each time.",
    ].filter((x) => x !== null);
    return (game.me.record.won + game.me.record.lost < 3 && lessons[me.turns - 1]) || "Your turn. Choose an action.";
  };

  const button = (a: ActionDef) => {
    const why = obstacle(me, a), resonance = forecast(a)?.resonance ?? null, on = selected?.id === a.id, wait = me.cooldowns[a.id] ?? 0, tile = a.kind === "jutsu", art = arts.indexOf(a);
    return (
      <button key={a.id} id={`action-${a.id}`} className={`action ${tile ? "tile" : a.kind === "ultimate" ? "core" : `orb ${a.id}`} ${a.kind}${on ? " on" : ""}${resonance && !why ? " resonant" : ""}`} style={{ ...tint(a.element), ...(art >= 0 && { "--i": art }) } as CSSProperties}
        aria-disabled={!usable(a)} aria-describedby={on ? undefined : `why-${a.id}`}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(a.id); }} onPointerLeave={() => setHovered(null)}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPicked(a.id); }} onClick={() => press(a)}>
        <span className="pane">{a.kind === "ultimate" && <i className="charge" style={{ height: `${me.gauge}%` }} />}<JutsuSign id={a.id} /></span>
        <span className="name">{a.name}</span>
        {(a.kind === "ultimate" || a.chakra !== 0) && <span className="cost">{a.kind === "ultimate" ? `${me.gauge}%` : a.chakra > 0 ? a.chakra : `+${-a.chakra}`}{a.element && <ElementMark element={a.element} />}<span className="sr-only">{a.kind === "ultimate" ? " charged" : " chakra"}</span></span>}
        {resonance && !why && <svg className="bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c-4 0-6 3-6 8 0 4-1 5-3 7h18c-2-2-3-3-3-7 0-5-2-8-6-8zm-2 17a2 2 0 0 0 4 0z" /></svg>}
        {repeats(a) && !why && <svg className="again" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.500-5.400M17 2v5h-5" /></svg>}
        {wait > 0 && <span className="wait">{wait}</span>}
        {picked === a.id && hovered !== a.id && usable(a) && <span className="use" aria-hidden="true">Use</span>}
        <kbd>{keyOf(a)?.toUpperCase()}</kbd>
        <span className="sr-only" id={`why-${a.id}`}>{why ?? [resonance && `Sets off ${RESONANCES[resonance].name}`, breaks(a) && "Breaks their poise", repeats(a) && "Ends your combo"].filter(Boolean).join(". ")}</span>
      </button>
    );
  };
  /** Jutsu that are still to be learned leave their frame empty. */
  const row = (from: number) => <div className="tiles">{[0, 1].map((i) => { const a = gifts[from + i]; return a ? button(a) : <span key={i} className="socket" aria-hidden="true" />; })}</div>;

  return (
    <main className={`battle${team ? " teams" : ""}${people ? " rivals" : ""}`} aria-busy={busy} data-returning={returning || undefined} ref={field}>
      <StageView cast={cast} setup={setup} place={placeOf(start.encounter, setup.fighters)} onReady={onReady}>
        <div className="plates">
          {team ? setup.fighters.map((f) => (
            <Member key={f.id} setup={f} state={shown.find((x) => x.id === f.id)!} name={names[f.id]!} who={f.id === seat ? "you" : sideOf(f.id) === 0 ? "ally" : "foe"} place={places[f.id]} cover={cover(f.id)} aimed={choosing && f.id === target}
              ghost={expected && f.id === target && selected && usable(selected) ? expected.damage : 0} onAim={() => setAim(f.id)} />
          )) : setup.fighters.map((f) => (
            <Plate key={f.id} setup={f} state={shown.find((x) => x.id === f.id)!} name={names[f.id]!} mine={f.id === seat} ai={arena && f.controller === "ai"} level={f.id === seat ? game.hero.level : people?.[f.id]?.level ?? null} place={places[f.id]} nth={enemies.indexOf(f)} of={enemies.length} aimed={enemies.length > 1 && f.id === target}
              ghost={expected && f.id === target && selected && usable(selected) ? expected.damage : 0} pressure={f.id === target && selected && usable(selected) ? pressure(selected) : 0}
              threat={(heavy) => blow(setup, { ...state, fighters: shown }, f.id, heavy, seat).damage} onAim={() => setAim(f.id)} />
          ))}
        </div>
      </StageView>

      <section className="plank hud you" ref={vitals} aria-label="You">
        <span className="round"><Face of={cast.find((c) => c.id === seat)!.look} /><span className="lv"><small>Lv</small>{game.hero.level}</span></span>
        <span className="who-am-i"><b>{game.me.name}</b><small>{rankOf(game.hero.level)}</small></span>
        <Gauge sign="vitality" kind="hp" value={me.hp} max={you.stats.hp} extra={me.shield} label="Your health">{me.hp} / {you.stats.hp}</Gauge>
        <Gauge sign="chakra" kind="chakra" value={me.chakra} max={RULES.chakraMax} ghost={selected && choosing ? Math.max(0, Math.min(selected.chakra, me.chakra)) : 0} label="Your chakra">{me.chakra} / {RULES.chakraMax}</Gauge>
        <Gauge sign="bell" kind="xp" value={me.gauge} max={RULES.gaugeMax} label="Final Toll">{me.gauge} / {RULES.gaugeMax}</Gauge>
      </section>
      <div className="own-state"><Conditions fighter={{ ...me, combo: 0 }} /></div>
      {me.combo > 1 && <p className="combo" key={me.combo} aria-hidden="true"><b>{me.combo}</b><span>Combo<small>+{me.combo * RULES.combo.step}%</small></span></p>}

      <div className="plank purse"><Gold>{game.me.gold}</Gold></div>
      {people && !over && <Clock due={due} whose={state.active === seat ? "Your turn" : rival!} yours={state.active === seat} />}
      <div className="corner" ref={corner}>
        <img className="mark" src="/art/brand/name.webp" alt="" draggable={false} />
        <div className="tools">
          <button className="tool" aria-pressed={reading} title="Fight log" onClick={() => setReading(!reading)}><Sign id="log" /><span className="caption">Log</span></button>
          <button className="tool" aria-pressed={audible} title="Sound" onClick={() => sound.toggle()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" />{audible ? <path className="line" d="M16 9q2 3 0 6m3-9q4 6 0 12" /> : <path className="line" d="m16 9 6 6m0-6-6 6" />}</svg>
            <span className="caption">Sound</span>
          </button>
        </div>
      </div>
      {reading && <Log entries={log} />}
      {called && (
        <p key={called.n} className={`call ${called.side === 0 ? "ally" : "foe"}`} style={tint(called.element)} aria-hidden="true">
          <svg viewBox="0 0 240 40">{[34, 27, 20, 13, 6].map((r) => <circle key={r} cx="60" cy="20" r={r} />)}{[26, 19, 12, 5].map((r) => <circle key={r} cx="190" cy="26" r={r} />)}</svg>
          {called.element && <ElementMark element={called.element} />}<span>{called.lead}<b>{called.name}</b></span>
        </p>
      )}
      {watching && <div className="fallen-you" role="status"><p>You have fallen. Your team fights on.</p><button className="button" onClick={() => { skipped.current = true; stage.current?.hurry(); }}>Skip to the end</button></div>}
      {notice && <p className="toast" role="status">{notice}</p>}

      <section className={`choices${choosing ? "" : " away"}`} aria-label="Your actions">
        <div className="ring" style={tint(ultimate?.element ?? you.elements[0] ?? null)}>
          <svg className="great-seal" viewBox="-100 -100 200 200" aria-hidden="true">
            <circle r="96" /><circle className="line" r="82" /><g>{Array.from({ length: 24 }, (_, i) => <path key={i} transform={`rotate(${i * 15})`} d={i % 3 ? "M0 -72v-12" : "M0 -68l6 -9l-6 -9l-6 9z"} />)}</g>
          </svg>
          {ultimate ? button(ultimate) : <span className="core shut" aria-hidden="true"><Sign id="bell" /></span>}
          {[0, 1, 2, 3].map((i) => arts[i] ? button(arts[i]) : <span key={i} className="socket" style={{ "--i": i } as CSSProperties} aria-hidden="true" />)}
        </div>
        <div className="controls">
          {row(0)}
          <div className="orbs">
            {actions.filter((a) => BASIC.includes(a.kind)).map(button)}
            <button className="action orb run" disabled={busy} onClick={() => leaving.current?.showModal()}><span className="pane"><Sign id="flee" /></span><span className="name">Run</span></button>
          </div>
          {row(2)}
        </div>
      </section>

      <div className="deck">
        <section className={`detail${selected ? " about" : choosing ? "" : " quiet"}`} aria-live="off" style={tint(selected?.element ?? null)}>
          {selected ? (
            <>
              <h2>{selected.element && <ElementMark element={selected.element} />} {selected.name}{selected.chakra > 0 && <small>{selected.chakra} chakra</small>}</h2>
              <p className="rule">{describe(selected)}<span className="pace">{pace(selected.time)}</span></p>
              <p className="forecast">
                {!usable(selected) ? choosing ? obstacle(stateOf(state, seat), selected) : "Wait for your turn"
                  : expected ? <>
                    <em>About </em><b>{expected.damage}</b><span> to {names[target!]}{cover(target!) > 0 && ", in cover"}</span>
                    {expected.matchup && <i>, {expected.matchup}<span> element</span></i>}
                    {breaks(selected) && <span>, <b>breaks poise</b></span>}
                    {expected.resonance && <span>. Sets off <b>{RESONANCES[expected.resonance].name}</b></span>}
                    {repeats(selected) ? <span>. Used lately, so your combo starts over</span> : comboBonus(me, selected) > 0 && <span>. Combo +{comboBonus(me, selected)}%</span>}
                  </> : null}
              </p>
            </>
          ) : <p className="idle">{people && !over && !busy && !choosing ? `${rival} is choosing. ` : ""}{over || !choosing ? log.at(-1)?.lines.at(-1) ?? "" : advice()}</p>}
        </section>
        <ActionBar entries={ahead} seat={seat} team={team} cast={cast} names={names} preview={ahead !== queue} yours={choosing} laps={laps} racing={racing} />
      </div>
      {(presenting || parting) && <Versus title={people ? "Player against player" : nameOf(start.encounter)} arena={arena && !people} people={people} setup={setup} cast={cast} level={game.hero.level} parting={parting} onDone={() => { shut.current = true; presented.current(); }} />}

      <p className="sr-only" aria-live="polite">{spoken}</p>

      <dialog ref={leaving} aria-labelledby="give-up">
        <h2 id="give-up">Run from this fight?</h2>
        <p>{people ? `${rival} wins, and it counts as a loss for you. The clock goes on while you read this.` : <>{missionById(battle.encounter.split("/")[0]!) && battle.encounter.includes("/") ? "It counts as a loss, but the mission stays yours." : "It counts as a loss."} If you only need a break, close the page. The fight waits for 24 hours.</>}</p>
        <div className="row"><button className="button" onClick={() => leaving.current?.close()}>Keep fighting</button><button className="button red" onClick={giveUp}>Run</button></div>
      </dialog>

      {over && battle.result && <Result battle={battle} game={game} onLeave={onLeave} />}
    </main>
  );
}

const dueOf = (b: BattleView): number | null => (b.rivals?.left == null ? null : performance.now() + b.rivals.left);
/** How long whoever is next still has. It runs out on the server, and this only shows it. */
function Clock({ due, whose, yours }: { due: number | null; whose: string; yours: boolean }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => { const timer = setInterval(() => setNow(performance.now()), 200); return () => clearInterval(timer); }, []);
  const left = due === null ? null : Math.max(0, Math.ceil((due - now) / 1000));
  return <span className={`turn-clock${yours ? " yours" : ""}${left !== null && left <= 10 ? " late" : ""}`} role="timer"><Sign id="turn" /><small>{whose}</small><b>{left ?? "–"}</b></span>;
}

/** The time that the whole bar stands for. Whoever has just acted starts again near its beginning. */
const BAR_TIME = 135;

/** Everybody runs along one bar, and whoever reaches the end acts. A chosen action shows where it would put you afterwards. */
function ActionBar({ entries, seat, team, cast, names, preview, yours, laps, racing }: { entries: TimelineEntry[]; seat: string; team: boolean; cast: Cast[]; names: Record<string, string>; preview: boolean; yours: boolean; laps: Record<string, number>; racing: boolean }) {
  const track = useRef<HTMLDivElement>(null), [size, setSize] = useState({ wide: 560, pin: 30 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => { const pin = track.current!.querySelector<HTMLElement>(".token"); if (pin) setSize({ wide: track.current!.clientWidth, pin: pin.offsetWidth }); });
    observer.observe(track.current!);
    return () => observer.disconnect();
  }, []);
  const now = entries[0]?.at ?? 0, back = preview ? entries.findIndex((e, i) => i > 0 && e.fighter === seat) : -1;
  const pins = entries.map((e, i) => ({ ...e, i, again: i === back })).filter((e) => e.again || entries.findIndex((x) => x.fighter === e.fighter) === e.i);
  // Distance stands for time. Pins that would cover each other are pushed apart, and then everything has to fit again
  const room = size.wide - size.pin, steps = pins.reduce<number[]>((all, e, n) => [...all, n ? Math.max(all[n - 1]! + size.pin * 0.86, ((e.at - now) / BAR_TIME) * room) : 0], []), squeeze = Math.min(1, room / Math.max(1, steps.at(-1) ?? 1));
  return (
    <div className={`action-bar${racing ? " racing" : ""}`}>
      <span className="rail-start" aria-hidden="true"><Sign id="bell" /></span>
      <div className="track" ref={track} aria-hidden="true">
        {pins.map((e, n) => {
          const { look, side, mine } = cast.find((c) => c.id === e.fighter)!, number = side === 1 && numberIn(names[e.fighter]!);
          return (
            <span key={e.again ? "again" : `${e.fighter}-${laps[e.fighter] ?? 0}`} className={`token ${side === 0 ? "ally" : "foe"}${team ? " coin" : ""}${mine ? " mine" : ""}${e.i === 0 ? " now" : ""}${e.again ? " again" : ""}`} style={{ translate: `${-Math.round(steps[n]! * squeeze)}px` }}>
              {e.again || team ? <Face of={look} /> : <Runner of={look} />}{number && <i>{number}</i>}
            </span>
          );
        })}
      </div>
      <span className={`finish${yours ? " yours" : ""}`} aria-hidden="true">
        <svg viewBox="0 0 200 90" preserveAspectRatio="none"><path d="M3 47Q22 40 34 28Q30 15 45 19Q64 8 88 14Q104 1 121 12Q150 4 163 18Q184 14 181 29Q199 35 192 47Q200 61 180 64Q176 80 154 73Q133 86 113 76Q92 88 74 76Q50 83 43 68Q24 66 3 47Z" /><path d="M18 20a5 4 0 1 0 .1 0ZM30 78a6 4.500 0 1 0 .1 0ZM188 10a5 4 0 1 0 .1 0ZM171 82a4 3 0 1 0 .1 0Z" /></svg>
        <b>Action!</b>
      </span>
      <ol className="sr-only" aria-label="Turn order">{entries.map((e, i) => <li key={i}>{names[e.fighter]}{e.certain ? "" : ", likely"}</li>)}</ol>
    </div>
  );
}
const Runner = ({ of }: { of: Cast["look"] }) => { const beast = "person" in of ? null : figureOf(of); return beast ? <img className="beast" src={beast.src} alt="" draggable={false} /> : <Person look={(of as { person: PersonLook }).person} className="runs" />; };

/** Name and health under the feet of a fighter. Pressing the sign of a foe aims at it. */
function Plate({ setup, state, name, mine, ai, level, place, nth, of, aimed, ghost, pressure, threat, onAim }: { setup: FighterSetup; state: FighterState; name: string; mine: boolean; ai: boolean; level: number | null; place: Place | undefined; nth: number; of: number; aimed: boolean; ghost: number; pressure: number; threat: (heavy: ActionDef) => number; onAim: () => void }) {
  const heavy = state.announced ? actionOf(setup, state.announced) : null, heat = setup.boss?.heat, fallen = state.hp <= 0;
  const aim = (e: MouseEvent) => { e.stopPropagation(); sound.play("press"); onAim(); };
  // Without graphics nobody stands anywhere, but the signs still need a place
  // The middle one of three stands behind the others, so its sign hangs over its head
  const over = of > 2 && nth === 1 && place, style = place ? { left: place.x, top: over ? place.top : place.y, "--room": `${place.room}px`, "--head": `${place.y - place.top}px`, "--feet": `${place.y}px` } : { left: mine ? "22%" : `${of > 1 ? 58 + nth * 17 : 78}%`, top: "63%", "--room": "16cqw", "--head": "9rem", "--feet": "63cqh" };
  const inside = (
    <>
      {heavy && !fallen && <span className="threat">Next: <b>{heavy.name}</b><span>about {threat(heavy)} damage</span></span>}
      <span className="who"><b>{level !== null && `Lv${level} `}{setup.name}{!mine && numberIn(name) && ` ${numberIn(name)}`}</b>{ai && <i className="ai">AI</i>}</span>
      <Bar kind="hp foe" value={state.hp} max={setup.stats.hp} extra={state.shield} ghost={ghost} label={`${name} health`} />
      {!mine && setup.elements[0] && <span className="gem" style={tint(setup.elements[0])}><ElementMark element={setup.elements[0]} /></span>}
      <small className="left">{fallen ? "Fallen" : state.hp}</small>
      {setup.poise && !fallen && <span className={`stance${pressure > 0 && pressure >= state.poise ? " giving" : ""}`}>{state.broken > 0 ? <b className="reeling">Off balance</b> : <Bar kind="poise" value={state.poise} max={setup.poise} ghost={pressure} label={`${name} poise`} />}{heat && <span className="heat" role="img" aria-label={`Heat ${state.heat} of ${heat.max}`}>Heat{Array.from({ length: heat.max }, (_, i) => <i key={i} className={i < state.heat ? "on" : ""} />)}</span>}</span>}
      {!mine && !fallen && <Conditions fighter={state} />}
    </>
  );
  const kind = `name-sign${setup.boss ? " great" : ""}${of > 2 && !mine ? " crowd" : ""}${over ? " over" : ""}${aimed ? " aimed" : ""}${fallen ? " fallen" : ""}`;
  return mine ? <div className={kind} style={style as CSSProperties} aria-hidden="true">{inside}</div>
    : <button className={kind} style={style as CSSProperties} aria-pressed={aimed} disabled={fallen} aria-label={`${name}${ai ? ", played by AI" : ""}, ${state.hp} health`} onClick={aim}>{inside}</button>;
}

/** One of many on the field: a name, who plays them, their health and what weighs on them. Pressing a foe aims at them. */
function Member({ setup, state, name, who, place, cover, aimed, ghost, onAim }: { setup: FighterSetup; state: FighterState; name: string; who: "you" | "ally" | "foe"; place: Place | undefined; cover: number; aimed: boolean; ghost: number; onAim: () => void }) {
  const fallen = state.hp <= 0, ai = setup.controller === "ai", bad = state.statuses.filter((s) => !GOOD.has(s.id)).length, good = state.statuses.length - bad + (state.shield > 0 ? 1 : 0);
  const pips = [...(state.ring ? ["ringing"] : []), ...Array<string>(bad).fill("bad"), ...Array<string>(good).fill("good")];
  const inside = (
    <>
      <span className="who"><b>{name}</b>{ai && <i className="ai">AI</i>}{cover > 0 && !fallen && <Sign id="resolve" />}</span>
      <Bar kind={`hp ${who}`} value={state.hp} max={setup.stats.hp} extra={state.shield} ghost={ghost} label={`${name} health`} />
      {setup.elements[0] && <span className="gem" style={tint(setup.elements[0])}><ElementMark element={setup.elements[0]} /></span>}
      {!fallen && (aimed ? <Conditions fighter={{ ...state, combo: 0 }} /> : pips.length > 0 && <span className="pips" aria-hidden="true">{pips.map((kind, i) => <i key={i} className={kind} style={kind === "ringing" ? tint(state.ring) : undefined} />)}</span>)}
    </>
  );
  // Without graphics nobody stands anywhere, and the names lie in two lists
  const kind = `name-sign squad ${who}${aimed ? " aimed" : ""}${fallen ? " fallen" : ""}${place ? "" : " listed"}`, style = { "--nth": Number(setup.id.slice(1)) - 1, ...(place && { left: place.x, top: place.y, "--room": `${place.room}px` }) } as CSSProperties;
  const words = `${name}${who === "ally" ? ", on your side" : ""}${ai ? ", played by AI" : ""}, ${fallen ? "fallen" : `${state.hp} health`}${cover > 0 && !fallen ? ", in cover" : ""}`;
  return who === "foe" ? <button className={kind} style={style} aria-pressed={aimed} disabled={fallen} aria-label={words} onClick={(e) => { e.stopPropagation(); sound.play("press"); onAim(); }}>{inside}</button>
    : <div className={kind} style={style} role="group" aria-label={words}>{inside}</div>;
}

function Log({ entries }: { entries: LogEntry[] }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [entries]);
  return (
    <aside className="log" aria-label="Fight log">
      <ol className="scroll" tabIndex={0}>
        {entries.map((e, i) => <li key={i} className={e.side === 0 ? "ally" : "foe"}><b>{e.lines[0]}</b> {e.lines.slice(1).join(" ")}</li>)}
        {!entries.length && <li>Nothing has happened since you arrived.</li>}
        <li ref={end} className="end" />
      </ol>
    </aside>
  );
}
