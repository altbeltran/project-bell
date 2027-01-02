# Architecture

The plan for the whole game. Guest accounts, characters, missions, gear, fights, the ledger and every screen of the first chapter exist today. Logins, live messages, background jobs, payments and the staff console are still to come.

## Summary

One TypeScript codebase, one server program, one PostgreSQL database, and a rules engine that knows nothing about any of them. The server decides everything; the browser shows it.

This is deliberately plain. At 100,000 monthly players the expected peak is about 330 combat actions a second (20,000 daily players, 10% online at peak, one action every 6 seconds). A modest server handles that, so microservices, sharding and message brokers would add cost and failure modes without solving a problem we have.

## Shape of the system

```mermaid
flowchart LR
  subgraph Browser
    UI[React screens] --> Client[API client]
    Stage[PixiJS battle stage] --> Client
  end
  Client -- HTTPS / WebSocket --> API
  subgraph Server["Server (one program)"]
    API[Routes, auth, rate limits] --> Mod[Game modules]
    Mod --> Engine[Rules engine]
    Mod --> Content[Validated content]
    Jobs[Background jobs] --> Mod
  end
  Mod --> DB[(PostgreSQL)]
  Pay[Payment provider] -- signed webhooks --> API
```

## Technology choices

| Layer | Choice | Why | Considered instead |
| --- | --- | --- | --- |
| Language | TypeScript everywhere | Rules, message formats and content types are shared, not duplicated | C# or Go server: faster, but splits the rules from the client's previews |
| Screens | React + Vite | Most of an RPG is menus, lists and forms, which the web does well | Drawing the interface in a game engine: poor accessibility and text |
| Pictures | SVG drawn by code | One drawing serves portraits, menus and fights, in any combination a player chooses | Painted layers: needed for release, and they fit the same grid. See [art direction](02-art-direction.md) |
| Battle stage | PixiJS 8 | A focused 2D renderer that [supports both WebGPU and WebGL](https://pixijs.com/blog/pixi-v8-launches) | Phaser 4: a full framework whose physics, scenes and input we would not use. Unity: large downloads on mobile web |
| Server | Node 24 + Fastify | The same language as the browser; built-in request validation | NestJS: more structure than one small team needs |
| Database | PostgreSQL with Kysely and hand-written SQL migrations | Safety rules live in constraints and triggers, which need real SQL | An ORM that hides SQL; MongoDB: weaker fit for money and inventory |
| Live messages | Server-sent events (`GET /api/live`) in the same server | News about fights and the chat flow one way, browsers connect again by themselves, and everything a player does stays an ordinary request | WebSocket: the first plan, more than is needed. A hosted real-time service: recurring cost per connected player |
| Background jobs | pg-boss (a queue inside PostgreSQL) | No extra system to run; jobs commit together with the data they relate to | Redis queue |
| Tests | Vitest, fast-check, Playwright, k6 | Unit, randomised, browser and load testing | |

**Redis is not included.** Add it when measurements show PostgreSQL struggling with sessions or message fan-out, not before.

## Code layout

```
packages/
  engine/      Combat rules. Pure functions, no dependencies, no clock, no network.
  content/     Jutsu, items, missions, bosses as data files + validation
  contracts/   Request, response and event formats shared by client and server
apps/
  server/      modules: accounts, characters, battles, inventory, ledger, missions,
               clans, pvp, social, commerce, liveops, admin
  web/         ui/ (screens), art/ (characters, icons), stage/ (PixiJS), motion/ (skeleton, clips), fx/ (drawn effects), audio/
  admin/       Staff console, separate login
art/           Scenes, logo, loading screen and frames, built into web/public/art
docs/
```

Three dependency rules, checked in CI:

1. `engine` imports nothing. It cannot read content files, the clock or random numbers except through its inputs.
2. `web` may import `engine` types and preview helpers, never random-number code.
3. Server modules call each other's public functions, never each other's tables. This keeps a later split possible.

## Rules engine

```ts
createBattle(setup: BattleSetup, rng: Rng): { state: BattleState; events: BattleEvent[] }
legalActions(setup: BattleSetup, state: BattleState): Action[]
applyAction(setup: BattleSetup, state: BattleState, action: Action, rng: Rng): { state: BattleState; events: BattleEvent[] }
```

- **Deterministic.** The same seed and actions always give the same result. All arithmetic uses whole numbers.
- **Event-based.** The engine emits events such as "damage 214, critical" or "resonance: Wildfire". The stage turns events into animation, so rules never wait for graphics and can change without touching them. One table, `stage/moves.ts`, says which movement shows what, and a test finds any action or event it forgets. A second table, `stage/looks.ts`, says what is seen around the fighters. Its pictures are drawn by a background worker, so the fight never waits for them longer than half a second.
- **Reusable.** The same code runs live fights, AI allies, Shadow Duels, replays, balance simulations and cheat investigations.

## How a turn works

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  participant D as PostgreSQL
  B->>S: action, target, expected turn number
  S->>D: begin, lock character and battle
  S->>S: is it this player's turn? is the action legal?
  S->>S: engine.applyAction, then AI turns
  S->>D: append action, save state, turn number + 1
  opt battle finished
    S->>D: rewards through ledger and item grant, same transaction
  end
  S->>D: commit
  S-->>B: events and public state (never the seed or hidden info)
  B->>B: play animations
```

| Situation | Behaviour |
| --- | --- |
| Double click or network retry | The turn number no longer matches; the server returns the current state and nothing happens twice |
| Browser closed mid-fight | The fight waits. Solo fights last 24 hours; live duels use a 20-second turn timer, then Dodge automatically |
| Server crashes mid-turn | The transaction rolls back; the player sends the action again |
| New version released mid-fight | Each fight records its engine and content version. Until launch, a fight from an older engine is set aside with no loss. After launch the server ships the current and previous engine, so running fights finish on the rules they started with |

**Missions** are rows in `mission_runs`: accepted, a stage number, then completed or abandoned. Setting out reads the stage, builds both sides on the server from the stored level, points and gear, and copies them into the fight. Winning the last stage pays XP, level, gold, item and completion in the same transaction as the final turn. Losing changes nothing, so the stage can be tried again.

No client-side prediction is needed. A 200 ms round trip disappears inside the wind-up animation.

## Randomness

Each fight gets a seed from a cryptographic random source, stored with the fight and never sent to the browser while it is running. A player who could see it could calculate every upcoming critical hit. The generator derives values from a keyed hash of the seed and a counter, so seeing results does not reveal future ones.

## Accounts and sessions

- Guests get a real account immediately; adding a login later keeps everything.
- Sessions are random tokens in `HttpOnly`, `Secure`, `SameSite=Lax` cookies. Only a hash is stored, and any session can be revoked.
- Passwords use argon2id. Discord and Google sign-in use standard OpenID Connect or OAuth libraries.
- Staff accounts are separate, need a passkey or authenticator app, and every action goes to an append-only audit log.

## Fights between people

```
Find a rival      POST /api/arena/search   memory: the next one who waits, or stay and wait
Both are told     GET  /api/live           an event "fight" to each, seen from their own side
A turn            POST /api/battles/:id/turns   checked, stored, answered. The other one gets the same news
Time is up        timer in arena.ts        Dodge, or Charge while Dodge recovers. The third time in a row: lost
After a gap       GET  /api/battles/:id    the whole fight as it stands now
```

- Each piece of news names the turn from which it goes on. A browser that is somewhere else asks for the whole fight, so a lost message never matters.
- Both characters are locked in the order of their ids, then the fight. So two people who press at the same moment cannot block each other.
- The hidden seed never leaves the server. Which jutsu the other one carries is sent to both, as in fights against the AI.
- Who is here and who is waiting lives in the memory of the one server process. Everything else is in the database and survives a restart.

## Security and anti-cheat

| Threat | Defence | Proof |
| --- | --- | --- |
| Fake damage or results | The browser sends choices, never outcomes | Randomised test: illegal actions are always rejected |
| Duplicated currency or items | Double-entry ledger, unique key per reward, everything in one transaction | [Schema checks](06-database-design.md) plus a test that sends 50 identical claims at once |
| Negative or huge quantities | Whole-number columns with limits; input validation at the edge | Randomised input tests |
| Acting on someone else's character | Ownership checked in one shared function used by every route | A test that calls every route as the wrong user |
| Bots | No trading removes most of the profit; rewards drop after 45 missions a day; unusual timing raises a review flag | Weekly review of flagged accounts |
| Several accounts feeding one | Nothing can be transferred between accounts; clan contributions are capped weekly | |
| Win trading | Ratings are reviewed for repeated pairings; rewards need varied opponents | |
| Fake payment messages | Signature check, unique event id, and the order is re-read from the provider | Replay test |
| Script injection in names and chat | React's escaping, strict content security policy, length limits | Automated security scan |
| Abuse in the chat | No links or addresses, invisible characters removed, limits on speed, block, report. Name and level come from the server | [Chat tests](../apps/server/test/chat.test.ts) |
| Leaving a fight that is being lost | A turn ends after 30 seconds, and three missed turns in a row lose the fight | [Tests of fights between people](../apps/server/test/rivals.test.ts) |
| Stolen or shared secrets | Secrets in the host's vault; none in the repository; scanning in CI | |

Detection leads to review by a person, never an automatic permanent ban. Every ban can be appealed, and lifting one never costs money.

## Content pipeline

Content lives in the repository as typed data files and is reviewed like code. CI checks that every reference exists, numbers are within limits, no required content needs the Emblem, the balance simulation stays within 45–55% average per discipline, and every mission can be won at its recommended level. A release publishes a numbered content version, and event timing is controlled by flags without a release.

## Logging, metrics and analytics

| Need | Approach |
| --- | --- |
| Errors and speed | Structured logs with a request id, traces, and alerts on error rate and slow turns |
| Economy health | Daily job: currency created, destroyed and held; ledger reconciliation must find zero drift |
| Product questions | A short list of named events: tutorial steps, fight results, level-ups, clan joins, checkout steps |
| Privacy | Internal ids only, no chat content, consent where required, raw events deleted after 13 months |

## Automated testing

| Level | Covers | Runs |
| --- | --- | --- |
| Rules | Every jutsu and status; randomised fights never crash, stall or go below zero | Every change |
| Movement | Every clip in every weapon style: no sliding feet, no jumps, a clip for every action and event | Every change |
| Balance | Thousands of simulated fights per matchup | Every change to rules or content |
| Server | Each route with a real database: success, wrong user, repeat, bad input | Every change |
| Concurrency | Simultaneous reward claims, spends and turns on real PostgreSQL | Every change |
| Browser | Sign up, tutorial, fight, upgrade, buy in payment test mode; phone and desktop sizes | Every change |
| Load | Peak traffic × 2 for 30 minutes | Before each stage gate |

## Deployment

- **Environments:** local, preview for each pull request, staging, production.
- **Production:** two server instances behind a load balancer, managed PostgreSQL with point-in-time recovery, and static files on a CDN. One region at first.
- **Releases:** automatic to staging, one approval for production. Database changes are always backward compatible for one version, so a release can be rolled back.
- **Host:** for the private test, Render (the game) and Neon (the database), both on their free plans and described in `render.yaml`. Not chosen yet for an open game: free servers go to sleep, and may be restarted at any time.

## When to revisit

| Signal | Change |
| --- | --- |
| Three or more server instances, or slow message delivery | Add Redis for messages |
| Database CPU above 60% at peak | Read replica for rankings and profiles, then archive old fights |
| More than half of players far from the server region | Second region for static content and connections first; keep one database |
| A module needs its own release rhythm or team | Split that module out |
