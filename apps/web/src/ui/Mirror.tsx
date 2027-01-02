import { useState } from "react";
import type { Mood, PersonLook } from "../art/person.ts";
import { Person } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

/** The same joints that move in a fight, held still. How far they turn is in rooms.css. */
const POSES: readonly { name: string; mood?: Mood }[] = [{ name: "Ready" }, { name: "Strike", mood: "shout" }, { name: "Cast", mood: "shout" }, { name: "Guard" }, { name: "Hurt", mood: "hurt" }, { name: "Victory", mood: "joy" }];

/** The player's ninja while they are being dressed: from both sides, near or whole, and in the poses of a fight. */
export function Mirror({ look, near, name, note }: { look: PersonLook; /** Whether what is being chosen now is on the head. */ near: boolean; name: string; note: string }) {
  const [turned, setTurned] = useState(false), [pose, setPose] = useState(0), [zoom, setZoom] = useState<{ near: boolean; close: boolean } | null>(null);
  // What the player asked for holds until they turn to another part of the body
  const close = zoom?.near === near ? zoom.close : near, { name: posed, mood } = POSES[pose]!;
  const press = (change: () => void) => () => change();
  return (
    <section className="mirror" aria-label="Your ninja">
      <div className={`glass ${posed.toLowerCase()}${close ? " close" : ""}${turned ? " turned" : ""}`}><Person look={mood ? { ...look, mood } : look} /></div>
      <div className="mirror-foot">
        <p className="nameplate">{name}</p>
        <p className="wearing">{note}</p>
        <div className="mirror-tools">
          <button type="button" className="button small" aria-label="Turn around" aria-pressed={turned} title="Turn around" onClick={press(() => setTurned(!turned))}><Sign id="turn" /></button>
          <button type="button" className="button small" aria-label="Look closer" aria-pressed={close} title="Look closer" onClick={press(() => setZoom({ near, close: !close }))}><Sign id="near" /></button>
          <button type="button" className="button small pose" title="Next pose" onClick={press(() => setPose((pose + 1) % POSES.length))}><span className="sr-only">Pose: </span>{posed}</button>
        </div>
      </div>
    </section>
  );
}
