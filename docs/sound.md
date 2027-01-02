# How sound works

Two kinds of sound are mixed together:

| | Sound effects | Voices of people |
| --- | --- | --- |
| **Made by** | The browser, which calculates them while the game runs | ElevenLabs, recorded beforehand |
| **Files to download** | None | One MP3 for each voice, 116 to 136 KB |
| **How many** | 42 sounds, built on 21 blows with three versions each and nine instruments | 8 voices with 202 cries |
| **Licence** | None needed, all original | [See below](#licence) |

Nothing is taken from another game, not even as a starting point.

## From a blow to the speaker

```mermaid
flowchart LR
  S[Server: what happened] --> T[Stage plays the movement]
  T -- "blade moves, blade lands" --> P[sound.ts]
  P --> E[Sound effect from sounds.ts]
  P --> V{Recording there?}
  V -- yes --> R[Recorded cry]
  V -- no --> C[Calculated cry]
  E --> M[Left or right, echo, loudness limit]
  R --> M
  C --> M
  M --> O[Speaker]
```

1. **The server** says what happened, for example "A hits B for 120, critical".
2. **The stage** plays the movement. The swing is heard when the blade moves, and the hit when it lands. Sound follows marks in the movement, never a clock.
3. **The sound** is put together from what the blow was: weapon, element, heavy or light, critical or not.
4. **The fighter** calls out, and the one who is hit answers.
5. **The mix** places each sound left or right, where the fighter stands. It adds a small echo and holds back whatever would be too loud.

## What is heard when

| Moment | Sound |
| --- | --- |
| Pressing anything | A wooden click. What is not allowed gives two low knocks |
| Missions, gear, forge, coins, new level | Each has its own: a seal on paper, cloth and steel, hammer and anvil, coins, rising strings |
| Before a fight | Clappers that get faster, then a drum. A boss arrives on four drum beats |
| Your turn | Two clappers and a string. A bell instead when the great jutsu has just become ready |
| A blow | A step or leap, the weapon through the air (blade, blunt, paper or claw), then the hit. Critical hits ring |
| Blocked, missed, dodged | Steel on steel, air only, snapping cloth |
| A jutsu | Three hand signs and the note of its element, the flight, then the element itself: flames, waves, thunder, stones or wind |
| Resonance | The bells of both elements together |
| Combo | One note higher with each step |
| Poise broken | Breaking glass, a heavy blow and a bell |
| Second wind | A deep breath, then two great drums |
| Announced attack | A drum roll that grows |
| Conditions | Good ones climb, bad ones sink. Fire crackles, blood drips |
| Final Toll | One drum for each element sign, then the great bell |
| The end | A heavy landing, then a melody for victory or defeat |

The five elements are tuned to one five-note scale, so any two sound well together.

## Voices

Players choose one of six voices in the creator and hear it as they tap. Each new tap gives another line.

| Voice | In a great blow | With a jutsu | At the start | When rallying | When falling |
| --- | --- | --- | --- | --- | --- |
| Bright | Take this! | Go! | Ready? Let's go! | I'm not finished! | No way… |
| Soft | It ends here! | Now! | Forgive me. | I won't give up! | I'm sorry… |
| Clear | Here I come! | Take that! | Come on! | Not yet! | Not like this… |
| Calm | It's over! | Strike! | Show me. | Enough! | Well fought… |
| Deep | Fall! | Burst! | Stand aside. | I still stand! | So be it… |
| Rough | Break! | Eat this! | You're mine. | Is that all? | Not bad… |
| Deserter Smith | Crush! | Burn! | Hm. Small one. | Now I'm angry! | My hammer… |

The Kiln Mother is a person played at about half speed. She asks: "Who wakes me?"

- **Lines are rare, sounds are common.** Every cry has wordless versions beside the line. Small blows, hurts, dodges and bracing never have words.
- **Who starts:** people among the foes say their opening line. Rallying belongs to foes, so players hear their own only in the creator.
- **Beasts and the Hushed are calculated.** Hounds growl, moths chirp, straw rustles, and mouths that are sewn shut hum.
- **Everybody has one mouth.** A new cry cuts off the last one. Some small blows are taken in silence, or a long fight would sound like a drill.
- **Nothing repeats.** The same version is never played twice in a row, and blows change their pitch a little each time.

## Why nothing has to wait

- **Before a fight** a second core of the processor calculates the blows that will be needed, and the browser fetches the voices of those who take part.
- **If a recording is late or missing,** the calculated voice is heard. A fight never stops for a sound.
- **Recorded cries begin at once.** Decoders put different amounts of silence in front of an MP3, so the game looks for the first thing that can be heard.
- **Browsers** allow sound only after the first touch of the page.
- **Three foes hit by one blow** are one sound, not three.

## Loudness

Measured over the loudest tenth of a second of the sound effects, in dB: clicks about −32, weapons through the air −17, blows −16 to −12, heavy blows −15 to −10, the great bell −9. Voices are set to be clear, but not louder than the blow they belong to.

## Switches

The sound can be switched on the main menu, in the settings and during a fight. "Voices in fights" in the settings switches only the voices. The browser remembers both.

## Files

All in `apps/web/src/audio`, except the script.

| File | Does |
| --- | --- |
| `sound.ts` | Plays everything, holds the switches, decides whose voice is heard |
| `sounds.ts` | The recipe of every sound, and how loud each is beside the others |
| `instruments.ts` | Drum, string, wooden clappers, steel, bell, flute, air, crackle and plain tone, with the echo, the sides and the loudness limit |
| `foley.ts` | Blows: blade, steel on steel, cut, punch, fall, and two sizes for each element |
| `voice.ts` | Calculated voices, from a model of the throat |
| `actors.ts`, `voices/` | Fetches and cuts the recorded voices. `voices/taped.ts` lists where each cry begins |
| `tapes.ts`, `helper.ts`, `dsp.ts` | Calculating in the background, keeping the results, shared mathematics |
| `art/voices.py` | The screenplay. Records the voices and cuts them into the files above |

## Listen and change

- **Hear everything:** run `npm run dev` and open `/gallery.html?show=sounds`. Recorded voices have a button for every version.
- **Change a sound effect:** edit its recipe in `sounds.ts`, and its loudness in `LEVEL` below it.
- **Add a sound effect:** write a recipe in `sounds.ts`, then call `sound.play("name")`, or `this.heard(fighter, "name")` on the stage.
- **Change a line:** edit it in `art/voices.py`, delete the old recording, then run the two commands at the top of that file. They need Python with NumPy, ffmpeg and an ElevenLabs key. Never put the key into a file of the project.

## Still missing

- The recorded cries of victory, and for most voices one shout for a jutsu and one for a blow. Until then a battle cry is heard after a victory. `record` asks only for what is missing.
- Recorded sounds for beasts.
- Music.

## Licence

Voices made with ElevenLabs ([elevenlabs.io](https://elevenlabs.io)), with its own ready-made speakers. Nobody's voice was copied. **The recordings here may not be used commercially,** and whoever uses them has to name ElevenLabs, as the settings of the game do.
