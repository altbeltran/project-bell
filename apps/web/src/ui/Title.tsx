import { useEffect } from "react";
import { DEFAULT_APPEARANCE, HOME, rankOf } from "@bell/content";
import type { Me } from "@bell/contracts";
import { playerLook } from "../art/person.ts";
import { Backdrop, Leaves, Person, at, fetchEarly, heroLook } from "./pieces.tsx";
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
  useEffect(() => { if (me) fetchEarly(hero ? ["village-sky", "village-clouds", "village", "village-front"] : ["academy"]); }, [me, hero]);
  return (
    <main className="title-screen">
      <Backdrop behind={[["rooftops-sky", 5], ["rooftops", 0]]} front={[["rooftops-front", 24]]}>
        <div className="lookout" style={at(1180, 822, 760)}><Person look={hero ? heroLook(me, hero) : STRANGER} /></div>
      </Backdrop>
      <Leaves />
      <div className="menu">
        <h1><img src="/art/brand/logo.svg" alt="Shinobi Realms" /></h1>
        <p className="tagline">Forge your legacy. Master your destiny.</p>
        {error ? <><p role="alert" className="failure">{error}</p><button className="button gold" onClick={onRetry}>Try again</button></>
          : !me ? <p className="loading" role="status">Lighting the lanterns…</p>
          : <>
            {fighting ? <button className="button gold" onClick={onResume}>Return to your fight</button>
              : hero ? <a className="button gold" href="#/village">Continue as {me.name}</a>
              : <a className="button gold" href="#/create">Create your ninja</a>}
            {hero && <p className="whoami">Level {hero.level} {rankOf(hero.level)} of {HOME.name}</p>}
            <nav aria-label="Main menu">
              {hero && !fighting && <><a className="button" href="#/missions"><Sign id="missions" /> Missions</a><a className="button" href="#/ninja"><Sign id="ninja" /> Ninja</a></>}
              <button className="button" onClick={onSettings}><Sign id="settings" /> Settings</button>
            </nav>
          </>}
      </div>
    </main>
  );
}
