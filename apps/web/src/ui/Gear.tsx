import { useState } from "react";
import { DISCIPLINE_INFO, MAX_ENHANCEMENT, SLOTS, SLOT_NAMES, canWear, characterStats, enhanceCost, itemById } from "@bell/content";
import type { OwnedItem, Slot } from "@bell/content";
import { betterGear, outdoes } from "../advice.ts";
import { api } from "../api.ts";
import { SLOT_SIGN } from "../art/icons.ts";
import { sound } from "../audio/sound.ts";
import { StatTable } from "./Ninja.tsx";
import { say } from "./Notices.tsx";
import { Failure, Gold, ItemPicture, ItemWords, Person, Scene, Scroll, Tipped, bonusesOf, heroLook, rarityOf, useTask } from "./pieces.tsx";
import type { Game } from "./pieces.tsx";
import { Sign } from "./Sign.tsx";

const order = (o: OwnedItem) => SLOTS.indexOf(itemById(o.def)!.slot);

export function Gear({ game }: { game: Game }) {
  const { me, hero } = game, { busy, error, run } = useTask();
  const items = me.items.filter((o) => itemById(o.def)).toSorted((a, b) => order(a) - order(b));
  const worn = (slot: Slot) => items.find((o) => o.id === hero.gear[slot]);
  const [chosen, choose] = useState<string | undefined>(worn("weapon")?.id ?? items[0]?.id);
  const owned = items.find((o) => o.id === chosen), item = owned && itemById(owned.def)!;
  /** A slot shows only what belongs there. Pressing it again shows everything. */
  const [only, setOnly] = useState<Slot | null>(null), shelf = items.filter((o) => !only || itemById(o.def)!.slot === only);
  const now = characterStats(hero, me.items), better = betterGear(hero, me.items);
  const show = (slot: Slot) => { if (slot === only) return setOnly(null); setOnly(slot); choose((worn(slot) ?? items.find((o) => itemById(o.def)!.slot === slot))?.id); };
  const wearBetter = () => run(async () => { for (const { slot, item } of better) await game.act(() => api.wear({ slot, item: item.id })); sound.play("wear"); say(better.length === 1 ? `You wear ${itemById(better[0]!.item.def)!.name}` : `You wear ${better.length} better pieces`); });

  const detail = () => {
    if (!owned || !item) return <p className="empty">{only ? `Nothing for this place yet: ${SLOT_NAMES[only].toLowerCase()}.` : "Nothing here yet."} Missions reward you with gear.</p>;
    const on = hero.gear[item.slot] === owned.id, fits = canWear(item, hero.discipline), most = owned.enhancement >= MAX_ENHANCEMENT, cost = enhanceCost(item, owned.enhancement);
    const next = bonusesOf(item.id, owned.enhancement + (most ? 0 : 1));
    const change = characterStats({ ...hero, gear: { ...hero.gear, [item.slot]: on ? undefined : owned.id } }, me.items);
    return <>
      <Scroll>
        <header className="item-head"><ItemPicture id={item.id} enhancement={owned.enhancement} /><div><h2>{item.name}</h2><p className={`rarity ${item.rarity}`}>{rarityOf(item.id)} {SLOT_NAMES[item.slot].toLowerCase()}{item.discipline && `, ${DISCIPLINE_INFO[item.discipline].name}`}</p></div></header>
        <p className="tale">{item.line}</p>
        <ul className="bonuses">{bonusesOf(item.id, owned.enhancement).map((b, i) => <li key={b.key}>+{b.amount}{b.unit}{!most && <small> +{next[i]!.amount}{b.unit.startsWith("%") ? "%" : ""} after the next step</small>}</li>)}</ul>
        {!on && fits && <><h3>{worn(item.slot) ? `Instead of ${itemById(worn(item.slot)!.def)!.name}` : "If you wear it"}</h3><StatTable now={now} then={change} /></>}
        {on && <p className="hint">You are wearing this.</p>}
      </Scroll>
      <footer>
        <Failure>{error}</Failure>
        {fits ? <button className={`button${on ? "" : " gold"}`} disabled={busy} onClick={() => run(async () => { await game.act(() => api.wear({ slot: item.slot, item: on ? null : owned.id })); sound.play("wear"); say(on ? `You took off ${item.name}` : `You wear ${item.name}`); })}>{on ? "Take off" : "Wear"}</button> : <p className="why">For {DISCIPLINE_INFO[item.discipline!].name} only</p>}
        {most ? <p className="why">Fully strengthened</p> : (
          <button className="button" disabled={busy || me.gold < cost} onClick={() => run(async () => { await game.act(() => api.enhance(owned.id, owned.enhancement + 1)); sound.play("forge"); say(`${item.name} is now +${owned.enhancement + 1}`); })}>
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
            <li key={slot}><button className={`slot${o ? "" : " bare"}`} aria-pressed={slot === only} onClick={() => show(slot)}>{o ? <Tipped tip={<ItemWords item={o} />}><ItemPicture id={o.def} enhancement={o.enhancement} /></Tipped> : <Sign id={SLOT_SIGN[slot]} />}<small>{SLOT_NAMES[slot]}</small><span className="sr-only">{o ? itemById(o.def)!.name : "empty"}</span>{better.some((b) => b.slot === slot) && <i className="up"><Sign id="better" /><span className="sr-only">, you own something better</span></i>}</button></li>
          ); })}
        </ul>
      </section>
      <section className="panel bag" aria-label="Your items">
        <header><h2>{only ? SLOT_NAMES[only] : "Your items"} <small>{shelf.length}</small></h2>{only && <button className="button small" onClick={() => setOnly(null)}>Show all</button>}</header>
        <Scroll as="ul">
          {shelf.map((o) => { const def = itemById(o.def)!; return (
            <li key={o.id}><button className={`slot ${def.rarity}`} aria-pressed={o.id === chosen} onClick={() => choose(o.id)}><Tipped tip={<ItemWords item={o} />}><ItemPicture id={o.def} enhancement={o.enhancement} /></Tipped><small>{def.name}</small>{hero.gear[def.slot] === o.id ? <i className="worn"><Sign id="done" /><span className="sr-only">Worn</span></i> : canWear(def, hero.discipline) && outdoes(o, worn(def.slot)) && <i className="up"><Sign id="better" /><span className="sr-only">Better than what you wear</span></i>}</button></li>
          ); })}
          {!shelf.length && <li className="empty">None yet. Missions reward you with gear.</li>}
        </Scroll>
        {better.length > 0 ? <button className="button" disabled={busy} onClick={wearBetter}><Sign id="better" />{better.length === 1 ? "Wear the better one" : `Wear ${better.length} better ones`}</button> : <p className="hint">Strengthening never fails. Each step adds a tenth.</p>}
      </section>
      <section className="panel detail-panel" aria-label="Chosen item">{detail()}</section>
    </div>
  );
}
