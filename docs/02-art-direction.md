# Art direction

How SHADOWTOLL looks, and every asset it needs. The state before this direction, screen by screen, is in the [visual audit](visual-audit.md).

## 1. The look: a classic ninja anime in daylight

Inked characters in front of painted places, hard shadows, warm light, clear colours. The game should feel like the opening of an anime series and like an old browser RPG with wooden signs, at once.

| Principle | In practice | Avoid |
| --- | --- | --- |
| **People first** | The player's ninja is the largest thing on most screens | Small avatars beside large tables |
| **The world is the menu** | Buildings, people and map pins are what you press | Rectangles over a wallpaper |
| **Ink for the living** | People, creatures and items have a dark plum outline, firm outside and thin inside | Pure black, or no outline |
| **Paint for places** | In scenes the edge of a thing is only a darker tone of its own colour. Leaves and ground show brush strokes. So people stand out | An ink line around every house and tree |
| **Two tones and a rim** | Flat colour, one hard shadow, one thin line of light | Airbrushing, soft gradients |
| **Shape before colour** | Everybody can be recognised as a silhouette | The same body in another colour |
| **Wood and paper** | Controls are wood, reading matter is parchment, corners are cut and studded | Glass, thin grey borders, floating cards |

**The bell** belongs to this world alone: five realms are held apart by five bells. It is in the logo, on banners, on headbands and in the resonance effect. The game borrows no symbols, characters or designs from other ninja stories.

**The logo** is a model. `art/logo.py` builds it in Blender and `art/logo_ink.py` adds ink lines and shadows. The letters are our own: every letter is cut from straight blades with slanted ends. SHADOW is moonlit, from white to violet, and TOLL burns from yellow to red. The O of TOLL is the broken ring between the realms, and a golden bell hangs in it: that bell is what tolls. Behind and beside the words are a katana, a scroll and a throwing star, and a red ribbon says "Ninja Clan Wars". Where the ribbon would be too small to read, in the village and in fights, `name` shows the two words alone. The icon for the home screen puts them in front of a full moon. The letters are drawn in `art/letters.ts` and are not a font: there are only the ones that the name, the ribbon and the word "Loading" need.

To change the logo, edit `art/logo.py`, then run Blender and `art/logo_ink.py` as their first lines say, and copy the pictures to `apps/web/public/art/brand`. `npm run art` does not build them, because that would make everybody install Blender.

![The loading screen: the village of Kagaribi from above, the name of the game in front of it, and a ninja who runs along a roof](images/loading.webp)

**The loading screen** shows Kagaribi from above with the logo in front of it, and somebody who runs along a roof until the game is ready. The run is a film of ten drawings. `art/runner.ts` makes them from the same skeleton, the same movement and the same bending as in a fight, so knees, elbows, hair, scarf and robe all move. The roof passes as fast as the feet push it back. Each of the ten drawings has a small layer of its own that is painted once, and they take turns: moved along behind a window as one wide strip, the runner blinked on an iPhone. Every part appears when its pictures are here: the logo first, then the runner and the village. It stands in the page itself, so it is there before the program is, and it covers everything until the next screen has its pictures:

| When | How long |
| --- | --- |
| The game starts | Until the player and the scene of the first screen are here, and at least 1.3 seconds, counted from the moment the logo is here, so that the runner comes in. Not longer than 4 seconds for pictures alone |
| The page is loaded again within half an hour of playing | Only the sky of the village, and after a fifth of a second the star and the word "Loading". Then the same screen is back. It used to be dark for 1.2 seconds, and looked broken. Phones close pages to save memory, so this happens in the middle of a game |
| A screen fails | The game starts again by itself. If that fails within 20 seconds, the village, the reason and "Try again", which leads home (`ui/Safety.tsx`) |
| From screen to screen, into a fight, back into an open fight | Never. What a fight needs is fetched while the player looks around. Who returns sees the field at once, and the fighters about a third of a second later |
| No connection | It stays, with the reason and "Try again" |

**Memory.** An iPhone closes a page that takes too much of it, and is slow to take back what a closed screen has left behind. So every moving picture is opened and closed in `stage/surface.ts`, and a test checks that nobody goes around it:

