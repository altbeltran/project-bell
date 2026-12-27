import { useState } from "react";
import type { RefObject } from "react";
import { sound } from "../audio/sound.ts";

export const isFast = () => localStorage.getItem("speed") === "fast";
export const setFast = (on: boolean) => localStorage.setItem("speed", on ? "fast" : "normal");

export function Settings({ dialog, guest }: { dialog: RefObject<HTMLDialogElement | null>; guest: boolean }) {
  const [audible, setAudible] = useState(sound.enabled), [fast, change] = useState(isFast);
  return (
    <dialog ref={dialog} aria-labelledby="settings" className="settings">
      <h2 id="settings">Settings</h2>
      <label className="switch"><span>Sound</span><input type="checkbox" role="switch" checked={audible} onChange={() => { setAudible(sound.toggle()); sound.press(); }} /></label>
      <label className="switch"><span>Fast fight animations</span><input type="checkbox" role="switch" checked={fast} onChange={() => { setFast(!fast); change(!fast); }} /></label>
      {guest && <p className="hint">You play as a guest. Your ninja is saved on our server, but only this browser can open it. If you clear its cookies, your ninja is lost.</p>}
      <div className="row one"><button className="button" onClick={() => dialog.current?.close()}>Close</button></div>
    </dialog>
  );
}
