import { useLayoutEffect } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { sound } from "../audio/sound.ts";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const screen = () => document.getElementById("loading")!;
/** Whether it is the large one. public/loading.js decides that before the program is here, and it only comes at the start. */
const full = () => screen().classList.contains("full");
let shown = 0;

/** Remembers that somebody is playing, so that a page that has to be loaded again does not start with the large screen. */
export const stay = () => { const mark = () => localStorage.setItem("here", String(Date.now())), often = setInterval(mark, 60_000); mark(); return () => clearInterval(often); };

/** The loading screen, for as long as this is mounted. It stands in index.html, so that it is there before the program is. */
export function Loading({ error = null, locked = false, onRetry }: { error?: string | null; /** Newcomers need a code while the game is tested. */ locked?: boolean; onRetry?: (code?: string) => void }) {
  useLayoutEffect(() => {
    shown++;
    screen().classList.remove("gone");
    // Somebody runs in from the left. Whoever is through sooner does not hear it
    const rush = setTimeout(() => { if (!still() && full()) sound.play("leap"); }, 300);
    return () => { clearTimeout(rush); if (--shown) return; screen().classList.add("gone"); setTimeout(() => { if (!shown) screen().classList.remove("full"); }, 2000); };
  }, []);
  useLayoutEffect(() => { screen().classList.toggle("stuck", error !== null); return () => screen().classList.remove("stuck"); }, [error]);
  const ask = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); onRetry?.(String(new FormData(e.currentTarget).get("code"))); };
  return error === null ? null : createPortal(<>
    <p role="alert" className="failure">{error}</p>
    {locked ? <form className="code" onSubmit={ask}><input name="code" required maxLength={64} autoFocus autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="Code" /><button className="button gold">Enter</button></form>
      : <button className="button gold" onClick={() => onRetry?.()}>Try again</button>}
  </>, screen().querySelector(".say")!);
}

/** Letters and frames of the buttons. Without them the first screen would be there for a moment in plain clothes. */
const DRESS = ["gold", "button"].map((name) => `/art/frames/${name}.svg`), LETTERS = ['400 1rem "Potta One"', '700 1rem "Zen Kaku Gothic New"'];
const picture = (src: string): Promise<void> => new Promise((done) => { const p = new Image(); p.onload = p.onerror = () => done(); p.src = src; });
/** Resolves when these scenes are here. It does not wait long: a screen that still fills in is better than none. */
export const painted = (names: readonly string[], patience = full() ? 4000 : 1500): Promise<unknown> => Promise.race([
  Promise.all([...[...names.map((name) => `/art/scenes/${name}.svg`), ...DRESS].map(picture), ...LETTERS.map((font) => document.fonts.load(font).catch(() => []))]),
  new Promise((done) => setTimeout(done, patience)),
]);

/** A fast connection must not tear the large picture away before the runner has come in. It begins when its pictures are here (public/loading.js). */
export const met = (): Promise<void> => new Promise((done) => {
  const look = () => { const since = Number(screen().dataset.since ?? 0), now = performance.now(); if (since || now > 4000) setTimeout(done, still() || !full() ? 0 : Math.max(0, since + 1300 - now)); else setTimeout(look, 40); };
  look();
});
