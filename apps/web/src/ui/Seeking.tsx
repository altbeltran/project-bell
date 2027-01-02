import { useEffect, useState } from "react";
import { line, useLine } from "../live.ts";
import { Sign } from "./Sign.tsx";

/** Whole seconds since a moment, counting on. */
export function useSeconds(since: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(timer); }, []);
  return Math.max(0, Math.floor((now - since) / 1000));
}
export const spoken = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** In every room while the search for a rival goes on, so that nobody is surprised by the fight. */
export function Seeking() {
  const { wish, since } = useLine(), time = useSeconds(since);
  return wish && <div className="seeking"><a href="#/training"><Sign id="duel" />Looking for a rival <b>{spoken(time)}</b></a><button onClick={() => line.stop()}>Stop</button></div>;
}
