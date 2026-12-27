import { useEffect, useState } from "react";

/** The screen is part of the address, so the browser's back button and bookmarks work. */
const read = () => location.hash.replace(/^#\/?/, "").split("/");

export function useRoute(): [screen: string, detail: string | undefined] {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const listen = () => setRoute(read());
    addEventListener("hashchange", listen);
    return () => removeEventListener("hashchange", listen);
  }, []);
  return [route[0] ?? "", route[1]];
}
export const go = (to: string) => { location.hash = `/${to}`; };
