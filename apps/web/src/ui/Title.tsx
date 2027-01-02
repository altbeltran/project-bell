import { useEffect, useRef, useState } from "react";
import { DEFAULT_APPEARANCE, ELEMENT_NAMES, STORY, HOME as VILLAGE, missionById, rankOf, xpToNext } from "@bell/content";
import type { Character } from "@bell/content";
import type { Me } from "@bell/contracts";
import { ELEMENTS } from "@bell/engine";
import type { Element } from "@bell/engine";
import { AURA_OF } from "../art/auras.ts";
import type { AuraId } from "../art/auras.ts";
import { playerLook } from "../art/person.ts";
import type { PersonLook } from "../art/person.ts";
import { sound } from "../audio/sound.ts";
import { quietly, report } from "../report.ts";
import type { RoofLife } from "../stage/roof.ts";
import { ElementMark, beatenBy, beats } from "./bits.tsx";
import { Backdrop, Face, Gold, Leaves, Medal, Person, at, fetchEarly, heroLook } from "./pieces.tsx";
import { useAudible } from "./Settings.tsx";
import { Gauge } from "./Shell.tsx";
import { Sign } from "./Sign.tsx";
import { VILLAGE_SCENES } from "./Village.tsx";

const STRANGER = playerLook(DEFAULT_APPEARANCE, "edge", ["ember", "storm"], 2);
/** How long the roof may stay empty for somebody who comes running. After that, a still ninja stands there until they do. */
const PATIENCE = 1500;
/** How long each element burns around a stranger before the next one, until somebody picks one. */
const TURN = 5200;

interface Props {
  me: Me;
  fighting: boolean;
  onResume: () => void;
  onSettings: () => void;
}

export const TITLE_SCENES = ["rooftops-sky", "rooftops", "rooftops-front"];

/** The ninja on the roof. They come over the roofs as soon as the moving part has been fetched, and then always have something to do. */
function Lookout({ look, aura, onLanding }: { look: PersonLook; aura: AuraId; onLanding: () => void }) {
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current, host = useRef<HTMLDivElement>(null), life = useRef<RoofLife | null>(null), standing = useRef(calm);
  const [seen, setSeen] = useState<"nobody" | "still" | "live">(calm ? "still" : "nobody"), [tries, setTries] = useState(0), key = JSON.stringify(look);
  const still = () => { standing.current = true; setSeen("still"); }, now = useRef(aura); now.current = aura;
  useEffect(() => { life.current?.wear(aura); }, [aura]);
  useEffect(() => {
    if (calm) return;
    let gone = false, timer = 0;
    const late = window.setTimeout(still, PATIENCE), again = () => { if (gone || timer) return; still(); if (tries < 4) timer = window.setTimeout(() => setTries(tries + 1), 600); };
    import("../stage/roof.ts")
      .then(({ RoofLife }) => gone ? null : RoofLife.open(host.current!, look, now.current, { gone: () => gone, again, landed: onLanding, ready: () => { const was = standing.current; clearTimeout(late); setSeen("live"); standing.current = false; return was; } }))
      // Without graphics support somebody is still there, they only stand still
      .then((l) => { if (gone) l?.destroy(); else if (l) { life.current = l; l.wear(now.current); } else still(); })
      .catch((error: unknown) => { report("The roof could not be brought to life", error); if (!gone) still(); });
    return () => { gone = true; clearTimeout(late); clearTimeout(timer); quietly(() => life.current?.destroy()); life.current = null; };
  }, [key, tries]);
  return (
    <>
      <div className={`lookout ${seen === "still" ? "" : "off"}`} style={at(1180, 821, 646)}>{seen !== "nobody" && <Person look={look} />}</div>
      <div className="life" ref={host} aria-hidden="true" />
    </>
  );
}

/** Who is playing, as on a pass that is shown at the gate. */
function Pass({ me, hero, look }: { me: Me; hero: Character; look: PersonLook }) {
  const need = xpToNext(hero.level);
  return (
    <section className="plank pass" aria-label="Your ninja">
      <span className="portrait"><Face of={{ person: look }} /><b className="level"><span className="sr-only">Level </span>{hero.level}</b></span>
      <p><b>{me.name}</b><small>{rankOf(hero.level)} of {VILLAGE.name}</small></p>
      <span className="pass-side">{hero.elements.map((e) => <ElementMark key={e} element={e} />)}<Gold>{me.gold}</Gold></span>
      <Gauge sign="xp" kind="xp" value={need ? hero.xp : 1} max={need || 1} label="Experience">{need ? `${hero.xp} / ${need}` : "Highest level"}</Gauge>
    </section>
  );
}

