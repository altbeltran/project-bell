import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { Place } from "@bell/content";
import type { BattleSetup } from "@bell/engine";
import { quietly, report } from "../report.ts";
import { layersOf, leavesFall, settle } from "../stage/places.ts";
import { Stage } from "../stage/stage.ts";
import type { Cast } from "../stage/stage.ts";
import { Leaves, Scene } from "./pieces.tsx";

/** The picture of a fight. `onReady` gets null when the browser cannot draw it. */
export function StageView({ cast, setup, place, onReady, children }: { cast: Cast[]; setup: BattleSetup; place: Place; onReady: (stage: Stage | null) => void; children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null), layers = layersOf(place).map(([file, className]) => <Scene key={file} name={file} className={className} />);
  useEffect(() => {
    let gone = false, stage: Stage | null = null;
    Stage.create(host.current!, cast, setup).then((s) => {
      if (gone) return quietly(() => s.destroy());
      stage = s;
      settle(s, place);
      onReady(s);
    }, (error) => {
      // Without graphics support the fight is still fully playable from the panels
      report("The battle scene could not start", error);
      if (!gone) onReady(null);
    });
    return () => { gone = true; quietly(() => stage?.destroy()); };
  }, []);
  return <div className="stage" data-place={place}>{layers.slice(0, -1)}{leavesFall(place) && <Leaves />}<div className="canvas" ref={host} />{layers.at(-1)}{children}</div>;
}
