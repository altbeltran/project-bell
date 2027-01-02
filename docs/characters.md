# Characters and looks

How a ninja is put together, how to add a piece, and what is still missing. The style itself is in the [art direction](02-art-direction.md#3-characters).

![The creator](images/creator.webp)

## 1. How it works

```mermaid
flowchart LR
  M["Manifest<br/>content/wardrobe.ts"] --> R["Rules<br/>content/appearance.ts"]
  R --> S["Server<br/>checks and saves"]
  R --> C["Creator<br/>shows locks"]
  S -- "ids only" --> L["playerLook"]
  C -- "draft" --> L
  M --> L
  L --> D["drawPerson<br/>9 layers"]
  D --> P["Person, Face<br/>every screen"]
  D --> F["createFigure<br/>fights"]
```

- **A look is a list of ids**, one for each of 26 places: `{ hair: "ponytail", outfit: "duellist", lower: "wide", … }`. No picture is ever stored.
- **One function draws everybody.** `drawPerson` turns ids into nine layers. Menus stack them as images, and fights turn the same layers into textures. So the creator, village, profile, gear, training, map, top bar, fights, victory and defeat cannot disagree about what somebody looks like.
- **Looks never touch the rules.** The weapon a player shows is not the weapon that fights: that comes from their gear and discipline. A test starts the same fight with two different looks and compares the fighters.

| File | What it holds |
| --- | --- |
| `packages/content/src/wardrobe.ts` | The manifest: every place, piece, layer, clash and unlock |
| `packages/content/src/appearance.ts` | Rules: what is unlocked, what goes together, random looks, reading old saves |
| `packages/content/src/archetypes.ts` | Eight ready-made ninjas, as lists of ids |
| `apps/server/src/characters.ts` | Checks looks against what the database knows, then saves them |
| `apps/web/src/art/rig.ts` | Skeleton: joints, builds, stances |
| `apps/web/src/art/{outfits,lower,shoes,extras,weapons,headwear,hair,head,auras}.ts` | One list of drawings for each kind of piece |
| `apps/web/src/art/person.ts` | Puts the layers together. Knows no single piece. `drawParts` gives the same person in 18 parts with straight limbs, for the new animations |
| `apps/web/src/art/showcase.ts` | How each piece is framed on its button |
| `apps/web/src/ui/Create.tsx`, `Mirror.tsx` | The creator, for new ninja and for later changes (`#/looks`) |
| `apps/web/src/stage/mirror.ts`, `motion/clips/mirror.ts` | The living ninja in it, and the nine movements that only they have |

## 2. The canvas, the layers and the joints

Every drawing uses the same canvas: **480 × 720**, feet at y = 700, facing right, transparent background. From back to front:

| Layer | Turns around | Holds |
| --- | --- | --- |
| `aura` | 248, 690 | Light, flames and rings behind the body |
| `back` | 241, 200 | Hair behind the head, scarf ends, headband tails, scroll, cape, the back of a coat |
| `farArm` | 288, 218 | The arm behind the body, with its sleeve, guard and weapon |
| `farLeg`, `nearLeg` | 270, 352 and 225, 354 | Trousers, shins, footwear, knee pads, guards |
| `torso` | 246, 362 | Neck, upper clothing, skirt, sash, beads, straps |
| `head` | 248, 188 | Face, hair in front, headwear, mask, earrings |
| `arm` | 207, 220 | The arm in front, with the weapon |
| `float` | 250, 320 | Whatever hovers in front: paper seals, drops, embers |

**Attachment points** come from `rig.ts`, never from numbers inside a piece:

| Point | Where | Used by |
| --- | --- | --- |
| Shoulder, elbow, hand | `jointsOf(look, "near" or "far")` | Sleeves, guards, gloves, plates, every weapon |
| Hip, knee, ankle | `legOf(look, "near" or "far")` | Trousers, footwear, knee pads, shin guards |
| Shoulders, waist, hips | `fitOf(look)`: `L`, `R`, `w`, `h` around the middle `c` | Outfits, scarf, beads, belts, cape |
| Band around the head | y = 117 to 148, on the grid of the head | Headwear, and the shadow it throws |

The two builds have different widths, and each weapon has its own stance. A piece that starts from these points fits all of them.

**Everything above the hips has a drawing grid of its own.** There the hips lie at 247, 406. `RAISE` in `rig.ts` then sets the finished upper body, a little smaller, on the long legs, whose hips lie at 247, 350 on the canvas. So all pieces for head, trunk and arms keep their numbers, and trousers and shoes are drawn on the canvas itself. Code that needs a point of the upper body on the canvas asks `raised(point)`, and for a point on the head, such as the knot of a ponytail, `raised(onHead(point))`. `HEAD` in `head.ts`, `HAND` and `FOOT` in `person.ts` set the size of the head, hands and feet.

**Nobody draws shadows, light or the thick contour by hand.** The pen adds them to every shape with an outline of 2.6 units or more. A shape that should only thicken the contour, such as a lock behind the head, goes through `p.behind(…)`. Whoever needs the finished drawing with its contour takes `p.art`.

## 3. The manifest

```ts
shoulders: {
  name: "Shoulders", group: "extras", layers: ["farArm", "arm"],
  pieces: {
    none: NONE,
    plates: {
      name: "Shoulder plates",
      unlock: { level: 5 },
      clashes: [{ with: { outfit: ["sentinel", "kilnfire"] }, why: "This outfit has shoulder armour of its own" }],
    },
  },
},
```

| Field | Meaning |
| --- | --- |
| `group` | The tab in the creator |
| `layers` | Where the piece is drawn. A test compares this with what the drawing really changes |
| `colour` | The place is a choice of colours and is shown as swatches |
| `unlock` | `level`, `mission` or `element`. **One of them is enough**, and so is owning the piece. Left out, the piece is free |
| `clashes` | What it cannot be worn with, and the sentence players read. With `only`, the clash counts just while those pieces are worn too: tall boots clash with the Sentinel, but only as long as its own leg armour is on |

Canvas and origin are the same for every piece and stand once at the top of the file. Variants are other places: upper clothing comes in any `cloth` colour, lower clothing in any `lowerCloth` colour, any hair in any `hairColor`. Trims follow the ninja's elements.

### What is in it

| | Pieces | Of these, to be earned |
| --- | --- | --- |
| Body | 2 builds, 6 skins, 3 face shapes, 6 voices | |
| Face | 6 eye shapes, 6 eye colours, 5 eyebrows, 5 mouths, 5 markings | 1 |
| Hair | 13 styles, 8 colours | |
| Clothes | 8 upper and 7 lower pieces, 7 kinds of footwear. 10 colours, chosen apart for upper and lower | 6 |
| Headwear | 7 pieces, 3 masks, 2 earrings | 3 |
| Extras | 15: neck, shoulders, arms, belt, legs, back | 4 |
| Weapon looks | 5, besides the equipped weapon | 3 |
| Auras | 6 | 6. The one of your own element is open from the start |

**"Matching"** is the first choice for lower clothing and its colour. It means the lower half that belongs to the upper clothing, and it draws exactly what an outfit looked like when it was one piece.

Locked pieces can be **tried on** in the creator. The mirror shows them, a line says how to earn them, and saving leaves them out.

### The mirror

The ninja in the creator is alive, with the skeleton, the face and the aura they have in a fight (`stage/mirror.ts`). The Ninja room shows them in the same way.

- **They breathe, blink, look after the finger or the mouse, and find something to do** every few seconds: look down at their clothes, go through their hair, stretch, wave, hop, twirl the weapon, do a somersault.
- **They answer what the player picks.** A new weapon is swung, new shoes are tapped on the ground, clothes are looked at from both sides, an aura flares up. Hair and face get a nod up close. Random and ready-made looks arrive in a puff of smoke.
- **The stand glows in the colour of the element.** Whoever picks an element without wearing an aura is lent the aura of that element for about three seconds.
- **Five buttons show moves of a fight,** two others turn the ninja and bring the mirror closer. A tap on the ninja does something at random, and a drag turns them.
- **The buttons for auras are small mirrors:** the same ninja, moving, in each aura. One of them is drawn per frame.
- **Only what changed is drawn again.** Every part of the body is kept by what is on it, and a new outfit is brought to the graphics chip two parts at a time.
- Without WebGL, or for people who asked for less movement, a still picture stands there, and the buttons show poses.

### Ready-made ninjas

![The eight archetypes](images/archetypes.webp)

| Archetype | Element and discipline | A beginner still has to earn |
| --- | --- | --- |
| Wind | Wind, Weapon Arts | Twin blades (level 8) |
| Fire | Fire, Taijutsu | Shoulder plates (level 5) |
| Water | Water, Genjutsu | |
| Lightning | Lightning, Ninjutsu | |
| Earth | Earth, Taijutsu | Plated skirt (level 6) |
| Weapon specialist | Any element, Weapon Arts | Arm guards (level 2), iron shoes (level 7) |
| Shadow assassin | Any | Hood (mission "The Toll Thieves"), Night guard (level 10) |
| Medical ninja | Any | |

- An archetype is **nothing but a choice of pieces** that anybody could make by hand. It adds no rules and no strength.
- For a new ninja it also sets the build, the element and the discipline. Later, under "Change looks", it only changes clothes. Face, skin and hair are never touched.
- Pieces that are not earned yet are left out, and the creator names them.
- **Shadow assassin and Medical ninja are looks only.** The game has neither shadow techniques nor healing, and the creator says so.
- Rivals in the Mirror Dojo wear the archetype of their first element. The people of the story keep the clothes they had.

## 4. Saving, and what the server checks

| Request | What happens |
| --- | --- |
| `POST /api/character` | Creates the ninja, with looks. Only pieces open at level 1 with the chosen element are accepted |
| `POST /api/character/appearance` | Changes the looks of an existing ninja |
| `GET /api/me` | Sends the looks, and which pieces the account owns (`cosmetics`) |

1. The shape is checked first: every place, only known ids, nothing extra. Otherwise 400.
2. Then level, finished missions, elements and owned pieces are read **from the database**. The browser is never asked. A locked piece or a clash gives 409, with the reason.
3. Owned pieces are rows in `cosmetics_owned`, one for each account and piece, such as `outfit.kilnfire`. They are kept **apart from the looks**: taking a piece away or refunding it never rewrites a character, and wearing a piece never proves that it is owned.

No migration was needed. Looks are a `jsonb` column, and `cosmetics_owned` has been in the schema from the start.

**Older characters keep working.** The first saves had one expression, one headband and one accessory. `completeAppearance` translates them when they are read, fills new places with what looks the same as before, and takes off pieces that no longer exist. Tall boots used to be in one list with the shin guards. Saves with `legs: "boots"` now read as `shoes: "boots"`. They are written in the new form when the player next saves.

## 5. Adding a piece

1. **Manifest:** add the id to its place in `wardrobe.ts`. The type checker now lists every drawing that is missing.
2. **Drawing:** add it to the list of its kind, starting from the attachment points.
3. **Look at it:** run `npm run dev` and open `/gallery.html?show=wardrobe&place=shoulders&whole`. Add `&frame=broad` for one build or `&size=300` for larger pictures. `?show=crowd` puts it on random people.
4. **Test:** `npm run test:rules` draws the piece on both builds and checks its layers, its button and its fallback.

The renderer, the creator and the server need no change.

### Specification by kind

| Kind | File | Layers | Rules |
| --- | --- | --- | --- |
| Hairstyle | `hair.ts` | `back`, `head` | Locks as numbers: where it grows, two places that pull it, the tip, half its width at the root and in the middle, and how far a second point leans out to the left (below 0) or right. Add locks to `BACK`, `CROWN` and `FRINGE`. Later ones lie on top. Between the eyes the fringe ends above y = 160, and at the outer corner of the near eye at about 166, so that the eyes stay free. Beside the near eye, roots stay at x = 208 or before. `CAP` covers the skull under the roots, and `flatCap` is the one for flat hats |
| Upper clothing | `outfits.ts` | `torso`, `arm`, `farArm`, `back` | `body` between shoulders and hips. It says when the skirt is drawn, over or under the rest. Sleeves are values, not drawings. The lower half that belongs to it is its `skirt`, open in front, and its `tail` hangs behind the legs. `panel` and `ribbon` draw such cloth with hem and folds |
| Lower clothing | `lower.ts` | `farLeg`, `nearLeg`, `torso` | `hang` is what falls from the belt, `leg` covers one leg from the hip on. Must fit under all eight upper pieces. Lines run along the leg, because the knee bends the drawing |
| Footwear | `shoes.ts` | `farLeg`, `nearLeg` | `foot` turns at the ankle, `shaft` lies around the calf. The sole is always 50 below the ankle, so that everybody stands on the same ground |
| Headwear | `headwear.ts` | `head`, at times `back` | Follows the band around the head and brings its own shadow. `flat` presses the hair down |
| Extras | `extras.ts` | As in the manifest | Drawn over any clothes. Where clothes already have such a part or cover it, name a clash. Things on the back that must not bend are listed in `STIFF` |
| Weapon | `weapons.ts` | `arm`, `farArm` | Drawn from the hand. Swords are a line in `swordOf`, everything else is a drawing. Needs a stance and a pose in `rig.ts`. At most 285 units from the hand |
| Aura | `auras.ts` | `aura`, `float` | Thins out before the edge of the canvas. In front of the body only small things. The flames are one moment of the living fire, worked out in `fire.ts` |
| Eyes, brows, nose, mouth | `face.ts` | `head` | Numbers and paths in one table for each. Moods replace them for a moment. Brows and upper lids come after the hair |
| Jaw, ears, marks, beards, masks | `head.ts` | `head` | Outlines keep ear, nose and chin where they are, so that every mask and beard fits |

## 6. Movement

| Moment | In menus | In fights |
| --- | --- | --- |
| Idle | In the creator and the Ninja room like in fights, and much more, see [The mirror](#the-mirror). Elsewhere breathing, hair and scarf (CSS) | A stance for each kind of weapon, breathing and blinking |
| Attack, cast, guard, hurt, victory | The same clips in the mirror | Clips on a skeleton of 17 bones with elbows and knees |
| Defeat | Pained face on the result screen | The knees give way, then the back meets the ground |
| Faces | Hurt, battle cry, joy | The same, and focus and blinking. The clip says when |

### The 18 clips

| Group | Clips |
| --- | --- |
| Moving | `idle`, `walk`, `run`, `dash`, `jump` |
| Striking | `strike`, `special` |
| Jutsu | `cast`, `cast-heavy`, `seal`, `charge` |
| Defending | `dodge`, `block`, `brace` |
| Being hit | `hit`, `hit-heavy` |
| The end | `victory`, `defeat` |

`dash` is the run-up of a fight, `seal` is a jutsu for oneself, and `brace` is a blow that lands on a guard. Everybody uses `run` to come onto the field. In the village, people without a fight to go to have a calmer `walk` and `idle` of their own (`motion/clips/town.ts`): upright, with loose arms.

People fight in one of eight styles, chosen by what they hold: `sword`, `knife`, `twin`, `fists`, `staff`, `maul`, `fan` or `palm`. A style has its own stance and basic blow, and fits the other clips to the weapon. Two more styles belong to foes only: `thief` and `bell`. Beasts have the same list of clips and a skeleton of their own.

Besides that list, every style has two more blows (`motion/clips/blows.ts`), and the three take turns. Jutsu and ultimates have clips of their own, which work with every weapon. Each foe has a clip for each of its own attacks, such as `pounce` or `raking-coals`. The clip has the name of the action, and its first pose must look like no other pose of the same foe.

| File in `apps/web/src/motion` | What it does |
| --- | --- |
| `clips/shared.ts` | The movements that everybody shares, as data: at this moment, this angle. Also faces, and marks such as "hit" and "step" |
| `clips/styles.ts` | What each kind of weapon does differently |
| `clips/blows.ts` | The second and the third blow of each style |
| `clips/skills.ts` | The movements of the jutsu |
| `clips/ultimates.ts` | The movements of the four ultimates |
| `clips/foes.ts` | The attacks that only a bandit, a smith or an acolyte has |
| `clips/hound.ts`, `moth.ts`, `sentinel.ts`, `kiln.ts` | All clips of one beast |
| `beasts.ts` | From a pose to the bones of a beast. Paws stay where they stand |
| `creature.ts` | Which piece of a beast hangs on which bone |
| `pose.ts` | Turns those keys into a pose for any moment |
| `animator.ts` | Plays clips, changes between them softly, reports marks |
| `skeleton.ts` | From a pose to bones. Finds the knees |
| `bend.ts` | From bones to a bent picture |
| `spring.ts` | Hair and cloth that follow |
| `blade.ts` | Where the edge of a weapon is |
| `net.ts` | Turns drawings into pictures on nets that can be bent |
| `actor.ts` | Puts a person on the screen. Only this file, `creature.ts` and `net.ts` know PixiJS |

Which clip shows which action or event is written in one table, `apps/web/src/stage/moves.ts`.

**To change or add a clip:**

1. Write its keys in `clips/shared.ts`, or in `clips/styles.ts` if it belongs to one weapon. A key names only what changes, and the first and last pose are the stance.
2. Run `npm run dev`, open `/motion.html?clip=strike` and watch it at a tenth of the speed.
3. See all moments side by side with `/motion.html?sheet=strike&n=15`, and all pieces of one place in one pose with `?poses=strike:0.42&all=lower`. Any other piece can be named as well, such as `&shoes=clogs`.
4. Run `npm run test:rules`. It finds sliding feet, knees that bend the wrong way, blades in the ground, and actions without a clip.

A new hairstyle or outfit needs nothing here. If hair hangs from an unusual place, name that place in `HAIR_TIES` in `actor.ts`.

### Would Spine or something else be better?

| | Licence | Fits? |
| --- | --- | --- |
| **Own layers and joints** (now) | None | Elbows, knees, cloth and hair bend. Clips are written as numbers, not drawn in an editor |
| **Spine** | The runtimes may only be used by holders of a [Spine Editor licence](https://en.esotericsoftware.com/spine-editor-license). [Professional costs 379 US dollars](https://esotericsoftware.com/spine-purchase) for one person (seen on 2026-12-28), and Enterprise is required from 500,000 US dollars of yearly revenue or funding | Best match for later: skins are made for exactly this kind of wardrobe, and there is an [official runtime for PixiJS 8](https://esotericsoftware.com/spine-pixi.md). It needs 8.16 or newer |
| **Rive** | [Runtimes are open source, according to its makers](https://rive.app/rive-vs-spine) | No official PixiJS runtime. A [community plugin](https://npmjs.com/package/pixi-rive) exists |
| **DragonBones** | Open source | Only an [unofficial runtime for PixiJS 8](https://unpkg.com/dragonbones-pixijs@1.0.5/README.md). Too uncertain to build on |

**Decision:** stay with the own rig until painted layers exist, then decide on Spine. Nothing was bought, and no licence was accepted. The ids, the manifest, the server and the creator would stay as they are: only what stands behind `createFigure` and `Person` would change.

## 7. From drawn to painted

**All pieces today are original vector art, drawn in code.** They are real, separate, reusable layers. They are not the hand-painted illustrations that a commercial release would want, and nobody should call them that.

Pipeline for painted pieces, in this order:

| Step | Result | Checked by |
| --- | --- | --- |
| 1. Concept | Three small silhouettes for each piece | Recognisable in black at 64 pixels |
| 2. Proportions | Both builds in the ready stance, traced over the joints of `rig.ts` | Overlay on `/gallery.html?show=wardrobe&place=frame&whole` |
| 3. Front and three-quarter reference, then a turnaround | One sheet for each build | The same person from every side |
| 4. Layers | One source file (PSD or similar) with the nine layer names | Each limb is painted to its end, also where another layer covers it |
| 5. Hair, outfits, accessories | Groups inside those layers, named by id | Every group alone still lines up |
| 6. Export | WebP with transparency, **1200 × 1800**, untrimmed, named `outfit/duellist/broad/arm.webp`. Areas that change colour in grey, with a mask | No halo at the edges |
| 7. In the game | Both builds, all weapons, five screen sizes | Gallery, creator, one fight |

A flat picture of a whole character, whoever or whatever made it, is a reference for steps 1 to 3. It is not a piece.

**Still to be built for this:** a step that stacks painted pieces into one picture for each layer. A drawing inside an `<img>` may not load other files, so this has to happen on a canvas before `Person` and `createFigure` receive it.

## 8. What comes next

| Wanted | What is there | What is missing |
| --- | --- | --- |
| Changing looks later | Works, free, at any time | |
| Pieces earned by playing | Works. The result screen names what is new | |
| Saving outfits of your own | Eight ready-made ones. A look is a small object, and `settle` makes any saved one wearable | A table with a few looks for each character, and buttons |
| Village outfits | `unlock` | Membership in a village, as a fourth way to earn |
| Event and paid cosmetics | `cosmetics_owned`, checked on every save | Shop, payments, and a source for each grant. No random boxes |
| Looking at other players, clans, duels | `playerLook` and `Person` draw anybody from ids | These screens do not exist yet, and neither do public profiles |
