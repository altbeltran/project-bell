import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { HOME, MISSIONS, PEOPLE, RESTED, SECOND_ELEMENT_LEVEL, STORY, characterStats, lineOf, missionById, rankOf, xpToNext } from "@bell/content";
import type { PersonId } from "@bell/content";
import { RULES } from "@bell/engine";
import { betterGear } from "../advice.ts";
import { api } from "../api.ts";
import { VILLAGERS } from "../art/cast.ts";
import type { SignId } from "../art/icons.ts";
import { PLACES } from "../art/kagaribi.ts";
import type { PersonLook } from "../art/person.ts";
import { sound } from "../audio/sound.ts";
import { quietly, report } from "../report.ts";
import { ChatLine } from "./Chat.tsx";
import { statusOf } from "./Missions.tsx";
import { Backdrop, Face, Failure, Gold, Leaves, Medal, Person, at, fetchEarly, heroLook, pointsLeft, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Gauge, SCENES, useRoom } from "./Shell.tsx";
import { Sign } from "./Sign.tsx";
import type { VillageLife } from "../stage/village.ts";

type Four = readonly [x: number, y: number, w: number, h: number];
/** The buildings: where they stand in the picture, which is 1600 × 900, and where the middle of their sign hangs. */
interface Building { id: string; sign: SignId; name: string; box: Four; at: readonly [x: number, y: number] }
const DOORS: readonly (Building & { href: string })[] = [
  { id: "jutsu", href: "#/jutsu", sign: "jutsu", name: "Jutsu Academy", box: [528, 166, 220, 270], at: [638, 354] },
  { id: "missions", href: "#/missions", sign: "missions", name: "Mission Hall", box: [146, 334, 374, 304], at: [332, 440] },
  { id: "training", href: "#/training", sign: "training", name: "Arena", box: [624, 400, 404, 300], at: [826, 452] },
  { id: "gear", href: "#/gear", sign: "gear", name: "Forge", box: [1196, 424, 404, 240], at: [1326, 548] },
  { id: "hunting", href: "#/missions/hound-hunt", sign: "hunting", name: "Hunting Lodge", box: [384, 626, 232, 160], at: [500, 728] },
  { id: "ninja", href: "#/ninja", sign: "ninja", name: "Your House", box: [122, 632, 200, 156], at: [222, 708] },
  { id: "map", href: "#/map", sign: "map", name: "Village Gate", box: [990, 686, 310, 160], at: [1145, 716] },
];
/** Doors that are still closed, and what stands behind them one day. */
const CLOSED: readonly (Building & { line: string; plan: string })[] = [
  { id: "market", sign: "market", name: "Market", box: [736, 168, 292, 222], at: [878, 286], line: "The traders wait until the road is safe. Yes, that means you.", plan: "Shops are planned for a later version. Until then, missions are where gear comes from." },
  { id: "clan", sign: "clan", name: "Clan House", box: [1336, 268, 260, 180], at: [1396, 412], line: "Four walls, half a roof, and already an argument about the crest.", plan: "Clans are planned for a later version, once ninja can sign in and meet each other." },
];
const ELDER: Building = { id: "elder", sign: "bell", name: "Elder's Hall", box: [1080, 234, 282, 172], at: [1135, 272] };

const boxOf = ([x, y, w, h]: Four): CSSProperties => ({ left: `${x / 16}%`, top: `${y / 9}%`, width: `${w / 16}%`, height: `${h / 9}%` });
const signAt = (b: Building): CSSProperties => ({ left: `${((b.at[0] - b.box[0]) / b.box[2]) * 100}%`, top: `${((b.at[1] - b.box[1]) / b.box[3]) * 100}%` });

/** Some people look after a place. */
const LEADS: Partial<Record<PersonId, [href: string, label: string]>> = { sae: ["#/missions", "Show me the board"], doju: ["#/training/practice", "Let me train"] };

/** Home: the village from above. Every building leads somewhere. */
export const VILLAGE_SCENES = ["village-sky", "village-clouds", "village", "village-wall", "village-front"];
type Here = PersonId | "self";

/** Resolves a moment after the browser has shown what is on the page now. What moves takes a while to prepare, and the village should not wait for it. */
const onceShown = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done, 120)));

/** The moving part of the picture. It is fetched after everything else, and until it has drawn somebody, `onHere` is not told about them: their still picture stands there. */
function Life({ self, onHere }: { self: PersonLook; onHere: (who: Here | null) => void }) {
  const host = useRef<HTMLDivElement>(null), [tries, setTries] = useState(0), key = JSON.stringify(self);
  useEffect(() => {
    let gone = false, life: VillageLife | null = null, timer = 0;
    const again = () => { if (gone || timer) return; onHere(null); if (tries < 4) timer = window.setTimeout(() => setTries(tries + 1), 600); };
    onceShown().then(() => import("../stage/village.ts")).then(({ VillageLife }) => gone ? null : VillageLife.open(host.current!, self, { arrived: (who) => { if (!gone) onHere(who); }, again, gone: () => gone }))
      .then((l) => { if (gone) l?.destroy(); else life = l; })
      // Without graphics support the village is still there, it only stands still
      .catch((error: unknown) => report("The village could not be brought to life", error));
    return () => { gone = true; clearTimeout(timer); quietly(() => life?.destroy()); onHere(null); };
  }, [key, tries]);
  return <div className="life" ref={host} aria-hidden="true" />;
}

