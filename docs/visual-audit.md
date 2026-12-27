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
| Faces without expression | Characters | New heads with larger eyes, and pain, effort and joy during a fight |
| Elements differed mostly by colour | Fights | Each has its own shape, debris, projectile and rhythm |
| No world | Everywhere | A map with eight places and the missions that happen there |

## Screen by screen

### Main menu

![Main menu before and after](images/title.webp)

Three layers of rooftops at sunset lean with the pointer. The player's own ninja stands in front. A new logo with thick outlines replaces the thin one.

### Village

![Village before and after](images/village.webp)

The old village was a column of links, a figure and a column of people. Now the Mission Hall, Jutsu Academy, Village Gate, Forge and Training Yard are buildings to press. Captain Sae, Elder Homare and Master Doju stand in the street, wear a mark when they have work, and speak in a conversation. Other villagers walk past.

### Missions

![Missions before and after](images/missions.webp)

A headquarters with a captain at the counter. Every note on the board shows its place, and the poster shows who is waiting there. Rewards are pictures. Categories have their own ribbon and sign.

### Gear

![Gear before and after](images/gear.webp)

Slots surround the wearer. Items sit on glazed tiles in the colour of their rarity, can be filtered by kind, and explain themselves when pointed at.

### Jutsu

![Jutsu before and after](images/jutsu.webp)

Formerly a list inside the profile, now a room of its own: sign, element, damage, chakra, cooldown, and the level at which the rest is learned.

### Fights

![Fight before and after](images/fight.webp)

Large jutsu tiles in element colours, portraits in medallions and thick bars. Fighters run, leap, shout and flinch. Great jutsu begin with a close-up of the face. Victory and defeat show the player's ninja.

### Also changed

Character creation, profile (now with stats, equipment and feats), attributes, training, world map (new), settings, loading and error screens, and all of them again for phones held sideways.

## What is still missing

| Missing | Why |
| --- | --- |
| Painted illustration | Everything is original vector art drawn in code. It is consistent and finished enough to play with, but it is not hand-painted key art |
| Weapon and equipment shops | Selling needs prices, stock and purchases on the server. Both interiors are drawn and used by the Gear screen |
| Premium currency | It does not exist in the game, so no screen shows one |
| Consumables, materials and special items | They do not exist in the game yet. The filters show only what does |
| Recorded music and sound | Sounds are still generated in code |
| Test on real phones | Checked at phone sizes in a desktop browser only |
