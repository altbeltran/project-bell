# Anime upgrade: audit and plan

What the game has today, what it lacks compared with a classic anime browser RPG, and how to get there in eight phases. Written on 2026-12-28 and updated after every phase. Sections 1 to 6 describe the state before Phase 2.

**Where it stands: Phase 7 is finished and waits for a review.** One speed limit is still missed, and the others have to be measured again on a quiet computer. See [the result](#14-result-of-phase-7). The style itself stays described in the [art direction](02-art-direction.md); this page says what changes.

## 1. The short version

1. **The interface is close to the goal. The movement is not.** Layout, icons, bars and places are in good shape. The fighters move like paper puppets: every arm and leg is one stiff piece with one joint, so nobody can bend an elbow or a knee.
2. **The drawings are better than the movement shows.** A test with the same drawings, but with elbows and knees, gives real action poses:

   ![Top: how fighters move today. Bottom: the same drawings with elbows and knees](images/joint-test.webp)

   *Top row: what the game does today. Bottom row: a test outside the game. These are still pictures, not finished animations.*
3. **Recommendation:** give our own skeleton elbows, knees and real keyframes now. Buy Spine only when somebody is there to paint and rig for it. The connection to the game is built so that Spine can replace our skeleton later.
4. **Speed needs work before more effects are added.** Standing still is smooth. During an attack, on a slowed-down computer that stands in for a phone, the picture drops to 22 to 40 frames a second.

## 2. Audit

### How it works today

| Part | What it is |
| --- | --- |
| Program | TypeScript, React 19 for panels, PixiJS 8.24 (WebGL) for the fight, built with Vite 8 |
| Rules | `packages/engine`, pure functions, run on the server. The browser receives a list of events and only shows them |
| From event to picture | `ui/Battle.tsx` plays the events one by one through `Stage.play` in `stage/stage.ts` (862 lines) |
| Characters | `drawPerson` turns a list of ids into 9 layers of vector art. The same function serves every screen |
| Skeleton | 9 layers, each turning around **one** point. Movement is three numbers: `lean`, `swing`, `stride` |
| Animations | Written as code inside `stage.ts`. There are no animation files, no states and no blending |
| Effects | Shapes calculated again for every frame (`stage/effects.ts`) |
| Art files | 46 SVG files. No texture atlas, no painted picture |
| Tests | 345 in total. **None covers how a fight moves** |

The separation between rules and pictures is clean. Nothing in this plan needs a change on the server, in the database or in the rules.

### Animations asked for, and what exists

| Animation | Today | Verdict |
| --- | --- | --- |
| Idle | Breathing, head, scarf and hair follow. No blinking | Improve |
| Walk | Only in the village: stiff legs swing while the picture slides | Missing |
| Run | Stiff legs swing during the dash | Rebuild |
| Attack | Crouch, dash, one swing. The same for blade, fist, hammer and claw | Rebuild |
| Special attack | One body movement for all 26 jutsu | Rebuild |
| Dodge | Hop back with afterimages | Improve |
| Jump | Only the arc of a heavy attack. No take-off, no landing | Missing |
| Hit reaction | One flinch for light and heavy hits | Improve |
| Block | A small dip and an arc of light. No pose | Missing |
| Victory | Raised arm, two hops | Improve |
| Defeat | The figure tips over like a board | Rebuild |
| Charge | Meant to be a kneel, but the knees cannot bend | Rebuild |
| Casting | One raised arm | Rebuild |

### Effects

Every jutsu already has all six steps: anticipation, casting, projectile, impact, damage number, recovery. Camera shake, freeze, flashes, particles and sounds exist too. The weakness is variety: **26 jutsu share five looks**, one for each element, in a light and a heavy version.

Healing, summoning and shadow techniques **do not exist in the rules**. Effects for them would show something that does not happen, so they wait until the rules have them.

### Enemies

| Enemy | Moving parts | Missing |
| --- | --- | --- |
| Slag hound | 4 | Its legs never move, although it runs |
| Cinder moth | 4 | A bite or dive of its own |
| Straw sentinel | 4 | Little, it is a training dummy |
| Kiln Mother (boss) | 5 | A movement for each of her attacks |
| Bandit, smith, acolyte, rival | As the player | They use the player's movements and gain from every improvement |

### Places and interface

| Asked for | Today |
| --- | --- |
| Forest, training ground, temple, night, village | Drawn. The village is not a battlefield |
| Ancient ruins, elemental battlefields | Only the fire arena of the boss exists |
| Parallax, separate foreground | In the village and the menu. **Battlefields are one flat picture** |
| Particles in the air | Embers, fireflies, dust |
| All 14 interface elements | Present and working. They need polish, not a rebuild |

### Customization

23 kinds of pieces with 121 choices, checked by the server and shown the same on every screen. Two gaps compared with the wish list: **footwear** is only sandals or tall boots, in one list with the shin guards, and **upper and lower clothing** are one outfit.

### Speed, measured

One fight each, finished build, in a desktop browser with a built-in graphics chip. "4× slower" means that the processor was slowed down on purpose. That is only an estimate of a phone; **no real phone was measured**.

| Fight | Opens in | Standing still | During an attack | Longest single frame |
| --- | --- | --- | --- | --- |
| Three moths, 1366 × 768, full speed | 1.0 s | 144 frames a second | 133 | 49 ms |
| Three moths, phone size, 4× slower | 2.2 s | 88 | **40** | 118 ms |
| Boss, phone size, 6× slower | 3.8 s | 41 | **22** | 139 ms |

A profile of one attack shows about 0.5 of 2.3 busy seconds going into preparing the shapes that PixiJS draws, most likely because the effects are new vector shapes in every frame. A similar amount is spent in our own frame function. The exact cause there is still open: one suspect was tested and did not explain it.

## 3. The reference picture

What makes it work, as principles. Nothing in it is copied: no figure, symbol, icon, frame or logo.

| Principle in the picture | The game today | Change |
| --- | --- | --- |
| Small fighters, much ground | Done | |
| Jutsu around a seal, four round buttons, action bar | Done, with own drawings | |
| **The enemy is about 1.7 times as tall as the hero** and has muscles, claws and a mean pose | Only the boss is large | Bigger, bulkier elite enemies |
| **Everybody stands in a tense pose,** knees bent, weight on one leg | Upright, straight legs | New resting poses |
| Two or three tones of shading on bodies | One shadow, one light | One more, deeper shadow |
| Calm, pale ground, strong figures | Done | |

## 4. Art direction

The current direction stays: ink for the living, paint for places, wood and paper for controls, the bell as our own symbol. These points are new.

**1. Poses before details.** Every fighter gets a resting pose that shows how they fight. Test: recognisable as a black shape, 64 pixels tall.

**2. Three tones.** Base, shadow, and a small deep shadow where parts overlap (under the chin, inside sleeves, behind the knee). Metal gets a hard highlight. The rim of light takes its colour from the place.

**3. Colour by plan.** Each character has 60% main colour, 30% second colour, 10% accent. The element is always the accent.

**4. Movement: hold, snap, settle.**

| Part | Length | Rule |
| --- | --- | --- |
| Anticipation | 120–280 ms | The pose is held, so that the eye can read it |
| Strike | 60–110 ms | One stretched smear picture instead of a slow swing |
| Impact | 40–85 ms | Everything freezes. Exists already |
| Recovery | 240–420 ms | Hair, scarf and weapon arrive late |

**5. Effects drawn like animation.** An ink outline, three flat tones, 8 to 12 drawn frames at 12 to 15 pictures a second. They never cover names, health or damage numbers.

**6. Further away from famous heroes.** Today's starting ninja has black spiky hair, blue cloth and an orange scarf. That combination is too close to well-known series, and so is long golden spiked hair. The starting look gets new colours and a hairstyle of its own. The pieces stay available until better ones exist.

### Eight archetypes

They are ready-made combinations of element, discipline, outfit and movement for the creator, for rivals and for story characters. They do not add new rules.

| Archetype | Shape | Colours | Moves like | Rules today |
| --- | --- | --- | --- | --- |
| Wind | Long split scarf, twin blades | Teal, straw | Never quite stands still | Wind + Weapon Arts |
| Fire | Broad shoulders, sleeves rolled up, soot | Vermilion, charcoal | Stamps, swings wide | Fire + Taijutsu |
| Water | Wide sleeves, open fan | Indigo, pearl | One flowing line | Water + Genjutsu |
| Lightning | Tall and narrow, brass rods on the back | Slate violet, brass | Stillness, then at once | Lightning + Ninjutsu |
| Earth | Low and wide, heavy gauntlets | Ochre, moss | Slow, then crushing | Earth + Taijutsu |
| Weapon specialist | A rack of weapons on the back | Rust, steel | Changes weapon in the middle of a move | Any element + Weapon Arts |
| Shadow assassin | Hood, white mask, cracked bell | Charcoal, bone | Vanishes, strikes from behind | Look only: there is no shadow element |
| Medical ninja | Satchel, wrapped arms, small bells | Cream, green | Careful hands | **Not playable yet: there is no healing** |

## 5. Animation technology

| | Own skeleton, extended | Spine 2D | Rive | DragonBones |
| --- | --- | --- | --- | --- |
| Works with PixiJS 8.24 | Yes, it is what we use | Yes, official package, needs 8.16 or newer | No official connection found | Small unofficial package, last release May 2025 |
| Bones, bending limbs, blending, exchangeable pieces | To be built | Complete | Not confirmed for the web version | Mostly |
| Price | None | **379 US dollars** for one person with Professional. The free trial cannot save or export | From 9 US dollars per person a month without its splash screen | None |
| Licence | Ours | Whoever puts the runtime into a game needs a licence. From 500,000 dollars of yearly revenue: Enterprise | Runtime is open source | Open source |
| Who can make the animations | A programmer, in this repository | **A person working in the Spine editor** | A person working in the Rive editor | A person working in its editor |
| What it needs from our wardrobe | Nothing new | At least 263 separate pictures, rigged by hand | A new drawing of everything | As Spine |

### Recommendation

**Extend our own skeleton now. Keep the door open for Spine.**

Spine is the better tool, and it fits the engine. It is the wrong first step, for three reasons:

1. **Spine moves art, it does not make art.** The pictures and the rig have to come from a person, and there is none yet.
2. **Our characters are 121 pieces drawn by code on two builds.** Each would have to be exported and attached by hand before the first ninja looks as good as today.
3. **The test above shows that joints alone close much of the gap.**

Spine becomes right when an illustrator paints the characters. Then only the part behind `createFigure` changes: clip names, events, wardrobe ids, server and creator stay.

### Architecture

```mermaid
flowchart LR
  E["Battle events<br/>from the server"] --> D["Director<br/>stage.ts"]
  D -- "play: strike" --> A["Animator<br/>states, blending"]
  C["Clips<br/>keyframes as data"] --> A
  A -- "bone angles" --> R["Rig"]
  A -- "hit, step, swing" --> D
  R --> O["Own drawings"]
  R -.-> S["Spine, later"]
```

| Part | Decision |
| --- | --- |
| Bones | 17: root, hip, chest, head; upper arm, forearm, hand, thigh, shin and foot on both sides; weapon |
| Loose parts | Hair, scarf and coat tails are chains that follow by themselves, with springs |
| Feet | Knees are calculated from where the foot stands, so feet do not slide |
| Clips | Plain data: bone, time, angle, easing. Also face and event marks |
| Events | "Hit" and "step" come from the clip. Today the code waits a fixed number of milliseconds |
| Blending | Every change of state fades over 60 to 120 ms. A hit may interrupt anything |
| Creatures | Same clips and animator, with a skeleton of their own |
| Less motion | Players who ask for it keep still poses, as today |
| Menus | The large hero in menus uses the same rig. Tiny people in lists stay still pictures |

**The open question for Phase 2** is how a limb bends. Either each limb is cut into upper and lower parts, or the picture bends like rubber (PixiJS can move the corners of a picture in every frame). The second would need no change to the 121 pieces. Both get a short trial with the widest sleeves and trousers, and the better one stays. The test picture above drew the limbs again for each pose, which is too slow for a fight.

## 6. Assets

### What can be made in this repository, and what cannot

| Asset | In code | Needs a person |
| --- | --- | --- |
| Skeleton, clips, blending, springs | Yes | |
| Hero in the current ink style | Yes | |
| Effects as drawn frames | Yes | Hand-drawn smoke and fire would be better |
| Enemies, battlefields in layers | Yes | |
| **Painted characters and key art** | **No** | Illustrator, see the [specification](characters.md#7-from-drawn-to-painted) |
| Music and voices | No | Composer, speakers |

Code-drawn art can look clean and lively. It will not look hand-painted, and this plan does not claim that it will.

### Phase 2 asset list

| Asset | Amount |
| --- | --- |
| Hero: colours, turnaround, six expressions | 1 |
| Hairstyles, outfits that pass every clip | 3 and 3 |
| Clips: idle, run, basic attack, special attack, dodge, hit | 6 |
| Loose chains: hair, scarf, sash | 3 |

### Folders and names

The existing folders stay. New parts:

```text
apps/web/src/art/           drawings, as today
apps/web/src/motion/        rig.ts, animator.ts, spring.ts
apps/web/src/motion/clips/  person/strike.ts, hound/bite.ts, …
apps/web/public/art/
  effects/                  fire-impact-heavy.webp + .json
  scenes/                   field-forge-far.svg, field-forge.svg, field-forge-front.svg
  characters/<id>/          only for painted art, one folder per character
```

Names are lower case with hyphens, from general to special: `subject-action-variant`. Clip names: `idle`, `walk`, `run`, `strike`, `strike-heavy`, `cast`, `cast-heavy`, `dodge`, `jump`, `hit`, `hit-heavy`, `block`, `charge`, `victory`, `defeat`.

The repository is public. Source files of painted art, when they exist, belong in private storage; only the exported pictures go here.

### Limits

| | Now | Limit |
| --- | --- | --- |
| Attack, phone size, 4× slower | 40 frames a second | At least 50 |
| Longest frame in that fight | 118 ms | 50 ms |
| Fight opens, 4× slower | 2.2 s | 2.5 s, with the new parts |
| Effect sheets | None | 2048 × 2048 at most, 400 KB for one fight |

## 7. Phases

Each phase ends with something to look at, and waits for approval.

| Phase | Work | Done when |
| --- | --- | --- |
| **1. Audit and direction** | This document | You have approved or changed it |
| **2. Hero** ([result](#9-result-of-phase-2)) | Bend trial, 17 bones, animator, springs. New starting look. Six clips. A page to watch every clip in slow motion | The six clips play with 3 hairstyles, 3 outfits and both builds, without gaps at the joints and without sliding feet |
| **3. Into the fight** ([result](#10-result-of-phase-3)) | `stage.ts` plays clips instead of its own numbers. The other nine clips. Find and fix the slow frames | All events of a fight are shown by clips, the limits above are met, tests cover states and marks |
| **4. Effects** ([result](#11-result-of-phase-4)) | Drawn frames for the five elements. Then a look of its own for each of the 26 jutsu, step by step | No two jutsu of one player look the same |
| **5. Enemies** ([result](#12-result-of-phase-5)) | Slag hound, bandit and cinder moth with all clips. Then the Kiln Mother | Each attack can be recognised by its first pose |
| **6. Places and interface** ([result](#13-result-of-phase-6)) | Battlefields in three layers, a ruin, one arena for each missing element. Polish for the panels | Every fight has depth, and nothing in the interface was lost |
| **7. Customization** ([result](#14-result-of-phase-7)) | Upper and lower clothing apart, footwear, the archetypes as presets | Old characters look the same as before, all pieces pass all clips |
| **8. Quality** | Every clip, piece, screen size and a real phone. Remove what is no longer used | The checklist is complete and its gaps are written down |

This order changes one thing in the brief: speed is repaired in Phase 3, before Phase 4 adds effects.

### Risks

| Risk | Answer |
| --- | --- |
| Gaps or folds at elbows and knees | The trial comes first, with the hardest pieces |
| Some of the 121 pieces do not fit a pose | A test draws every piece in the extreme poses of every clip |
| Phones are too slow | Limits above, measured in every phase. One test on a real phone before Phase 4 |
| Clips written as numbers look mechanical | Slow-motion page, review after every phase, few clips at first |
| The style stays "vector" | Said openly. Painted art is the next step after this plan, and the skeleton stays |

## 8. Decisions needed

| Question | Recommendation |
| --- | --- |
| Own skeleton or Spine? | Own skeleton now, Spine when an illustrator is found |
| Which hero comes first? | The starting ninja, Fire and Weapon Arts, with a new look. Every player sees it, and every enemy person gains from it |

## 9. Result of Phase 2

![Twelve moments out of the six animations](images/hero-clips.webp)

*Attack, run, special attack, dodge, hit and idle. All of them are moments of real animations, taken from the viewing page.*

**Watch them:** run `npm run dev` and open `/motion.html`. It has slow motion down to a tenth, a slider for every moment, visible bones, sound, and a choice of hairstyle, outfit and build. It is a tool for development and not part of the released game.

### The trial: bending wins

![Left: limbs cut in two. Right: one bent picture](images/bend-trial.webp)

*Left: every limb cut into two pieces. Right: one picture that bends.*

Cut limbs tear wide sleeves open and leave a bump on the knee. A bent picture keeps its outline closed, and no piece of the wardrobe had to be drawn again. So limbs bend.

### What was promised, and what is there

| Promised | Result |
| --- | --- |
| 17 bones, animator, springs | Done, in `apps/web/src/motion`. Knees are calculated from the feet. Any clip may interrupt any other without a jump |
| New starting look | Done: chestnut hair in two bound tails with brass bells, teal cloth, a cord with a bell instead of the moon crest. The old pieces stay in the wardrobe, and existing characters keep their looks |
| Six clips | Done: `idle`, `run`, `strike`, `special`, `dodge`, `hit` |
| Hair, scarf and sash follow | Hair, scarf, cape, robe and braid each swing on a chain. The sash moves with the skirt, not on a chain of its own |
| Six expressions | Done: calm, blink, focus, shout, pain, joy |
| Turnaround | **Not done.** Drawings in code show the ninja from one side only. A turnaround needs an illustrator |
| 3 hairstyles, 3 outfits, both builds | All 13 hairstyles and 8 outfits, looked at in the seven hardest poses. Outfits on both builds, hairstyles on the slim one |

### What the tests measure

`apps/web/test/motion.test.ts` checks every 1/240 of a second of every clip:

- A foot on the ground moves with the ground and nothing else. Knees and elbows bend one way only, and legs always reach the foot.
- Hands, and every blade in the leading hand, stay above the ground on both builds.
- A bent limb has no gap and keeps its width at every angle.
- Any clip interrupts any other without a jump. Every hit and step is reported exactly once, at 30, 60 and 144 frames a second.
- Hair and cloth never fold over or fly apart. Every piece can be taken apart and put together with nothing lost.

### Speed

The viewing page runs at 142 to 144 frames a second on a desktop computer, and at 126 or more with the processor slowed down 4 times. **This is one ninja and one dummy, not a fight.** No real phone was measured.

### Known limits

Phase 3 has since brought the clips into the fights, added the missing ones and given every weapon its own style. These remain:

- The robe of the Mystic and the festival robe lie flat in very low poses. It holds together, but looks simple.
- It is clean vector art. It does not look painted by hand.

## 10. Result of Phase 3

![Six moments out of real fights](images/fight-clips.webp)

*Moments of real fights in the finished build. Top: a fan jutsu against the Kiln Mother. Bottom: a punch against a rival's shield.*

Every action and event of a fight is now shown by clips. The rules, the server and the database were not touched.

![Eight styles, four moments each](images/weapon-styles.webp)

*Every weapon has its own stance, wind-up, blow and guard. Taken from the viewing page.*

### What was promised, and what is there

| Promised | Result |
| --- | --- |
| `stage.ts` plays clips instead of its own numbers | Done. A blow lands when the clip says "hit", not after a fixed time. Which clip shows what is written in one table, `stage/moves.ts` |
| The other nine clips | Done: `walk`, `jump`, `block`, `victory`, `defeat`, `charge`, `cast`, `cast-heavy`, `hit-heavy`. Three more turned out to be needed: `dash`, `seal` and `brace` |
| Stances and blows for each weapon | Done, in eight styles: sword, knife, twin blades, fists, staff, hammer, fan, empty hand |
| Beasts | Hound, moth, straw sentinel and Kiln Mother play the same list of clips. They had no elbows or knees yet; [Phase 5](#12-result-of-phase-5) has given them some |
| Find and fix the slow frames | Mostly done, see below. **One limit is missed** |
| Tests for states and marks | Done, see below |

`walk` is finished, but no screen uses it yet. The village still has its old walk.

### What the tests measure

- `motion.test.ts` checks every clip in all eight styles: no sliding feet, both hands stay on a staff or hammer, whoever falls stays down, and nobody waits for a mark for ever.
- `moves.test.ts` goes through every action of every fighter in the game, and through 120 whole fights. It fails if an action or event has no clip. It found one real mistake: the Dodge button showed the guard.
- Seven whole fights were also played through the real buttons, at desktop and phone size, with a reload in the middle of each. Nobody got stuck.

### Speed

Finished build, phone size (844 × 390, doubled), processor slowed down 4 times, Weapon Arts. The version before Phase 3 and the new one were measured in turns on the same computer, three times each. The table shows the middle value, and for the longest frame the best and the worst run.

| Fight | Opens | During an attack | Longest single frame |
| --- | --- | --- | --- |
| Three moths | 1.6 → 2.0 s | 65 → **74** frames a second | 42–76 → **35–56 ms** |
| Duel with a rival | 1.6 → 2.2 s | 77 → **61** | 56–97 → **63–132 ms** |
| Boss | 1.5 → 1.9 s | 65 → **70** | 63–97 → **76–111 ms** |

| Limit | Result |
| --- | --- |
| At least 50 frames a second | **Met** in all nine runs. The slowest had 52 |
| Fight opens within 2.5 s | **Met** in eight of nine runs. One took 2.6 s |
| No frame longer than 50 ms | **Missed** in seven of nine runs, by one to six frames in each attack |

Judging by their timing, most of the long frames come when a button is pressed or when all buttons return, while the browser lays out and paints the panel. In two profiles of the duel, the game's own code never took longer than 30 ms at a stretch.

The duel has become slower than before: two people with bending limbs cost more than two paper puppets. The other two fights run about as fast as before, or a little faster.

**These numbers cannot be compared with the table in section 2.** Windows had moved that test to slow processor cores at times. Now it is held on the fast ones, for the old and the new version alike.

What made frames slow, and what was done:

| Cause | Fix |
| --- | --- |
| Words such as "Dodged!" and damage numbers were drawn letter by letter during the blow | All letters are drawn once, strip by strip, while the player chooses the first action |
| The turning seal and the moving bars made the browser lay out the page in every frame | They now move without a new layout |
| The stage asked for its own size in every frame | It remembers the size until the window changes |
| Light, streaks and afterimages were new shapes or new pictures every time | They are made once and used again |
| All six faces were drawn before the fight opened | One is. The others follow one by one while nobody strikes |

### Known limits

- **No real phone was measured.** A slowed-down computer is only an estimate. The plan asks for one test on a real phone before Phase 4.
- Effects were still the old ones, and the big star of a hit hid much of the pose behind it. [Phase 4](#11-result-of-phase-4) has changed that.
- The clips are written as numbers. They have weight and follow-through, but they are not drawn by an animator.

## 11. Result of Phase 4

![One moment of each of the 26 jutsu](images/jutsu-looks.webp)

*One moment of every jutsu, taken from the viewing page. The colour depends on the element that a character has.*

Every jutsu now looks different, and every effect is drawn frame by frame with an ink line. The rules, the server and the database were not touched.

![Two jutsu in real fights](images/effects-in-fights.webp)

*Real fights in the finished build, phone size: Kiln Breath and Cataclysm.*

**Watch them:** run `npm run dev` and open `/jutsu.html`. It plays every jutsu on the real stage, in each element, slowly if you like. `/gallery.html?show=effects` shows all frames side by side.

### What was promised, and what is there

| Promised | Result |
| --- | --- |
| Drawn frames for the five elements | Done. Fire, Water, Lightning, Earth and Wind each have six effects: burst, pillar, wave, projectile, clinging and cut |
| A look of its own for each of the 26 jutsu | Done, with 23 further drawings such as the mountain, the globe with the moon, the falling gate and the paper seals |
| No two jutsu of one player look the same | Done. A test compares all 26 with each other without their colours, for every discipline and pair of elements |
| 8 to 12 frames, 12 to 15 a second | Mostly. Bursts, pillars and pictures have 7 to 12. **Quick cuts have only 5 to 7 and run at 18 a second**, and what repeats has 4 to 8 |
| Never cover names, health or numbers | Done. Words have their own layer above all effects |
| The body stays visible at the moment of a hit | Done. The big star is gone. What fills its middle lies behind the figure |
| Sheets up to 2048 × 2048, 400 KB for one fight | Done. The effects are drawn by the program, so they add 28 KB. The largest fight has 45 sheets |

Foes use the effects of their element, in a light and a heavy version. The Kiln Mother, charging and the Final Toll have new effects too. Foes got looks of their own in [Phase 5](#12-result-of-phase-5).

There is still nothing for healing, summoning or shadow techniques, because the rules do not have them.

### What was tested

- `looks.test.ts` checks that every action of every fighter has its drawings, that no blow is held up, that nothing covers whoever is struck, and that all 26 jutsu can be told apart in calm fights as well.
- Six whole fights were played through the real buttons, at phone and desktop size, with a reload in the middle. One was in calm mode, one had a broken drawing worker, and two had none at all.
- All other tests still pass: 285 for rules and pictures, 101 for the server, 100,000 random fights, and the balance check.

### Speed

Measured as in Phase 3: finished build, phone size, processor slowed down 4 times, old and new version in turns, three times each. The table shows the middle value of the first attack, and for the longest frame the best and the worst run of two attacks.

| Fight | Opens | During an attack | Longest single frame |
| --- | --- | --- | --- |
| Three moths | 3.0 → **2.4 s** | 68 → **77** frames a second | 49–62 → **49–63 ms** |
| Duel with a rival | 2.5 → **2.8 s** | 75 → **84** | 70–76 → **56–69 ms** |
| Boss | 2.4 → **2.6 s** | 76 → **84** | 69–125 → **83–104 ms** |

**In two of the three rounds other programs kept the computer busy.** Both versions were slower then, so only the comparison counts, not the seconds. In the quiet round the fights opened in 1.9, 2.3 and 2.2 seconds. Measured four times in turns inside one browser, opening the moths took 0.1 seconds longer than before.

| Limit | Result |
| --- | --- |
| At least 50 frames a second | **Met** in all runs. The slowest attack had 60 |
| Fight opens within 2.5 s | **Met** in the quiet round, **missed** in five of the six busy runs, by up to 0.4 s. The old version missed it in five of six too |
| No frame longer than 50 ms | **Missed**, as in Phase 3. The duel became a little better, the other two stayed about the same |

Two things were found and fixed on the way:

| Problem | Fix |
| --- | --- |
| The graphics chip drew the sheets while it should have shown the fight. Single frames took up to 0.1 seconds | The sheets are drawn on the processor, in the background |
| Every frame took as much memory as the largest one. A fight could need 178 MB | Each frame takes only the room it needs, and phones get slightly smaller sheets. The largest fight now needs 74 MB on a phone and 130 MB on a large screen |

### Known limits

- **No real phone was measured.** The plan wanted that test before this phase. It is still open.
- The frames are designed in code. They follow the rules of drawn effects, but an effects artist would give them more life.
- A shield that stays looks the same whichever jutsu made it.

## 12. Result of Phase 5

![The first pose of every attack, for every foe](images/enemy-first-poses.webp)

*Left: standing. Then the moment in which each attack gives itself away, just before it starts.*

Every foe now has a movement of its own for each of its attacks, and shows it before it strikes. Beasts have real joints. The rules, the server and the database were not touched.

![Eight enemy attacks at the moment they work](images/enemy-attacks.webp)

*Eight of them when they work, on the real stage without its background.*

**Watch them:** run `npm run dev` and open `/jutsu.html`, then choose somebody under "Who". `/motion.html?who=hound` shows the movements alone, with bones if you like. `who` can be `bandit`, `smith`, `acolyte`, `hound`, `moth`, `sentinel` or `kiln-mother`.

### What was promised, and what is there

| Promised | Result |
| --- | --- |
| Slag hound with all clips | Done. Four legs with three joints each, a back that bends, a neck that reaches and jaws. It gallops with all paws in the air, and no paw slides |
| Cinder moth with all clips | Done. Four wings that fold, a tail that curls. Its blow is a dive |
| Bandit with all clips | Done. A stance of a thief, a stab that is announced with the empty hand, and two attacks nobody else has |
| Kiln Mother | Done. Shoulders, elbows, tongs that open, a body that swells, and a grate that lifts. **Her fire goes out when she falls** |
| Each attack can be recognised by its first pose | Done, for 25 attacks of seven foes. A test compares all poses of a foe with each other and with standing still |

Three more were finished on the way, because the same work covers them: the Deserter Smith, the Hushed Acolyte and the Straw Sentinel. The rival and Rei fight like players, so they have what players have.

| Foe | How its attacks begin |
| --- | --- |
| Slag Hound | Snap: crouches back. Molten Bite: rears up. Pounce: chest on the ground, hind legs high |
| Cinder Moth | Wingbeat: pulls back, on its side. Ember Dust: wings flat and wide. Flashover: wrapped in its wings. Flutter: rolls over |
| Toll Thief | Quick Stab: points with the empty hand. Dirty Cut: very low, knife above the head. Smoke Pellet: tall, one hand up |
| Deserter Smith | Hammer: hammer hangs far behind. Anvil Drop: leans back, hammer behind the head. Slag Plate: hammer straight up |
| Hushed Acolyte | Muffled Blow: holds the bell out. Stolen Toll: bell high. Unmaking Chord: arms wide open. Hush: a finger to the mask. Wool and Wax: bent double |
| Straw Sentinel | Swinging Arm: turns and leans. Whirl: edge on, arms hidden |
| Kiln Mother | Tongs: raised behind her. Raking Coals: bends down to the open hearth. Glaze: ladle over her own head. Draw Breath: arms spread, body swells. Open the Kiln: both arms up, leaning back |

Each of these attacks has an effect of its own as well, such as closing teeth, an anvil of stone, or coals that fly out of the hearth. That took ten new drawings, so there are 69 now, with 478 frames.

### How it was tested

- `beasts.test.ts` is new: paws that slide, joints that bend the wrong way or go through the ground, poses that are too short or too alike, tools in the ground, and gaps between movements.
- The other tests now cover the attacks of foes too: every one has a movement and an effect, and no effect looks like that of another attack or jutsu.
- Whole fights against hound, moths, smith, acolyte with bandit, sentinel and boss were played through the real buttons, at phone and desktop size, with a reload in the middle and a second fight right after. One was in calm mode, one at double speed.
- All checks pass: 302 tests for rules and pictures (17 more than before), 101 for the server, 100,000 random fights, and the balance check.

Some faults were found by looking and not by testing:

- As black shapes, 64 pixels tall, the acolyte's blow looked like standing still, and the smith's raised hammer disappeared in front of the hair. Both poses are new.
- The fading afterimages of a rearing hound had no head. Their window was made for somebody who stands. It now fits the pose, for players too.

### Speed

Measured as before: finished build, phone size, processor slowed down 4 times, Phase 4 and Phase 5 in turns, three times each. The table shows the middle value for opening and for the first attack, and for the longest frame the best and the worst run of two attacks.

| Fight | Opens | During the first attack | Longest single frame |
| --- | --- | --- | --- |
| Slag Hound | 2.1 → **2.3 s** | 55 → **55** frames a second | 76–118 → **83–97 ms** |
| Three moths | 2.2 → **2.0 s** | 71 → **58** | 49–62 → **49–63 ms** |
| Boss | 2.1 → **2.2 s** | 63 → **64** | 69–111 → **69–83 ms** |
| Duel with a rival | 2.1 → **2.3 s** | 53 → **60** | 63–111 → **63–90 ms** |

| Limit | Result |
| --- | --- |
| At least 50 frames a second | **Met** in all runs of this version. The slowest attack had 52 |
| Fight opens within 2.5 s | **Met** in all runs of this version. The slowest took 2.4 s |
| No frame longer than 50 ms | **Missed**, as in Phases 3 and 4 |

**Bending beasts cost something.** In fights with hounds or moths, the second attack runs at about 75 frames a second instead of about 95. That is still well above the limit.

A first version opened these fights about 0.3 seconds later than Phase 4 and dropped to 46 frames with the hound. Every beast had 5 to 17 separate pictures, and three moths drew all of theirs three times. Now each kind of beast has one shared sheet. The duel was measured before that change, which does not touch people. After the last fix to the afterimages, hound and moths were measured again and had not become slower.

The program that the browser loads grew by 48 KB, to 382 KB.

### Known limits

- **No real phone was measured.** That test is still open since Phase 3.
- The movements are written as numbers and judged by eye. An animator would give the hound and the boss more weight and more life.
- As a pure black shape, Raking Coals is the hardest to recognise, because the ladle is in front of her body. The open, glowing hearth gives it away.
- Hound and moth can blink, but only the Kiln Mother has a shouting face. The face of the sentinel never changes.
- Burning and other lasting conditions still look the same on every foe.

## 13. Result of Phase 6

![The five new battlefields and the forge in its new layers](images/battlefields.webp)

*First Kilns, Streamer Pass, Stillfoot Falls, Storm Rods, Bell Quarry, and the old forge in its new layers.*

Every battlefield now has depth: something far away, the ground, and something close to the viewer. There are five new places, among them a ruin and a ground for each element that had none. The rules, the server and the database were not touched.

**Watch them:** run `npm run dev` and open `/jutsu.html`, then choose a place under "Where".

### What was promised, and what is there

| Promised | Result |
| --- | --- |
| Battlefields in three layers | Done, for all 14. The nine old ones were repainted for it. When somebody attacks, the camera leans towards them and the layers move by different amounts |
| A ruin | Done: **First Kilns**, broken domes of brick with ferns growing where the fires were. The mission "Hired Knives" now takes place there |
| One arena for each missing element | Done. Fire has the Heart of the Kiln and the Old Dojo |
| Polish for the panels | Done, see below |

| Element | Place | Where players meet it |
| --- | --- | --- |
| Wind | Streamer Pass, a rope bridge between peaks | "The Narrow Bridge", and rivals of Wind |
| Water | Stillfoot Falls, stones in a pool | Rivals of Water |
| Lightning | Storm Rods, brass on a bare summit | Rivals of Lightning |
| Earth | Bell Quarry, bells cut out of the rock | Rivals of Earth |

In the Mirror Dojo, players now meet their rival **where that rival trained**. The place follows from the rival's first element.

**Light and air:** each place tints the fighters a little. Fires flicker over the ground, lightning flashes behind the Storm Rods, and the air carries spray, sparks or gusts where they belong.

### Panels

All 14 elements of the interface are still there. A program listed everything that can be read or pressed on 15 screens, before and after, at desktop and phone size. Nothing is missing.

| Panel | What changed |
| --- | --- |
| Signs of foes | The health bar has a rim of brass, and the element sits in it like a stone. With three foes, the middle one wears its sign above the head. Before, it covered another foe |
| Boss | Longer poise bar on phones |
| Card of the chosen jutsu | A spine in the colour of its element |
| World map | Two new places. All pins can be seen beside the panel now; the Old Dojo was hidden behind it on some screens. On the smallest phones, a locked place shows its name when it is touched, so that names do not cover each other |
| Creation and training | Each discipline shows a sign of its own. All four showed the same one |
| Training | All five fights fit on a desktop screen without scrolling |

**An old fault was found and fixed:** on the map, the pin of the next goal did not stand on its place, and on phones it could not be seen at all. It shared a style name with the "Action!" sign in fights.

### How it was tested

- New tests: every place has a poster and all its layers, no layer is painted that nobody sees, every place is used by a fight, every place of the story is on the map, and a rival is met on the ground of their element.
- In every frame of several attacks, a program measured how far each layer reaches past the edge of the picture. No edge showed, not even while the picture shakes. In calm mode, the layers stand still.
- The near layer covers 4 to 11 % of the picture, and never more than 0.2 % of the middle, where people fight.
- Whole fights were played through the real buttons, with a reload in the middle and a second fight right after: boss, rival and hound, at phone and desktop size, one of them in calm mode.
- All checks pass: 306 tests for rules and pictures (4 more than before), 101 for the server, 100,000 random fights, and the balance check.

Some faults were found by looking and not by testing: the near layer and the name signs lay over the face when a great jutsu is announced, and the glow of a fire stood still while the ground under it shook. Both are fixed.

### Speed

Measured as before: finished build, phone size, processor slowed down 4 times, Phase 5 and Phase 6 in turns, three times each. The table shows the middle value for opening and for the first attack, and for the longest frame the best and the worst run of two attacks.

| Fight | Opens | During the first attack | Longest single frame |
| --- | --- | --- | --- |
| Slag Hound | 1.9 → **2.2 s** | 54 → **52** frames a second | 83–90 → **62–104 ms** |
| Three moths | 2.0 → **2.2 s** | 55 → **57** | 56–104 → **49–56 ms** |
| Boss | 2.1 → **2.2 s** | 69 → **64** | 56–104 → **76–111 ms** |

| Limit | Result |
| --- | --- |
| At least 50 frames a second | **Met** in all nine runs of this version. The slowest attack had 51, so little is left |
| Fight opens within 2.5 s | **Met** in all nine runs. The slowest took 2.3 s |
| No frame longer than 50 ms | **Missed**, as in Phases 3 to 5 |

**Depth costs a little:** fights open up to 0.3 seconds later, because three or four pictures are loaded instead of one. A first version also moved the layers in every single frame, and one hound attack fell to 46 frames a second. They now move in steps of a quarter pixel, which nobody can see. After this measurement, only the colour of some reeds changed, and the name signs now fade while a great jutsu is announced.

### Known limits

- **No real phone was measured.** That test is still open since Phase 3.
- The places are drawn by code, as flat shapes with an ink line. Painted backgrounds would have more texture. They can replace the files one by one.
- Water, Lightning and Earth have no mission yet. Players see these grounds only against rivals.
- The village is still not a battlefield.
- Fighters are tinted as a whole. The light does not come from one side.
- Each fight loads three or four pictures of its place instead of one.

## 14. Result of Phase 7

![The eight archetypes](images/archetypes.webp)

*Wind, Fire, Water, Lightning, Earth, weapon specialist, shadow assassin and medical ninja, each with every piece earned.*

Players now choose upper clothing, lower clothing and footwear apart, and can start from eight ready-made ninjas. The rules of fights and the database were not touched. The server checks the new pieces like all others.

**Watch them:** run `npm run dev` and open `/gallery.html?show=archetypes`, or `/motion.html?poses=strike:0.4&all=lower` for all lower clothes in one pose.

### What was promised, and what is there

| Promised | Result |
| --- | --- |
| Upper and lower clothing apart | Done. Each of the 8 upper pieces goes with each of the 7 lower ones, and both have a colour of their own |
| Footwear | Done, as a list of its own with 7 kinds. Shin guards stay with the extras |
| The archetypes as presets | Done, all 8: when a ninja is created, later under "Change looks", and for rivals |
| Old characters look the same as before | **Met.** See below |
| All pieces pass all clips | **Met** for the new clothes. Footwear and extras were looked at in the hardest clips, not in all 18. See below |

There are 26 kinds of pieces with 152 choices now. After Phase 6, there were 23 with 122.

| Place | New pieces |
| --- | --- |
| Lower clothing | Matching, close-fitting, wide trousers, short trousers, side wrap, split skirt, plated skirt (level 6) |
| Footwear | Split-toe shoes, wooden clogs, foot wraps, fur boots, iron shoes (level 7). Sandals and tall boots existed |
| Others | White mask, twin ribbons, satchel, knee pads, brass rods, weapon rack |

### Archetypes

- **They are choices, not classes.** One click fills in pieces, element and discipline, and everything can be changed afterwards. Undo takes it back.
- **Nothing is given away.** Pieces that have to be earned are left out, and a line says which ones and how to earn them.
- **Shadow assassin and medical ninja are looks only,** and the creator says so. There are neither shadow techniques nor healing in the rules.
- **Rivals in the Mirror Dojo** dress like their first element. Rei and all other people of the story keep their clothes.
- **Movement comes from the discipline and the weapon,** as before. The plan describes a way of moving for each archetype, such as vanishing, or changing weapons in the middle of a blow. Those would be new clips, and none was made in this phase.

### Old characters

Before anything was changed, a program recorded the drawing of 4,452 old looks and 13 people of the story: every old piece with every outfit on both builds, and 2,500 random mixtures. **All of them are drawn exactly the same now,** character for character.

Old saves need no change in the database. They are translated when they are read. The only piece that moved is the tall boots, from the shin guards to the footwear.

This comparison was made once, with the old program at hand. It is not a permanent test, because it would forbid every later improvement of a drawing.

### How it was tested

- New tests: old saves become the right pieces, clothes that go together can always be put on, a beginner can choose every archetype and is told exactly what is missing, archetypes never touch face, skin or hair, and the server refuses locked and unknown pieces.
- A program measured every new piece on both builds: none reaches past the picture that the skeleton bends, so nothing is cut off.
- All 7 lower pieces were looked at in all 18 clips, in 23 moments. The 13 hardest of them were looked at on both builds.
- All 7 kinds of footwear were looked at in 9 clips, and the 8 archetypes in 12 clips, each with its own way of fighting.
- The whole way was played through the real buttons at desktop and phone size: choose a ready-made ninja, save, change the outfit, save again, fight a rival.
- A list of everything that can be read or pressed on 16 screens was compared with the one before. Nothing is missing.
- All checks pass: 315 tests for rules and pictures (9 more than before), 102 for the server, 100,000 random fights, and the balance check.

One fault was found by looking: the wide trousers swelled into a ball at the knee when somebody ran or crouched. They are narrower there now.

### Speed

Measured as before: finished build, phone size, processor slowed down 4 times, Phase 6 and Phase 7 in turns.

| Fight | Opens | During the first attack | Longest single frame |
| --- | --- | --- | --- |
| Slag Hound, five times each | 2.8 → **2.7 s** | 49 → **55** frames a second | 83–111 → **69–90 ms** |
| Three moths, three times each | 2.9 → **2.6 s** | 66 → **65** | 56–104 → **56–104 ms** |
| Boss, three times each | 2.7 → **2.7 s** | 74 → **75** | 69–104 → **69–118 ms** |

**For the starting ninja, nothing got slower.** The differences in this table are smaller than those between two runs of the same version. By chance, the computer was a little faster while the new version ran.

**The new clothes may cost a little.** The Slag Hound was also fought by a ninja with as many new pieces as fit together, three times in turns with the starting ninja. Opening took 2.8 seconds for both. The first attack ran at 63 frames a second instead of 69, but runs with the same clothes differ by up to 22, so this proves nothing either way.

**The limits could not be confirmed this time.** The computer was slower than in Phase 6: a fixed calculation that usually takes about 200 ms took up to 476 ms. Phase 6 itself opened a fight in 2.2 s when it was measured then, and in 2.7 to 2.9 s today.

| Limit | Result today |
| --- | --- |
| At least 50 frames a second | Met in 15 of 17 first attacks. The others had 49, and 46 with the most clothes |
| Fight opens within 2.5 s | **Missed** in 15 of 17 runs, and in 10 of 11 runs of the old version too |
| No frame longer than 50 ms | **Missed**, as in Phases 3 to 6 |

### Known limits

- **No real phone was measured.** That test is still open since Phase 3.
- Five of the eight archetypes contain pieces that have to be earned, so a beginner sees a simpler version of these.
- Whoever lies on the ground still has the things on their back drawn partly below them.
- Outfits of one's own cannot be saved under a name yet.
- All pieces are drawn by code, with an ink line and flat tones.

### Afterwards: new faces

Not part of a phase. Eyes, brows, nose, mouth and jaw of everybody were drawn anew ([before and after](02-art-direction.md#faces)). Saved choices stay valid and nothing changed on the server. Looked at: all 13 hairstyles, every eye shape, brow, mouth, jaw, mark, mask and headwear, and all six expressions with masks, hood, headband and on seven villagers and foes. The speed of fights was not measured again.

### Afterwards: loading screen and logo

Not part of a phase. [The loading screen](02-art-direction.md#1-the-look-a-classic-ninja-anime-in-daylight) is new, and the name has letters of its own on every screen. Looked at: 844 × 390, 1366 × 768 and 1024 × 768, a slow line, no connection and trying again, less motion, and returning to an open fight. The menu fits down to 568 × 320. Not yet seen on a real phone.

## Sources

Read on 2026-12-28: [Spine prices and features](https://esotericsoftware.com/spine-purchase), [Spine editor licence](https://en.esotericsoftware.com/spine-editor-license), [Spine runtime licence](https://en.esotericsoftware.com/spine-runtimes-license), [Spine for PixiJS](https://esotericsoftware.com/spine-pixi), [Rive prices](https://rive.app/pricing), [Rive for the web](https://rive.app/docs/runtimes/web/web-js), [DragonBones](https://github.com/DragonBones/DragonBonesJS), [DragonBones for PixiJS 8](https://unpkg.com/dragonbones-pixijs/README.md), [PixiJS meshes](https://pixijs.com/8.x/guides/components/scene-objects/mesh).