export function Village({ game, onSettings }: { game: Game; onSettings: () => void }) {
  const { me, hero } = game, { busy, error, run } = useTask(), main = useRoom("village");
  const done = (id: string) => (me.missions[id]?.times ?? 0) > 0;
  const next = STORY.find((m) => !done(m.id)), told = STORY.filter((m) => done(m.id)).length;
  const active = me.run && missionById(me.run.mission), stage = active && active.stages[me.run!.stage];
  const [speaker, setSpeaker] = useState<PersonId | null>(null), [closed, setClosed] = useState<string | null>(null);
  const free = pointsLeft(hero), waiting = active ? null : next?.from, level = xpToNext(hero.level), { hp } = characterStats(hero, me.items);
  const second = hero.level >= SECOND_ELEMENT_LEVEL && hero.elements.length < 2, shut = CLOSED.find((c) => c.id === closed), better = betterGear(hero, me.items).length > 0;
  const talk = (p: PersonId) => setSpeaker(p), self = heroLook(me, hero);
  const [here, setHere] = useState<readonly Here[]>([]), onHere = useCallback((who: Here | null) => setHere((all) => (who ? [...all, who] : [])), []), drawn = (who: Here) => (here.includes(who) ? " here" : "");
  // Every door leads from here. Once everybody has arrived, the rooms behind them are fetched, so that none of them opens empty
  useEffect(() => { const later = setTimeout(() => fetchEarly([...VILLAGE_SCENES, "map", ...Object.values(SCENES)]), 2500); return () => clearTimeout(later); }, []);
  const dot = (what: string) => <><i className="dot" /><span className="sr-only">, {what}</span></>;
  const plate = (b: Building, more?: ReactNode) => <span className="shingle" style={signAt(b)}><Sign id={b.sign} />{b.name}{more}</span>;

  return (
    <main className="village" ref={main} tabIndex={-1}>
      <h1 className="sr-only">{HOME.name}, {HOME.line}</h1>
      <Backdrop behind={[["village-sky", 5], ["village-clouds", 9], ["village", 0]]} front={[["village-wall", 0], ["village-front", 18]]}>
        <Life self={self} onHere={onHere} />
        {DOORS.map((d) => <a key={d.id} className={`door ${d.id}-door`} style={boxOf(d.box)} href={d.href}>{plate(d, d.id === "missions" && active ? dot("mission accepted") : d.id === "ninja" && free > 0 ? dot("points to spend") : null)}</a>)}
        <button className="door elder-door" style={boxOf(ELDER.box)} onClick={() => talk("homare")}>{plate(ELDER, waiting === "homare" && dot("a mission for you"))}</button>
        {CLOSED.map((c) => <button key={c.id} className={`door shut ${c.id}-door`} style={boxOf(c.box)} onClick={() => { setClosed(c.id); sound.play("deny"); }}>{plate(c, <><Sign id="lock" /><span className="sr-only">, not open yet</span></>)}</button>)}
        {(["homare", "sae", "doju"] as const).map((p) => (
          <button key={p} className={`npc${drawn(p)}`} style={at(...PLACES[p])} tabIndex={-1} aria-hidden="true" onClick={() => talk(p)}>
            <Person look={VILLAGERS[p]} />{waiting === p && <span className="wants"><Sign id="bell" /></span>}<span className="nameplate">{PEOPLE[p].name}</span>
          </button>
        ))}
        <div className={`npc self${drawn("self")}`} style={at(...PLACES.self)} aria-hidden="true"><Person look={self} /><span className="nameplate">{me.name}</span></div>
      </Backdrop>
      <Leaves />

      <a className="plank hud" href="#/ninja" aria-label={`${me.name}, level ${hero.level} ${rankOf(hero.level)}`}>
        <Face of={{ person: self }} />
        <span className="who-am-i"><b>{me.name}</b><small>{rankOf(hero.level)}</small><span className="lv">Lv. {hero.level}</span></span>
        <Gauge sign="vitality" kind="hp" value={hp} max={hp} label="Health">{hp} / {hp}</Gauge>
        <Gauge sign="chakra" kind="chakra" value={RULES.chakraMax} max={RULES.chakraMax} label="Chakra">{RULES.chakraMax} / {RULES.chakraMax}</Gauge>
        <Gauge sign="xp" kind="xp" value={level ? hero.xp : 1} max={level || 1} label="Experience">{level ? `${hero.xp} / ${level}` : "Highest level"}</Gauge>
      </a>
      <div className="plank purse">
        <Gold>{me.gold}</Gold>
        <span className="rested" title={`${RESTED.perDay} more arrive every day`}><Sign id="daily" /><b>{me.rested}</b><small>{me.rested === 1 ? "double reward" : "double rewards"}</small></span>
      </div>

      <ChatLine />
      <nav className="folk" aria-label="People">
        {(["sae", "homare", "doju"] as const).map((p) => <Medal key={p} picture={<Face of={{ person: VILLAGERS[p] }} />} label={PEOPLE[p].name.split(" ")[1]!} onClick={() => talk(p)} badge={waiting === p && <><span className="wants"><Sign id="bell" /></span><span className="sr-only">, has a mission for you</span></>} />)}
      </nav>
      <nav className="errands" aria-label="Today">
        <Medal href={next ? `#/missions/${next.id}` : "#/missions"} sign="boss" label="Story" badge={<span className="tally">{told}/{STORY.length}</span>} />
        {MISSIONS.filter((m) => m.repeat === "daily").map((m) => {
          const s = statusOf(me, hero, m).state;
          return <Medal key={m.id} href={`#/missions/${m.id}`} className={s} sign={m.id === "night-watch" ? "map" : "daily"} label={m.name} badge={<><span className="tally"><Sign id={s === "rested" ? "done" : s === "locked" ? "lock" : "bell"} /></span><span className="sr-only">, {s === "rested" ? "done today" : s === "locked" ? "locked" : "open today"}</span></>} />;
        })}
      </nav>

      <footer className="belt">
        <img className="wordmark" src="/art/brand/name.webp" alt="" draggable={false} />
        <section className="errand" aria-labelledby="goal">
          <p id="goal"><small>{active ? `On a mission, stage ${me.run!.stage + 1} of ${active.stages.length}` : next ? "Next in the story" : "Chapter one is told"}</small><b>{active ? active.name : next ? next.name : "Side missions stay open"}</b></p>
          {active && stage ? <button className="button gold small" disabled={busy} onClick={() => run(() => game.fight(api.setOut))}>{busy ? "Setting out…" : "Set out"}</button>
            : <a className="button gold small" href={next ? `#/missions/${next.id}` : "#/missions"}>{next ? <>View<span> mission</span></> : <><span>All </span>missions</>}</a>}
          <Failure>{error}</Failure>
        </section>
        <nav className="menu-bar" aria-label="Menu">
          <Medal href="#/map" sign="map" label="Map" />
          <Medal href="#/missions" sign="missions" label="Missions" badge={active && dot("mission accepted")} />
          <Medal href={free > 0 ? "#/ninja/attributes" : "#/ninja"} sign="ninja" label="Ninja" badge={free > 0 && <><span className="tally new">{free}</span><span className="sr-only"> {free === 1 ? "point" : "points"} to spend</span></>} />
          <Medal href="#/jutsu" sign="jutsu" label="Jutsu" badge={second && dot("choose your second element")} />
          <Medal href="#/gear" sign="gear" label="Gear" badge={better && dot("you own something better")} />
          <Medal href="#/training" sign="training" label="Arena" />
          <Medal sign="settings" label="Settings" onClick={onSettings} />
        </nav>
      </footer>

      {speaker && <Talk key={speaker} who={speaker} line={lineOf(speaker, done)} offer={waiting === speaker && next ? { name: next.name, href: `#/missions/${next.id}` } : null} onClose={() => setSpeaker(null)} />}
      {shut && <Talk key={shut.id} who="sae" line={shut.line} aside={shut.plan} offer={null} onClose={() => setClosed(null)} />}
    </main>
  );
}

/** A conversation: somebody comes close and speaks. */
function Talk({ who, line, aside, offer, onClose }: { who: PersonId; line: string; aside?: string; offer: { name: string; href: string } | null; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), lead = LEADS[who];
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog ref={box} className="talk" aria-labelledby="speaker" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <div className="speaker"><Person look={VILLAGERS[who]} /></div>
      <div className="speech">
        <h2 id="speaker">{PEOPLE[who].name}<small>{PEOPLE[who].role}</small></h2>
        <p className="tale">{line.split(" ").map((word, i) => <span key={i} style={{ animationDelay: `${i * 45}ms` }}>{word} </span>)}</p>
        {aside && <p className="hint">{aside}</p>}
        <div className="replies">
          {offer && <a className="button gold" href={offer.href}>Mission: {offer.name}</a>}
          {lead && <a className="button" href={lead[0]}>{lead[1]}</a>}
          <button className="button" onClick={() => box.current?.close()}>Farewell</button>
        </div>
      </div>
    </dialog>
  );
}
