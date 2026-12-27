import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { rankOf, xpToNext } from "@bell/content";
import type { SignId } from "../art/icons.ts";
import { Bar } from "./bits.tsx";
import { Face, Gold, Scene, heroLook, pointsLeft } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

export const ROOMS = { village: "Village", missions: "Missions", ninja: "Ninja", gear: "Gear", training: "Training" } as const satisfies Partial<Record<SignId, string>>;
export type Room = keyof typeof ROOMS;
/** Every room has a picture of its own. */
const SCENES: Record<Room, string> = { village: "village", missions: "hall", ninja: "lantern-valley", gear: "forge", training: "training-yard" };

/** The frame around every room in the village: who you are, what you have, and where you can go. */
export function Shell({ game, room, onSettings, children }: { game: Game; room: Room; onSettings: () => void; children: ReactNode }) {
  const { me, hero } = game, next = xpToNext(hero.level), main = useRef<HTMLElement>(null);
  const waiting: Partial<Record<Room, string>> = { ...(pointsLeft(hero) > 0 && { ninja: "points to spend" }), ...(me.run && { missions: "mission accepted" }) };
  useEffect(() => { document.title = `${ROOMS[room]} · Shinobi Realms`; main.current?.focus({ preventScroll: true }); }, [room]);
  return (
    <div className={`shell ${room}`}>
      <Scene name={SCENES[room]} />
      <header className="topbar">
        <a className="me" href="#/ninja" aria-label={`${me.name}, level ${hero.level} ${rankOf(hero.level)}`}>
          <Face of={{ person: heroLook(me, hero) }} /><span className="level">{hero.level}</span>
          <span className="who-am-i"><b>{me.name}</b><small>{rankOf(hero.level)}</small></span>
        </a>
        <div className="xp"><Bar kind="xp" value={next ? hero.xp : 1} max={next || 1} label="Experience" /><small>{next ? `${hero.xp} of ${next} XP` : "Highest level"}</small></div>
        <Gold>{me.gold}</Gold>
        <button className="tool" onClick={onSettings}><Sign id="settings" /><span className="sr-only">Settings</span></button>
      </header>
      <nav className="rail" aria-label="Village">
        {(Object.keys(ROOMS) as Room[]).map((r) => (
          <a key={r} href={`#/${r}`} aria-current={r === room ? "page" : undefined}><Sign id={r} />{ROOMS[r]}{waiting[r] && <><i className="dot" /><span className="sr-only">, {waiting[r]}</span></>}</a>
        ))}
      </nav>
      <main className="room" ref={main} tabIndex={-1}><h1 className="sr-only">{ROOMS[room]}</h1>{children}</main>
    </div>
  );
}
