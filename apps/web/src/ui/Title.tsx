import { DEFAULT_APPEARANCE } from "@bell/content";
import type { Me } from "@bell/contracts";
import { playerLook } from "../art/person.ts";
import { Person, Scene, heroLook } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

const STRANGER = playerLook({ ...DEFAULT_APPEARANCE, accessory: "scarf", headband: "crest" }, "edge", ["ember", "storm"], 2);

interface Props {
  me: Me | null;
  error: string | null;
  fighting: boolean;
  onRetry: () => void;
  onResume: () => void;
  onSettings: () => void;
}

/** The main menu. It is also what players see while the game loads. */
export function Title({ me, error, fighting, onRetry, onResume, onSettings }: Props) {
  const hero = me?.character;
  return (
    <main className="title-screen">
      {/* The figure stands on a roof in the picture, so the two are scaled and cut off together */}
      <div className="picture"><Scene name="rooftops" /><Person className="lookout" look={hero ? heroLook(me, hero) : STRANGER} /></div>
      <Embers />
      <div className="menu">
        <h1><img src="/art/brand/logo.svg" alt="Shinobi Realms" /></h1>
        <p className="tagline">Forge your legacy. Master your destiny.</p>
        {error ? <><p role="alert" className="failure">{error}</p><button className="button gold" onClick={onRetry}>Try again</button></>
          : !me ? <p className="loading" role="status">Lighting the lanterns…</p>
          : <>
            {fighting ? <button className="button gold" onClick={onResume}>Return to your fight</button>
              : hero ? <a className="button gold" href="#/village">Continue as {me.name}<small>Level {hero.level}</small></a>
              : <a className="button gold" href="#/create">Create your ninja</a>}
            <button className="button" onClick={onSettings}><Sign id="settings" /> Settings</button>
          </>}
      </div>
    </main>
  );
}

/** Sparks from the kilns, drifting up. */
export const Embers = () => <div className="embers" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>;
