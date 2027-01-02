// What went wrong, for whoever develops the game. It goes to the console, and on a phone to the app around the page (phone/App.js),
// because nobody can look into the console there. It never leaves the computer and the phone.

type Shell = { ReactNativeWebView?: { postMessage(text: string): void } };

export function report(what: string, error?: unknown): void {
  console.warn(what, error ?? "");
  const why = error instanceof Error ? `${error.name}: ${error.message}` : error ? String(error) : "";
  (globalThis as Shell).ReactNativeWebView?.postMessage(`${what}${why && ` (${why})`}`.slice(0, 400));
}

/** For tidying up. React takes the whole game off the screen when something fails while a screen closes, and no picture is worth that. */
export function quietly(tidy: () => void): void {
  try { tidy(); } catch (error) { report("A picture could not be closed", error); }
}
