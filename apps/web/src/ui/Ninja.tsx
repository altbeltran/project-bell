import { useState } from "react";
import { ATTRIBUTES, ATTRIBUTE_INFO, DISCIPLINE_INFO, ELEMENT_NAMES, HOME, LEVEL_CAP, MISSIONS, NO_POINTS, POINTS_PER_LEVEL, POINT_LIMIT, SLOTS, SLOT_NAMES, characterStats, itemById, nextRank, pointsAt, rankOf, spent } from "@bell/content";
import type { Attribute, Attributes } from "@bell/content";
import type { Stats } from "@bell/engine";
import { api } from "../api.ts";
import { SLOT_SIGN } from "../art/icons.ts";
import type { SignId } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { ElementMark, beatenBy, beats } from "./bits.tsx";
import { Failure, ItemPicture, ItemWords, Person, Tipped, heroLook, pointsLeft, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

const STATS: readonly [keyof Stats, string, SignId, string][] = [["hp", "Health", "vitality", ""], ["attack", "Attack", "weapon", ""], ["defence", "Defence", "resolve", ""], ["speed", "Speed", "swiftness", ""], ["crit", "Critical", "precision", "%"]];

/** Stats now, and what they would become. */
export const StatTable = ({ now, then = now }: { now: Stats; then?: Stats }) => (
  <dl className="stats">
    {STATS.map(([key, name, sign, unit]) => (
      <div key={key} className={then[key] > now[key] ? "up" : then[key] < now[key] ? "down" : ""}>
        <dt><Sign id={sign} />{name}</dt><dd>{now[key]}{unit}{then[key] !== now[key] && <><span className="sr-only"> becomes </span><b>{then[key]}{unit}</b></>}</dd>
      </div>
    ))}
  </dl>
);

interface Feat {
  sign: SignId;
  name: string;
  /** What it takes, and how far along you are. */
  task: string;
  have: number;
  need: number;
}
/** Everything here can be read off the character the server sent. Feats pay nothing. */
function featsOf({ me, hero }: Game): Feat[] {
  const done = (id: string) => ((me.missions[id]?.times ?? 0) > 0 ? 1 : 0), best = Math.max(0, ...me.items.map((i) => i.enhancement));
  return [
    { sign: "bell", name: "First Toll", task: "Finish your first mission", have: done("first-toll"), need: 1 },
    { sign: "training", name: "Steady Hands", task: "Win 10 fights", have: me.record.won, need: 10 },
    { sign: "xp", name: "Two Voices", task: "Learn a second element", have: hero.elements.length - 1, need: 1 },
    { sign: "ninja", name: "Somebody From Nowhere", task: "Win the duel with Rei", have: done("rivals-courtesy"), need: 1 },
    { sign: "gear", name: "Tempered", task: "Strengthen an item to +5", have: best, need: 5 },
    { sign: "weapon", name: "Fully Dressed", task: "Fill every gear slot", have: Object.values(hero.gear).filter(Boolean).length, need: SLOTS.length },
    { sign: "boss", name: "Kiln Breaker", task: "Defeat the Kiln Mother", have: done("kiln-mother"), need: 1 },
    { sign: "missions", name: "Name on the Board", task: "Finish every kind of mission", have: MISSIONS.filter((m) => done(m.id)).length, need: MISSIONS.length },
  ];
}

/** The player's own page: who they are, what they wear and what they have done. */
export function Ninja({ game, tab }: { game: Game; tab: string | undefined }) {
  const { me, hero } = game, free = pointsLeft(hero), points = tab === "attributes";
  return (
    <div className="ninja-room">
      <section className="hero" aria-label="Your ninja">
        <Person look={heroLook(me, hero)} />
        <div className="panel dark plate"><b>{me.name}</b><small>Level {hero.level} {rankOf(hero.level)} of {HOME.name}</small></div>
      </section>
      <section className="panel folder">
        <nav className="tabs" aria-label="Your ninja">
          <a href="#/ninja" aria-current={points ? undefined : "page"}>Profile</a>
          <a href="#/ninja/attributes" aria-current={points ? "page" : undefined}>Attributes{free > 0 && <span className="count">{free}<span className="sr-only"> points to spend</span></span>}</a>
        </nav>
        {points ? <Points key={hero.level} game={game} /> : <Profile game={game} />}
      </section>
    </div>
  );
}

function Profile({ game }: { game: Game }) {
  const { me, hero } = game, rank = nextRank(hero.level), feats = featsOf(game);
  return (
    <div className="scroll profile">
      <section className="path">
        <h2>{DISCIPLINE_INFO[hero.discipline].name}</h2>
        <p>{DISCIPLINE_INFO[hero.discipline].line}</p>
        <ul>{hero.elements.map((e) => <li key={e} className={e}><ElementMark element={e} label /><small>Beats {ELEMENT_NAMES[beats(e)]}, fears {ELEMENT_NAMES[beatenBy(e)]}</small></li>)}</ul>
      </section>
      <StatTable now={characterStats(hero, me.items)} />
      <section>
        <h2>Equipment</h2>
        <ul className="worn-row">
          {SLOTS.map((slot) => { const o = me.items.find((i) => i.id === hero.gear[slot]); return (
            <li key={slot}><a href="#/gear">
              {o ? <Tipped tip={<ItemWords item={o} />}><ItemPicture id={o.def} enhancement={o.enhancement} /></Tipped> : <span className="item-picture none"><Sign id={SLOT_SIGN[slot]} /></span>}
              <small>{o ? itemById(o.def)!.name : `No ${SLOT_NAMES[slot].toLowerCase()}`}</small></a></li>
          ); })}
        </ul>
      </section>
      <section>
        <h2>Record</h2>
        <p>{me.record.won} fights won and {me.record.lost} lost.{rank && ` You become ${rank.name} at level ${rank.level}.`}</p>
      </section>
      <section>
        <h2>Feats <small>{feats.filter((f) => f.have >= f.need).length} of {feats.length}</small></h2>
        <ul className="feats">
          {feats.map((f) => { const got = f.have >= f.need; return (
            <li key={f.name} className={got ? "got" : ""}><i className="medal"><Sign id={f.sign} /></i><span><b>{f.name}</b><small>{f.task}{!got && f.need > 1 && `: ${f.have} of ${f.need}`}</small></span><span className="sr-only">{got ? "Done" : "Not yet"}</span></li>
          ); })}
        </ul>
      </section>
    </div>
  );
}

function Points({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const [draft, setDraft] = useState<Attributes>(hero.attributes);
  const left = pointsAt(hero.level) - spent(draft), changed = ATTRIBUTES.some((a) => draft[a] !== hero.attributes[a]);
  const add = (a: Attribute, by: number) => { setDraft((d) => ({ ...d, [a]: d[a] + by })); sound.press(); };
  return <>
    <div className="scroll">
      <p className="points"><b>{left}</b> {left === 1 ? "point" : "points"} to spend <small>{hero.level < LEVEL_CAP ? `${POINTS_PER_LEVEL} more at every level` : "You are at the highest level"}</small></p>
      <ul className="attributes">
        {ATTRIBUTES.map((a) => (
          <li key={a}><Sign id={a} /><div><b>{ATTRIBUTE_INFO[a].name}</b><p>{ATTRIBUTE_INFO[a].line}</p></div>
            <span className="stepper">
              <button className="button" aria-label={`Less ${ATTRIBUTE_INFO[a].name}`} disabled={draft[a] <= 0} onClick={() => add(a, -1)}>−</button>
              <output aria-label={ATTRIBUTE_INFO[a].name}>{draft[a]}</output>
              <button className="button" aria-label={`More ${ATTRIBUTE_INFO[a].name}`} disabled={left <= 0 || draft[a] >= POINT_LIMIT} onClick={() => add(a, 1)}>+</button>
            </span>
          </li>
        ))}
      </ul>
      <StatTable now={characterStats(hero, me.items)} then={characterStats({ ...hero, attributes: draft }, me.items)} />
    </div>
    <footer>
      <Failure>{error}</Failure>
      <button className="button" disabled={busy || spent(draft) === 0} onClick={() => setDraft(NO_POINTS)}>Take all back</button>
      <button className="button gold" disabled={busy || !changed} onClick={() => run(async () => { await game.act(() => api.attributes(draft)); sound.seal(hero.elements[0]!); })}>{busy ? "Saving…" : "Save"}</button>
    </footer>
  </>;
}
