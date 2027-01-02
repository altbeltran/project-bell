# Visual audit

What every screen looked like before the visual overhaul, what was wrong with it, and what changed. The rules behind the new look are in the [art direction](02-art-direction.md).

In each picture, *before* is on the left and *after* on the right.

## The verdict before the overhaul

**A working game that looked like a night-mode dashboard.** Dark panels on dark scenes, thin type, small figures and long lists. The drawings were consistent, but quiet: faces were small, everyone stood still, and places were wallpaper behind boxes.

| Problem | Where | Answer |
| --- | --- | --- |
| Dark on dark, one mood for everything | Every screen | Daylight, clear skies, warm wood and paper |
| Places were lists of links | Village | Buildings and people in the picture are the menu |
| The player's own character was small or missing | Menu, village, missions, fights | Drawn large on the main menu, village, profile, training, gear and result screens |
| Faces without expression | Characters | New heads with sharp, bright eyes, and pain, effort and joy during a fight |
| Elements differed mostly by colour | Fights | Each has its own shape, debris, projectile and rhythm |
| No world | Everywhere | A map with eight places and the missions that happen there |

## Screen by screen

### Main menu

![Main menu before and after](images/title.webp)

Three layers of rooftops at sunset lean with the pointer. The player's own ninja comes running over them, leaps from the bell tower to the front and stands there in their aura. One large button leads on, and round medallions like in the village lead to the other screens. A new logo with thick outlines replaces the thin one. (Faces and logo have been drawn anew since then, see [art direction](02-art-direction.md).)

### Village

![Village before and after](images/village.webp)

The old village was a column of links, a figure and a column of people. Now the whole village is seen from above, and nine buildings around the arena are the menu. The Market and the Clan House wear a lock and say, when pressed, that they come in a later version. Captain Sae, Elder Homare and Master Doju wait in a column on the left and wear a mark when they have work. Today's missions are on the right, under the purse, and medallions along the bottom lead to every other screen.

In a second round the village got paved roads, a canal with two bridges, gardens and a gate that people walk through, and everything that should move does: see [Movement](02-art-direction.md#5-movement).

### Missions

![Missions before and after](images/missions.webp)

A headquarters with a captain at the counter. Every note on the board shows its place, and the poster shows who is waiting there. Rewards are pictures. Categories have their own ribbon and sign.

### Gear

![Gear before and after](images/gear.webp)

Slots surround the wearer. Items sit on glazed tiles in the colour of their rarity and explain themselves when pointed at. Pressing a slot shows only what fits there.

### Jutsu

![Jutsu before and after](images/jutsu.webp)

Formerly a list inside the profile, now a room of its own: sign, element, damage, chakra, cooldown, and the level at which the rest is learned.

### Fights

![Fight before and after](images/fight.webp)

The place fills the screen. It is seen from far back, and foes stand near and far. Before the first turn both sides face each other. (White paper at that time. Since then the [face-off](02-art-direction.md#the-face-off) has taken its place.) Name and health stand under everybody's feet. On your own turn a ring of jutsu opens around a seal, with medallions below it; the seal fills with light and is the great jutsu itself. Everybody runs along an action bar towards the bell. A band across the top calls out the name of a jutsu, and the Final Toll takes over the whole screen. Fighters dash with afterimages, leap, shout and flinch, heavy hits pull comic-style lines towards the blow, and people who fall stay where they fell. A scroll announces victory or defeat, with the player's ninja in front.

### Also changed

Character creation, profile (now with stats, equipment and feats), attributes, training, world map (new), settings, loading and error screens, and all of them again for phones held sideways.

## Easier to use

On 2 January 2027 every screen was used once more, as a new and as an advanced player, on a phone, a small phone and a desktop.

![Missions, attributes, jutsu and gear before and after](images/easier.webp)

| Problem | Answer |
| --- | --- |
| Rewards, the fifth attribute and much else lay below the edge, and nothing said so | The edge fades and an arrow leads on, in every panel that goes on. What matters for a decision does not scroll: the reward stands beside "Accept mission", and all five attributes fit on a phone. On the smallest phones (568 × 320) three of them fit, and the arrow leads to the rest |
| 45 points took 45 presses | The buttons repeat while they are held. "Suggest" spends what is left in the way of the discipline, shows what it changes, and saves nothing by itself |
| Gear had to be opened piece by piece to be compared | A blue arrow marks what is better than the worn piece in something and worse in nothing. One button puts on all of them. Pieces that are only different are left to the player |
| One jutsu at a time on a phone | Tiles on the left, the opened one on the right |
| A new ninja had to walk through ten steps | "Skip to name" on the first one. Looks can be changed at any time |
| Nothing but a sound after an action | A short note at the top says what was saved, worn, learned or accepted |
| After a victory the way led back to the village, whatever was waiting | The gold button leads to new points, or else to the next story mission |
| The first tap in a fight explains, but nothing said that a second one acts | "Use" stands on the button after the first tap |
| Small text on large screens | Everything grows with the window, from 16 up to 28 pixels for plain text |
| A bell over the sign of the Elder's Hall, and a village menu with words of its own | The sign has moved, and the menu uses the same words as the rail |

Looked at: 568 × 320, 667 × 375, 844 × 390, 1024 × 768, 1366 × 768 and 1920 × 1080, and with the keyboard alone. Not yet on a real phone.

## What is still missing

| Missing | Why |
| --- | --- |
| Painted illustration | Everything is original vector art drawn in code. It is consistent and finished enough to play with, but it is not hand-painted key art |
| Weapon and equipment shops | Selling needs prices, stock and purchases on the server. Both interiors are drawn and used by the Gear screen |
| Premium currency | It does not exist in the game, so no screen shows one |
| Consumables, materials and special items | They do not exist in the game yet, and no screen pretends that they do |
| Music | There is none. Sound effects are complete, but calculated in code and not recorded. People have recorded voices since 2027-01-02, beasts do not |
| Test on real phones | Checked at phone sizes in a desktop browser only |
