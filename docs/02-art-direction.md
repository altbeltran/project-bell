# Art direction

How SHINOBI REALMS looks, the two main screens, and every asset it needs.

## 1. The look: ink and lantern

Night, lit by fire. Dark, cold surroundings and warm light on the things that matter: faces, doors, blades, buttons.

| Principle | In practice | Avoid |
| --- | --- | --- |
| **One light** | Every scene has one main source: moon, kiln or lantern. Characters carry a rim of light on that side | Even lighting |
| **Three depths** | Far shapes pale and hazy, the middle readable, the front nearly black | A flat wall behind the fighters |
| **Ink outline, two tones** | A dark violet line, flat colour and one hard shadow | Soft airbrush shading, black outlines |
| **Shape before colour** | Every character is recognisable as a black silhouette | The same body in another colour |
| **Cut edges** | Panels, buttons and letters have corners sliced at an angle, as if by a blade | Rounded cards |

**The bell** belongs to this world alone: five realms are held apart by five bells. It appears in the logo, on characters, and as the sound and light of a resonance. It is also why the game needs no borrowed symbols.

## 2. Brand

- **Emblem:** a bell inside a broken ring. The ring is the border between realms, and the cut through it is a blade.
- **Wordmark:** original letters, drawn for this game, tall with slanted ends. SHINOBI is large and REALMS is spaced out below.
- **Line:** Forge Your Legacy. Master Your Destiny.

| Colour | Value | Use |
| --- | --- | --- |
| Night | `#0e0c18` | Behind everything |
| Indigo | `#1b1730` | Panels |
| Lantern gold | `#e2a740` | The main action, the player's own progress |
| Vermilion | `#d2432f` | Brand accent, danger |
| Paper | `#f3e9d5` | Text |
| Mist | `#b9b1cd` | Secondary text |

| Element | Colour | Shape | Moves like |
| --- | --- | --- | --- |
| Fire | `#ff7a3d` | Flame | Rises and leaves embers |
| Wind | `#8fd6a4` | Crescents | Cuts in curved lines |
| Earth | `#cdb595` | Hexagon | Breaks from the ground and falls |
| Lightning | `#b9a0ff` | Zigzag | Appears at once, with a flash |
| Water | `#55c0df` | Wave | Swells, then splashes |

Elements always have a shape as well as a colour, for players who cannot tell the colours apart.

**Type:** Shippori Mincho for titles, Zen Kaku Gothic New for everything else. Both are free to use in games.

## 3. Characters

One drawing system builds everyone from parts: body, face, hair, outfit, headband, accessory, weapon. The same drawing is used for portraits, menus and fights, so a player always sees their own ninja.

| Who | Told apart by |
| --- | --- |
| Weapon Arts | Long blade held low, coat tail |
| Ninjutsu | Hands in a seal, paper talismans in orbit |
| Genjutsu | Open fan, trailing sleeves |
| Taijutsu | Heavy wrapped gauntlets, wide stance |
| Village people | Their own hair, clothes, age and posture |
| Rogues | Hoods and masks, short blades |
| The Hushed | White masks without a mouth, cracked bells |
| Creatures | Bodies of their own: hound, moth, straw sentinel |
| Bosses | At least twice as large, and they move on their own |

## 4. Main menu

```
┌──────────────────────────────────────────────────────────────┐
│                                              moon, great bell│
│  [emblem]                                                    │
│  SHINOBI                                         your ninja, │
│  R E A L M S                                     or a figure │
│  Forge Your Legacy. Master Your Destiny.         on a roof   │
│                                                              │
│  [ Continue as Asahi, level 4 ]                              │
│  [ Settings ]                                   the village  │
└──────────────────────────────────────────────────────────────┘
```

One picture, one main button. The village lies below, lanterns move, embers rise. A returning player sees their own ninja and carries on with one press.

## 5. Village (dashboard)

```
┌──────────────────────────────────────────────────────────────┐
│ portrait, level   name, rank   XP bar      gold    settings  │
├──────────┬────────────────┬───────────────┬──────────────────┤
│ Village  │ Story          │               │ People           │
│ Missions │ next mission   │  your ninja,  │ Captain, Master, │
│ Ninja    │ Today          │  large, in    │ Elder: portrait  │
│ Gear     │ daily duties   │  the street   │ and what they    │
│ Training │ bonus left     │ health,chakra │ say              │
└──────────┴────────────────┴───────────────┴──────────────────┘
```

- The character is the centre, not a card.
- The places are in a column on the left. The game is always wide, so a bar along the bottom would take the height that fights and lists need.
- The next useful step is always one press away: a mission to accept, a stage to fight, points to spend.
- Village people change what they say as the story moves on. Two of them lead to a place.
- Only places that exist have a button. Clans, duels and events appear when they work.

## 6. Asset inventory

**Status:** *Drawn* means original vector art made in code for this project. It is finished enough to play with and consistent, but it is **not** the painted illustration a commercial release needs. *Needed* means it does not exist yet.

| Asset | Size and format | Used in | Status |
| --- | --- | --- | --- |
| Emblem, wordmark, app icon | SVG | Menu, loading, browser tab | Drawn |
| Character system: 2 builds, 8 hairstyles, 4 outfits, 4 headbands, 5 accessories, 3 expressions | SVG parts, 480 × 720 | Everywhere | Drawn |
| Weapons, 4 kinds | SVG parts | Characters | Drawn |
| Village people: 3 and a rival | SVG parts | Village, briefings, fights | Drawn |
| Enemies: hound, moth, sentinel, smith, bandit, Hushed acolyte | SVG parts | Fights, board | Drawn |
| Boss: the Kiln Mother | SVG parts with live fire | Fight, board | Drawn |
| Scenes: rooftops, village, mission hall, training yard, Ash Road, forge, lantern valley, kiln heart | 1600 × 900 SVG | Backgrounds | Drawn |
| Panel, card and button frames, 8 | SVG that stretches in the middle | Every screen | Drawn |
| Jutsu icons, 29 | SVG, 48 × 48 grid | Actions, profile | Drawn |
| Item icons, 18 | SVG, 48 × 48 grid | Gear, rewards | Drawn |
| Element effects, 5 | Drawn live | Fights | Drawn |
| Painted key art | 2560 × 1440 AVIF and WebP | Menu, store pages | Needed |
| Painted characters: player outfits, people, enemies, bosses | 1200 × 1800 WebP, transparent, in layers | Portraits, conversations | Needed |
| Painted scenes, 3 layers each | 2560 × 1440 WebP | Backgrounds | Needed |
| Skeletal animation: idle, attack, cast, hit, fall, win | Spine or sprite sheets, 60 fps | Fights | Needed |
| Weapon shop, jutsu academy, forest, mountain, ruins, strongholds | As scenes | M2 and M3 | Needed |
| Emblem membership identity | SVG and painted frame | M5 | Needed |
| Music and recorded sound | OGG and AAC | Everywhere | Needed. Sounds are generated in code today |

Everything drawn can be seen on one page: run `npm run dev` and open `/gallery.html`. It is not part of the released game.

### Replacing drawn art with painted art

1. Scenes are files, built from `art/scenes.ts` by `npm run art`. Take a scene out of that file, put the painted one in `apps/web/public/art/scenes`, and change its ending in the `Scene` component.
2. Characters are seven layers on a 480 × 720 grid with fixed turning points for arms, head and body. Painted layers on the same grid move without new code.
3. Nothing else refers to how a picture was made.

### Limits

The whole game under 5 MB (today 1.6 MB before compression), each scene under 150 KB, at most seven layers per person, 60 frames a second on a mid-range phone.
