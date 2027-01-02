# Combat rules

How fights work in the code today. The values live in [rules.ts](../packages/engine/src/rules.ts), and jutsu in [jutsu.ts](../packages/content/src/jutsu.ts). If this page and the code disagree, the code is right. In the code, elements have older ids: Fire is `ember`, Wind `thorn`, Earth `stone`, Lightning `storm`, Water `tide`.

## A turn, in order

1. The living fighter with the lowest timeline position goes next.
2. Their cooldowns drop by one. Bleed and burn hurt them. Statuses count down, and those at zero end. Whoever is off balance gets a step closer to standing firm.
3. They gain 10 chakra. A boss with heat gains one heat.
4. They choose an action. It costs chakra, starts its cooldown and adds 15 to the ultimate's charge.
5. An attack resolves in this order: miss check, resonance, damage, combo, resonance effect, the attack's own effects, heat and poise, then what a counter stance returns. A dodged attack is answered at once.
6. Whoever has just lost half of their health gets their second wind.
7. Their next turn is set: `time × 100 ÷ speed` further along the timeline.

An action with time 70 brings your next turn sooner, and one with time 130 pushes it back. The bar on screen uses the same calculation and shows the next turn of each fighter.

## What everybody can always do

| Action | Effect | Time |
| --- | --- | --- |
| Attack | 95% damage, restores 10 chakra | 100 |
| Dodge | Half of all attacks miss until your next turn, and each miss is answered with a counter. The rest does 30% less. Cooldown 1 | 70 |
| Charge | Restores 35 chakra | 100 |

Run ends the fight as a loss. Foes have Guard instead of Dodge, and no Charge.

## Damage

```
attack × power, then × 100 ÷ (100 + defence)
× element × combo × poise × resonance × weakened-target bonus
× guard × cover × counter stance × boss heat × sudden death
× 1.5 if critical, × 96–104% luck
```

Every step rounds down to a whole number. Shields absorb damage before health. The number shown before you act is this calculation without the last line.

Each attack uses exactly four random numbers (blindness, evasion, critical, luck) even when some do not matter. That keeps replays in step.

## Elements

Fire → Wind → Earth → Lightning → Water → Fire. Each beats the next. A fighter's **first** element decides what hurts them.

| | Strong | Weak |
| --- | ---: | ---: |
| Story and bosses | +25% | −15% |
| Ranked | +5% | −3% |

## Resonance

A **ringing** jutsu marks the target with its element. A **detonating** jutsu with a matching element uses up the mark. The order of the two elements does not matter.

| Elements | Name | Hit | Also |
| --- | --- | ---: | --- |
| Same twice | Overtone | +25% | |
| Fire, Wind | Wildfire | +10% | Burns the target and a second enemy: 16% of attack, 3 turns |
| Wind, Earth | Rootbreak | +10% | Defence −30%, 3 turns |
| Earth, Lightning | Shatter | +10% | Destroys the shield first. No shield: +25% instead |
| Lightning, Water | Conduction | +10% | 40% of the damage to every other enemy, less for those in cover. Nobody else: +25% instead |
| Water, Fire | Steam | +10% | Target misses 25% of attacks, 2 turns |

## Combo

Every attack that lands and was not among your last two makes the combo one longer, up to 5. Each step makes the next new attack 6% stronger. Repeating one of the last two starts again at 1 and adds nothing, and a miss ends the combo. Dodge, Charge and jutsu on yourself keep it.

It counts for everybody who has trained: players, rivals and Rei, in duels too. Beasts, bandits and the Kiln Mother have none.

## Poise

Every foe of the story and of practice fights has a stance, shown as a golden bar under their health.

| Taken from the bar | Poise |
| --- | ---: |
| Any blow that lands | 6 |
| 180% power or more | 6 more |
| Strong element | 8 more |
| Resonance | 24 more |
| Final Toll | 30 more |
| Counter after a dodge | 10 |

- **While it stands**, blows do 20% less.
- **When it is empty**, the foe is off balance: an announced attack is cancelled, their next turn is delayed by 40, and blows do 40% more until their second turn from then. Then the bar is full again.
- **Whoever empties it** gets back 8% of their health and 20 chakra.

Players and ranked opponents have no such bar, so both sides of a duel are equal.

## Second wind

Once in a fight, at half health, each foe rallies. A worn stance is whole again, but whoever is already off balance stays so. On top comes something of their own:

