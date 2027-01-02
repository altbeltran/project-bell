# How to add a jutsu

A jutsu is one line of data, one small sign and one look. The button, the description, the preview and the enemy AI all work from the data.

**Names in the code.** Players see new names, but the ids stay, because recorded fights contain them: `ember` is Fire, `thorn` Wind, `stone` Earth, `storm` Lightning, `tide` Water; `edge` is Weapon Arts, `weaver` Ninjutsu, `veil` Genjutsu, `warden` Taijutsu.

## 1. Write the line

In [jutsu.ts](../packages/content/src/jutsu.ts), add it to a discipline or an element:

```ts
{ id: "ash-veil", name: "Ash Veil", element: "ember", power: 90, chakra: 20, cooldown: 3, time: 95,
  target: "enemy", effects: [RING, status("blind", 2, 15)] },
```

| Field | Meaning | Usual range |
| --- | --- | --- |
| `id` | Permanent. Saved in every recorded fight, so never rename or reuse it | |
| `element` | An element, or `"attuned"` for the player's first one | |
| `power` | Percent of attack. 0 for a jutsu that does no damage | 90–280 |
| `chakra` | Cost | 15–45 |
| `cooldown` | Own turns before it can be used again | 1–5 |
| `time` | 100 is normal, lower acts again sooner | 60–130 |
| `effects` | From the list below | |

| Effect | Example |
| --- | --- |
| `RING`, `DETONATE` | The two halves of a resonance |
| `status(id, turns, amount, on)` | `status("might", 3, 20, "self")`. On yourself, add one to the turns you want |
| `{ type: "shield", percent }` | Percent of attack |
| `{ type: "delay", amount }` | 40 is a large delay |
| `{ type: "exploit", percent }` | Bonus against a weakened target |

Combo and poise come by themselves. A jutsu with 180 power or more shakes a stance twice as much, and so does one that sets off a resonance or strikes a weak element, see [combat rules](combat-rules.md).

Each build must keep **eight** jutsu: four from the discipline and two per element. So a new jutsu replaces an old one until players can choose their own set in milestone 2. The order in the list is also the order in which a character learns them.

Then draw its sign on a 48 × 48 grid in [icons.ts](../apps/web/src/art/icons.ts), under the same id. A test fails if it is missing.

## 2. Give it a look

A look says what is seen around the fighters. It never changes what happens. In [looks.ts](../apps/web/src/stage/looks.ts), add it under the same id:

```ts
"ash-veil": {
  cast: [ground()],                                                              // the seal under the caster
  travel: [{ book: "mist", at: "me", to: ["foe", 0, 0], ms: 260 }], arrive: 250, // the blow lands after 250 ms
  hit: [{ book: "cinder", at: "foe", ms: 600 }, behind(0.9)],                    // behind() is the burst of the element
},
```

- `book` is a drawing. See all of them with their frames at `/gallery.html?show=effects`. Its colours follow the element.
- What fills its middle needs `layer: "back"`, or it hides whoever is struck.
- A drawing that repeats needs `ms`, or it never ends.
- For a jutsu on oneself, use `self` instead of `hit`.

**A new drawing** goes into [signs.ts](../apps/web/src/fx/signs.ts): the room it needs, how many frames, and a function that paints the moment `k` from 0 to 1. The line around it is added for you. Use `dice` for anything random, so that every frame and every fight looks the same.

Watch it with `npm run dev` at `/jutsu.html`, where every jutsu can be played in each element and slowly. Without a look of its own, a jutsu shows the plain blow of its element, and a test fails.

## 3. Check it

```
npm run test:rules
npm run balance
npm run fuzz
```

`balance` fails if any discipline or element leaves 45–55%. Change power first, by about 5 at a time, then cooldown. Both sides are played by a simple AI, so a pass means "not obviously broken", not "fun".

## 4. Finish

- Play it: `npm run dev`. Read the description as a new player would.
- If you changed an existing jutsu, raise `CONTENT_VERSION` in [index.ts](../packages/content/src/index.ts). Running fights keep the numbers they started with.
- **New kind of effect?** Add it to `Effect` in [types.ts](../packages/engine/src/types.ts). The type-check then lists every place that must handle it. Write a test for it, and raise `ENGINE_VERSION` if old fights could now end differently.
