import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { DISCIPLINE_INFO, RARITY_NAMES, SLOT_NAMES, bonusOf, itemById, pointsAt, spent } from "@bell/content";
import type { Character, Discipline, OwnedItem } from "@bell/content";
import type { Me, TurnResult } from "@bell/contracts";
import type { Element, Stats } from "@bell/engine";
import { RequestFailed } from "../api.ts";
import { faceOf, figureOf } from "../art/cast.ts";
import type { Body } from "../art/cast.ts";
import { itemArt, payArt } from "../art/icons.ts";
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
export const Scene = ({ name, className = "" }: { name: string; className?: string }) => <img className={`scene ${className}`} src={`/art/scenes/${name}.svg`} alt="" draggable={false} />;
/** A foe from head to foot, turned towards the player. */
export const Foe = ({ of }: { of: Body }) => { const { src, size } = figureOf(of); return <img src={src} alt="" draggable={false} style={{ "--size": size } as CSSProperties} />; };

type Layer = readonly [name: string, depth: number];
/**
 * A place painted in layers, 1600 × 900. The layers lean away from the pointer by their depth, so that near things move most.
 * Whatever stands in the picture goes between `behind` and `front`, in layers of depth 0.
 */
export function Backdrop({ behind, front = [], children, className = "" }: { behind: readonly Layer[]; front?: readonly Layer[]; children?: ReactNode; className?: string }) {
  const picture = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The first match is enough to keep everything still
    if (matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return;
    const lean = (e: PointerEvent) => {
      picture.current?.style.setProperty("--px", (1 - (e.clientX / innerWidth) * 2).toFixed(3));
      picture.current?.style.setProperty("--py", (1 - (e.clientY / innerHeight) * 2).toFixed(3));
    };
    addEventListener("pointermove", lean, { passive: true });
    return () => removeEventListener("pointermove", lean);
  }, []);
  const draw = ([name, depth]: Layer) => <img key={name} className={`${name}${depth ? "" : " fixed"}`} src={`/art/scenes/${name}.svg`} alt="" draggable={false} style={{ "--depth": depth } as CSSProperties} />;
  return <div className={`picture ${className}`} ref={picture}>{behind.map(draw)}{children}{front.map(draw)}</div>;
}
/** Fetches pictures that will be wanted next, so that they are there when a door opens. */
export const fetchEarly = (names: readonly string[]) => { for (const name of names) new Image().src = `/art/scenes/${name}.svg`; };
/** Puts something into a backdrop: its middle at x and its foot at y. */
export const at = (x: number, y: number, tall?: number): CSSProperties => ({ left: `${x / 16}%`, bottom: `${(900 - y) / 9}%`, ...(tall && { height: `${tall / 9}%` }) });
/** Leaves on the wind. */
export const Leaves = () => <div className="leaves" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>;

export function ItemPicture({ id, enhancement = 0 }: { id: string; enhancement?: number }) {
  const item = itemById(id);
  return <span className={`item-picture ${item?.rarity ?? ""}`}><img src={dataUrl(itemArt(id))} alt="" draggable={false} />{enhancement > 0 && <b>+{enhancement}</b>}</span>;
}
export const PayPicture = ({ kind }: { kind: "gold" | "xp" }) => <span className={`item-picture pay ${kind}`}><img src={dataUrl(payArt(kind))} alt="" draggable={false} /></span>;

/**
 * Words that appear beside whatever the mouse or the keyboard rests on. Never the only place where something is said:
 * fingers do not hover, so the same words are always one tap away.
 */
export function Tipped({ tip, children, className = "" }: { tip: ReactNode; children: ReactNode; className?: string }) {
  const [box, setBox] = useState<{ x: number; y: number; below: boolean } | null>(null), anchor = useRef<HTMLSpanElement>(null), root = document.getElementById("root");
  const show = () => {
    const a = anchor.current!.getBoundingClientRect(), r = root!.getBoundingClientRect(), below = a.top - r.top < 190;
    setBox({ x: Math.min(Math.max(a.left + a.width / 2 - r.left, 135), r.width - 135), y: (below ? a.bottom + 8 : a.top - 8) - r.top, below });
  };
  return (
    <span className={`tipped ${className}`} ref={anchor} onPointerEnter={(e) => { if (e.pointerType === "mouse") show(); }} onPointerLeave={() => setBox(null)} onPointerDown={() => setBox(null)}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) show(); }} onBlur={() => setBox(null)}>
      {children}
      {box && root && createPortal(<div className={`tip${box.below ? " below" : ""}`} style={{ left: box.x, top: box.y }} aria-hidden="true">{tip}</div>, root)}
    </span>
  );
}
export const rarityOf = (id: string) => { const item = itemById(id); return item ? RARITY_NAMES[item.rarity] : ""; };

// ───────────── Words and numbers ─────────────

export const Gold = ({ children }: { children: number }) => <span className="gold-sum"><Sign id="gold" /><b>{children.toLocaleString("en")}</b><span className="sr-only"> gold</span></span>;
export const Xp = ({ children }: { children: number }) => <span className="xp-sum"><Sign id="xp" /><b>{children.toLocaleString("en")}</b> XP</span>;

export const Panel = ({ title, className = "", children }: { title?: ReactNode; className?: string; children: ReactNode }) => (
  <section className={`panel ${className}`}>{title && <h2>{title}</h2>}{children}</section>
);

const UNIT: Record<keyof Stats, string> = { hp: "% health", attack: "% attack", defence: "% defence", speed: " speed", crit: "% critical chance" };
/** What an item gives at a certain strength, one line for each number. */
export const bonusesOf = (id: string, enhancement: number): { key: keyof Stats; amount: number; unit: string }[] =>
  (Object.entries(bonusOf(itemById(id)!, enhancement)) as [keyof Stats, number][]).filter(([, v]) => v > 0).map(([key, v]) => ({ key, amount: v / 10, unit: UNIT[key] }));
/** The words of an item's tooltip. */
export function ItemWords({ item: { def, enhancement } }: { item: Pick<OwnedItem, "def" | "enhancement"> }) {
  const item = itemById(def)!;
  return <>
    <b>{item.name}{enhancement > 0 && ` +${enhancement}`}</b>
    <small className={`rarity ${item.rarity}`}>{RARITY_NAMES[item.rarity]} {SLOT_NAMES[item.slot].toLowerCase()}{item.discipline && `, ${DISCIPLINE_INFO[item.discipline].name}`}</small>
    {bonusesOf(def, enhancement).map((b) => <span key={b.key}>+{b.amount}{b.unit}</span>)}
  </>;
}
