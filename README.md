# Project Bell

Code name for an original browser ninja RPG. Built so far: the foundation and a playable combat prototype with placeholder art. You pick a discipline and two elements, then fight in short turn-based battles, on a phone held sideways or on a computer. The server decides every result.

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
| `npm run balance` | Win rates. Fails outside 45–55% |

## Where things are

| Folder | Holds |
| --- | --- |
| `packages/engine` | Combat rules. Depends on nothing, not even the clock |
| `packages/content` | Disciplines, jutsu, enemies, and the text that explains them |
| `packages/contracts` | What the browser and server say to each other |
| `apps/server` | Accounts, fights, the currency ledger, and database migrations |
| `apps/web` | Screens, the drawn stage, and sound |
| `scripts` | Development server, balance report, random-fight test, import guard |

Changing something? Read the [combat rules](docs/combat-rules.md), [how to add a jutsu](docs/adding-a-jutsu.md) and the [decision log](docs/decisions.md). For the bigger picture, see the [architecture](docs/05-architecture.md) and [database design](docs/06-database-design.md).

## Run it on a server

1. Create a PostgreSQL database. Copy `.env.example` to your host's settings and fill it in. The two addresses use different users on purpose: the game's own user cannot change balances or history.
2. `npm ci`, then `npm run build`.
3. `npm run migrate` before each release. It applies new changes and creates the restricted `game_app` user.
4. `npm start`. `/healthz` answers when the server can reach its database.

Set `BEHIND_PROXY=true` only if a load balancer or hosting platform sits in front. Otherwise visitors could fake their address and avoid the request limits.

**To roll back**, start the previous release again. Do not undo migrations: each one must keep working with the release before it.
