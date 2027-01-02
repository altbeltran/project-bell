# How sound works

| | Sound effects | Voices of people | Music |
| --- | --- | --- | --- |
| **Made by** | The browser, which calculates them while the game runs. Recordings from ElevenLabs take their place as soon as there are any | ElevenLabs, recorded beforehand | Composed for this game, and calculated beforehand by `npm run music` |
| **How many** | 45 sounds, and 99 more that belong to one of 47 jutsu | 406 recordings in 8 voices | 4 pieces in 18 parts, 5 minutes |
| **To download** | Nothing yet | 2.9 MB for all. A fight fetches 2 to 7 voices, each once | 4.2 MB for all. About 250 KB at a time, while it plays |
| **Licence** | None needed, all original | [See below](#licence) | None needed, all original |

Nothing is taken from another game, not even as a starting point.

**ElevenLabs is used only while the game is developed.** Playing never sends anything to it, costs nothing and needs no key.

## From a blow to the speaker

```mermaid
flowchart LR
  S[Server: what happened] --> T[Stage plays the movement]
  T -- each event, at its moment --> C[cues.ts: what belongs to it]
  C --> M[AudioManager]
  M --> D{Room for it?}
  D -- no --> X[Left out]
  D -- yes --> R{Recording there?}
  R -- yes --> A[Recording]
  R -- no --> B[Calculated sound]
  A --> O[Own volume, side, echo, limit]
  B --> O
  O --> L[Speaker]
```

1. **The server** decides what happened, for example "A hits B for 120, critical". Nothing is heard that it has not confirmed.
2. **The stage** plays the movement. Sound follows marks in the movement, never a clock: the swing is heard when the blade moves, the hit when it lands.
3. **The table** in `cues.ts` says what belongs to each of the 25 kinds of events. Four are silent on purpose, and the reason stands beside them.
4. **The manager** decides whether there is room, and plays it. It knows nothing about the rules, and the rules know nothing about it.

## What is heard when

| Moment | Sound | Voice |
| --- | --- | --- |
| Pressing anything | A wooden click. What is not allowed gives two low knocks | |
| Missions, gear, forge, coins, new level | Each has its own | |
| Before a fight | Clappers that get faster, then a drum. A boss arrives on four drum beats | The foe's opening line |
| Plain attack | The weapon through the air (blade, blunt, paper or claw), then the hit | A short shout |
| A jutsu | **Its own sound** as it leaves the hand and as it lands. The great ones gather first and ring out at the end | **Its own line**, then a shout |
| Critical hit | The hit rings like steel | "Got you!" |
| Blocked, missed, dodged, countered | Steel on steel, air only, snapping cloth, a parry with a slash | After a dodge or a counter, a remark |
| Shield raised, shield broken | A warm shimmer, breaking glass | |
| Getting health back | Three rising bells | |
| Nine conditions | One sound each: fire crackles, blood drips, time drags, sand in the eyes | |
| Resonance | Two bells, and what really happens: **Overtone** trembles, **Wildfire** roars, **Rootbreak** splits the ground, **Shatter** rains splinters, **Conduction** jumps on, **Steam** hisses | A remark |
| Combo | One note higher with each step | |
| Poise broken, firm again, second wind | Glass and a bell, both feet on the ground, two great drums | A cry, a grunt, a line |
| Announced attack | A drum roll that grows | Drawing in strength |
| Final Toll | A drum that gets faster, every small blow, silence, then one blow that goes through the whole body. Each discipline breaks something else: steel, sky, glass or stone. There is no bell in it | The longest line of all |
| The end | A heavy landing, then a melody for victory or defeat | Last words, or a line of triumph |

**The elements:** Fire ignites, rushes and bursts. Wind cuts and presses. Earth cracks and rumbles. Lightning charges, crackles and thunders. Water rushes, pulls and booms. All are tuned to one five-note scale, so any two sound well together, and with the music.

## Voices

Players choose one of the first six in the creator and hear it as they tap. All are ready-made speakers of ElevenLabs. Nobody's voice was copied, and no actor or character of another work is imitated.

| Voice | Who that is | Calls a lightning jutsu | After a critical hit |
| --- | --- | --- | --- |
| Clear | A young ninja, energetic and determined | Skybreak! | Got you! |
| Bright | Quick and cheeky | Light it up! | Bullseye! |
| Soft | Gentle until it counts, then powerful | Sky, break! | Right there! |
| Calm | An assassin, quiet and cold | Thunder, fall! | Precise. |
| Deep | A veteran with authority | Heaven's hammer! | A true blow! |
| Rough | A street fighter who mocks everybody | Feel the thunder! | Ha! Felt that? |
| Deserter Smith | A huge craftsman | | That one rang! |
| The Kiln Mother | A mountain that was woken, at about half speed | | |

- **Words are rare.** A jutsu has its line the first time, then every second time. In between there is only a shout. The great jutsu always has words.
- **Beasts and the Hushed are calculated.** Hounds growl, moths chirp, straw rustles, and mouths that are sewn shut hum.
- **Nothing repeats.** The same version is never played twice in a row.

### Who is heard first

| Rank | Voice |
| --- | --- |
| 6 | The great jutsu |
| 5 | A strong jutsu, second wind, victory |
| 4 | Any other jutsu, last words |
| 3 | A hard blow given or taken, the opening line |
| 2 | A shout, drawing in strength, a remark |
| 1 | Grunts |

Everybody has one mouth, and what matters more cuts off what matters less. At most three are heard at once, and only one of them speaks in sentences. While somebody calls a strong jutsu, grunts are left out and the effects step back a little.

## Music

One melody runs through the whole game.

| Piece | Heard | What it is like |
| --- | --- | --- |
| Main menu | Before the village | Slow and wide. A bell, koto and flute by night, then the melody with strings and choir, then a run over the roofs |
| Village | Everywhere outside a fight, and from the moment a fight is over | The same rise of notes in daylight: koto, flute, soft strings, and light drums on the market |
| Fight | Every fight without a boss | Fast. Shamisen over great drums and two electric guitars, the melody twice, and a part for drums alone |
| Boss | A boss | Heavy, with choir, horns and the great bell. In the middle it goes quiet, and only a flute is left |

- **It never stops.** Each piece is made of parts of a few bars. One begins on the beat on which the last one ends, while that still rings. When the music changes, the old piece plays until the new one is there, however slow the network is.
- **It never begins again.** Each piece remembers its place and goes on from there. Every fight continues the fight music, and the village continues where the player left it. The place is also kept in the browser for half an hour, because a phone may throw the page away and load it again.
- **It comes back by itself** after a call or an alarm. It pauses while the game is in the background, and while the phone is locked.
- **The first touch:** most browsers allow no sound before it. The music is ready by then and begins at once. Where no touch is needed, it begins by itself.
- **It makes room.** While somebody speaks, it steps back, and also for the short melody at the end of a fight. During the ultimate it sounds as if from behind a wall, and breaks through again with the last blow.
- **Only two parts are in memory,** about 11 MB, and a third for a moment when the music changes.

**Changing it:** the notes are in [pieces.ts](../art/music/pieces.ts), written like `A4:1.5` for a note and its beats. Run `npm run music`, which writes only the pieces that have changed and needs [ffmpeg](https://ffmpeg.org), then listen on `/gallery.html?show=music`. Tests count the beats of every bar and look for notes that rub against their chord.

## Volume and switches

In the settings: **Master, Music, Voices** and **Effects** from 0 to 100, and **Mute all, Character voices** and **Combat sounds** as switches. Turning off combat sounds leaves the menus audible. The browser remembers all of it. The sound can also be switched on the main menu and during a fight.

## Why nothing has to wait

- **Before a fight** the browser fetches the voices of those who take part, and a second core of the processor calculates the blows. Of each file, only the lines are kept that somebody in this fight can say. The next fight lets go of the last one's.
- **If a recording is late or missing,** the calculated sound is heard. A fight never stops for a sound, and the next one tries again.
- **Many recordings are in one file,** because a hundred small ones would take a phone much longer. Its address changes with its content, so nobody hears an old file.
- **Recordings begin at once.** Decoders put different amounts of silence in front of an MP3, so the game looks for the first thing that can be heard.
- **Phones** allow sound only after the first touch. It pauses when the game goes to the background, and comes back with it.
- **When too much is heard at once,** steps and other small things are left out first. Three foes hit by one blow are one sound, not three.

The largest fight, 5 against 5, keeps 32 MB of voices in memory.

## Recording with ElevenLabs

### Once: the key

1. In ElevenLabs, create a key under **Developers → API Keys**. Allow **Text to Speech** and **Sound Effects**, and nothing else. A limit on its credits is a good idea.
2. Put it into a file called `.env` in the main folder. Git ignores that file:

   ```
   ELEVENLABS_API_KEY=your key
   ```

Only the script reads it. Never put it into another file, a name that begins with `VITE_`, or the settings of the server where the game runs. A test fails if the page or the server ever mentions it. The script also needs [ffmpeg](https://ffmpeg.org).

### The commands

| Command | Does |
| --- | --- |
| `npm run audio` | Says what is there, what is missing and what it would cost |
| `npm run audio -- generate --only voice` | Records missing lines |
| `npm run audio -- generate --only sfx` | Makes missing sound effects |
| `npm run audio -- build` | Prepares the files that the game loads |
| `npm run audio -- check` | Finds whatever does not fit together. Needs neither key nor ffmpeg |

| Added to `generate` | Does |
| --- | --- |
| `--budget 500` | Spends at most 500 credits |
| `--match clear/skybreak` | Only ids that contain this. Several with commas |
| `--outdated` | Only what was changed in the text since it was recorded |
| `--failed` | Only what went wrong last time |
| `--force` | Once more, even if it is there |
| `--no-build` | Leaves the building for later |

What exists is never recorded again by itself. A busy service is asked up to four times. If credits or permissions run out, the script stops asking and says so. Speech costs one credit for each character, sound effects 40 for each second.

### Change something

| Wish | How |
| --- | --- |
| Another line | Change it in `art/audio/lines.ts`, then `generate --outdated` |
| The same line once more | `generate --force --match clear/skybreak`. Change the direction in square brackets too, or it will sound the same |
| Another sound effect | Change its description in `art/audio/effects.ts`, then `generate --outdated` |
| A calculated sound | `jutsu-sounds.ts` for a jutsu, `sounds.ts` for the rest |
| A new jutsu | [Three entries](adding-a-jutsu.md#3-give-it-a-sound) |
| A new voice | Add it to `art/audio/identities.ts` with its speaker at ElevenLabs, and its lines to `lines.ts`. Add its throat to `voice.ts`, so that it has a calculated stand-in. For players, add it to the voices in `appearance.ts` |

### Listen to it

Run `npm run dev`. `/gallery.html?show=sounds` has a button for every sound and every recording. `/jutsu.html` plays each jutsu with its movement, if "Sound" is ticked.

## Files

| In `art/audio` | Holds |
| --- | --- |
| `identities.ts` | Who speaks: voice, personality, direction. The only place with ids of ElevenLabs |
| `lines.ts` | Who says what |
| `effects.ts` | What each sound effect should sound like |
| `manifest.ts` | All of it as one list, with file, category, character, jutsu, element, event and status |
| `generated.json` | What was recorded, from which text and for how many credits. Written by the script |
| `takes/` | The raw recordings |

| In `apps/web/src/audio` | Does |
| --- | --- |
| `manager.ts`, `sound.ts` | The AudioManager, and the one that the page uses |
| `cues.ts` | What belongs to which event, and how important each voice is |
| `jutsu-sounds.ts`, `sounds.ts`, `foley.ts`, `instruments.ts` | The calculated sounds: of each jutsu, of everything else, the blows they are built on, and the instruments with volumes, sides and echo |
| `recorded.ts`, `recordings.ts`, `store.ts` | Which recording stands for which sound, where it begins in its file (written by the script), fetching and letting go |
| `desk.ts` | Whose voice is heard |
| `preferences.ts` | Volumes and switches |
| `music.ts`, `tracks.ts` | Playing the music part after part, and the list of parts (written by the script) |
| `voice.ts`, `tapes.ts`, `helper.ts`, `dsp.ts` | Calculated voices, and calculating in the background |

The music is in `art/music`: `pieces.ts` has the notes, `studio.ts` reads and mixes them, `synth.ts` has the instruments. `scripts/music.ts` writes it.

`scripts/audio.ts` records and builds, `scripts/audio-master.ts` trims and makes everything equally loud. The finished files are in `apps/web/public/audio`.

## Still missing

- **Recorded sound effects.** All 125 are described and connected, none is recorded yet: about 5,000 credits. Until then each is calculated.
- **Recorded beasts.** Theirs are calculated.

## Licence

Voices made with ElevenLabs ([elevenlabs.io](https://elevenlabs.io)), with its own ready-made speakers. **The recordings here may not be used commercially,** and whoever uses them has to name ElevenLabs, as the settings of the game do.
