import { useEffect, useSyncExternalStore } from "react";

/** A short answer to what the player just did. The next one replaces it. */
let now: { id: number; words: string } | null = null, count = 0;
const listeners = new Set<() => void>(), change = (to: typeof now) => { now = to; for (const l of listeners) l(); };
export const say = (words: string) => change({ id: ++count, words });

/** Always on the page, because a screen reader only reads out changes in an area that it already knows. */
export function Notices() {
  const notice = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => now);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => change(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  return <div className="notices" role="status">{notice && <p key={notice.id}>{notice.words}</p>}</div>;
}
