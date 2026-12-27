# Art direction

How SHINOBI REALMS looks, and every asset it needs. The state before this direction, screen by screen, is in the [visual audit](visual-audit.md).

## 1. The look: a sunlit ink cartoon

Warm daylight, thick ink lines, clear colours. The game should feel like the opening of an anime series and like an old browser RPG with wooden signs, at once.

| Principle | In practice | Avoid |
| --- | --- | --- |
| **People first** | The player's ninja is the largest thing on most screens | Small avatars beside large tables |
| **The world is the menu** | Buildings, people and map pins are what you press | Rectangles over a wallpaper |
| **Ink outline** | A dark plum line, thick outside and thin inside | Pure black, or no outline |
| **Two tones and a rim** | Flat colour, one hard shadow, one line of light | Airbrushing |
| **Shape before colour** | Everybody can be recognised as a silhouette | The same body in another colour |
| **Wood and paper** | Controls are wood, reading matter is parchment, corners are cut and studded | Glass, thin grey borders, floating cards |

**The bell** belongs to this world alone: five realms are held apart by five bells. It is in the logo, on banners, on headbands and in the resonance effect. The game borrows no symbols, characters or designs from other ninja stories.

## 2. Colour

| Colour | Value | Use |
| --- | --- | --- |
| Ink | `#2b1628` | Outlines, darkest shadow |
| Wood | `#55301f`, `#8a5230` | Bars, rail, buttons |
| Brass | `#f2b33d` | Studs, medallions, what is chosen |
| Orange | `#f0732a` | The one main action on a screen |
| Parchment | `#fff6dc` to `#f3daa6` | Panels for reading |
| Text on parchment, on wood | `#3b1c1e`, `#fff4da` | |

Panels change the colour variables for what is inside them, so a component never needs to know whether it lies on wood or on paper (`theme.css`).

| Element | In a fight | Shape | Moves like |
| --- | --- | --- | --- |
| Fire | `#ff6a2a` | Flame | A ball that swells, then tongues of flame. Embers rise |
| Water | `#2fb4ea` | Wave | Jets from the ground, rings, drops that fall |
| Lightning | `#9a7bff` | Zigzag | At once, from above. A heavy hit lights the whole scene |
| Earth | `#c99a5c` | Hexagon | Spikes break through the ground, rocks tumble |
| Wind | `#4fd08a` | Leaf | Crescents and a whirl, leaves on the air |

Elements always have a shape as well as a colour, for players who cannot tell the colours apart.

**Type:** Potta One for titles, names and numbers in a fight. Zen Kaku Gothic New for everything that is read. Both have the open SIL licence.

## 3. Characters

### Proportions

- Drawn on a grid of **480 × 720**, feet at y = 700, facing right, in a three-quarter view.
- **About five heads tall.** The head is a quarter larger than life, so that faces read at the size of a coin.
- Two builds. They differ in the width of shoulders, waist, hips and limbs, not only in clothes.
- Creatures use the same grid and have a size of their own. The boss is almost one and a half times as tall as a person, and far wider.

### Faces

- Eyes are large and carry the face: thick upper lash, coloured iris with a light and a dark half, two highlights.
- Nose and mouth are small lines. Expression comes from brows, eyes and mouth together.
- Players choose calm, fierce or bright. During a fight anybody can also show **pain**, a **battle cry** or **joy**.

### Line and shading

- Outline about 5 units, details 2 to 3. Lines are uneven, like a brush.
- One hard shadow in a darker, cooler tone on the side away from the light, and a thin warm rim on the lit side. Both are made by one filter (`pen.ts`), so everybody is lit alike.

### Outfits

Clothes come in layers: undershirt, wrap, armour or coat, belt with a knot, wrapped shins, sandals. Something always moves: scarf, sleeves, headband ends, coat tails.

| Who | Told apart by |
| --- | --- |
| Weapon Arts | Curved blade held low |
| Ninjutsu | Hands in a seal, paper talismans in orbit |
| Genjutsu | Open fan |
| Taijutsu | Heavy wrapped gauntlets, wide stance |
| Village people | Captain Sae with turban and captain's coat, scarred Master Doju, Elder Homare in a long robe with a cane, a porter, a student |
| Rogues | Hoods, masks, short blades |
| Elite enemies | The Deserter Smith with apron and hammer. Rei, the rival, with twin tails and a blade |
| The Hushed | White masks without a mouth, cracked bells |
| Creatures | Slag hound with a mane of fire, lantern moth, straw sentinel |
| Boss | The Kiln Mother: a living kiln with a porcelain face and a real fire inside |

The player's looks combine 2 builds, 6 skins, 3 faces, 6 eye colours, 8 hairstyles in 8 colours, 4 outfits in 8 colours, 4 headbands and 5 accessories. The weapon follows the discipline and grows more ornate with better gear.

## 4. Places

- **1600 × 900**, light from the upper right.
- Distance is haze: far things are paler, their lines thinner. Foreground things are dark and cut off by the edge.
- The lowest fifth stays calm, because fighters stand there.
- The menu and the village come in layers that lean with the pointer.

