import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { Place } from "@bell/content";
import type { BattleSetup } from "@bell/engine";
import { Stage } from "../stage/stage.ts";
import type { Air, Cast } from "../stage/stage.ts";
import { Leaves, Scene } from "./pieces.tsx";

/** Leaves blow over the open country, and are drawn by the stylesheet. The rest belongs to the stage. */
const AIR: Record<Place, Air> = { "training-yard": "clear", "ash-road": "clear", "bandit-camp": "embers", forge: "embers", "lantern-valley": "fireflies", "old-temple": "fireflies", "kiln-heart": "embers" };

/** The picture of a fight. `onReady` gets null when the browser cannot draw it. */
export function StageView({ cast, setup, place, onReady, children }: { cast: Cast[]; setup: BattleSetup; place: Place; onReady: (stage: Stage | null) => void; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false, stage: Stage | null = null;
    Stage.create(host.current!, cast, setup).then((s) => {
      if (gone) return s.destroy();
      stage = s;
      s.air = AIR[place];
      onReady(s);
    }, (error) => {
      // Without graphics support the fight is still fully playable from the panels
      console.warn("The battle scene could not start", error);
      if (!gone) onReady(null);
    });
    return () => { gone = true; stage?.destroy(); };
  }, []);
  return <div className="stage"><Scene name={place} />{AIR[place] === "clear" && <Leaves />}<div className="canvas" ref={host} />{children}</div>;
}
