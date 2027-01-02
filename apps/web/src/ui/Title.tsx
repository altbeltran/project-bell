import { useEffect, useRef, useState } from "react";
import { DEFAULT_APPEARANCE, HOME as VILLAGE, rankOf } from "@bell/content";
import type { Me } from "@bell/contracts";
import { AURA_OF } from "../art/auras.ts";
import type { AuraId } from "../art/auras.ts";
import { playerLook } from "../art/person.ts";
import type { PersonLook } from "../art/person.ts";
import { sound } from "../audio/sound.ts";
import { quietly, report } from "../report.ts";
import type { RoofLife } from "../stage/roof.ts";
import { Backdrop, Face, Leaves, Medal, Person, at, fetchEarly, heroLook } from "./pieces.tsx";
import { useAudible } from "./Settings.tsx";
import { Sign } from "./Sign.tsx";
import { VILLAGE_SCENES } from "./Village.tsx";

const STRANGER = playerLook(DEFAULT_APPEARANCE, "edge", ["ember", "storm"], 2);
/** How long the roof may stay empty for somebody who comes running. After that, a still ninja stands there until they do. */
const PATIENCE = 1500;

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
  const still = () => { standing.current = true; setSeen("still"); };
  useEffect(() => {
    if (calm) return;
    let gone = false, timer = 0;
    const late = window.setTimeout(still, PATIENCE), again = () => { if (gone || timer) return; still(); if (tries < 4) timer = window.setTimeout(() => setTries(tries + 1), 600); };
    import("../stage/roof.ts")
      .then(({ RoofLife }) => gone ? null : RoofLife.open(host.current!, look, aura, { gone: () => gone, again, landed: onLanding, ready: () => { const was = standing.current; clearTimeout(late); setSeen("live"); standing.current = false; return was; } }))
      // Without graphics support somebody is still there, they only stand still
      .then((l) => { if (gone) l?.destroy(); else if (l) life.current = l; else still(); })
      .catch((error: unknown) => { report("The roof could not be brought to life", error); if (!gone) still(); });
    return () => { gone = true; clearTimeout(late); clearTimeout(timer); quietly(() => life.current?.destroy()); life.current = null; };
  }, [key, aura, tries]);
  return (
    <>
      <div className={`lookout ${seen === "still" ? "" : "off"}`} style={at(1180, 821, 646)}>{seen !== "nobody" && <Person look={look} />}</div>
      <div className="life" ref={host} aria-hidden="true" />
    </>
  );
}

/** The main menu. */
export function Title({ me, fighting, onResume, onSettings }: Props) {
  const hero = me.character, look = hero ? heroLook(me, hero) : STRANGER, screen = useRef<HTMLElement>(null), audible = useAudible();
  const chosen = hero?.appearance.aura ?? "none", aura = chosen === "none" ? AURA_OF[hero?.elements[0] ?? "ember"] : chosen;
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
        <h1><picture><source type="image/avif" srcSet="/art/brand/logo.avif" /><img src="/art/brand/logo.webp" alt="Shadowtoll: Ninja Clan Wars" /></picture></h1>
        <p className="tagline">Forge your legacy. Master your destiny.</p>
        {fighting ? <button className="button gold start" onClick={onResume}><Sign id="training" /><span>Return to your fight</span><Sign id="more" /></button>
          : hero ? <a className="button gold start" href="#/village"><Face of={{ person: look }} /><span>Continue as {me.name}<small>Level {hero.level} {rankOf(hero.level)} of {VILLAGE.name}</small></span><Sign id="more" /></a>
          : <a className="button gold start" href="#/create"><Sign id="ninja" /><span>Create your ninja</span><Sign id="more" /></a>}
        {hero && !fighting && (
          <nav aria-label="Main menu">
            <Medal href="#/missions" sign="missions" label="Missions" /><Medal href="#/ninja" sign="ninja" label="Ninja" /><Medal href="#/jutsu" sign="jutsu" label="Jutsu" /><Medal href="#/gear" sign="gear" label="Gear" />
          </nav>
        )}
      </div>
      <div className="corner-tools">
        <button className="roundel" aria-pressed={audible} onClick={() => sound.toggle()}><span className="disc"><Sign id="voice" /></span><span className="caption">Sound</span></button>
        <Medal sign="settings" label="Settings" onClick={onSettings} />
      </div>
    </main>
  );
}
