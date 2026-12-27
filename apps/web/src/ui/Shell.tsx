import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { HOME, characterStats, rankOf, xpToNext } from "@bell/content";
import { RULES } from "@bell/engine";
import type { SignId } from "../art/icons.ts";
import { Bar } from "./bits.tsx";
import { Face, Gold, Scene, heroLook, pointsLeft } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

export const ROOMS = { village: "Village", map: "Map", missions: "Missions", ninja: "Ninja", jutsu: "Jutsu", gear: "Gear", training: "Training" } as const satisfies Partial<Record<SignId, string>>;
export type Room = keyof typeof ROOMS;
/** The place each room is in. The village and the map paint their own, because people and pins stand in them. */
const SCENES: Partial<Record<Room, string>> = { missions: "hall", ninja: "academy", jutsu: "archive", gear: "armoury", training: "training-yard" };

const Gauge = ({ sign, kind, value, max, label, children }: { sign: SignId; kind: string; value: number; max: number; label: string; children: ReactNode }) => (
  <div className={`gauge ${kind}`}><Sign id={sign} /><Bar kind={kind} value={value} max={max} label={label} /><small>{children}</small></div>
);

/** The frame around every room in the village: who you are, what you have, and where you can go. */
export function Shell({ game, room, onSettings, children }: { game: Game; room: Room; onSettings: () => void; children: ReactNode }) {
  const { me, hero } = game, next = xpToNext(hero.level), main = useRef<HTMLElement>(null), { hp } = characterStats(hero, me.items);
  const waiting: Partial<Record<Room, string>> = { ...(pointsLeft(hero) > 0 && { ninja: "points to spend" }), ...(me.run && { missions: "mission accepted" }) };
  useEffect(() => { document.title = `${ROOMS[room]} · Shinobi Realms`; main.current?.focus({ preventScroll: true }); }, [room]);
  return (
    <div className={`shell ${room}`}>
      {SCENES[room] && <Scene name={SCENES[room]} />}
      <header className="topbar">
        <a className="me" href="#/ninja" aria-label={`${me.name}, level ${hero.level} ${rankOf(hero.level)}`}>
          <Face of={{ person: heroLook(me, hero) }} /><span className="level">{hero.level}</span>
          <span className="who-am-i"><b>{me.name}</b><small>{rankOf(hero.level)}</small></span>
        </a>
        <div className="gauges">
          <Gauge sign="vitality" kind="hp" value={hp} max={hp} label="Health">{hp}</Gauge>
          <Gauge sign="chakra" kind="chakra" value={RULES.chakraMax} max={RULES.chakraMax} label="Chakra">{RULES.chakraMax}</Gauge>
          <Gauge sign="xp" kind="xp" value={next ? hero.xp : 1} max={next || 1} label="Experience">{next ? `${hero.xp} / ${next}` : "Highest level"}</Gauge>
        </div>
        <span className="home"><Sign id="village" /><span><b>{HOME.name}</b><small>{HOME.line}</small></span></span>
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
