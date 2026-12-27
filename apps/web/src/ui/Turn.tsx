import { useState } from "react";

/** Not in TypeScript's own list, because iPhones do not support it. */
type Lockable = ScreenOrientation & { lock?: (to: "landscape") => Promise<void> };

/** Shown by the stylesheet when the screen is too narrow for the game. The game waits underneath. */
export function Turn() {
  const [failed, setFailed] = useState(false);
  const touch = matchMedia("(pointer: coarse)").matches;
  const orientation = screen.orientation as Lockable | undefined;
  const canTurn = touch && document.fullscreenEnabled && typeof orientation?.lock === "function" && !failed;
  const turn = async () => {
    try {
      // Browsers only allow turning the screen in full-screen mode
      await document.documentElement.requestFullscreen();
      await orientation!.lock!("landscape");
    } catch {
      setFailed(true);
      if (document.fullscreenElement) await document.exitFullscreen();
    }
  };
  return (
    <section className="turn" aria-labelledby="turn">
      <svg viewBox="0 0 48 48" aria-hidden="true"><path className="line" d="M14 5h12a2 2 0 0 1 2 2v13M20 41h-6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2m6 21h22a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H20a2 2 0 0 1-2-2V28a2 2 0 0 1 2-2zM34 8c5 1 7 4 7 9m-3-3 3 3 3-3" /></svg>
      <h2 id="turn">{touch ? "Turn your phone sideways" : "Make this window wider"}</h2>
      <p>{touch ? "If the picture does not turn, switch off your phone's rotation lock." : "The game is played on a wide screen."}</p>
      {canTurn && <button className="button gold" onClick={turn}>Turn it for me</button>}
    </section>
  );
}
