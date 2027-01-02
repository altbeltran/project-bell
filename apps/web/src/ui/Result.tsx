import { useEffect, useRef, useState } from "react";
import { APPEARANCE, APPEARANCE_KEYS, MISSIONS, PEOPLE, PLAYER_ID, POINTS_PER_LEVEL, SECOND_ELEMENT_LEVEL, STORY, encounterById, formatById, jutsuPath, lockedBy, missionById, pieceOf, rankOf, unlocked, xpToNext } from "@bell/content";
import type { BattleView, Standing } from "@bell/contracts";
import { setupOf, stateOf } from "@bell/engine";
import { api } from "../api.ts";
import { VILLAGERS, bodyOf } from "../art/cast.ts";
import { sound } from "../audio/sound.ts";
import { line } from "../live.ts";
import { disciplineOf, sameAgain, sameTeam } from "../playback.ts";
import { roomAfter } from "../team.ts";
import { Bar } from "./bits.tsx";
import { Rewards } from "./Missions.tsx";
import { Face, Failure, Leaves, Person, Scroll, heroLook, pointsLeft, progressOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { JutsuSign, Sign } from "./Sign.tsx";

/** What a fight brought. The numbers come from the server, which has already saved them. */
export function Result({ battle, game, onLeave }: { battle: BattleView; game: Game; onLeave: (to: string) => Promise<void> }) {
  const seat = battle.seat ?? PLAYER_ID, you = setupOf(battle.setup, seat);
  const { winner, reason, mission: part } = battle.result!, won = winner === you.side, draw = winner === "draw", { hero } = game;
  const mission = part && missionById(part.id), reward = part?.reward, next = mission && part && won && !part.done ? mission.stages[part.stage + 1] : undefined;
  const { busy, error, run } = useTask(), panel = useRef<HTMLDialogElement>(null);
  // The heading takes the focus, so that a key pressed for the fight cannot close this window unread
  useEffect(() => { panel.current?.showModal(); panel.current?.querySelector("h2")?.focus(); }, []);

  // Against a person there is no "again": they have to want it too. So it looks for somebody, perhaps the same one
  const rival = battle.rivals && battle.setup.fighters.find((f) => f.side !== you.side)!.name;
  const seek = () => run(async () => { await onLeave("training"); await line.search({ discipline: disciplineOf(you)!, elements: [you.elements[0]!, you.elements[1]!] }); });
  const format = formatById(battle.encounter), team = !rival && sameTeam(battle.encounter, battle.setup, seat), together = (format?.size ?? 1) > 1;
  const again = () => run(() => game.fight(mission ? api.setOut : () => (team ? api.startTeam(team) : api.start(sameAgain(battle.encounter, battle.setup)))));
  const n = stateOf(battle.state, seat).turns, turns = n === 1 ? "1 turn" : `${n} turns`;
  const story = mission && won && part!.done, forward = !!next || !won || !mission;
  // After a finished mission: new points first, and then the story
  const gained = reward ? pointsLeft({ ...hero, level: reward.to.level }) : 0, follow = story && gained === 0 && reward ? STORY.find((m) => m.id !== mission.id && !game.me.missions[m.id] && !lockedBy(m, reward.to.level, (id) => id === mission.id || (game.me.missions[id]?.times ?? 0) > 0)) : undefined;
  const then = gained > 0 ? { to: "ninja/attributes", words: gained === 1 ? "Spend your point" : `Spend ${gained} points` } : follow ? { to: `missions/${follow.id}`, words: `Next: ${follow.name}` } : null;
  // The pay is counted out once the melody has made room for it
  const paid = !!story && !!reward?.gold;
  useEffect(() => {
    if (!paid) return;
    const timer = setTimeout(() => sound.play("coins"), 1900);
    return () => clearTimeout(timer);
  }, []);
  return (
    <dialog ref={panel} className={`result ${won ? "won" : "lost"}`} aria-labelledby="outcome" onCancel={(e) => e.preventDefault()}>
      {won && <Leaves />}
      <div className="champion"><Person look={{ ...heroLook(game.me, hero, { discipline: disciplineOf(you) ?? hero.discipline, elements: you.elements }), mood: won ? "joy" : draw ? "focus" : "hurt" }} /></div>
      <h2 id="outcome" tabIndex={-1}>{won ? "Victory" : draw ? "Draw" : "Defeat"}</h2>
      <p className="eyebrow">{mission ? mission.name + (mission.stages.length > 1 ? `, stage ${part!.stage + 1} of ${mission.stages.length}` : "") : rival ? `Player against player: ${rival}` : format ? `Against the AI: ${format.name} ${format.id}` : `Practice: ${encounterById(battle.encounter)?.name ?? "sparring"}`}</p>
      <Scroll className="spoils">
        {story ? <>
          <blockquote><Face of={{ person: VILLAGERS[mission.from] }} /><p>{mission.after}<cite>{PEOPLE[mission.from].name}</cite></p></blockquote>
          {reward && <>
            <Rewards xp={reward.xp} gold={reward.gold} item={reward.item} />
            {reward.rested && <p className="hint">Double pay for this mission.</p>}
            <Growth from={reward.from} to={reward.to} />
            <News game={game} mission={mission.id} from={reward.from.level} to={reward.to.level} />
          </>}
        </> : rival ? <p>{reason === "left" ? won ? `${rival} has left the fight, so it is yours.` : "You missed 3 turns in a row, so the fight is lost." : reason === "forfeit" ? won ? `${rival} ran from the fight.` : "You stepped back from the fight." : won ? `You beat ${rival} in ${turns}.` : draw ? `${turns} each, and neither of you gave way.` : `${rival} was better today.`} It counts for your record in the arena.</p>
          : won ? <p>{next ? `One stage done in ${turns}. The mission goes on.` : together ? `Your team won, and you took ${turns}. Practice pays nothing, but your hands remember.` : `Won in ${turns}. Practice pays nothing, but your hands remember.`}</p>
          : <>
            <p>{draw ? together ? "Neither team gave way." : `${turns} each, and neither of you gave way.` : reason === "forfeit" ? "You stepped back from the fight." : mission ? "You carry yourself home. The mission is still yours, and this stage waits for you." : format ? together ? "Your team has fallen. Whoever stands in front covers the others, and whoever is aimed at together falls first." : "Your rival was better today." : encounterById(battle.encounter)?.brief}</p>
            {mission && <p className="hint">{pointsLeft(hero) > 0 ? <>You have points to spend. They would help. <button className="link" disabled={busy} onClick={() => run(() => onLeave("ninja/attributes"))}>Spend them now</button></> : hero.level < mission.level ? `This mission is meant for level ${mission.level}. Side missions will get you there.` : "Stronger gear, or a guard at the right moment, can turn it around."}</p>}
          </>}
        {together && <LineUp battle={battle} seat={seat} />}
      </Scroll>
      <Failure>{error}</Failure>
      <div className={`row${forward || then ? "" : " one"}`}>
        <button className={`button${forward || then ? "" : " gold"}`} disabled={busy} onClick={() => run(() => onLeave(mission ? "village" : rival ? "training" : roomAfter(battle.encounter)))}>{mission ? "Return to the village" : rival ? "Back to the arena" : "Choose another fight"}</button>
        {!forward && then && <button className="button gold" disabled={busy} onClick={() => run(() => onLeave(then.to))}>{then.words}</button>}
        {forward && <button className="button gold" disabled={busy} onClick={rival ? seek : again}>{busy ? "One moment…" : rival ? "Find another rival" : next ? `Next: ${next.name}` : team ? "New rivals" : won ? "Fight again" : "Try again"}</button>}
      </div>
    </dialog>
  );
}

/** Who took part, and who was still standing at the end. */
function LineUp({ battle: { setup, state }, seat }: { battle: BattleView; seat: string }) {
  const own = setupOf(setup, seat).side;
  return (
    <div className="line-up">
      {([own, own === 0 ? 1 : 0] as const).map((side) => (
        <ul key={side} aria-label={side === own ? "Your team" : "Rivals"}>
          {setup.fighters.filter((f) => f.side === side && f.id !== seat).map((f) => <li key={f.id} className={stateOf(state, f.id).hp > 0 ? "" : "down"}><Face of={bodyOf(f, disciplineOf(f))} /><span>{f.name}{f.controller === "ai" && <i className="ai">AI</i>}{stateOf(state, f.id).hp <= 0 && <span className="sr-only">, fallen</span>}</span></li>)}
        </ul>
      ))}
    </div>
  );
}

/** Everything that opened up along with the reward. */
function News({ game: { me, hero }, mission: id, from, to }: { game: Game; mission: string; from: number; to: number }) {
  const before = (m: string) => (me.missions[m]?.times ?? 0) > 0, after = (m: string) => m === id || before(m);
  const learned = jutsuPath(hero.discipline, hero.elements).filter((s) => s.level > from && s.level <= to);
  const opened = MISSIONS.filter((m) => lockedBy(m, from, before) && !lockedBy(m, to, after));
  const was = { ...progressOf(me, hero), level: from }, now = { ...was, level: to, done: after };
  const clothes = APPEARANCE_KEYS.flatMap((key) => APPEARANCE[key].filter((id) => !unlocked(key, id, was) && unlocked(key, id, now)).map((id) => pieceOf(key, id)!.name));
  return (
    <ul className="news">
      {to > from && <li><Sign id="strength" /><span><b>{(to - from) * POINTS_PER_LEVEL}</b> new points to spend{rankOf(to) !== rankOf(from) && <>, and a new rank: <b>{rankOf(to)}</b></>}</span></li>}
      {from < SECOND_ELEMENT_LEVEL && to >= SECOND_ELEMENT_LEVEL && <li><Sign id="xp" /><span>You can choose a second element</span></li>}
      {learned.map(({ action }) => <li key={action.id}><JutsuSign id={action.id} /><span>New jutsu: <b>{action.name}</b></span></li>)}
      {clothes.length > 0 && <li><Sign id="scarf" /><span>New in your wardrobe: <b>{clothes.join(", ")}</b></span></li>}
      {opened.length > 0 && <li><Sign id="missions" /><span>New {opened.length > 1 ? "missions" : "mission"}: <b>{opened.map((m) => m.name).join(", ")}</b></span></li>}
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
    const timer = setTimeout(() => { setAt(at + 1); if (steps[at + 1]!.level > now.level) sound.play("levelUp"); }, now.xp === 0 && at > 0 ? 60 : 750);
    return () => clearTimeout(timer);
  }, [at]);
  const most = xpToNext(now.level);
  return <div className={`growth${now.level > from.level ? " grown" : ""}`}><b key={`level ${now.level}`}>{now.level > from.level ? "Level up! " : ""}Level {now.level}</b><Bar key={now.level} kind="xp" value={most ? now.xp : 1} max={most || 1} label={`Experience, level ${now.level}`} /><small>{most ? `${now.xp} of ${most}` : "Highest level"}</small></div>;
}
