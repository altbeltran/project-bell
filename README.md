<img src="apps/web/public/art/brand/icon.svg" alt="" width="88">

# Shinobi Realms

*Forge Your Legacy. Master Your Destiny.*

![The village of Kagaribi, before and after the visual overhaul](docs/images/village.webp)

An original online ninja RPG for the browser, on a phone held sideways or on a computer. Create a ninja, take missions from the village of Kagaribi, win short turn-based fights, and grow stronger for the next one. The server decides every result.

**Playable today:** character creation, a village to walk into, a world map, 14 missions with a first story chapter and a boss, levels, attributes, a jutsu library, gear that can be strengthened, and a training yard. **Not there yet:** a login (your ninja lives in one browser), shops, clans and duels. See the [roadmap](docs/01-audit-and-roadmap.md#5-roadmap).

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
| `npm run dev -- --lan` | The same, also reachable from a phone on your network. Only use it on a network you trust |
| `npm run preview` | The built client, served as in production |
| `npm run check` | Everything CI checks except the build, dependency audit and secret scan |
| `npm test` | Rules, server and database tests |
| `npm run fuzz -- 100000` | Random fights, looking for crashes, stalls and impossible values |
| `npm run balance` | Win rates. Fails if a discipline or element leaves 45–55%, or a mission is too hard for its level |
| `npm run art` | Builds the scenes, logo and frames again after a change in `art/` |

## Where things are

| Folder | Holds |
| --- | --- |
| `packages/engine` | Combat rules. Depends on nothing, not even the clock |
| `packages/content` | Disciplines, jutsu, enemies, missions, items, levels, and the text that explains them |
| `packages/contracts` | What the browser and server say to each other |
| `apps/server` | Accounts, characters, missions, fights, the currency ledger, and database migrations |
| `apps/web` | Screens, the drawn characters and stage, and sound |
| `art` | Source of the scenes, logo and frames |
| `scripts` | Development server, balance report, random-fight test, art builder, import guard |

The packages are called `@bell/...` after the project's first code name. Players never see it.

Changing something? Read the [combat rules](docs/combat-rules.md), [how to add a jutsu](docs/adding-a-jutsu.md) and the [decision log](docs/decisions.md). For the bigger picture, see the [audit and roadmap](docs/01-audit-and-roadmap.md), [art direction](docs/02-art-direction.md), [visual audit](docs/visual-audit.md), [architecture](docs/05-architecture.md) and [database design](docs/06-database-design.md).

## Run it on a server

1. Create a PostgreSQL database. Copy `.env.example` to your host's settings and fill it in. The two addresses use different users on purpose: the game's own user cannot change balances or history.
2. `npm ci`, then `npm run build`.
3. `npm run migrate` before each release. It applies new changes and creates the restricted `game_app` user.
4. `npm start`. `/healthz` answers when the server can reach its database.

Set `BEHIND_PROXY=true` only if a load balancer or hosting platform sits in front. Otherwise visitors could fake their address and avoid the request limits.

**To roll back**, start the previous release again. Do not undo migrations: each one must keep working with the release before it.
