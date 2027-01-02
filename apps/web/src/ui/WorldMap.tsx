import { useState } from "react";
import { HOME, MISSIONS, PLACES, PLACE_LINES, STORY, missionById } from "@bell/content";
import type { Place } from "@bell/content";
import { api } from "../api.ts";
import { statusOf } from "./Missions.tsx";
import { Backdrop, Face, Failure, Scene, Scroll, at, heroLook, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

/** The other realms train beyond the edge of this map. */
type Abroad = "stillfoot-falls" | "storm-rods" | "bell-quarry";
type Spot = Exclude<Place, Abroad> | "village";
/** Where each place lies on the painted map, 1600 × 900. */
const PINS: Record<Spot, readonly [x: number, y: number]> = {
  village: [400, 600], "training-yard": [282, 452], "ash-road": [596, 400], "withered-wood": [470, 306], "old-dojo": [1130, 616], "bandit-camp": [800, 292], forge: [890, 498], "lantern-valley": [640, 742], "old-temple": [980, 712], "kiln-heart": [1064, 300],
  "first-kilns": [764, 628], "wind-pass": [1186, 446],
};
const nameOf = (s: Spot) => (s === "village" ? HOME.name : PLACES[s]);

/** The country around the village, and what there is to do in each place. */
export function WorldMap({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const active = me.run && missionById(me.run.mission), stage = active && active.stages[me.run!.stage];
  const next = STORY.find((m) => !me.missions[m.id] && statusOf(me, hero, m).state === "open"), goal = (stage?.place ?? next?.stages[0]!.place) as Spot | undefined;
  const [chosen, choose] = useState<Spot>(goal ?? "village");
  const here = (s: Spot) => MISSIONS.filter((m) => m.stages.some((x) => x.place === s)).map((m) => ({ m, ...statusOf(me, hero, m) }));
  // The training yard is open from the first day. Everywhere else, a mission has to lead the way
  const hidden = (s: Spot) => s !== "village" && s !== "training-yard" && here(s).every((x) => x.state === "locked");
  return (
    <div className="map-room">
      <Backdrop behind={[["map", 0]]}>
        <ul>
          {(Object.keys(PINS) as Spot[]).map((s) => (
            <li key={s}><button data-place={s} className={`pin${hidden(s) ? " hidden-place" : ""}${s === goal ? " goal" : ""}`} style={at(...PINS[s])} aria-pressed={s === chosen} onClick={() => choose(s)}>
              {s === "village" ? <Face of={{ person: heroLook(me, hero) }} /> : <i className="mark"><Sign id={hidden(s) ? "lock" : s === goal ? "bell" : s === "training-yard" ? "training" : "map"} /></i>}
              <span className="nameplate">{nameOf(s)}{s === goal && <span className="sr-only">, your next goal</span>}</span>
            </button></li>
          ))}
        </ul>
      </Backdrop>
      <section className="panel place" aria-live="polite" aria-labelledby="place">
        <header key={chosen}><Scene name={chosen === "village" ? "village" : chosen} /><h2 id="place">{nameOf(chosen)}</h2></header>
        <p>{chosen === "village" ? "The village of kilns. You are here, and so is everybody who knows your name." : PLACE_LINES[chosen]}</p>
        {chosen !== "village" && (
          <Scroll as="ul">
            {here(chosen).map(({ m, state, why }) => (
              <li key={m.id}><a className={`mission-row ${state}`} href={`#/missions/${m.id}`}><span className={`rank ${m.rank}`}>{m.rank}</span><span className="title"><b>{m.name}</b><small>{(state === "locked" && why) || `Level ${m.level}`}</small></span>
                <span className="state">{state === "active" ? "Accepted" : state === "open" ? "Open" : <><Sign id={state === "locked" ? "lock" : "done"} /><span className="sr-only">{state === "locked" ? "Locked" : "Done"}</span></>}</span></a></li>
            ))}
          </Scroll>
        )}
        <Failure>{error}</Failure>
        {stage?.place === chosen ? <button className="button gold" disabled={busy} onClick={() => run(() => game.fight(api.setOut))}>{busy ? "Setting out…" : `Set out: ${stage.name}`}</button>
          : chosen === "village" ? <a className="button gold" href="#/village">Return to the village</a> : chosen === "training-yard" ? <a className="button" href="#/training/practice">Practise here</a> : null}
      </section>
    </div>
  );
}
