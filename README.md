<img src="apps/web/public/art/brand/icon.svg" alt="" width="88">

# Shadowtoll

*Forge Your Legacy. Master Your Destiny.*

![The village of Kagaribi, before and after the visual overhaul](docs/images/village.webp)

An original online ninja RPG for the browser, on a phone held sideways or on a computer. Create a ninja, take missions from the village of Kagaribi, win turn-based fights, and grow stronger for the next one. The server decides every result.

**Playable today:** a character creator with 26 kinds of pieces to combine and eight ready-made ninjas, a village seen from above whose buildings are the menu, a world map, 14 missions with a first story chapter and a boss, levels, attributes, a jutsu library, gear that can be strengthened, and an arena with fights against real people (one against one), team fights from 1v1 to 5v5, where allies and rivals are played by the AI, and practice against five foes of your choice. One chat for everybody. **Not there yet:** a login (your ninja lives in one browser), shops, clans, ranks and teams of real people. See the [roadmap](docs/01-audit-and-roadmap.md#5-roadmap).

## Run it

You need [Node.js](https://nodejs.org) 24 or later. No database or Docker setup: a real PostgreSQL comes with the packages and runs only on your computer.

```
npm install
npm run dev
```

Open http://localhost:5173. Your progress is kept in `.data/`; delete that folder to start again.

| Command | Does |
| --- | --- |
| `npm run dev` | Game with live reload |
| `npm run dev -- --lan` | The game for a phone on your network, built as players get it, which is faster than the version for developing. It is built again after every change: load the page to see it. The window says when a device loads the page. Only use it on a network you trust |
| `cd phone`, `npm install`, `npm start` | A code to scan, which opens the running game full screen in Expo Go. Needs `npm run dev -- --lan` at the same time |
| `cd phone`, `npm run apk` | An app for Android as one file (`.apk`), built by [Expo](https://expo.dev) in its cloud. Needs an Expo account, and sends only the folder `phone`. The app opens the game online, at the address in `phone/eas.json`. For trying the game out, not for a store |
| `npm run preview` | The built client, served as in production |
| `npm run check` | Everything CI checks except the build, dependency audit and secret scan |
| `npm test` | Rules, server and database tests |
| `npm run fuzz -- 100000` | Random fights, from missions to 5v5, looking for crashes, stalls and impossible values |
| `npm run balance` | Win rates. Fails if a discipline or element leaves 45–55% in any format, acting first matters in teams, a tank becomes useless or compulsory, or a mission is too hard for its level |
| `npm run audio` | Shows which voices and sounds are recorded, and [records more](docs/sound.md#recording-with-elevenlabs) |
| `npm run music` | Writes the [music](docs/sound.md#music) again after its notes have changed |
| `npm run art` | Builds the scenes, loading screen and frames again after a change in `art/`. The logo is [made in Blender](docs/02-art-direction.md) |

## Where things are

| Folder | Holds |
| --- | --- |
| `packages/engine` | Combat rules. Depends on nothing, not even the clock |
| `packages/content` | Disciplines, jutsu, enemies, missions, items, levels, and the text that explains them |
| `packages/contracts` | What the browser and server say to each other |
| `apps/server` | Accounts, characters, missions, fights, the currency ledger, and database migrations |
| `apps/web` | Screens, the drawn characters and stage, and sound. Voices of people made with [ElevenLabs](https://elevenlabs.io) |
| `phone` | A small Expo app that opens the game on a phone, for testing, in Expo Go or as an app of its own on Android. It stands apart from the other packages |
| `art` | Source of the scenes, logo, loading screen and frames, and of everything recorded (`art/audio`) |
| `scripts` | Development server, balance report, random-fight test, art builder, import guard |

The packages are called `@bell/...` after the project's first code name. Players never see it.

**New here?** Start with [everything that is in the game](docs/features.md) and [how sound works](docs/sound.md).

Changing something? Read the [combat rules](docs/combat-rules.md), [how to add a jutsu](docs/adding-a-jutsu.md), [how characters and their pieces work](docs/characters.md) and the [decision log](docs/decisions.md). For the bigger picture, see the [audit and roadmap](docs/01-audit-and-roadmap.md), the [plan for multiplayer, clans and territory](docs/multiplayer-roadmap.md), [art direction](docs/02-art-direction.md), [visual audit](docs/visual-audit.md), [architecture](docs/05-architecture.md) and [database design](docs/06-database-design.md).

## Run it on a server

1. Create a PostgreSQL database. Copy `.env.example` to your host's settings and fill it in. The two addresses use different users on purpose: the game's own user cannot change balances or history.
2. `npm ci`, then `npm run build`.
3. `npm run migrate` before each release. It applies new changes and creates the restricted `game_app` user.
4. `npm start`. `/healthz` answers when the server can reach its database.

Set `BEHIND_PROXY=true` only if a load balancer or hosting platform sits in front. Otherwise visitors could fake their address and avoid the request limits. If several stand behind each other, give their number instead.

Run one process only. Who is here and who looks for a rival is kept in its memory. What stands in front has to pass on `/api/live` as it comes, without collecting it first.

**The chat needs somebody who looks after it.** Reports wait in the table `reports`, and messages that three people have reported are hidden. There is no page for this yet.

`ACCESS_CODE` is what newcomers have to type while the game is tested. Whoever is in already stays in, also after the code has changed. Without it, everybody can play.

### For free, with Render and Neon

Enough for a test with a few people. After 15 minutes without visitors the server goes to sleep, and the next visitor waits about a minute. Neither asks for a payment card, and without one nothing can cost money.

1. At [Neon](https://neon.com), create a project in the region you want. Copy its connection string.
2. At [Render](https://render.com), choose New, then Blueprint, and connect this repository, or paste its public address. `render.yaml` holds all settings. Choose the same region there as at Neon.
3. Render asks for two values. `MIGRATION_DATABASE_URL` is the connection string, `ACCESS_CODE` is any code you like. Neither belongs in a file.

From then on, every push to the chosen branch is a release. With only the public address, press *Manual Deploy* instead. `npm run online` updates the database first, and then runs the game as the restricted user, whose password it works out from the owner's.

**To roll back**, start the previous release again. Do not undo migrations: each one must keep working with the release before it.
