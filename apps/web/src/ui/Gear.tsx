import { useState } from "react";
import { DISCIPLINE_INFO, MAX_ENHANCEMENT, SLOTS, SLOT_NAMES, bonusOf, canWear, characterStats, enhanceCost, itemById } from "@bell/content";
import type { OwnedItem, Slot } from "@bell/content";
import type { Stats } from "@bell/engine";
import { api } from "../api.ts";
import { SLOT_SIGN } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { StatTable } from "./Ninja.tsx";
import { Failure, Gold, ItemPicture, Person, heroLook, rarityOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

const UNIT: Record<keyof Stats, string> = { hp: "% health", attack: "% attack", defence: "% defence", speed: " speed", crit: "% critical chance" };
const order = (o: OwnedItem) => SLOTS.indexOf(itemById(o.def)!.slot);

export function Gear({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const items = me.items.filter((o) => itemById(o.def)).toSorted((a, b) => order(a) - order(b));
  const worn = (slot: Slot) => items.find((o) => o.id === hero.gear[slot]);
  const [chosen, choose] = useState<string | undefined>(worn("weapon")?.id ?? items[0]?.id);
  const owned = items.find((o) => o.id === chosen), item = owned && itemById(owned.def)!;
  const now = characterStats(hero, me.items), pick = (id: string | undefined) => { choose(id); sound.press(); };

  const detail = () => {
    if (!owned || !item) return <p className="empty">Nothing here yet. Missions reward you with gear.</p>;
    const on = hero.gear[item.slot] === owned.id, fits = canWear(item, hero.discipline), most = owned.enhancement >= MAX_ENHANCEMENT, cost = enhanceCost(item, owned.enhancement);
    const bonus = (n: number) => (Object.entries(bonusOf(item, n)) as [keyof Stats, number][]).filter(([, v]) => v > 0);
    const change = characterStats({ ...hero, gear: { ...hero.gear, [item.slot]: on ? undefined : owned.id } }, me.items);
    return <>
      <div className="scroll">
        <header className="item-head"><ItemPicture id={item.id} enhancement={owned.enhancement} /><div><h2>{item.name}</h2><p className={`rarity ${item.rarity}`}>{rarityOf(item.id)} {SLOT_NAMES[item.slot].toLowerCase()}{item.discipline && `, ${DISCIPLINE_INFO[item.discipline].name}`}</p></div></header>
        <p className="tale">{item.line}</p>
        <ul className="bonuses">{bonus(owned.enhancement).map(([key, v]) => <li key={key}>+{v / 10}{UNIT[key]}{!most && <small> +{bonus(owned.enhancement + 1).find(([k]) => k === key)![1] / 10}{UNIT[key]!.startsWith("%") ? "%" : ""} after the next step</small>}</li>)}</ul>
        {!on && fits && <><h3>{worn(item.slot) ? `Instead of ${itemById(worn(item.slot)!.def)!.name}` : "If you wear it"}</h3><StatTable now={now} then={change} /></>}
        {on && <p className="hint">You are wearing this.</p>}
      </div>
      <footer>
        <Failure>{error}</Failure>
        {fits ? <button className={`button${on ? "" : " gold"}`} disabled={busy} onClick={() => run(async () => { await game.act(() => api.wear({ slot: item.slot, item: on ? null : owned.id })); sound.ward(); })}>{on ? "Take off" : "Wear"}</button> : <p className="why">For {DISCIPLINE_INFO[item.discipline!].name} only</p>}
        {most ? <p className="why">Fully strengthened</p> : (
          <button className="button" disabled={busy || me.gold < cost} onClick={() => run(async () => { await game.act(() => api.enhance(owned.id, owned.enhancement + 1)); sound.shatter(); sound.bell(392, 1.2, 0.14); })}>
            Strengthen to +{owned.enhancement + 1} <Gold>{cost}</Gold>{me.gold < cost && <small>Not enough gold</small>}
          </button>
        )}
      </footer>
    </>;
  };

  return (
    <div className="gear-room">
      <section className="dressed" aria-label="Worn">
        <Person look={heroLook(me, hero)} />
        <ul className="slots">
          {SLOTS.map((slot) => { const o = worn(slot); return (
            <li key={slot}><button className="slot" disabled={!o} aria-pressed={!!o && o.id === chosen} onClick={() => pick(o?.id)}>{o ? <ItemPicture id={o.def} enhancement={o.enhancement} /> : <Sign id={SLOT_SIGN[slot]} />}<small>{SLOT_NAMES[slot]}</small><span className="sr-only">{o ? itemById(o.def)!.name : "empty"}</span></button></li>
          ); })}
        </ul>
      </section>
      <section className="panel bag" aria-label="Your items">
        <h2>Your items <small>{items.length}</small></h2>
        <ul className="scroll">
          {items.map((o) => { const def = itemById(o.def)!; return (
            <li key={o.id}><button className="slot" aria-pressed={o.id === chosen} onClick={() => pick(o.id)}><ItemPicture id={o.def} enhancement={o.enhancement} /><small>{def.name}</small>{hero.gear[def.slot] === o.id && <i className="worn"><Sign id="done" /><span className="sr-only">Worn</span></i>}</button></li>
          ); })}
        </ul>
        <p className="hint">Strengthening never fails. Each step adds a tenth.</p>
      </section>
      <section className="panel detail-panel" aria-label="Chosen item">{detail()}</section>
    </div>
  );
}