- There is one surface for the village, the menu and the fights. It is emptied and handed on, because starting the graphics chip and translating every shader took more than half a second on each way back to the village. While nobody uses it, it is a single dot.
- Whatever a screen leaves on it stays for good. So pictures, and the points of bent pictures, are freed together with whoever wears them. To check it, go in and out several times and count the textures of the graphics chip: they have to come back to the same number. (About ten small buffers a round, together 0.1 MB, stay with PixiJS, which uses them again.)
- If the phone takes the graphics away while it sleeps, the surface is thrown away and a new one is made.
- Edges are smoothed only on screens with fewer than 2.5 dots to a pixel. Smoothing took about 140 MB in the village, more than everything that is drawn there.
- The people of the village are drawn once, and their pictures (about 10 MB) are kept for the next visit. So are the last 24 people who stood in a room.

**Changing the screen** must never feel like loading. The new room is shown first, and what moves in it starts a moment later. While somebody looks around in the village, the pictures of all rooms are fetched and held (`fetchEarly`), so that none of them opens empty. On a computer with the picture of a phone, the rooms were complete after 35 to 190 thousandths of a second. Not measured on a phone. If the loading screen or the plain sky appears between two screens, the phone has closed the page: the window of `npm run dev -- --lan` then says that the page was loaded.