| Place | File | Light | Used by |
| --- | --- | --- | --- |
| Rooftops | `rooftops-sky`, `rooftops`, `rooftops-front` | Sunset | Main menu, loading |
| Kagaribi village | `village-sky`, `village-clouds`, `village`, `village-front` | Noon | Village |
| Ninja academy | `academy` | Spring dusk, petals | Creation, profile |
| Mission headquarters | `hall` | Lamps | Missions |
| Training grounds | `training-yard` | Autumn afternoon | Training, fights |
| Weapon shop | `armoury` | Forge glow | Gear |
| Equipment shop | `outfitter` | Lamps, cloth | Gear, for armour and charms |
| Jutsu academy | `archive` | Candle light | Jutsu |
| Forest | `lantern-valley` | Night, lanterns, fireflies | Fights |
| Mountains | `ash-road` | Hazy morning | Fights |
| Ancient temple | `old-temple` | Moonlight, moss | Fights |
| Enemy territory | `bandit-camp` | Campfire | Fights |
| Forge | `forge` | Furnace | Fights |
| Boss arena | `kiln-heart` | Molten gold | Boss fight |
| The five realms, first region | `map` | Drawn on a table | World map |

## 5. Movement

| What | How |
| --- | --- |
| Idle | Every person breathes. Head, arms, scarf and coat follow at their own pace |
| Village | People stroll, clouds drift, leaves fall, a mark hops over whoever has work |
| Buttons | Rise under the pointer, sink when pressed |
| Attack | Crouch, run or leap, strike with speed lines, spring back. Dust under the feet |
| Cast | A seal opens on the ground, the hands rise, the jutsu flies |
| Great jutsu | A close-up of the shouting face cuts across the picture |
| Being hit | Flinch, short freeze, shake, number in comic letters, pieces of the element |
| Shield | Turning talismans, or rocks for those who command Earth |
| End | Winners hop and cheer over turning sunbeams. Rewards pop in, and a new level strikes a bell |

Players who ask their device for less motion get still pictures, no shaking and no close-ups.

## 6. Assets

**All art is original vector art, drawn by code in this repository.** No image generator and no picture from the internet was used. It is consistent and playable. It is *not* the painted illustration a commercial release would want: see [what comes next](#7-what-comes-next).

| Name | Category | Used on | Size, ratio | Format | Source | Loading |
| --- | --- | --- | --- | --- | --- | --- |
| Logo, emblem, wordmark, icon | branding | Menu, loading, browser tab | Free | SVG file | `art/brand.ts` | At once |
| Frames: `panel`, `night`, `button`, `gold`, `red`, `…-on` | ui | Every screen | Stretch in the middle | SVG file | `art/brand.ts` | With the style sheet |
| Scenes, 20 files for 15 places | villages, environments, backgrounds | See above | 1600 × 900, 16:9 | SVG file | `art/scenes.ts` | With their screen. The menu fetches the village early, thumbnails wait until they are visible |
| Player, 8 layers | characters | Everywhere | 480 × 720, 2:3 | SVG at run time | `person.ts` | Drawn in the browser, then remembered |
| Portraits | character-portraits | Bars, conversations, turn order | 200 × 200, 1:1 | The same drawing, cropped | `person.ts`, `cast.ts` | Same |
| 3 leaders, 2 townsfolk | npcs | Village, missions, conversations | 480 × 720 | SVG at run time | `cast.ts` | Same |
| Bandit, smith, acolyte, rival, hound, moth, sentinel | enemies | Fights, posters, map | 480 × 720 | SVG at run time | `cast.ts`, `creatures.ts` | Same |
| The Kiln Mother | bosses | Fights, posters | 480 × 720 | SVG at run time | `creatures.ts` | Same |
| 29 jutsu signs | jutsu | Actions, library | 48 × 48, 1:1 | SVG at run time | `icons.ts` | In the program |
| 32 signs, and a shape for each element | icons, elements | Everywhere | 48 × 48 | SVG at run time | `icons.ts` | In the program |
| 18 items: weapons, armour, charms | weapons, equipment, items | Gear, rewards | 48 × 48 | SVG at run time | `icons.ts` | In the program |
| Strikes, projectiles, seals, wards, debris | effects | Fights | Live | WebGL | `effects.ts` | With the first fight |
| Poses and expressions | animations | Fights | Live | WebGL, layers turned at the joints | `stage.ts`, `figures.ts` | With the first fight |

**Names** are lower case with hyphens: `place.svg`, `place-layer.svg`, `frame-on.svg` for the state under the pointer. Scenes take the id of their place in `packages/content/src/world.ts`, so a new place finds its picture by itself.

**If a picture fails to load,** the plain colour behind it remains and every control still works. Nothing important is written only in a picture.

**Look at everything on one page:** run `npm run dev` and open `/gallery.html`, or one part with `?show=players`, `faces`, `cast`, `creatures`, `effects`, `scenes`, `brand` or `icons`. It is not part of the released game.

### Limits

| | Limit | Now |
| --- | --- | --- |
| Main menu, first visit | 500 KB sent | 266 KB |
| One scene | 60 KB sent | 46 KB (map) |
| All scenes, frames and brand files | 500 KB sent | 241 KB |
| Movement | 60 frames a second | Reached on a desktop computer. Not measured on a phone |

`npm run build` writes compressed copies of all text files, and the server sends those.

## 7. What comes next

| Wanted | Specification |
| --- | --- |
| Painted key art | 2560 × 1440, AVIF and WebP, for the menu and store pages |
| Painted characters | 1200 × 1800 WebP with transparency, the same 8 layers and turning points as in `person.ts` |
| Painted scenes, 3 layers each | 2560 × 1440 WebP |
| Frame-by-frame or skeletal attacks | Sprite sheets of at most 2048 × 2048, or Spine |
| Shop keepers, more regions, more bosses | As above, when the game has them |
| Music and recorded sound | OGG and AAC |

### Replacing drawn art with painted art

1. **Scenes** are files. Take one out of `art/scenes.ts`, put the painted one into `apps/web/public/art/scenes`, and change its ending in the `Scene` component.
2. **Characters** are layers on one grid with fixed turning points. Painted layers on the same grid move without new code.
3. Nothing else refers to how a picture was made.
