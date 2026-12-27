import { memo, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { RARITY_NAMES, itemById, pointsAt, spent } from "@bell/content";
import type { Character, Discipline } from "@bell/content";
import type { Me, TurnResult } from "@bell/contracts";
import type { Element } from "@bell/engine";
import { RequestFailed } from "../api.ts";
import { faceOf } from "../art/cast.ts";
import type { Body } from "../art/cast.ts";
import { itemArt } from "../art/icons.ts";
import { dataUrl, svg } from "../art/pen.ts";
import { LAYERS, drawPerson, playerLook } from "../art/person.ts";
import type { PersonLook } from "../art/person.ts";
import { Sign } from "./Sign.tsx";

/** What every screen in the village can do. The server decides the result of each. */
export interface Game {
  me: Me;
  hero: Character;
  /** Sends a change and shows the player's new state. */
  act: (change: () => Promise<Me>) => Promise<void>;
  /** Starts a fight and goes to it. */
  fight: (start: () => Promise<TurnResult>) => Promise<void>;
}

/** Runs one request at a time and keeps what went wrong. */
export function useTask() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const run = async (job: () => Promise<unknown>): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try { await job(); return true; } catch (e) {
      if (e instanceof RequestFailed && e.body?.error === "signed_out") location.reload();
      setError((e as Error).message);
      return false;
    } finally { setBusy(false); }
  };
  return { busy, error, run };
}
export const Failure = ({ children }: { children: string | null }) => children && <p role="alert" className="failure">{children}</p>;

// ───────────── The player ─────────────

/** From the academy, from the forge, or from the Kiln Mother. */
export function weaponTier(me: Me, hero: Character): number {
  const worn = me.items.find((i) => i.id === hero.gear.weapon), item = worn && itemById(worn.def);
  return item ? { common: 1, fine: 2, rare: 3 }[item.rarity] : 1;
}
/** At the Training Yard players borrow other disciplines, along with plain weapons. */
export const heroLook = (me: Me, hero: Character, as: { discipline: Discipline; elements: readonly Element[] } = hero): PersonLook =>
  playerLook(hero.appearance, as.discipline, as.elements, as.discipline === hero.discipline ? weaponTier(me, hero) : 1);
export const pointsLeft = (hero: Character) => pointsAt(hero.level) - spent(hero.attributes);

// ───────────── Pictures ─────────────

/** Somebody standing and breathing. Decoration: the text around it says who it is. */
export const Person = memo(({ look, className = "" }: { look: PersonLook; className?: string }) => {
  const key = JSON.stringify(look);
  const layers = useMemo(() => { const art = drawPerson(look); return LAYERS.filter((k) => art[k]).map((k) => [k, dataUrl(svg(art[k]))] as const); }, [key]);
  return <div className={`person ${className}`} aria-hidden="true">{layers.map(([k, src]) => <img key={k} className={k} src={src} alt="" draggable={false} />)}</div>;
}, (a, b) => a.className === b.className && JSON.stringify(a.look) === JSON.stringify(b.look));

export const Face = ({ of, className = "" }: { of: Body; className?: string }) => <img className={`face ${className}`} src={faceOf(of)} alt="" draggable={false} />;
export const Scene = ({ name }: { name: string }) => <img className="scene" src={`/art/scenes/${name}.svg`} alt="" draggable={false} />;

export function ItemPicture({ id, enhancement = 0 }: { id: string; enhancement?: number }) {
  const item = itemById(id);
  return <span className={`item-picture ${item?.rarity ?? ""}`}><img src={dataUrl(itemArt(id))} alt="" draggable={false} />{enhancement > 0 && <b>+{enhancement}</b>}</span>;
}
export const rarityOf = (id: string) => { const item = itemById(id); return item ? RARITY_NAMES[item.rarity] : ""; };

// ───────────── Words and numbers ─────────────

export const Gold = ({ children }: { children: number }) => <span className="gold-sum"><Sign id="gold" /><b>{children.toLocaleString("en")}</b><span className="sr-only"> gold</span></span>;
export const Xp = ({ children }: { children: number }) => <span className="xp-sum"><Sign id="xp" /><b>{children.toLocaleString("en")}</b> XP</span>;

export const Panel = ({ title, className = "", children }: { title?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`panel ${className}`}>{title && <h2>{title}</h2>}{children}</section>
);
