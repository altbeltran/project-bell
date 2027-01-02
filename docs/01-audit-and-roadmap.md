# Audit, architecture and roadmap

How the "Project Bell" combat prototype becomes SHADOWTOLL (called Shinobi Realms until 2027-01-02). The audit describes the repository before Milestone 1 began (commit `98871bb`). The [roadmap](#5-roadmap) is kept up to date.

## 1. What was there

**In one sentence:** an excellent fight with no game around it.

| Area | State at the audit | Verdict |
| --- | --- | --- |
| Rules engine (`packages/engine`) | Pure functions, whole-number arithmetic, a visible timeline, five elements with resonance, statuses, boss poise and heat, a simple AI | Keep unchanged |
| Content (`packages/content`) | 4 disciplines, 16 discipline and 10 element jutsu, 4 kinds of enemy, 1 boss, 5 fights | Extend |
| Contracts (`packages/contracts`) | Strict request formats shared by server and browser | Extend |
| Server (`apps/server`) | Fastify. Guest accounts, fights, exact replays, rate limits, security headers | Extend |
| Database | 34 tables, most of them unused: items, loadouts, story progress, clans, orders. The game's own database user cannot edit balances or history | Extend with new migrations only |
| Ledger | Double entry, append only, one key per payment | Keep unchanged |
| Browser (`apps/web`) | Two screens: a fight chooser and the battle. React for panels, PixiJS for the scene | Keep the battle, build the rest |
| Art | Figures and a backdrop drawn in code as placeholders | Replace |
| Tests | 247, including a real PostgreSQL. Fuzz test of 100,000 fights, balance report, import guard | Keep and extend |

### Findings

1. **Nothing lasts except currency.** A fight pays "mon", but there is nothing to spend it on. Every fighter has the same fixed stats.
2. **Discipline and elements were chosen again for each fight** and written onto the character. A lasting character needs them to be set once.
3. **The database was designed ahead of the code.** Levels, XP, gear, loadouts and mission progress already have tables. Milestone 1 needs one new table and a few columns.
4. **The art cannot be shared between screens.** Figures exist only inside the battle's canvas, so no menu can show the player's character.
5. **The names were placeholders,** and differ from the ones this game should have.

## 2. Features: present and missing

| Feature | At the audit | Milestone |
| --- | --- | --- |
| Turn-based combat, bosses, damage previews | Yes | M1 adds scenes, portraits, log, element effects |
| Currency and ledger | Yes, nothing to spend it on | M1 |
| Guest account that survives a restart | Yes | M1 adds character creation |
| Levels, attributes, unlocks, ranks | No | M1 |
| Missions and story | No | M1: chapter one |
| Equipment and inventory | Tables only | M1 basic, M2 full |
| Main menu, village, profile | No | M1 |
| Jutsu library, upgrades, loadouts, skill tree | No | M2 |
| Shops, crafting, random drops | No | M2 |
| World map, more regions | No | M3 |
| Friends, clans, PvP, rankings | Tables only | M4 |
| Email or social login | Tables only | Before public launch |
| Emblem membership, events, payments | Tables only | M5 |

## 3. Architecture for SHADOWTOLL

The shape stays: one TypeScript codebase, one server program, one PostgreSQL database, one rules engine. Details are in [05-architecture.md](05-architecture.md).

```mermaid
flowchart TD
  engine[engine: how a fight works] --> content
  content[content: disciplines, enemies, missions, items, levels] --> contracts
  contracts[contracts: what browser and server may say] --> server
  contracts --> web
  server[server: decides and stores] --> db[(PostgreSQL)]
  web[web: shows] -. asks .-> server
```

### Where each new part lives

| Part | Package | Why there |
| --- | --- | --- |
| Level curve, attribute effects, unlock levels, stat calculation | `content/progression.ts` | The browser previews a change with the same code the server uses to decide |
| Missions, foes, items, people | `content` | Data, checked by tests |
| Accepting, fighting and completing missions; rewards | `server/missions.ts` | Only the server grants anything |
| Creating and changing a character, gear | `server/characters.ts` | One lock per character, so requests happen one at a time |
| Characters and creatures | `web/art` | Drawn at run time, because the player's look is a free combination |
| Scenes, logo | `art/` builds files into `web/public/art` | Fixed pictures are better cached as files |

### Conflicts between the brief and the code, and the smallest safe change

| Conflict | Decision |
| --- | --- |
| The brief names Fire, Water, Lightning, Earth and Wind. The code has ember, tide, storm, stone and thorn | Change the names players see. The ids stay, because they are stored in fights, constraints and replays. Thorn's two jutsu are renamed to suit Wind; their effects do not change |
| The brief names Weapon, Ninjutsu, Genjutsu and Taijutsu. The code has edge, weaver, veil and warden | The same: new names, old ids. The play styles already match |
| The brief also names Support | Milestone 2. It needs healing in the engine and is dull without allies. It is not shown until it works |
| Currency "mon" | Shown as Gold, stored as `mon`. The ledger's history stays valid |
| Prototype fights paid currency and set the character's build | They become the Training Yard: every discipline at full strength, for practice, without pay. Paying for unlimited practice would undermine missions |
| Second element at level 15 in the first plan | Level 5, so players meet resonance in the first chapter |

### The core loop

```mermaid
sequenceDiagram
  participant P as Player
  participant S as Server
  P->>S: create character
  P->>S: accept mission
  P->>S: fight the next stage
  S->>S: build both sides from stored level, points and gear
  P->>S: turns
  Note over S: last stage won
  S->>S: one transaction: XP, level, gold through the ledger, item, completion
  S-->>P: rewards, new unlocks
  P->>S: spend points, equip, strengthen gear
```

The browser sends only choices: which mission, which action, how many points where. It never sends an amount, a price, a result or a stat.

## 4. Risks

| Risk | Likelihood | Effect | What we do |
| --- | --- | --- | --- |
| Art quality falls short of a commercial RPG | High | High | One direction, one character system, every asset listed with its status in [02-art-direction.md](02-art-direction.md). Code-drawn art is called what it is. Files can be replaced one at a time |
| Rewards granted twice | Medium | High | Reward, XP and completion share one transaction behind a character lock and a unique ledger key. Tested with 20 simultaneous requests |
| Changing the engine breaks replays or balance | Medium | High | Milestone 1 does not touch it. Levels work by changing the stats that go in |
| Early levels too hard or too easy | High | Medium | The balance report plays every mission at its recommended level, with only what a player would have by then |
| Too much at once | High | High | One milestone at a time, and each ends playable |
| Phone performance with bigger scenes | Medium | Medium | Scenes are single files, loaded when needed; at most seven pictures per person |
| Old accounts after the change | Low | Medium | Prototype guests keep their account and currency, and go through character creation once |
| Guests lose their account when cookies are cleared | High | High | Add a login before inviting players. Until then the game says so |

## 5. Roadmap

| Milestone | Contents | Done when | Status |
| --- | --- | --- | --- |
| **M0** Audit and design | This document and the [art direction](02-art-direction.md) | Decisions are written down | Done |
| **M1** Playable RPG | Brand, main menu, character creation, village, profile, levels, attributes, unlocks, mission board, chapter one, rewards, gear, new combat scenes | A new player can go from the title to a boss kill and feel stronger for it | Built, not yet tested by players |
| **Visual overhaul** | New characters, places, screens, fight effects and a map of the first region, in the [art direction](02-art-direction.md) of a sunlit ink cartoon. The [visual audit](visual-audit.md) compares before and after | Every screen follows the direction, on phones too | Done in code-drawn art. Painted art is still needed |
| **Character wardrobe** | 26 kinds of pieces in one manifest, a new creator, changing looks later, pieces earned by playing. See [Characters and looks](characters.md) | One ninja can be customized, saved, reloaded and seen unchanged on every screen | Done in code-drawn art |
| **M2** Depth | Jutsu upgrades and loadouts, Support, shops, materials and drops, A and S rank missions, more bosses | Two players at the same level can have clearly different builds | Next |
| **M3** World | More regions on the map, conversations, side stories | Every region has its own people, enemies and boss | |
| **M4** People | Login, friends, clans, ratings, seasons, battles from 1v1 to 5v5, cities and clan wars. It has grown into a plan of its own in seven phases: [Multiplayer, clans and Clan Dominion](multiplayer-roadmap.md) | A match is fair and a result cannot be faked | Planned, nothing built |
| **M5** Live service | Emblem, cosmetics, events, payments, operations tools | Purchases are verified by the server and never sell power | |

**Before M2:** let five to ten people play chapter one, and watch where they stop.
