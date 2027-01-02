import { useSyncExternalStore } from "react";
import type { CSSProperties, RefObject } from "react";
import type { Volume } from "../audio/preferences.ts";
import { sound } from "../audio/sound.ts";

/** What the player wants to hear, wherever it was changed. */
const useAudio = () => useSyncExternalStore(sound.watch, sound.look);
/** Whether the sound is on at all. */
export const useAudible = () => useAudio().on;

const SLIDERS: readonly (readonly [Volume, string])[] = [["master", "Master"], ["music", "Music"], ["voice", "Voices"], ["sfx", "Effects"]];

export function Settings({ dialog, guest }: { dialog: RefObject<HTMLDialogElement | null>; guest: boolean }) {
  const { on, voices, effects, volume } = useAudio();
  return (
    <dialog ref={dialog} aria-labelledby="settings" className="settings">
      <h2 id="settings">Settings</h2>
      <div className="columns">
        <fieldset disabled={!on}>
          <legend>Volume</legend>
          {SLIDERS.map(([id, name]) => (
            <label key={id} className="slider">
              <span>{name}</span>
              <input type="range" min={0} max={100} step={5} value={volume[id]} style={{ "--full": `${volume[id]}%` } as CSSProperties} aria-valuetext={`${volume[id]} percent`}
                onChange={(e) => sound.change({ volume: { [id]: Number(e.target.value) } })} onPointerUp={() => sound.sample(id)} onKeyUp={(e) => { if (e.key !== "Tab") sound.sample(id); }} />
              <output>{volume[id]}</output>
            </label>
          ))}
        </fieldset>
        <div>
          <label className="switch"><span>Mute all</span><input type="checkbox" role="switch" checked={!on} onChange={() => sound.toggle()} /></label>
          <label className="switch"><span>Character voices</span><input type="checkbox" role="switch" checked={on && voices} disabled={!on} onChange={() => { sound.change({ voices: !voices }); if (!voices) sound.introduce("clear"); }} /></label>
          <label className="switch"><span>Combat sounds</span><input type="checkbox" role="switch" checked={on && effects} disabled={!on} onChange={() => sound.change({ effects: !effects })} /></label>
        </div>
      </div>
      <p className="hint">Voices made with ElevenLabs (elevenlabs.io).{guest && " You play as a guest. Your ninja is saved on our server, but only this browser can open it. If you clear its cookies, your ninja is lost."}</p>
      <div className="row one"><button className="button" onClick={() => dialog.current?.close()}>Close</button></div>
    </dialog>
  );
}
