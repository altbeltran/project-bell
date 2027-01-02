import { useEffect, useRef, useState } from "react";
import type { PointerEvent as Touch, ReactNode, RefObject } from "react";
import type { Appearance } from "@bell/content";
import type { Element } from "@bell/engine";
import type { SignId } from "../art/icons.ts";
import type { Mood, PersonLook } from "../art/person.ts";
import { sound } from "../audio/sound.ts";
import { quietly, report } from "../report.ts";
import { edgeOf } from "../stage/edge.ts";
import type { Cause, Deed, MirrorLife } from "../stage/mirror.ts";
import { Person } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

/** What the player can ask their ninja to do. Without moving pictures it is the same joints, held still: how far they turn is in rooms.css. */
const DEEDS: readonly { deed: Deed; name: string; sign: SignId; mood?: Mood }[] = [
  { deed: "strike", name: "Strike", sign: "weapon", mood: "shout" }, { deed: "cast", name: "Jutsu", sign: "jutsu", mood: "shout" }, { deed: "guard", name: "Guard", sign: "resolve" }, { deed: "hurt", name: "Hurt", sign: "vitality", mood: "hurt" }, { deed: "victory", name: "Cheer", sign: "xp", mood: "joy" },
];
/** Small canvases in which the same ninja shows other auras, by the name of the aura. */
export type Windows = Map<string, HTMLCanvasElement>;

interface AliveProps {
  look: PersonLook;
  element: Element;
  /** What was chosen last. They have an opinion about it. */
  cause?: Cause;
  near?: boolean;
  turned?: boolean;
  onTurn?: (turned: boolean) => void;
  pose?: Deed | null;
  windows?: Windows;
  /** Here the page finds who stands there, as soon as they can move. */
  life?: RefObject<MirrorLife | null>;
  className?: string;
}
/** The player's ninja on a stand, alive. Until they are drawn, and wherever nothing should move, their picture stands there. */
export function Alive({ look, element, cause = null, near = false, turned = false, onTurn, pose = null, windows, life: shared, className = "" }: AliveProps) {
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current, host = useRef<HTMLDivElement>(null), own = useRef<MirrorLife | null>(null), life = shared ?? own;
  const [live, setLive] = useState(false), [tries, setTries] = useState(0), key = JSON.stringify(look), now = useRef({ look, element, near }), from = useRef<number | null>(null);
  now.current = { look, element, near };
  useEffect(() => {
    if (calm) return;
    let gone = false, timer = 0;
    const again = () => { if (gone || timer) return; setLive(false); if (tries < 4) timer = window.setTimeout(() => setTries(tries + 1), 600); };
    import("../stage/mirror.ts")
      .then(({ MirrorLife }) => gone ? null : MirrorLife.open(host.current!, now.current.look, now.current.element, now.current.near, {
        gone: () => gone, again, ready: () => setLive(true),
        heard: (what, who) => { if (what === "swing") sound.play("swing", edgeOf({ person: who }), false); else if (what === "release") sound.play("seal", now.current.element); else sound.play("steady"); },
      }))
      // Without graphics support somebody is still there, they only stand still
      .then((l) => { if (gone) return l?.destroy(); if (!l) return; life.current = l; l.dress(now.current.look, null); l.near(now.current.near); if (windows) l.show(windows); })
      .catch((error: unknown) => { report("The mirror could not be brought to life", error); setLive(false); });
    return () => { gone = true; clearTimeout(timer); quietly(() => life.current?.destroy()); life.current = null; };
  }, [tries]);
  useEffect(() => { life.current?.learn(element); }, [element]);
  useEffect(() => { life.current?.dress(look, cause); }, [key]);
  useEffect(() => { life.current?.near(near); }, [near]);
  useEffect(() => { life.current?.turnTo(turned ? -1 : 1); }, [turned, live]);
  // The canvases come and go with the page around them
  useEffect(() => { if (windows) life.current?.show(windows); });
  // Their eyes follow the finger or the mouse
  useEffect(() => {
    if (calm) return;
    const see = (e: PointerEvent) => life.current?.watch(e.clientX, e.clientY);
    addEventListener("pointermove", see, { passive: true }); addEventListener("pointerdown", see, { passive: true });
    return () => { removeEventListener("pointermove", see); removeEventListener("pointerdown", see); };
  }, []);
  const mood = pose && DEEDS.find((d) => d.deed === pose)?.mood;
  const drop = (e: Touch) => {
    if (from.current === null) return;
    const far = e.clientX - from.current; from.current = null;
    if (Math.abs(far) > 30) onTurn?.(far < 0); else life.current?.act("surprise");
  };
  return (
    <div className={`alive ${live ? "live" : ""} ${near ? "close" : ""} ${turned ? "turned" : ""} ${className}`}>
      <div className={`glass ${pose ?? ""}`}>{!live && <Person look={mood ? { ...look, mood } : look} />}</div>
      <div className="alive-stage" ref={host} aria-hidden="true" onPointerDown={(e) => { from.current = e.clientX; }} onPointerUp={drop} onPointerCancel={() => { from.current = null; }} />
    </div>
  );
}

interface MirrorProps {
  look: PersonLook;
  element: Element;
  cause: Cause;
  /** Whether what is being chosen now is on the head. */
  near: boolean;
  name: string;
  note: string;
  voice: Appearance["voice"];
  windows: Windows;
  life: RefObject<MirrorLife | null>;
  children?: ReactNode;
}
/** The player's ninja while they are being dressed: from both sides, near or whole, and in the moves of a fight. */
export function Mirror({ look, element, cause, near, name, note, voice, windows, life, children }: MirrorProps) {
  const [turned, setTurned] = useState(false), [pose, setPose] = useState<Deed | null>(null), [zoom, setZoom] = useState<{ near: boolean; close: boolean } | null>(null);
  // What the player asked for holds until they turn to another part of the body
  const close = zoom?.near === near ? zoom.close : near;
  const ask = (deed: Deed) => {
    // A blow needs room
    if (close) setZoom({ near, close: false });
    if (life.current) { life.current.act(deed); if (deed === "victory") sound.greet(voice, "won"); } else setPose(pose === deed ? null : deed);
  };
  return (
    <section className="mirror" aria-label="Your ninja">
      <Alive look={look} element={element} cause={cause} near={close} turned={turned} onTurn={setTurned} pose={pose} windows={windows} life={life} />
      {children}
      <div className="mirror-acts" role="group" aria-label="Show a move">
        {DEEDS.map(({ deed, name: what, sign }) => <button key={deed} type="button" className="mirror-act" title={what} aria-pressed={pose === deed} onClick={() => ask(deed)}><Sign id={sign} /><span>{what}</span></button>)}
      </div>
      <div className="mirror-acts mirror-view" role="group" aria-label="Look at your ninja">
        <button type="button" className="mirror-act" title="Turn around" aria-pressed={turned} onClick={() => setTurned(!turned)}><Sign id="turn" /><span>Turn</span></button>
        <button type="button" className="mirror-act" title="Look closer" aria-pressed={close} onClick={() => setZoom({ near, close: !close })}><Sign id="near" /><span>Closer</span></button>
      </div>
      <div className="mirror-foot"><p className="nameplate">{name}</p><p className="wearing">{note}</p></div>
    </section>
  );
}