/** Somebody new tries the elements on the ninja on the roof. What they pick is chosen already when they create their own. */
function Calling({ element, picked, onPick }: { element: Element; picked: boolean; onPick: (e: Element) => void }) {
  return (
    <section className="calling" aria-label="Try an element">
      <ul>{ELEMENTS.map((e) => <li key={e}><button className={`seal ${e}`} aria-pressed={e === element} onClick={() => { onPick(e); sound.play("ring", e); }}><ElementMark element={e} label /></button></li>)}</ul>
      <p aria-live={picked ? "polite" : "off"}><b>{ELEMENT_NAMES[element]}</b> beats {ELEMENT_NAMES[beats(element)]} and fears {ELEMENT_NAMES[beatenBy(element)]}</p>
    </section>
  );
}

/** The main menu. */
export function Title({ me, fighting, onResume, onSettings }: Props) {
  const hero = me.character, look = hero ? heroLook(me, hero) : STRANGER, screen = useRef<HTMLElement>(null), audible = useAudible();
  const [calling, setCalling] = useState<Element>("ember"), [picked, setPicked] = useState(false);
  const chosen = hero?.appearance.aura ?? "none", aura = chosen === "none" ? AURA_OF[hero?.elements[0] ?? calling] : chosen;
  useEffect(() => {
    if (hero || picked || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setCalling((e) => ELEMENTS[(ELEMENTS.indexOf(e) + 1) % ELEMENTS.length]!), TURN);
    return () => clearInterval(timer);
  }, [hero, picked]);
  const mission = me.run && missionById(me.run.mission), next = STORY.find((m) => !me.missions[m.id]?.times), ahead = mission ? `On a mission: ${mission.name}` : next ? `Next in the story: ${next.name}` : "Chapter one is told";
  // What the next screen needs may wait until this one is complete
  useEffect(() => { const later = setTimeout(() => fetchEarly(hero ? VILLAGE_SCENES : ["academy"]), PATIENCE); return () => clearTimeout(later); }, [hero]);
  const thud = () => { const s = screen.current; if (!s) return; s.classList.remove("thud"); void s.offsetWidth; s.classList.add("thud"); };
  return (
    <main className="title-screen" ref={screen}>
      <Backdrop behind={[["rooftops-sky", 5], ["rooftops", 0]]} front={[["rooftops-front", 24]]}>
        <Lookout look={look} aura={aura} onLanding={thud} />
      </Backdrop>
      <Leaves />
      <div className="menu">
        <h1><span className="peal" aria-hidden="true"><i /><i /><i /></span><picture><source type="image/avif" srcSet="/art/brand/logo.avif" /><img src="/art/brand/logo.webp" alt="Shadowtoll: Ninja Clan Wars" /></picture></h1>
        {hero ? <Pass me={me} hero={hero} look={look} /> : <p className="tagline">Forge your legacy. Master your destiny.</p>}
        {fighting ? <button className="button gold start" onClick={onResume}><Sign id="training" /><span>Back to your fight<small>It waits exactly as you left it</small></span><Sign id="more" /></button>
          : hero ? <a className="button gold start" href="#/village"><Sign id="ninja" /><span>Continue<small>{ahead}</small></span><Sign id="more" /></a>
          : <a className="button gold start" href={picked ? `#/create/${calling}` : "#/create"}><Sign id="ninja" /><span>Create your ninja<small>{picked ? `Your first element: ${ELEMENT_NAMES[calling]}` : "No account needed"}</small></span><Sign id="more" /></a>}
        {!hero && <Calling element={calling} picked={picked} onPick={(e) => { setPicked(true); setCalling(e); }} />}
        {hero && !fighting && (
          <nav aria-label="Main menu">
            <Medal href="#/missions" sign="missions" label="Missions" /><Medal href="#/training" sign="duel" label="Arena" /><Medal href="#/ninja" sign="ninja" label="Ninja" /><Medal href="#/jutsu" sign="jutsu" label="Jutsu" /><Medal href="#/gear" sign="gear" label="Gear" />
          </nav>
        )}
      </div>
      <div className="corner-tools">
        <button className="roundel" aria-pressed={audible} onClick={() => sound.toggle()}><span className="disc"><Sign id="voice" /></span><span className="caption">Sound</span></button>
        <Medal sign="settings" label="Settings" onClick={onSettings} />
      </div>
      {hero && <button className="guest" onClick={onSettings}>Guest, saved for this browser only</button>}
    </main>
  );
}
