import { useEffect, useState } from "react";
import type { BattleView, Me, StartBattle } from "@bell/contracts";
import type { BattleEvent } from "@bell/engine";
import { RequestFailed, api } from "./api.ts";
import { sound } from "./audio/sound.ts";
import { Battle } from "./ui/Battle.tsx";
import { Home } from "./ui/Home.tsx";
import { Turn } from "./ui/Turn.tsx";

interface Fight {
  battle: BattleView;
  /** What happened before the player's first choice. Empty when returning to a fight. */
  opening: BattleEvent[];
  resumed: boolean;
}

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [fight, setFight] = useState<Fight | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const who = await api.session();
      const { battle } = await api.current();
      if (battle) setFight({ battle, opening: [], resumed: true });
      setMe(who);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
    const unlock = () => sound.unlock();
    addEventListener("pointerdown", unlock);
    addEventListener("keydown", unlock);
    return () => { removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock); };
  }, []);

  const start = async (request: StartBattle) => {
    try {
      const { battle, events } = await api.start(request);
      setFight({ battle, opening: events, resumed: false });
    } catch (e) {
      // Another tab already has a fight open: go to it
      const open = e instanceof RequestFailed && e.body?.error === "already_fighting" ? e.body.battle : undefined;
      if (!open) throw e;
      setFight({ battle: open, opening: [], resumed: true });
    }
  };
  const leave = async () => {
    setMe(await api.me().catch(() => me));
    setFight(null);
  };

  const screen = () => {
    if (error) return <main className="notice"><h1>Project Bell</h1><p role="alert">{error}</p><button className="primary" onClick={load}>Try again</button></main>;
    if (!me) return <main className="notice"><p>Lighting the lanterns…</p></main>;
    if (fight) return <Battle key={fight.battle.id} start={fight.battle} opening={fight.opening} resumed={fight.resumed} onAgain={start} onLeave={leave} />;
    return <Home me={me} onStart={start} />;
  };
  return <>{screen()}<Turn /></>;
}
