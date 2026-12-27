import { useState } from "react";
import { DISCIPLINE_INFO, MAX_ENHANCEMENT, SLOTS, SLOT_NAMES, canWear, characterStats, enhanceCost, itemById } from "@bell/content";
import type { OwnedItem, Slot } from "@bell/content";
import { api } from "../api.ts";
import { SLOT_SIGN } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { StatTable } from "./Ninja.tsx";
import { Failure, Gold, ItemPicture, ItemWords, Person, Scene, Tipped, bonusesOf, heroLook, rarityOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

const KINDS = { all: "All", weapon: "Weapons", armour: "Armour", charm: "Charms" } as const;
type Kind = keyof typeof KINDS;
const kindOf = (slot: Slot): Kind => (slot === "weapon" || slot === "charm" ? slot : "armour");
const order = (o: OwnedItem) => SLOTS.indexOf(itemById(o.def)!.slot);

export function Gear({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const items = me.items.filter((o) => itemById(o.def)).toSorted((a, b) => order(a) - order(b));
  const worn = (slot: Slot) => items.find((o) => o.id === hero.gear[slot]);
  const [chosen, choose] = useState<string | undefined>(worn("weapon")?.id ?? items[0]?.id);
  const owned = items.find((o) => o.id === chosen), item = owned && itemById(owned.def)!;
  const [kind, setKind] = useState<Kind>("all"), shelf = items.filter((o) => kind === "all" || kindOf(itemById(o.def)!.slot) === kind);
  const now = characterStats(hero, me.items), pick = (id: string | undefined) => { choose(id); sound.press(); };

  const detail = () => {
    if (!owned || !item) return <p className="empty">Nothing here yet. Missions reward you with gear.</p>;
    const on = hero.gear[item.slot] === owned.id, fits = canWear(item, hero.discipline), most = owned.enhancement >= MAX_ENHANCEMENT, cost = enhanceCost(item, owned.enhancement);
    const better = bonusesOf(item.id, owned.enhancement + (most ? 0 : 1));
    const change = characterStats({ ...hero, gear: { ...hero.gear, [item.slot]: on ? undefined : owned.id } }, me.items);
    return <>
      <div className="scroll">
        <header className="item-head"><ItemPicture id={item.id} enhancement={owned.enhancement} /><div><h2>{item.name}</h2><p className={`rarity ${item.rarity}`}>{rarityOf(item.id)} {SLOT_NAMES[item.slot].toLowerCase()}{item.discipline && `, ${DISCIPLINE_INFO[item.discipline].name}`}</p></div></header>
        <p className="tale">{item.line}</p>
        <ul className="bonuses">{bonusesOf(item.id, owned.enhancement).map((b, i) => <li key={b.key}>+{b.amount}{b.unit}{!most && <small> +{better[i]!.amount}{b.unit.startsWith("%") ? "%" : ""} after the next step</small>}</li>)}</ul>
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
      {item && item.slot !== "weapon" && <Scene name="outfitter" />}
      <section className="dressed" aria-label="Worn">
        <Person look={heroLook(me, hero)} />
        <ul className="slots">
          {SLOTS.map((slot) => { const o = worn(slot); return (
            <li key={slot}><button className="slot" disabled={!o} aria-pressed={!!o && o.id === chosen} onClick={() => pick(o?.id)}>{o ? <Tipped tip={<ItemWords item={o} />}><ItemPicture id={o.def} enhancement={o.enhancement} /></Tipped> : <Sign id={SLOT_SIGN[slot]} />}<small>{SLOT_NAMES[slot]}</small><span className="sr-only">{o ? itemById(o.def)!.name : "empty"}</span></button></li>
          ); })}
        </ul>
      </section>
      <section className="panel bag" aria-label="Your items">
        <h2>Your items <small>{items.length}</small></h2>
        <div className="kinds" role="group" aria-label="Show">{(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} aria-pressed={k === kind} onClick={() => { setKind(k); sound.press(); }}>{KINDS[k]}</button>)}</div>
        <ul className="scroll">
          {shelf.map((o) => { const def = itemById(o.def)!; return (
            <li key={o.id}><button className={`slot ${def.rarity}`} aria-pressed={o.id === chosen} onClick={() => pick(o.id)}><Tipped tip={<ItemWords item={o} />}><ItemPicture id={o.def} enhancement={o.enhancement} /></Tipped><small>{def.name}</small>{hero.gear[def.slot] === o.id && <i className="worn"><Sign id="done" /><span className="sr-only">Worn</span></i>}</button></li>
          ); })}
          {!shelf.length && <li className="empty">None yet. Missions reward you with gear.</li>}
        </ul>
        <p className="hint">Strengthening never fails. Each step adds a tenth.</p>
      </section>
      <section className="panel detail-panel" aria-label="Chosen item">{detail()}</section>
    </div>
  );
}