A new fight opens with the [face-off](#the-face-off) instead. With less motion set on the device, nothing moves and there is no shortest time. The clash is heard whenever the browser allows sound, which is never before the first tap.

**The swords** all come from one recipe in `apps/web/src/art/blades.ts`: a dark back, a bright ridge, the flat side with two slanting lights, the pale wave that hardening leaves behind, and a white edge. Length, breadth, bend, point, guard, handle and teeth in the back make each its own.

![Twelve kinds of weapons. Those of players come plain, fine and rare, those of foes in one shape](images/swords.webp)

Every weapon changes its shape with its quality. A common sword is plain steel, a fine one is blue with signs cut into it, and a rare one is dark, with spikes along its back and a burning edge. Fans, gauntlets, talismans, staffs and knives have three stages as well, and the picture in the gear list is the same drawing. While a jutsu is at work, the weapon glows in the colour of its element, and now and then a gleam runs along the steel. Wherever a point moves, the line of the edge in `motion/blade.ts` moves with it.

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
- **About six and a half heads tall,** with the belt a third of the way down and long legs: grown-up fighters, not children. The eyes are still larger than in life, because the face has to read at the size of a coin. These numbers set it: `UPPER` and `BONES` in `rig.ts`, `HEAD` in `head.ts`, `HAND` in `hands.ts`.
- **Everything round stays round.** Shoulders, elbows and hips end in an arc (the last argument of `limb` in `pen.ts`), never in a straight cut, so an arm looks as if it grew there.
- **Fighters stand firm and lean only a little** (two degrees), with the feet apart, the blade low and the eyes on the enemy. Whoever waits stands upright.
- Two builds. They differ in the width of shoulders, waist, hips and limbs, not only in clothes.
- Creatures use the same grid and have a size of their own. The boss is almost one and a half times as tall as a person, and far wider.

![Seven people before and after the grown-up proportions](images/characters.webp)

### Arms, hands, legs and feet

A limb is not a pipe. `limbs.ts` says how far an arm or a leg reaches to the back and to the front at every height: a shoulder, a biceps in front, a forearm that is strong below the elbow and slim at the wrist, a thigh that narrows to the knee, a calf at the back with a straight shin, a slim ankle.

- **What is worn takes its measures from the limb.** Sleeves, bracers, guards, gloves, boots, shin plates and trousers ask `limbs.ts` for the same shape and lie a little outside of it. So they fit both builds, and a new piece of clothing needs no measures of its own.
- **Hands hold things.** `hands.ts` has four ways to hold a hand: closed around a handle, a fist, at ease, and two fingers raised for a seal. Four fingers go over the handle and a thumb behind it, whichever way the weapon points.
- **Feet have a heel, an instep and toes.** All seven kinds of footwear are drawn around one foot (`last` in `shoes.ts`).
- **Joints fold once.** On the inside of an elbow or a knee, the two halves meet in one line that reaches the corner (`crease` in `bend.ts`). When a heel rises, the toes stay on the ground (`bendToes`).
- A whole person stays below 160 KB of drawing before compression, whatever they wear and whatever their hair. A test checks every style with every outfit, because every fighter is drawn anew when a fight opens.

![The hero before and after: standing and running](images/limbs.webp)

### Clothes

- **Coats and tunics are open in front,** so that the trousers and the step of the legs show. Their back hangs behind the legs in a darker tone and swings on its own.
- **Something always flies.** The ends of sashes and headbands are long and run out into a point.
- Folds start where cloth is held (belt, cuff, knee, elbow) and run out into nothing. Two to four for one piece, never evenly spaced, or a coat turns into a pleated skirt.
- Bracers, belts and buckles are dark leather and brass. Cuffs and hems repeat the colour of the element.
- Everybody is dressed to fight: trousers or leggings under every coat and skirt.

### Faces

![Faces before and after, and the six expressions](images/faces.webp)

- The head is turned a little to the viewer and slightly bowed. Everything on the far side lies lower: the far eye, the tip of the nose, the corner of the mouth. Nose and mouth sit low, so that the cheeks have room.
- Eyes carry the face. The upper lid is one heavy stroke that falls towards the nose, which makes a look determined. The iris is **large, round and soft**: almost black under the lid, its own colour in the middle, bright at the bottom, with one large highlight and a small one. A short line marks the lower lid. The slim build has lashes, and the broad one looks out from under a lower and heavier lid.
- **Brows and upper lids are drawn over the hair,** with a thin edge around the brows. Under a fringe nobody could read a temper.
- Brows are thick, dark and close to the eyes, and slope towards the nose.
- The nose is hardly there: a short line and the shadow under its tip. A closed mouth is one thin stroke with a small shadow below the lip.
- The near cheek runs straight down to the corner of the jaw, and from there to a small chin. Skin stays clean: one soft shade along the cheek, the shadow of the fringe, and very little blush.
- The ear shows wherever the hair is short, tied up or combed back.
- An expression must also show with a beard, a mask or an eye patch. Closed eyes fill the holes of a mask with skin, and a beard has a mouth of its own.
- Small portraits show the face and not the hair. Only the strip of a great jutsu uses the wider picture.
- Players choose eyes, eyebrows and mouth one by one. During a fight anybody can also show **pain**, a **battle cry** or **joy**. The new animations add **blinking** and **focus**.

### Hair

![All thirteen styles before and after](images/hair.webp)

Every style is made of single locks. Each grows out of the head, may bend twice, swells on its way and runs out into a point, and a smaller point may split off beside it.

- **Locks have a direction.** They sweep back or to one side, and large ones stand beside small ones. Points of one size all around the head look like a star, and a smooth cap looks like a bowl.
- **Outlines run out with the tip,** as a brush does. All locks together share the heavy contour, and the lines between them start below the root, so that a lock seems to grow out of the head.
- **Light comes from the upper right:** a crescent of shade in two steps on one side, a bright edge on the other, one broad gleam where a lock turns to the sun, and a few strands, never evenly spaced. From the crown to the ends the hair gets a little darker. Smooth hair catches the light in a broken ring, on one strand after the other.
- The shade is about a quarter darker than the hair, and never black. Dark hair shines blue, white hair turns lavender in the shade, and golden hair turns amber.
- Locks lie behind the head, on the crown and over the forehead. The long ones beside the face fall over a headband, and short hair is held down by it. Hairpins and masks lie on top. Under a hood only the fringe shows.
- The eyes stay free in every style. A test checks this.

`hair.ts` holds the locks of all thirteen styles as numbers, so a new style needs no new code. The plait of the braid is the only part with a drawing of its own.

### Line and shading

- **A heavy contour around each part of the body, and thin lines inside.** The contour is about 5 units and lies a little lower and to the left, so it swells on the side away from the sun like a brush line. Outlines inside are about 3 units, details 1 to 2, and a little finer still on the legs, which are drawn larger. The pen collects the contour by itself (`Pen.art`).
- One hard shadow in a darker tone on the side away from the light, warm on skin and cooler on cloth, and a bright edge of the same colour on the lit side. The pen adds both to every shape that is large enough. They are ordinary shapes and **no filters**: Safari calculates filters as if the screen were a coarse one, and people looked like mosaics on an iPhone. Menus, fights and the village now show the same drawing.
- A third, deeper tone only where parts cover each other: under the chin, inside sleeves, under the cuff of the trousers.

### Outfits

Clothes come in layers: undershirt, wrap, armour or coat, belt with a knot, trousers or a skirt, wrapped shins, footwear. Upper and lower clothing are chosen apart, each with a colour of its own. Trousers are darker than what is worn above them, so that a figure stands firmly. Something always moves: scarf, sleeves, headband ends, coat tails.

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

**Eight archetypes** show what fits together. Each has a silhouette and two colours of its own:

| Archetype | Silhouette | Colours |
| --- | --- | --- |
| Wind | Two long ribbons, light shoes, twin blades | Teal, straw |
| Fire | Shoulder plates, short sleeves, wide trousers | Vermilion, charcoal |
| Water | Wide sleeves, cloth wound around the hips, open fan | Indigo, pearl |
| Lightning | Narrow, high collar, brass rods on the back | Violet, slate |
| Earth | Wide, plated skirt, fur boots, gauntlets | Ochre, moss |
| Weapon specialist | A rack of weapons on the back, iron shoes | Steel, rust |
| Shadow assassin | Hood, white mask, one colour from head to foot | Charcoal, bone |
| Medical ninja | Satchel, long skirt open at the sides, wrapped feet | Cream, green |

Players put their ninja together from 26 kinds of pieces. How that works, what exists and how to add more is in [Characters and looks](characters.md). Unless they choose another look for it, the weapon follows the discipline and grows more ornate with better gear.

## 4. Places

- **1600 × 900**, light from the upper right.
- Distance is haze: far things are paler, their lines thinner. Foreground things are dark and cut off by the edge.
- Every place for fights is drawn twice. The first picture shows the place at eye level, for posters, the map and conversations; feet stand at 86 % of its height.
- The second time as the ground that a fight takes place on, in **three layers**: `field-place-far` (sky, mountains, far trees), `field-place` (the floor and what stands on it) and `field-place-front` (close to the viewer, dark, cut off by the edge). The camera stands far back and a little above: the place is a strip along the top third, and the rest is open floor. Nothing taller than a stone stands on the floor between 400 and 760, because fighters stand there, near and far. Whoever is farther away is smaller.
- **The near layer keeps to the edges:** the left side up to 160, and the right side from 1330, above 300 or below 730. There it covers no fighter and no button. It lies in front of the fighters, and steps aside while a face or a banner fills the picture.
- The layers move by different amounts when the camera leans towards whoever acts. The far one is shown 4 % larger and the near one 6 % larger, so that no edge ever shows. The near one is painted 3 % beyond its frame on every side.
- **The light of a place falls on the fighters:** each place has a colour that tints them a little (`stage/places.ts`). Fires and lightning are a fourth layer, `field-place-light`, which flickers or flashes.
- The village is the exception: it is seen from above, at an angle. Its buildings come from `art/town.ts`, which knows how walls, roofs and shadows look from there.
- **The plan of the village is a file of its own**, `apps/web/src/art/kagaribi.ts`: roads, water, bridges, chimneys, doors. `art/scenes.ts` paints from it, and `stage/village.ts` lets people walk through it. Tests make sure that every way stays on a road and crosses the water only on a bridge.
- The village is painted in five layers. The wall with the gate is the one before the last, so that people come out from behind it.
- No sign in the village may be covered by a button, the menu or another sign, on any screen from 568 × 320 up, with or without a notch. Today's missions stand in a row under the purse for that reason.
- The menu and the village come in layers that lean with the pointer.

| Place | File | Light | Used by |
| --- | --- | --- | --- |
| Rooftops | `rooftops-sky`, `rooftops`, `rooftops-front` | Sunset | Main menu |
| Kagaribi village | `village-sky`, `village-clouds`, `village`, `village-wall`, `village-front` | Noon, from above | Village |
| Ninja academy | `academy` | Spring dusk, petals | Creation, profile |
| Mission headquarters | `hall` | Lamps | Missions |
| Training grounds | `training-yard` | Autumn afternoon | Training, fights |
| Weapon shop | `armoury` | Forge glow | Gear |
| Equipment shop | `outfitter` | Lamps, cloth | Gear, for armour and charms |
| Jutsu academy | `archive` | Candle light | Jutsu |
| Forest | `lantern-valley` | Night, lanterns, fireflies | Fights |
| Mountains | `ash-road` | Hazy morning | Fights |
| Ancient temple | `old-temple` | Moonlight, moss | Fights |
| Dead forest | `withered-wood` | Pale sun, haze, small bells | Fights |
| Old dojo | `old-dojo` | Lamps, paper windows | Fights |
| Enemy territory | `bandit-camp` | Campfire | Fights |
| Forge | `forge` | Furnace | Fights |
| Boss arena | `kiln-heart` | Molten gold | Boss fight |
| Ruin | `first-kilns` | Morning haze, ferns on fallen brick | Fights |
| Ground of Wind | `wind-pass` | Clear height, streamers in gusts | Fights, rivals of Wind |
| Ground of Water | `stillfoot-falls` | Cool light, spray | Rivals of Water |
| Ground of Lightning | `storm-rods` | Storm, brass, lightning behind the peaks | Rivals of Lightning |
| Ground of Earth | `bell-quarry` | Warm stone, dust | Rivals of Earth |
| The five realms, first region | `map` | Drawn on a table | World map |

## 5. Movement

| What | How |
| --- | --- |
| Idle | Every person breathes. In fights they stand low and ready, each weapon in its own way |
| Main menu | The player's ninja comes over the far roofs, leaps in front of the sun to the bell tower, runs up its post, and dives from the top with two somersaults onto the roof in front. There they stand with their aura and do something by themselves every second or two: twirl the blade, strike, dodge, flip, release a jutsu, call up their chakra. Now and then they leave and come back another way. Newcomers see a stranger there who shows one element after another, until they pick their own. Nothing else has to be tapped, and all of it is silent. Smoke, leaves and sparrows move around them |
| Auras | Six of them: flames, currents, sparks, stones, leaves and echoes of a bell. Low and see-through while somebody stands, tall when they land or call up chakra. Whoever chose none gets the one of their first element, on the main menu only |
| Fire | Flows like real fire, in four flat colours from a red rim to a pale yellow middle. Pointed tongues climb behind the whole body, a low ring burns in front of the feet, sparks wind upwards, and the ground glows. In fights it streams behind a runner, flares up with the chakra, sinks when its owner is struck and goes out when they fall |
| The other auras | Water rings, lightning, stones, leaves and echoes move wherever a ninja does: in the creator, the Ninja room, the village and in fights. In fights they are drawn 20 times a second instead of 60, which is enough for the eye and a third of the work |
| Creator | The player's ninja lives on a round stand with a slowly turning seal in the colour of their element, and answers every choice. More in [Characters and looks](characters.md#the-mirror) |
| Village | Six people go their ways with real steps, stop, look around, and disappear through doors. Two pupils practise in the arena. Water glints, the falls fall, carp swim, kilns burn, chimneys smoke, pennants wave, herons pass, and a cat watches from your roof. A mark hops over whoever has work. At most 30 pictures a second, to spare the battery |
| Buttons | Rise under the pointer, sink when pressed |
| Turn order | A small runner for every fighter moves along a slim bar towards the ink splash "Action!". Distance is time. A ringed face shows where the chosen action would put you |
| Attack | They get ready as soon as it is chosen. Low push-off, one leap across the field with afterimages behind them, the blow, a leap back. The arm is drawn back while the feet still fly, so it is one movement. Every kind of weapon has three blows that take turns, such as a cut from above, a cut from below and a thrust |
| Dodge | Low and backwards, with one hand on the ground and afterimages. It starts before the blow arrives. An attack that misses says "Dodged!" |
| Charge | Down on the heels, hands together, a flame of chakra around the body, "+35 chakra" above it. Whoever wears the fire flares up in it instead |
| Jutsu | Each of the 26 is a small scene of its own: a leap over the foe, a flash that ends behind their back, talismans that fly one by one, a stream of fire, a wave that breaks over them. The place grows darker, in a shade of the element |
| Camera | Moves closer to whoever acts and to the blow, by at most 15%, and back again. It never cuts off a fighter |
| Great jutsu | A close-up of the shouting face cuts across the picture, among dark and light streaks |
| Heavy hit | Lines rush towards the point of the blow from every edge of the picture, as in a printed comic |
| Being hit | A light blow bends the body, a hard one throws it back. Time slows down for a moment and gathers speed again, the picture sways, number in comic letters, pieces of the element |
| Ultimate | The place disappears behind a sky in the colours of the element, with black bars as in a film. Then the face, the name, many small blows, a moment in which nothing moves, one picture in black and white, and the great blow. Every discipline does it differently, see below |
| Shield | Turning talismans, or rocks for those who command Earth |
| End | The loser's knees give way. Winners raise their weapon, then cheer over turning sunbeams. Rewards pop in, and a new level strikes a bell |

**The four ultimates.** All of them are called Final Toll and follow the same rules of the fight. Which one somebody has depends on their discipline, whatever weapon they hold.

| Discipline | Form | What happens |
| --- | --- | --- |
| Weapon Arts | Hundredfold Cut | Before a setting sun they are suddenly gone. Cuts flash through the foe from all sides, faster and faster. They kneel behind the foe, the blade gleams, and then the whole picture is cut in two |
| Ninjutsu | Falling Sky | They float before a great wheel of signs. Five seals open behind them and fire one bolt after another. Then a ball as large as a house comes down |
| Genjutsu | Moonlit Masquerade | They fall apart into petals before a full moon. Copies stand around the foe and dance through them in turn. The petals close in, and a snap of the fingers sets them off |
| Taijutsu | Sky to Stone | Fists without end, an uppercut that throws the foe into the sky, a leap after them, and back down into the ground. Large foes only rise a little |

They are written in `apps/web/src/stage/ultimates.ts`, and the movements in `apps/web/src/motion/clips/ultimates.ts`. Your own takes about three and a half seconds. In team fights the others show a short version of about two. Only the last blow does damage, and only it shows a number. Whoever dodges leaps out of it. There is at most one white picture in each, because flickering light can make people ill.

**The jutsu** are written in the same way in `stage/skills.ts`, and their movements in `motion/clips/skills.ts`. An ordinary one lands within about a second and a great one within one and a half, so a fight does not get longer. What both kinds of scenes draw with, such as cuts, rings, jets, waves and lightning, is in `stage/strokes.ts`.

Players who ask their device for less motion get shorter movements in fights, and no shaking, afterimages, close-ups, moving camera or rushing lines. Menus stand still.

### The face-off

![The opening screen for newcomers and for players, and the face-off of two and of six](images/opening.webp)

While the field is being built, both sides face each other in a picture that is cut in two. It is written in `ui/Versus.tsx` and in `battle.css`, in the classes that begin with `vs-`.

- **Order:** the halves slide in, the fighters rush in, and the mark between them lands on the drum of the sound, 0.72 seconds after it begins. Names and elements follow. After 2.6 seconds, or a press, the halves leave to both sides and the field lies behind them. If the field needs longer, a turning star appears beside the tip.
- **Colours:** each half has the colour of its first element. If both are the same, the foe's is darker.
- **Large figures:** people are cut at the hips, so that their faces can be seen on a phone. Only animals on four legs are shown whole. In a team the mark moves down, away from the faces.
- **What it tells:** level, elements, which of your elements hits harder and which of theirs, who is a boss, who is played by the AI, and one tip. Tips state the rules. Some only hold for the story, and are not shown in the arena. A test compares the numbers in them with the rules.
- **Weight:** it is made of the pictures that the page has already drawn. Each fighter moves as one layer and not as eight, because a layer of this size takes about 6 MB on a phone.
- **Less motion:** a still picture, which goes as soon as the field is there.

## 6. Sound

Sound effects are original and calculated in the browser. The music was composed for this game. People have recorded voices, and every jutsu has a sound and lines of its own. What is heard when, who says what and how to change it stands in [How sound works](sound.md).

## 7. Assets

**All art is original vector art, drawn by code in this repository.** No image generator and no picture from the internet was used. It is consistent and playable. It is *not* the painted illustration a commercial release would want: see [what comes next](#8-what-comes-next).

| Name | Category | Used on | Size, ratio | Format | Source | Loading |
| --- | --- | --- | --- | --- | --- | --- |
| Logo, name | branding | Logo: menu and loading. Name: village and fights | Logo 1128 × 693, name 420 × 258 | AVIF, and WebP for older phones. Name only WebP | `art/logo.py`, `art/logo_ink.py`, `art/letters.ts` | At once. Logo 45 KB, or 65 KB as WebP. Name 23 KB |
| App icon for Android | branding | Home screen and start of the Android app | Two layers of 1024 × 1024. Android shows the middle two thirds, in any shape | PNG | `art/logo_ink.py` | In the app |
| App icon | branding | Home screen | 180 × 180, for Expo 1024 × 1024, 1:1 | PNG | `art/logo_ink.py` | Only when somebody adds the game to the home screen |
| Emblem, icon | branding | Icon: browser tab. Emblem: on no screen at the moment | 1:1 | SVG file | `art/brand.ts` | At once |
| Loading screen: `roof`, `star`, `word`, and the film `runner` | branding | Loading, in front of the pictures of the village | Roof 1600 × 150, goes on without end. Ten frames of 620 × 690 | SVG file, the film as a strip of frames | `art/loading.ts`, `art/runner.ts` | First of all, 63 KB together |
| Frames: `panel`, `night`, `button`, `gold`, `red`, `plank`, `plate`, `…-on` | ui | Every screen | Stretch in the middle | SVG file | `art/brand.ts` | With the style sheet |
| Scenes, 28 files for 22 places | villages, environments, backgrounds | See above | 1600 × 900, 16:9 | SVG file | `art/scenes.ts`, `art/town.ts`, `art/ground.ts` | With their screen. The menu fetches the village early, and the village all rooms. Thumbnails wait until they are visible |
| Fields, 46 files: 14 places with 3 layers each, and 4 lights | environments, backgrounds | Fights | 1600 × 900, 16:9, cut to fit. Near layers 1696 × 954 | SVG file | `art/fields.ts`, `art/grounds.ts` | With the fight, only those of its place |
| Player, 9 layers | characters | Everywhere | 480 × 720, 2:3 | SVG at run time | `person.ts` and the [lists of pieces](characters.md#1-how-it-works) | Drawn in the browser, then remembered |
| Portraits | character-portraits | Bars, conversations, turn order | 168 × 168 for small frames, 204 × 204 for the strip of a great jutsu, 1:1 | The same drawing, cropped | `person.ts`, `cast.ts` | Same |
| 3 leaders, 6 townsfolk, 2 pupils | npcs | Village, missions, conversations | 480 × 720 | SVG at run time | `cast.ts` | Same |
| 14 partners for team fights | npcs | Arena, fights, title card | 480 × 720 | SVG at run time | `cast.ts` | Same. Hair, face and clothes are fixed. Tool and colours follow the discipline and the elements |
| Water, koi, fire, smoke, pennants, herons, cat | environments | Village | One canvas over the picture, 1600 × 900 units, 16:9 | Drawn while it runs | `stage/village.ts` | After the village itself. Until then, and without WebGL, still people stand there |
| Ways over the roofs, auras, smoke and sparrows | animations, effects | Main menu | One canvas over the picture, 1600 × 900 units, 16:9 | Drawn while it runs | `stage/course.ts` (the ways), `motion/clips/roof.ts` (7 clips), `stage/aura.ts`, `stage/roof.ts` | After the menu itself, about 170 KB, which village and fights use as well. Until then, and without WebGL, a still ninja stands there |
| The face-off: rays, lines, edge and mark | effects, UI | Before every fight | The whole screen | CSS, and the characters' own pictures | `ui/Versus.tsx`, `battle.css` | With the first fight. Nothing to download |
| The stand, its seal, light and dust | animations, effects | Creator, Ninja room | One canvas, as large as the room beside the panel | Drawn while it runs | `stage/mirror.ts`, `motion/clips/mirror.ts` (9 clips) | After the page itself. Shares everything with the main menu and the fights. Until then, and without WebGL, a still ninja stands there |
| Fire | effects | Main menu and fights. As a picture wherever a character stands still | 590 wide and up to 1360 high on the grid of the characters | Calculated by the graphics card for every point, from a table of 128 × 128. As a picture: paths, 20 KB | `stage/fire.ts`, and `art/fire.ts` for the table and the picture. Change both together | With the main menu or the first fight. Nothing to download |
| Bandit, smith, acolyte, rival, hound, moth, sentinel | enemies | Fights, posters, map | 480 × 720 | SVG at run time | `cast.ts`, `creatures.ts` | Same. In fights, each beast is one sheet of 5 to 17 pieces |
| The Kiln Mother | bosses | Fights, posters | 480 × 720 | SVG at run time | `creatures.ts` | Same |
| 29 jutsu signs | jutsu | Actions, library | 48 × 48, 1:1 | SVG at run time | `icons.ts` | In the program |
| 47 signs, and a shape for each element | icons, elements | Everywhere | 48 × 48 | SVG at run time | `icons.ts` | In the program |
| 18 items: weapons, armour, charms | weapons, equipment, items | Gear, rewards | 48 × 48 | SVG at run time | `icons.ts` | In the program |
| Drawn effects: 69 drawings with 478 frames, coloured by element | effects | Fights | Up to 510 × 485 units per frame, a person is 240 tall. Sheets up to 2048 × 2048 | Drawn in the browser, then WebGL | `fx/`, `stage/looks.ts` | Before and during the first turn, in the background |
| Wards, speed lines, debris | effects | Fights | Live | WebGL | `stage/effects.ts` | With the first fight |
| 18 clips in 10 styles, two more blows for each weapon, 14 clips for jutsu, 8 for ultimates, a clip for each attack of a foe, 6 expressions | animations | Fights | 480 × 720 grid | Keyframes as data, bent pictures in WebGL | `motion/`, `stage/moves.ts` | With the first fight. All faces but the calm one follow while the player chooses |

**Names** are lower case with hyphens: `place.svg`, `place-layer.svg`, `frame-on.svg` for the state under the pointer. Scenes take the id of their place in `packages/content/src/world.ts`. Fields add `field-` before it, and `-far`, `-front` or `-light` behind it, so a new place finds its pictures by itself. A test fails if one is missing, or if a field is painted that nobody sees.

**If a picture fails to load,** the plain colour behind it remains and every control still works. Nothing important is written only in a picture.

**Look at everything on one page:** run `npm run dev` and open `/gallery.html`, or one part with `?show=players`, `wardrobe`, `archetypes`, `crowd`, `faces`, `cast`, `creatures`, `effects`, `scenes`, `brand` or `icons`. It is not part of the released game. `/motion.html` shows every animation in slow motion, and all auras with `?auras`, and `/jutsu.html` plays every jutsu and every attack of a foe on the real stage, in any place and element and at any speed.

### Effects

![One moment of each of the 26 jutsu, and two blows with twin blades](images/jutsu-looks.webp)

1. **Drawn, not computed.** Every effect is a short film: up to 12 frames, 12 to 18 a second, with an ink line around it and flat tones inside. Flames that burn on repeat with 4 to 8 frames. Quick cuts take 5 to 7.
2. **The body stays visible.** What fills its middle, such as a burst or a mountain, lies behind whoever is struck. A test checks this.
3. **Words stay on top.** Names, health and damage numbers are never covered.
4. **Each element has its own shapes:** pointed flames, round waves, jagged bolts, broken slabs, thin crescents with leaves. The colour alone is not enough.
5. **Each jutsu has a picture of its own:** the mountain, the globe with the moon, the falling gate. What the element adds comes after it.
6. **Calm fights** leave out repeated pieces. All 26 can still be told apart.

How to give a jutsu its look: [How to add a jutsu](adding-a-jutsu.md#2-give-it-a-look).

### Limits

| | Limit | Now |
| --- | --- | --- |
| Main menu, first visit | 500 KB sent | **Over the limit:** 755 KB, measured in the browser. The menu itself is there after about 550 KB, and the moving ninja and the next screen follow while people already read and choose. About 245 KB are the loading screen: 137 KB the picture of the village, which everybody needs soon after, 61 KB the runner and 46 KB the logo. On a slow phone line (1.6 Mbit/s) the menu is there after 3.5 seconds, a still ninja after 5.5 and the moving one after 7.4. Later visits load none of it again |
| One scene | 60 KB sent, the village 150 KB | 52 KB (map), 147 KB (village, five layers). The moving part adds about 135 KB of program, which fights use as well |
| All scenes, fields, frames and brand files | 700 KB sent | **Over the limit:** about 760 KB: 459 KB of places, 227 KB of fields, 3 KB of frames, and 69 KB for the logo and the name. Nobody loads all of them at once |
| Drawn effects | 400 KB sent for one fight, 2048 × 2048 for one sheet | 28 KB sent, because the program draws them. In memory, one fight takes at most 74 MB on a phone and at most 130 MB on a large screen |
| Movement | 60 frames a second | Reached on a desktop computer. The main menu made 48 with the processor slowed down to a quarter. Not measured on a phone |

`npm run build` writes compressed copies of all text files, and the server sends those.

## 8. What comes next

| Wanted | Specification |
| --- | --- |
| Painted key art | 2560 × 1440, AVIF and WebP, for the menu and store pages |
| Painted characters | 1200 × 1800 WebP with transparency, the same 9 layers and turning points, as described in [Characters and looks](characters.md#7-from-drawn-to-painted) |
| Painted scenes, 3 layers each | 2560 × 1440 WebP |
| Shop keepers, more regions, more bosses | As above, when the game has them |
| Recorded sound effects | MP3. They are described in `art/audio/effects.ts`, see [How sound works](sound.md#recording-with-elevenlabs) |

### Replacing drawn art with painted art

1. **Scenes** are files. Take one out of `art/scenes.ts`, put the painted one into `apps/web/public/art/scenes`, and change its ending in the `Scene` component.
2. **Characters** are layers on one grid with fixed turning points. Painted layers on the same grid move without new code, but [one step to stack them](characters.md#7-from-drawn-to-painted) is missing.
3. Nothing else refers to how a picture was made.