| Foe | Second wind |
| --- | --- |
| Straw Sentinel, Slag Hound | Might |
| Road Bandit, Cinder Moth | Harder to hit |
| Deserter Smith | A large shield |
| Hushed Acolyte | A shield and Might |
| Rei Tsuzumi | Might |
| Kiln Mother | A shield, and Open the Kiln is announced |

## Answering a dodged attack

Whoever avoids an attack with Evade strikes back for 50% of attack. It has no element, never crits and does not touch the combo. An attack that misses because of blindness is not answered. Foes that are hard to hit answer too.

## Announced attacks

The Straw Sentinel prepares Whirl on every third turn, the Deserter Smith Anvil Drop and the Kiln Mother Open the Kiln on every fourth. Their next action is that attack, and everybody sees it coming. Dodge it, or break their poise to stop it. An attack that is announced by a second wind always leaves the other side one turn.

## Statuses

At most three helpful and three harmful at once. When a fourth arrives, the one closest to ending makes room. Repeating a status keeps the longer duration and the higher strength.

| Status | Effect |
| --- | --- |
| Guard | Less damage taken |
| Might | More damage dealt |
| Evade | Chance to avoid an attack and strike back |
| Riposte | 20% less damage taken, and part of each hit returned |
| Bleed, burn | Damage at the start of each turn. Ignores shields and defence |
| Slow | Turns come later |
| Sunder | Lower defence |
| Blind | Chance to miss |

Nothing ever skips a turn completely. Delays only push it back.

**Durations count the owner's turn starts.** A status you put on yourself loses one count at your very next turn, so `turns: 3` covers two of your own attacks. The text in the game already allows for this.

## Heat

The Kiln Mother grows hotter: +6% damage per level, one level each turn, up to 5. A Water jutsu removes 2. Guarding against her announced attack, or dodging it, removes all of it.

## Teams

The engine plays 2v2 to 5v5 by the same rules as everything else, with the additions below. You can play them in the training yard under *Teams*, with allies and rivals played by the AI. Fights between people are the next step of the [multiplayer plan](multiplayer-roadmap.md#10-roadmap). The five formats are data in [formats.ts](../packages/content/src/formats.ts). Duels and missions have none of this.

**Rows.** Everybody stands in front or behind, and at least one has to stand in front. Anybody can strike anybody, but those behind are covered:

- Blows against the back row do **22% less**. So does the spark of Conduction.
- Each living fighter in front covers two behind in full. With more behind, all of them share what there is:

| | 1 behind | 2 behind | 3 behind | 4 behind |
| --- | ---: | ---: | ---: | ---: |
| 1 in front | 22% | 22% | 14% | 11% |
| 2 in front | 22% | 22% | 22% | |

- When the last one in front falls, the cover is gone.

Burn and bleed are not softened.

**Who stands where.** In fights between AI teams, a single Taijutsu fighter does best alone in front, and two do best side by side. Without one, big teams do better with two in front. `suggestRows` follows this, and a team may choose otherwise.

**A fair start.** Whoever acts second gets 10 extra chakra in return. In a duel that is the opponent. Between teams it is one person only: whoever of the other side waits longest for their first turn.

**The AI in a team** counts how many blows each foe would still take, cover included, and its whole side goes for the one who would fall first. Alone against several it chooses as before.

## Levels, points and gear

A fight never looks up a level. The server turns the character into plain stats first ([progression.ts](../packages/content/src/progression.ts)), and those are fixed for the whole fight.

| Source | Effect |
| --- | --- |
| Level | Health and attack grow from 40% of the full value at level 1 to 100% at level 40. Defence, speed and critical chance do not grow |
| Points, 3 per level, at most 30 in one attribute | +1% attack, +1% health, +2% defence, +1 speed or +2% critical chance |
| Gear, 6 places | A few percent each. Strengthening adds a tenth of the item's own bonus per step, up to +10, and never fails |

Enemies are written at full strength and scaled to the mission's level, with an allowance for the points and gear a player has by then. Practice and ranked fights ignore levels, points and gear: everybody has full stats.

## Making sure fights end

From each fighter's 30th turn, their damage rises 10% per turn. After 400 actions the side with more health left, by percentage, wins. If both have exactly the same, a ranked fight is a **draw**, and a mission or practice fight is not won. In 100,000 random fights of all kinds, 5v5 included, the longest took 186 actions.

## Fair and repeatable

- The server decides everything. The browser sends a turn number, an action and a target, nothing else.
- Random numbers come from a secret seed that never leaves the server.
- Each action is stored with a fingerprint of the result. Playing the actions again from the seed must reproduce every fingerprint.
- Any change that could alter a result must raise `ENGINE_VERSION`.
