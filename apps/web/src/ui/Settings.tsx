import { useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import { sound } from "../audio/sound.ts";

export const isFast = () => localStorage.getItem("speed") === "fast";
export const setFast = (on: boolean) => localStorage.setItem("speed", on ? "fast" : "normal");

/** Whether the sound is on, wherever it was switched. */
export const useAudible = () => useSyncExternalStore(sound.watch, () => sound.enabled);

export function Settings({ dialog, guest }: { dialog: RefObject<HTMLDialogElement | null>; guest: boolean }) {
  const audible = useAudible(), [voices, setVoices] = useState(sound.voices), [fast, change] = useState(isFast);
  return (
    <dialog ref={dialog} aria-labelledby="settings" className="settings">
      <h2 id="settings">Settings</h2>
      <label className="switch"><span>Sound</span><input type="checkbox" role="switch" checked={audible} onChange={() => sound.toggle()} /></label>
      <label className="switch"><span>Voices in fights</span><input type="checkbox" role="switch" checked={audible && voices} disabled={!audible} onChange={() => setVoices(sound.toggleVoices())} /></label>
      <label className="switch"><span>Fast fight animations</span><input type="checkbox" role="switch" checked={fast} onChange={() => { setFast(!fast); change(!fast); }} /></label>
      <p className="hint">Voices made with ElevenLabs (elevenlabs.io).</p>
      {guest && <p className="hint">You play as a guest. Your ninja is saved on our server, but only this browser can open it. If you clear its cookies, your ninja is lost.</p>}
      <div className="row one"><button className="button" onClick={() => dialog.current?.close()}>Close</button></div>
    </dialog>
  );
}
