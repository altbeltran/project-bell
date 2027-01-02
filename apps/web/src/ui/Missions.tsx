import { useEffect, useRef } from "react";
import { CATEGORY_NAMES, MISSIONS, PEOPLE, PLACES, REPLAY_PERCENT, STORY, itemById, lineOf, lockedBy, missionById, payOf, rewardItem } from "@bell/content";
import type { Category, Character, MissionDef } from "@bell/content";
import type { Me } from "@bell/contracts";
import { api } from "../api.ts";
import { VILLAGERS, foeBody } from "../art/cast.ts";
import type { SignId } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { say } from "./Notices.tsx";
import { Face, Failure, Foe, Gold, ItemPicture, PayPicture, Person, Scene, Scroll, Xp, rarityOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

export interface MissionStatus {
  /** "rested" is a daily mission that was done today. "done" can be repeated for less. */
  state: "active" | "locked" | "rested" | "done" | "open";
  why?: string;
}
export function statusOf(me: Me, hero: Character, m: MissionDef): MissionStatus {
  const progress = me.missions[m.id];
  if (me.run?.mission === m.id) return { state: "active" };
  const lock = lockedBy(m, hero.level, (id) => (me.missions[id]?.times ?? 0) > 0);
  if (lock) return { state: "locked", why: "mission" in lock ? `Finish “${missionById(lock.mission)!.name}” first` : `Reach level ${lock.level}` };
  if (m.repeat === "daily" && progress?.today) return { state: "rested", why: "Done for today. It returns tomorrow." };
  return { state: progress && m.repeat === "story" ? "done" : "open" };
}

export const CATEGORY_SIGN: Record<Category, SignId> = { story: "bell", boss: "boss", daily: "daily", hunting: "hunting", escort: "escort", training: "training" };
const SIDE = MISSIONS.filter((m) => !STORY.includes(m));
const WORD: Record<MissionStatus["state"], string> = { active: "Accepted", locked: "Locked", rested: "Done today", done: "Done", open: "Open" };

export function Missions({ game, chosen }: { game: Game; chosen: string | undefined }) {
  const { me, hero } = game;
  const mission = missionById(chosen ?? "") ?? missionById(me.run?.mission ?? "") ?? STORY.find((m) => !me.missions[m.id]) ?? SIDE.find((m) => statusOf(me, hero, m).state === "open") ?? MISSIONS[0]!;
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => { board.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" }); }, []);
  const Row = (m: MissionDef) => {
    const { state } = statusOf(me, hero, m);
    return (
      <li key={m.id}>
        <a className={`mission-row ${state}`} href={`#/missions/${m.id}`} aria-current={m === mission ? "true" : undefined}>
          <span className={`rank ${m.rank}`}><span className="sr-only">Rank </span>{m.rank}</span>
          <img className="glimpse" loading="lazy" src={`/art/scenes/${m.stages[0]!.place}.svg`} alt="" />
          <span className="title"><b>{m.name}</b><small><Sign id={CATEGORY_SIGN[m.category]} />{CATEGORY_NAMES[m.category]}, level {m.level}</small></span>
          {state === "open" ? null : <span className="state">{state === "active" ? "Accepted" : <Sign id={state === "locked" ? "lock" : "done"} />}{state !== "active" && <span className="sr-only">{WORD[state]}</span>}</span>}
        </a>
      </li>
    );
  };
  return (
    <div className="missions-room">
      <aside className="clerk" aria-label={PEOPLE.sae.name}>
        <Person look={VILLAGERS.sae} />
        <p className="panel"><b>{PEOPLE.sae.name}</b> {lineOf("sae", (id) => (me.missions[id]?.times ?? 0) > 0)}</p>
      </aside>
      <div className="panel dark board" ref={board}>
        <Scroll>
          <h2>The Bell That Rang Backwards</h2>
          <ul>{STORY.map(Row)}</ul>
          <h2>Side missions</h2>
          <ul>{SIDE.map(Row)}</ul>
        </Scroll>
      </div>
      <Briefing key={mission.id} game={game} mission={mission} />
    </div>
  );
}

/** What a mission pays, laid out on the table. */
export const Rewards = ({ xp, gold, item }: { xp: number; gold: number; item: string | null }) => (
  <ul className="rewards">
    <li><PayPicture kind="xp" /><Xp>{xp}</Xp></li>
    <li><PayPicture kind="gold" /><Gold>{gold}</Gold></li>
    {item && <li><ItemPicture id={item} /><span><b>{itemById(item)!.name}</b><small className={`rarity ${itemById(item)!.rarity}`}>{rarityOf(item)}</small></span></li>}
  </ul>
);

function Briefing({ game, mission: m }: { game: Game; mission: MissionDef }) {
  const { me, hero } = game, { busy, error, run } = useTask(), leaving = useRef<HTMLDialogElement>(null);
  const { state, why } = statusOf(me, hero, m), done = (me.missions[m.id]?.times ?? 0) > 0, repeated = done && m.repeat === "story";
  const pay = payOf(m, { done, rested: me.rested > 0 }), prize = done ? null : rewardItem(m, hero.discipline);
  const other = me.run && me.run.mission !== m.id ? missionById(me.run.mission) : null, at = state === "active" ? me.run!.stage : 0;
  return (
    <article className="panel briefing" aria-labelledby="mission">
      <Scroll>
        <header className={`poster ${m.category}`}><Scene name={m.stages[at]!.place} />
          <div className="lineup" aria-hidden="true">{m.stages[at]!.foes().map((f) => <Foe key={f.id} of={foeBody(f.id)} />)}</div>
          <p className="ribbon"><Sign id={CATEGORY_SIGN[m.category]} />{CATEGORY_NAMES[m.category]}</p>
          <h2 id="mission">{m.name}</h2>
          <p><span className={`rank ${m.rank}`}><span className="sr-only">Rank </span>{m.rank}</span> <span className={hero.level < m.level ? "warn" : ""}>Level {m.level} recommended</span>
            <span className="difficulty" role="img" aria-label={`Difficulty ${m.difficulty} of 5`}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < m.difficulty ? "on" : ""} />)}</span></p>
        </header>
        <blockquote><Face of={{ person: VILLAGERS[m.from] }} /><p>{m.brief}<cite>{PEOPLE[m.from].name}</cite></p></blockquote>
        <h3>Objective</h3>
        <p>{m.objective}</p>
        <ol className="stages">
          {m.stages.map((s, i) => (
            <li key={s.name} className={state === "active" ? (i < at ? "past" : i === at ? "now" : "") : ""}>
                <span className="foes">{s.foes().map((f) => <Face key={f.id} of={foeBody(f.id)} />)}</span>
              <span><b>{s.name}</b><small>{PLACES[s.place]}: {s.foes().map((f) => f.name).join(", ")}</small></span>
              {state === "active" && i < at && <Sign id="done" />}
            </li>
          ))}
        </ol>
        <h3>Reward</h3>
        <Rewards xp={pay.xp} gold={pay.gold} item={prize} />
        {(repeated || pay.rested) && <p className="hint">{repeated && `A mission you have done before pays ${REPLAY_PERCENT}%. `}{pay.rested && "Double pay is included."}</p>}
      </Scroll>
      <footer>
        {/* On a phone the reward lies below the edge, and it is what one chooses a mission by */}
        {state !== "active" && <p className="pay-short" aria-hidden="true"><Xp>{pay.xp}</Xp><Gold>{pay.gold}</Gold>{prize && <ItemPicture id={prize} />}</p>}
        <Failure>{error}</Failure>
        {state === "active" ? <>
          <button className="button" disabled={busy} onClick={() => leaving.current?.showModal()}>Give up</button>
          <button className="button gold" disabled={busy} onClick={() => run(() => game.fight(api.setOut))}>{busy ? "Setting out…" : `Set out: ${m.stages[at]!.name}`}</button>
        </> : why ? <p className="why"><Sign id={state === "locked" ? "lock" : "done"} /> {why}</p>
          : other ? <p className="why">You are already on a mission. <a href={`#/missions/${other.id}`}>{other.name}</a></p>
          : <button className="button gold" disabled={busy} onClick={() => run(async () => { await game.act(() => api.accept(m.id)); sound.play("accept"); say(`Mission accepted: ${m.name}`); })}>{busy ? "One moment…" : <>Accept<span> mission</span></>}</button>}
      </footer>
      <dialog ref={leaving} aria-labelledby="give-up">
        <h2 id="give-up">Give up “{m.name}”?</h2>
        <p>{at > 0 ? "You lose the stages you have already won, and it pays nothing. " : ""}You can accept it again at any time.</p>
        <div className="row"><button className="button" onClick={() => leaving.current?.close()}>Keep going</button><button className="button red" onClick={() => { leaving.current?.close(); void run(() => game.act(api.abandon)); }}>Give up</button></div>
      </dialog>
    </article>
  );
}
