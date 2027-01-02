/** Whether this game answers there. A host that is still starting shows a page of its own, so the game's name has to be on it. */
export async function answers(address, patience) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), patience);
  try {
    const page = await fetch(`${address}/`, { signal: stop.signal });
    return page.ok && (await page.text()).includes("<title>Shadowtoll");
  } catch { return false; } finally { clearTimeout(timer); }
}

/** Waits for the game. A free server sleeps when nobody plays, and needs about a minute to get up. */
export async function awake(address, asked = answers, { patience = 110_000, pause = 2000 } = {}) {
  for (const end = Date.now() + patience; ;) {
    const left = end - Date.now();
    if (left <= 0) return false;
    // A phone that changes its network in between can leave a question hanging
    if (await asked(address, Math.min(left, 60_000))) return true;
    await new Promise((done) => setTimeout(done, Math.min(pause, Math.max(0, end - Date.now()))));
  }
}
