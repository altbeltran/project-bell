import { useEffect, useRef, useState } from "react";
import { MISSIONS, PEOPLE, PLAYER_ID, POINTS_PER_LEVEL, SECOND_ELEMENT_LEVEL, encounterById, jutsuPath, lockedBy, missionById, rankOf, xpToNext } from "@bell/content";
import type { BattleView, Standing } from "@bell/contracts";
import { setupOf, stateOf } from "@bell/engine";
import { api } from "../api.ts";
import { VILLAGERS } from "../art/cast.ts";
import { sound } from "../audio/sound.ts";
import { disciplineOf, sameAgain } from "../playback.ts";
import { Bar } from "./bits.tsx";
import { Rewards } from "./Missions.tsx";
import { Face, Failure, Leaves, Person, heroLook, pointsLeft, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

/** What a fight brought. The numbers come from the server, which has already saved them. */
export function Result({ battle, game, onLeave }: { battle: BattleView; game: Game; onLeave: (to: string) => Promise<void> }) {
  const { winner, reason, mission: part } = battle.result!, won = winner === 0, { hero } = game;
  const mission = part && missionById(part.id), reward = part?.reward, next = mission && part && won && !part.done ? mission.stages[part.stage + 1] : undefined;
  const { busy, error, run } = useTask(), panel = useRef<HTMLDialogElement>(null);
  // The heading takes the focus, so that a key pressed for the fight cannot close this window unread
  useEffect(() => { panel.current?.showModal(); panel.current?.querySelector("h2")?.focus(); }, []);

  const again = () => run(() => game.fight(mission ? api.setOut : () => api.start(sameAgain(battle.encounter, battle.setup))));
  const you = setupOf(battle.setup, PLAYER_ID), n = stateOf(battle.state, PLAYER_ID).turns, turns = n === 1 ? "1 turn" : `${n} turns`;
  const story = mission && won && part!.done, forward = !!next || !won || !mission;
  return (
    <dialog ref={panel} className={`result ${won ? "won" : "lost"}`} aria-labelledby="outcome" onCancel={(e) => e.preventDefault()}>
      {won && <Leaves />}
      <div className="champion"><Person look={{ ...heroLook(game.me, hero, { discipline: disciplineOf(you) ?? hero.discipline, elements: you.elements }), mood: won ? "joy" : "hurt" }} /></div>
      <h2 id="outcome" tabIndex={-1}>{won ? "Victory" : "Defeat"}</h2>
      <p className="eyebrow">{mission ? mission.name + (mission.stages.length > 1 ? `, stage ${part!.stage + 1} of ${mission.stages.length}` : "") : `Practice: ${encounterById(battle.encounter)?.name ?? "sparring"}`}</p>
      <div className="spoils">
        {story ? <>
          <blockquote><Face of={{ person: VILLAGERS[mission.from] }} /><p>{mission.after}<cite>{PEOPLE[mission.from].name}</cite></p></blockquote>
          {reward && <>
            <Rewards xp={reward.xp} gold={reward.gold} item={reward.item} />
            {reward.rested && <p className="hint">Double pay for this mission.</p>}
            <Growth from={reward.from} to={reward.to} />
            <News game={game} mission={mission.id} from={reward.from.level} to={reward.to.level} />
          </>}
        </> : won ? <p>{next ? `One stage done in ${turns}. The mission goes on.` : `Won in ${turns}. Practice pays nothing, but your hands remember.`}</p>
          : <>
            <p>{reason === "forfeit" ? "You stepped back from the fight." : mission ? "You carry yourself home. The mission is still yours, and this stage waits for you." : encounterById(battle.encounter)?.brief}</p>
            {mission && <p className="hint">{pointsLeft(hero) > 0 ? "You have points to spend. They would help." : hero.level < mission.level ? `This mission is meant for level ${mission.level}. Side missions will get you there.` : "Stronger gear, or a guard at the right moment, can turn it around."}</p>}
          </>}
      </div>
      <Failure>{error}</Failure>
      <div className={`row${forward ? "" : " one"}`}>
        <button className={`button${forward ? "" : " gold"}`} disabled={busy} onClick={() => run(() => onLeave(mission ? "village" : "training"))}>{mission ? "Return to the village" : "Choose another fight"}</button>
        {forward && <button className="button gold" disabled={busy} onClick={again}>{busy ? "One moment…" : next ? `Next: ${next.name}` : won ? "Fight again" : "Try again"}</button>}
      </div>
    </dialog>
  );
}

/** Everything that opened up along with the reward. */
function News({ game: { me, hero }, mission: id, from, to }: { game: Game; mission: string; from: number; to: number }) {
  const before = (m: string) => (me.missions[m]?.times ?? 0) > 0, after = (m: string) => m === id || before(m);
  const learned = jutsuPath(hero.discipline, hero.elements).filter((s) => s.level > from && s.level <= to);
  const opened = MISSIONS.filter((m) => lockedBy(m, from, before) && !lockedBy(m, to, after));
  return (
    <ul className="news">
      {to > from && <li><Sign id="strength" /><span>Level {to}. You have {(to - from) * POINTS_PER_LEVEL} new points to spend{rankOf(to) !== rankOf(from) && <>, and a new rank: <b>{rankOf(to)}</b></>}</span></li>}
      {from < SECOND_ELEMENT_LEVEL && to >= SECOND_ELEMENT_LEVEL && <li><Sign id="xp" /><span>You can choose a second element</span></li>}
      {learned.map(({ action }) => <li key={action.id}><JutsuSign id={action.id} /><span>New jutsu: <b>{action.name}</b></span></li>)}
      {opened.map((m) => <li key={m.id}><Sign id="missions" /><span>New mission: <b>{m.name}</b></span></li>)}
    </ul>
  );
}

/** The experience bar fills, starting over at every level gained. */
function Growth({ from, to }: { from: Standing; to: Standing }) {
  const steps: Standing[] = [from];
  for (let level = from.level; level < to.level; level++) steps.push({ level, xp: xpToNext(level) }, { level: level + 1, xp: 0 });
  steps.push(to);
  const [at, setAt] = useState(0), last = at >= steps.length - 1, now = steps[at]!;
  useEffect(() => {
    if (last) return;
    const timer = setTimeout(() => { setAt(at + 1); if (steps[at + 1]!.level > now.level) sound.bell(392, 1.6, 0.18); }, now.xp === 0 && at > 0 ? 60 : 750);
    return () => clearTimeout(timer);
  }, [at]);
  const most = xpToNext(now.level);
  return <div className={`growth${now.level > from.level ? " grown" : ""}`}><b key={`level ${now.level}`}>{now.level > from.level ? "Level up! " : ""}Level {now.level}</b><Bar key={now.level} kind="xp" value={most ? now.xp : 1} max={most || 1} label={`Experience, level ${now.level}`} /><small>{most ? `${now.xp} of ${most}` : "Highest level"}</small></div>;
}
