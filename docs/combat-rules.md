# Combat rules

How fights work in the code today. The values live in [rules.ts](../packages/engine/src/rules.ts), and jutsu in [jutsu.ts](../packages/content/src/jutsu.ts). If this page and the code disagree, the code is right. In the code, elements have older ids: Fire is `ember`, Wind `thorn`, Earth `stone`, Lightning `storm`, Water `tide`.

## A turn, in order

1. The living fighter with the lowest timeline position goes next.
2. Their cooldowns drop by one. Bleed and burn hurt them. Statuses count down, and those at zero end.
3. They gain 10 chakra. A boss with heat gains one heat.
4. They choose an action. It costs chakra, starts its cooldown and adds 15 to the ultimate's charge.
5. An attack resolves in this order: miss check, resonance, damage, resonance effect, the attack's own effects, poise and heat, then counters.
6. Their next turn is set: `time × 100 ÷ speed` further along the timeline.

An action with time 70 brings your next turn sooner, and one with time 130 pushes it back. The timeline on screen uses the same calculation, so it is exact for each fighter's next turn. Dashed entries further ahead assume everyone uses normal-speed actions.

## Damage

```
attack × power, then × 100 ÷ (100 + defence)
× element × resonance × weakened-target bonus
× guard × counter stance × boss heat × sudden death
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
| Lightning, Water | Conduction | +10% | 40% of the damage to every other enemy. Nobody else: +25% instead |
| Water, Fire | Steam | +10% | Target misses 25% of attacks, 2 turns |

## Statuses

At most three helpful and three harmful at once. When a fourth arrives, the one closest to ending makes room. Repeating a status keeps the longer duration and the higher strength.

| Status | Effect |
| --- | --- |
| Guard | Less damage taken |
| Might | More damage dealt |
| Evade | Chance to avoid an attack |
| Riposte | 20% less damage taken, and part of each hit returned |
| Bleed, burn | Damage at the start of each turn. Ignores shields and defence |
| Slow | Turns come later |
| Sunder | Lower defence |
| Blind | Chance to miss |

Nothing ever skips a turn completely. Delays only push it back.

**Durations count the owner's turn starts.** A status you put on yourself loses one count at your very next turn, so `turns: 3` covers two of your own attacks. The text in the game already allows for this.

## Bosses

- **Announced attack.** On every fourth turn the boss prepares, and its next action is the heavy attack. Everyone sees it coming.
- **Poise.** Each hit removes 6, a strong element 10 more, and a resonance 34 more. At zero the announced attack is cancelled, the boss's turn is delayed by 60 and its defence drops 25% for 2 turns. Then the bar refills.
- **Heat** (Kiln Mother). +6% damage per level, up to 5. A Water jutsu removes 2. Guarding her heavy attack removes all of it.

## Levels, points and gear

A fight never looks up a level. The server turns the character into plain stats first ([progression.ts](../packages/content/src/progression.ts)), and those are fixed for the whole fight.

| Source | Effect |
| --- | --- |
| Level | Health and attack grow from 40% of the full value at level 1 to 100% at level 40. Defence, speed and critical chance do not grow |
| Points, 3 per level, at most 30 in one attribute | +1% attack, +1% health, +2% defence, +1 speed or +2% critical chance |
| Gear, 6 places | A few percent each. Strengthening adds a tenth of the item's own bonus per step, up to +10, and never fails |

Enemies are written at full strength and scaled to the mission's level, with an allowance for the points and gear a player has by then. Practice and ranked fights ignore levels, points and gear: everybody has full stats.

## Making sure fights end

From each fighter's 15th turn, their damage rises 10% per turn. After 400 actions the side with more health left, by percentage, wins. In 100,000 random fights the longest took 66 actions.

## Fair and repeatable

- The server decides everything. The browser sends a turn number, an action and a target, nothing else.
- Random numbers come from a secret seed that never leaves the server.
- Each action is stored with a fingerprint of the result. Playing the actions again from the seed must reproduce every fingerprint.
- Any change that could alter a result must raise `ENGINE_VERSION`.
