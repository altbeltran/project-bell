// Finds the computer that the game runs on, in the same Wi-Fi as this phone. Nothing outside the home network is ever asked.
export const PORT = 5173;

/** What somebody typed, as an address: "192.0.2.7" becomes "http://192.0.2.7:5173". Nothing, if it cannot be one. */
export function addressOf(typed) {
  const [, kind = "http://", host, port, rest] = /^\s*(https?:\/\/)?([a-z0-9.-]+?)(:\d{1,5})?(\/.*)?\s*$/i.exec(typed) ?? [];
  if (!host || (rest && rest !== "/")) return null;
  return `${kind.toLowerCase()}${host.toLowerCase()}${port ?? (/^https/i.test(kind) ? "" : `:${PORT}`)}`;
}

/** Everybody who can be in the same home network, and those with a number close to this phone's first. */
export function neighbours(ip) {
  const own = /^(\d+\.\d+\.\d+)\.(\d+)$/.exec(ip ?? "");
  if (!own || !/^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(ip)) return [];
  const self = Number(own[2]);
  return Array.from({ length: 254 }, (_, i) => i + 1).filter((n) => n !== self).sort((a, b) => Math.abs(a - self) - Math.abs(b - self)).map((n) => `http://${own[1]}.${n}:${PORT}`);
}

/** Whether this game answers there. Other programs can use the same port, so its name has to be on the page. */
export async function answers(address, patience) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), patience);
  try {
    const page = await fetch(`${address}/`, { signal: stop.signal });
    return page.ok && (await page.text()).includes("<title>Shadowtoll");
  } catch { return false; } finally { clearTimeout(timer); }
}

/** Asks everybody, 48 at a time, and ends with the first who answers. */
export async function search(ip, asked = answers, { together = 48, patience = 1500 } = {}) {
  const all = neighbours(ip);
  for (let i = 0; i < all.length; i += together) {
    const some = all.slice(i, i + together), said = await Promise.all(some.map((a) => asked(a, patience))), at = said.indexOf(true);
    if (at >= 0) return some[at];
  }
  return null;
}
