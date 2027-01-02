# Multiplayer, clans and Clan Dominion: audit, architecture and roadmap

**Status: steps 1.1 and 1.2 are built: the rules for team fights ([result](#result-of-step-11)), and practice from 1v1 to 5v5 with allies and rivals played by the AI ([result](#result-of-step-12)). Everything else is a proposal.** This document answers the KAGEBOUND specification for five battle formats, MMR, clan power and territory warfare. Sections 1 to 4 describe the game before step 1.1. Numbers marked *start value* are first guesses that each phase tests and adjusts.

1. [In short](#1-in-short)
2. [What is there today](#2-what-is-there-today)
3. [What was measured](#3-what-was-measured)
4. [What stands in the way](#4-what-stands-in-the-way)
5. [Gaps in the specification, and how this plan fills them](#5-gaps-in-the-specification-and-how-this-plan-fills-them)
6. [Architecture](#6-architecture)
7. [Design of each system](#7-design-of-each-system)
8. [Database changes](#8-database-changes)
9. [From one computer to an online game](#9-from-one-computer-to-an-online-game)
10. [Roadmap](#10-roadmap)
11. [Decisions for the owner](#11-decisions-for-the-owner)
12. [Risks](#12-risks)
13. [Where each requirement is covered](#13-where-each-requirement-is-covered)

## 1. In short

- **The foundation fits.** The rules engine already plays any number of fighters on two sides, the server already decides every result, and the currency ledger already refuses duplicates and overdrafts. None of this is replaced.
- **When this was written, every fight had exactly one human.** Since 2027-01-02 two people can fight each other, with a clock and live news ([result](#result-of-steps-13-and-14-so-far)). Teams of people are still missing.
- **Team fights work today, but not fairly.** In 20,000 simulated fights, the side that acts first wins only 39% in 5v5, and a tank makes a team worse. Both have a small, tested fix, which step 1.1 has built.
- **Ranked play needs a login first.** A guest who loses can clear the browser and start again at 1500. Ratings and clans mean nothing until that is closed.
- **"Online" needs a host.** The game has a real server and database, but both run on one computer.
- **KAGEBOUND was a working title.** The game is called Shadowtoll since 2027-01-02 ([why](decisions.md)).

## 2. What is there today

| Area | State | For this plan |
| --- | --- | --- |
| Rules engine ([`packages/engine`](../packages/engine/src/battle.ts)) | Pure functions, whole numbers, hidden seed, exact replays. Two sides of any size, one shared timeline | Keep. Extend for teams |
| Opponent AI ([`ai.ts`](../packages/engine/src/ai.ts)) | Plays any fighter with any build | Reuse for practice, guards, and people who lose their connection |
| Content ([`packages/content`](../packages/content/src/index.ts)) | 4 disciplines, 5 elements, 14 missions, levels, gear | Keep. Formats, divisions, cities and war rules join it as data |
| Fights on the server ([`battles.ts`](../apps/server/src/battles.ts)) | Row locks, a turn number that stops double submissions, every action stored with a fingerprint | Extend from one human to ten |
| Accounts ([`accounts.ts`](../apps/server/src/accounts.ts)) | Guests only, one character each | Login needed before ranked play |
| Ledger ([`ledger.ts`](../apps/server/src/ledger.ts)) | Double entry, append only, one key per payment. The game's own database user cannot edit balances | Reuse for clan resources |
| Database | 35 tables. Clans, members, ratings, seasons, friends and an audit log exist **but no code uses them** | Extend with new migrations |
| Live messages, background jobs | One open connection for each page, and one timer for each fight between people | Extend to parties, clans and wars |
| Battle screen ([`Battle.tsx`](../apps/web/src/ui/Battle.tsx), [`stage.ts`](../apps/web/src/stage/stage.ts)) | One player on the left, up to three foes on the right | Extend to five a side |
| Village | The Arena opens the training yard. The Clan House is a closed door that says clans come later | Both get their real screens |
| Tests | 350 rules and 102 server tests on a real PostgreSQL, 100,000 random fights, balance limits | Extend to teams (rules: done in step 1.1) |

**Single-player or persisted locally?** Neither, strictly. Progress is never kept in the browser, and the server decides everything. But that server and its database run on one computer, so nobody else can reach them. [Section 9](#9-from-one-computer-to-an-online-game) is the plan for that.

## 3. What was measured

Before step 1.1, the engine played 4,000 fights in each format, with random full-strength teams and the AI on both sides.

| | 1v1 | 2v2 | 3v3 | 4v4 | 5v5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Actions in a fight, median | 18 | 40 | 59 | 79 | 98 |
| Actions, longest | 69 | 97 | 119 | 151 | 171 |
| Wins of the side that acts first | 52% | 47% | 43% | 40% | **39%** |
| Wins of Taijutsu (the tank) | 52% | 41% | 40% | 43% | 42% |
| Wins of the side that downs somebody first | 100% | 91% | 78% | 71% | 68% |
| Server time for one action | 0.02 ms | 0.02 ms | 0.02 ms | 0.03 ms | 0.03 ms |

What follows from it:

1. **Every format ends.** No fight came near the limit of 400 actions, and losing the first fighter does not decide a big fight.
2. **Acting first is a handicap in teams.** In return for going second, *every* fighter of the other side gets 10 extra chakra: one gift in a duel, five in 5v5. Without the gift, the first side wins 53% in teams. So the gift belongs to duels only.
3. **Teamwork already counts.** Between identical teams, the one that concentrates its attacks wins 67% in 2v2, 75% in 3v3 and 80% in 5v5.
4. **A tank has nothing to do.** When one team has a Taijutsu fighter in place of another discipline, it wins 22% in 3v3 and 24% in 5v5, and only 8–9% if everybody concentrates. It absorbs a lot, but cannot protect anyone.
5. **The server is not the limit.** People and animation are.

**A formation fixes the tank.** In a copy of the engine, fighters in the back row took less damage while somebody stood in the front row. 1,200 fights for each value, both sides concentrating their attacks:

| Less damage in the back row | Team with one tank wins, 3v3 | 5v5 | Range of all disciplines |
| ---: | ---: | ---: | --- |
| 0% (before step 1.1) | 12% | 14% | 32–59% |
| 20% | 68% | 70% | 42–55% |
| 35% | 96% | 95% | 43–59% |

About 20% looks promising: a tank is worth having, and every discipline comes closer to half. At 35% a team without a tank hardly ever wins, which would make one compulsory. Phase 1 looks for the right value, with one and with two tanks in a team. What it found is in the [result of step 1.1](#result-of-step-11).

**Limits of these numbers:** the AI plays without a plan, and no person has played a team fight.

## 4. What stands in the way

| # | Finding | Where | Smallest safe change |
| --- | --- | --- | --- |
| 1 | The player is always the fighter `"you"` on side 0 | [`battles.ts`](../apps/server/src/battles.ts), [`Battle.tsx`](../apps/web/src/ui/Battle.tsx) | **Done in step 1.2.** Every person gets a seat. The server says which seat is yours, and the screen always shows your side on the left. Missions keep `"you"` |
| 2 | The database allows one character per fight (`characters_active_battle_key`) | [`0002_app_role.sql`](../apps/server/migrations/0002_app_role.sql) | Replace the unique index with a normal one. "One fight per character" stays guaranteed by the column itself |
| 3 | The server locks the character, then the fight. With several people in one fight, two requests can block each other, and the database then cancels one of them | `takeTurn`, `finish` | One order everywhere: fight, then characters by id, then clans by id, then war and city |
| 4 | Giving up always makes side 1 win, and records count `winner = 0` as a win | `forfeit`, `describePlayer` | **Done in step 1.2.** Judged by the person's own side |
| 5 | At the action limit, an exact tie goes to side 1 | `finish` in the engine | **Done in step 1.1** for ranked rules: a real draw. Later it changes no rating |
| 6 | Nobody is told when somebody else acts | The server only answers requests | A live channel ([section 6](#6-architecture)) |
| 7 | No turn clock. A fight waits 24 hours | `turn_deadline` exists and has an index | Use it with seconds instead of hours |
| 8 | A jutsu can target an enemy or yourself, never an ally | [`types.ts`](../packages/engine/src/types.ts) | **Rows are built** and give teamwork without new jutsu. Targets on allies arrive with the Support discipline |
| 9 | Conduction hits *every* other enemy for 40% | [`rules.ts`](../packages/engine/src/rules.ts) | **Measured in step 1.1.** A limit made no difference, so there is none. Cover softens it |
| 10 | Each answer repeats the full setup: 26 KB in 5v5 | `view` | Send the setup once. Then a turn is 2.4 KB, or 0.4 KB compressed |
| 11 | The stage has places for one ally and three foes | [`stage.ts`](../apps/web/src/stage/stage.ts) | **Done in step 1.2.** Two rows a side, and a layout for phones |
| 12 | `ratings.ladder` allows only shadow, ranked and clan. Nothing stores wins, history, matches, queues, cities or wars | [`0001_core.sql`](../apps/server/migrations/0001_core.sql) | New migrations ([section 8](#8-database-changes)) |
| 13 | 300 requests a minute are allowed per network address | [`app.ts`](../apps/server/src/app.ts) | The live channel needs one connection, so this is enough for a home. Before opening to the public, signed-in people should be counted per account as well |
| 14 | A fight from an older engine version is set aside | `openBattle` | Fine for practice, not for ranked. A release first stops new matches and lets running ones end |

## 5. Gaps in the specification, and how this plan fills them

| Question left open | Proposal | Why |
| --- | --- | --- |
| A player has five ratings. **Which one counts for the clan?** | The **best rating among formats in which the player is eligible**. This is also the "Individual MMR" of leaderboard 1 | One number per member, as in the example of 9,200. Trying a new format can never hurt the clan |
| A sum favours the biggest clan | The **best 10 eligible members** count (*start value*, can be changed each season) | Ten committed people can face a clan of thirty |
| "Elo-style or equivalent" | **Glicko-2**, a successor of Elo | The table already has its columns. It knows how certain a rating is, so new players settle quickly, and "rating verification" has a clear meaning |
| Do war fights change MMR? | **No** | A defence may be played by the AI while its people sleep. That must not be a way to farm rating |
| Must defenders be online? | **No.** They get an alarm and may answer. Otherwise their chosen formation fights under the AI, **and the screen says so** | Simulated players are never shown as real ones |
| What if nobody is waiting? | The arena shows how many people are really waiting. After 90 seconds it **offers** a practice fight against the AI, without rating | Never filled silently |
| Level and gear in ranked and war | **Ignored.** Everybody fights at full strength, as the [combat rules](combat-rules.md) already say for ranked. Discipline, elements and formation are your own | Skill decides, and nothing that is sold or ground out does |
| "Clan Power Level" next to "clan level" | **Clan power** is Total Clan MMR and its division. **Clan level** comes from Clan Experience and opens places and features | Two things that are easily mixed up |
| How can every clan own a city if cities are limited? | City sites are data. New ones open as the number of active clans grows, and one clan holds at most three | The map is neither empty nor full |

**Earlier plans stay.** The specification puts multiplayer before the next milestone of the [main roadmap](01-audit-and-roadmap.md#5-roadmap):

| Earlier milestone | What happens to it |
| --- | --- |
| M2 Depth: loadouts, Support, shops, drops | Kept. Can run between phases. Support fits best after Phase 1, when allies exist |
| M3 World: more regions | Kept. The Dominion map in Phase 4 uses the same world |
| M4 People: login, friends, clans, Shadow Duels, ratings, seasons | Replaced by this plan. The idea of Shadow Duels lives on as defence formations |
| M5 Live service | Kept, after Phase 7 |

## 6. Architecture

One language, one server program, one database, one rules engine: this does not change. There is no second combat engine and no second backend.

```mermaid
flowchart TD
  subgraph browser[Browser: shows and asks]
    arena[Arena] & hq[Clan HQ] & map[Dominion map] & war[War] & fight[Battle]
  end
  subgraph server[Server: decides]
    parties --> queue --> matches
    matches --> battles --> engine[[rules engine]]
    matches -->|result| ratings --> clanpower[clan power]
    clans --> clanpower
    wars --> battles
    wars --> cities
    wars & matches & clans & cities --> ledger
    seasons --> ratings & clanpower & wars
    clock[clock] -.->|what is due| battles & queue & wars & seasons
    live[live channel]
  end
  browser -->|choices, as today| server
  live -->|what happened| browser
  server --> db[(PostgreSQL)]
```

### The ten systems, kept apart

Each module owns its tables. Others call its functions and never touch its tables, which is already the rule today. Formulas are pure functions in `packages/content`, next to levels and gear, so the browser can preview them with the same code.

| System | Server module | Formulas and data |
| --- | --- | --- |
| Individual MMR | `ratings.ts` | `content/rating.ts` |
| Team matchmaking | `parties.ts`, `queue.ts` | `content/matchmaking.ts` |
| Clan MMR aggregation | `clan-power.ts` | `content/clan-power.ts` |
| Clan membership | `clans.ts` | |
| Clan progression | `clan-progress.ts` | `content/clan-levels.ts` |
| City ownership | `cities.ts` | `content/cities.ts` |
| Territorial warfare | `wars.ts` | `content/war.ts` |
| Battle resolution | `battles.ts` (exists), `matches.ts` | `engine` (exists) |
| Resource transactions | `ledger.ts` (exists) | |
| Seasonal rankings | `seasons.ts`, `boards.ts` | `content/seasons.ts` |

### Two technical pieces that are new

**Live channel.** The browser keeps one connection open, on which the server reports turns, invitations, found matches and alarms. Everything a player *does* still goes through today's tested requests. The proposal is **server-sent events**, a standard part of every browser, instead of the WebSocket in the [earlier plan](05-architecture.md): traffic only needs to flow one way, connections repair themselves, and no library is added. After any gap the browser asks for the current state, so a lost message never matters.

**Clock.** Turn limits, the queue, war phases and season ends must happen even if nobody sends a request. Once a second the server looks for rows whose time has come and handles each in its own transaction. Everything due is a date in the database, so a restart loses nothing, and two servers never handle the same row twice. This replaces the planned job queue (pg-boss) for as long as it is enough.

**Built so far:** the live channel as proposed. The clock is simpler for now: one timer for each open fight, set again after a restart, because a question every second would never let the free database sleep. Who is here and who is waiting is kept in memory. Wars and seasons, and a second server, need the version above.

### How a ranked match becomes a result

```mermaid
sequenceDiagram
  participant P as Players
  participant S as Server
  participant D as Database
  P->>S: queue as a party
  S->>D: match + fight + seats, in one transaction
  S-->>P: live: match found
  loop until one side has fallen
    P->>S: turn number, action, target
    S->>S: whose turn? legal? engine calculates
    S-->>P: live: what happened
  end
  Note over S,D: one transaction, once per match
  S->>D: fight closed, winner from the engine
  S->>D: rating of each player + history row
  S->>D: power of each clan concerned
  S->>D: rewards through the ledger
```

There is **no request with which a player could submit a result**. The result is the last state of the engine. If any step fails, none of them happened.

## 7. Design of each system

### 7.1 Battle formats

| Format | Name | Turn clock (*start value*) | Rows |
| --- | --- | ---: | --- |
| 1v1 | Solo Duel | 20 s | None |
| 2v2 | Duo Battle | 20 s | At least one in front |
| 3v3 | Squad Battle | 15 s | At least one in front |
| 4v4 | Tactical Battle | 15 s | At least one in front |
| 5v5 | Team Battle | 12 s | At least one in front |

- **Rows (built).** Blows against the back row do 22% less while somebody stands in front. Each in front covers two behind in full, and more share what there is. When the front has fallen, the back stands alone. Duels and missions do not change at all. Details: [combat rules](combat-rules.md#teams).
- **Planning ahead.** In 5v5 a player waits for nine others, about 117 actions in total. Even at 2.5 seconds of animation each, that is almost five minutes before anybody has thought. So you can choose your next action while others act. It is played the moment your turn comes, if it is still possible. Only the server knows the plan; others see that you are ready.
- **Lost connection.** A missed turn becomes Dodge, or Charge while Dodge recovers. After two in a row the AI takes over, and everybody sees *"AI is playing for …"*. Whoever returns takes their seat back.
- **Leaving.** The AI plays on for the team. In ranked, leaving counts as a loss whatever happens, and the next search has to wait. A team gives up only when more than half agree.
- **Open information.** Health, chakra and effects of everybody are visible. What is not secret cannot be spied out with browser tools. Secret stay the random seed and planned actions.

### 7.2 Parties and matchmaking

A party has a leader, a format and a six-letter code to invite friends. A full party queues as a team. A smaller one can be completed with others who are waiting, if it wants to.

| Step | Rule (*start values*) |
| --- | --- |
| Strength of a team | Average rating of its members in this format, plus 40 if they came together |
| Search | Opponents within 100 points. Every 10 seconds 50 more, up to 400 |
| Building teams | Out of everybody who fits, the two teams with the smallest difference. Parties stay together, and meet other parties first |
| Party with very different ratings | More than 600 apart: only unrated. Otherwise one strong account could carry others |
| No match after 90 seconds | Keep waiting, or a practice fight against the AI. Your choice |
| Found | Everybody confirms within 15 seconds. Whoever does not leaves the queue, the others keep their place |

Each format has its own queue for rated and for unrated play.

### 7.3 Individual MMR

- One rating for each format and season, starting at 1500. Glicko-2 after every match, against the average of the other team. Beating stronger opponents brings more.
- **Ten placement matches** before a rating appears on a leaderboard.
- **Season change:** every rating moves a quarter of the way back to 1500 and becomes less certain, so the first matches count more. The old season stays readable.
- **History:** one row for each player and match, with the rating before and after. It can never be edited. A mistake is corrected by a new row that says why.

| Division | From (*start value*) | | Division | From |
| --- | ---: | --- | --- | ---: |
| Bronze | 0 | | Diamond | 1,800 |
| Silver | 1,200 | | Master | 2,000 |
| Gold | 1,400 | | Grandmaster | 2,200 |
| Platinum | 1,600 | | Legendary | 2,400 |

**Rewards.** The first five ranked matches of a day pay Gold and XP, win or lose, a little more for a win (*start value*). Levels do not count in ranked, so this buys no advantage there.

**Against manipulation** (*start values*):

| Trick | Answer |
| --- | --- |
| Sending a result twice | There is nothing to send. A match can be settled once, and the database refuses a second rating row for the same match and player |
| Losing on purpose to a friend | Ranked opponents are never chosen by hand. From the fourth match between the same opponents in 24 hours, no rating changes |
| New accounts for easy wins | Ranked needs a login and level 5, when a ninja has both elements. Uncertain ratings settle within a few matches |
| A strong friend pulls others up | The limit of 600 points in a party |
| Giving up early, again and again | A full loss, longer waiting times, and a flag |
| Anything unusual | A flag for a person to look at. No automatic punishment. While a case is open, the rating does not count for the clan |

### 7.4 Clans and clan power

**Membership.** One clan at a time, which the database already enforces. Leader, officers, members. Join by invitation or request. 20 places, up to 30 with clan level. After leaving, 24 hours pass before joining another clan. If a leader is away for 14 days, an officer can take over. Every change is written into an append-only record.

| | Leader | Officer | Member |
| --- | :---: | :---: | :---: |
| Invite, accept, remove members | ✓ | ✓ | |
| Spend resources, set formations, declare war | ✓ | ✓ | |
| Change roles, crest, disband | ✓ | | |
| Fight, contribute, join a roster, answer alarms | ✓ | ✓ | ✓ |
| **Change any MMR** | – | – | – |

The last row is not only missing from the screen: no such request exists.

**Who counts** (*start values*, fixed in the rules of each season):

1. At least 10 ranked matches this season in the format that counts
2. A ranked match within the last 14 days
3. At least 7 days in this clan
4. An account with a login and no open case

**The numbers:**

| Number | Meaning |
| --- | --- |
| **Total Clan MMR** | Sum of the best 10 eligible members. Decides the division and leaderboard 7 |
| **Average Member MMR** | Average of *all* eligible members. Always shown next to the total, never in its place |
| Highest Individual MMR | The best eligible member |
| Active Competitive Members | How many are eligible |
| Clan Battle Record, Win Rate | Ranked matches of members while they belonged to this clan, and wars |
| Clan Power Level | The division |

With the example of the specification (2,100, 1,850, 1,700, 1,950 and 1,600), the total is **9,200** and the average **1,840**. These two become a test.

| Division | From (*start value*) | | Division | From |
| --- | ---: | --- | --- | ---: |
| Bronze Clan | 0 | | Diamond Clan | 13,000 |
| Silver Clan | 4,000 | | Master Clan | 16,000 |
| Gold Clan | 7,000 | | Grandmaster Clan | 18,500 |
| Platinum Clan | 10,000 | | Legendary Clan | 21,000 |

**Always up to date.** Clan power is recalculated in the same transaction as the match, joining, leaving or removal that changes it. Time changes it too, for example on the eighth day of a membership, so each clan stores the next moment to look again. Every night all clans are calculated from scratch, and any difference raises an alarm, as is planned for the ledger.

**Progression.** Clan Experience raises the clan level, which opens places, crest parts, guards and clan missions. It never makes anybody stronger in a fight.

### 7.5 Cities

A city has a name, a level, an owner or none, six structures, guards, formations, stored resources and a history. Its **defensive strength** is one number for the map: the defence points of all structures plus its guards. A city without a clan is held by guards of the realm, and is labelled that way.

| Structure | What it does while it stands | Attack on it | When it can be attacked |
| --- | --- | --- | --- |
| **Main Gate** | Keeps attackers out of the inner city | 3v3 | From the start |
| **Watchtower** | Defenders see the attacking formation and have 90 instead of 45 seconds to answer an alarm | 2v2 | From the start |
| **Training Grounds** | 10% more Clan Experience | 3v3 | Gate broken, or by night raid |
| **Resource Warehouse** | Sets how much material can be stored. If it breaks, the attackers carry off a tenth, once | 3v3 | Gate broken, or by night raid |
| **Defensive Shrine** | The other structures recover slowly during a war | 4v4 | Gate broken, or by night raid |
| **Clan Headquarters** | The city belongs to whoever holds it | 5v5 | Gate and one inner structure broken |

- Each structure has a level from 1 to 5 and defence points. Damage stays after a war until it is repaired.
- Upgrades cost resources and are finished at once. There are no waiting times, and so nothing to sell that shortens them.
- **No structure makes a fighter stronger.** They change the siege, not the person.

### 7.6 War

```mermaid
stateDiagram-v2
  [*] --> Declared: officer pays War Tokens
  Declared --> Active: 24 hours to prepare
  Active --> Settled: Headquarters fall, or 24 hours are over
  Settled --> [*]: owner, rewards, history and protection in one transaction
  note right of Declared: Both clans name rosters of the same size and set formations
  note right of Active: Attacks, alarms, repairs
```

All durations are data, so a test can play a whole war within seconds.

**An attack, step by step:** choose a rival or a city of the realm on the map → look at its defences → declare war → name the roster → form a squad and its rows → strike a structure → beat its defenders, AI or guards → the structure loses defence points → take the Headquarters, and with them the city.

**A defence:** name defenders → set a formation for each structure → upgrade before the war → place guards → answer alarms in person → repair with Building Materials, also during the war up to a limit → follow every attack on the War screen, live and afterwards.

**A war is not won by the larger or higher rated clan alone:**

| Rule (*start values*) | Effect |
| --- | --- |
| Both rosters have the same size, 5 to 15 | Numbers do not decide |
| Three attacks per person and war | Nobody can grind a city down |
| Everybody fights at full strength | Level and gear do not decide |
| Structures scale with the size of the roster | A roster must win about 60% of its attacks |
| **Coordination:** a second and third squad striking the same structure within 15 minutes add 15% and 30% damage | Agreeing on a time is worth more than a better player |
| **Night raid:** pass the gate once, but against one more defender, for a War Token | A way around a strong gate for a bold squad |
| **Defence:** whoever answers an alarm in person and wins gives the structure a fifth back and ends the attackers' streak | Taking part in defence matters |
| A lost attack still does up to 40% of the damage, by how far it got | Weaker members help too |

**Victory conditions** are data and are copied into each war when it is declared. The first set: the Headquarters fall within the time, *and* at least 60% of the attacking roster has fought. Otherwise the city is held.

**Who defends.** When an attack begins, the chosen defenders get an alarm. Free seats are taken by the formation the clan has set: builds of real members played by the AI, or guards. The war screen marks each as **live**, **AI** or **guard**.

**Fairness:**

| Must not happen | What prevents it |
| --- | --- |
| The same clan attacked again and again | 7 days between wars of the same attacker on the same city, 3 days between the same two clans |
| A captured city lost at once | 72 hours of protection after a capture, 24 after a successful defence |
| Inactive clans as easy prey | After 14 days with fewer than five active members, a city goes back to the guards of the realm, not to an attacker. Wars against far weaker clans bring no rewards |
| Two clans take one city | The database allows one open war for each city, and one owner |
| A city handed over in secret | The game's own database user cannot change an owner. Only a settled war, or the return of an inactive clan's city, can: the same method that protects balances today |
| A result counted twice | An attack belongs to exactly one fight, and a war is settled once, behind a lock |
| Changing sides | Only people who were members when the war was declared may fight in it |

### 7.7 Resources

| Resource | Comes from | Goes to |
| --- | --- | --- |
| **Gold** | Ranked matches, clan missions, capped gifts from members | Founding a clan, upgrades |
| **Building Materials** | Clan missions, defence, successful attacks, cities held | Structures, repairs |
| **War Tokens** | Ranked matches, attacks and defence, clan achievements, season events | Declaring war, night raids, special clan missions |
| **Clan Experience** | Everything above | Nothing. It raises the clan level and cannot be spent |

- The first three live in clan wallets in the existing ledger, so each movement has a reason, a unique key and a history.
- What one person can add in a day is capped. Many members count for more than one who never sleeps.
- **Nothing here can be bought.** A new database rule keeps premium currency out of clan wallets, next to the existing one that stops a purchase from granting power.
- Cosmetic clan items (crests, banners, city decoration) cost Gold or come from seasons.

### 7.8 Leaderboards and seasons

| # | Leaderboard | Order |
| --- | --- | --- |
| 1 | Individual MMR | Best eligible rating |
| 2–6 | 1v1, 2v2, 3v3, 4v4, 5v5 | Rating in that format |
| 7 | Total Clan MMR | The total. The average is shown beside it |
| 8 | Clan Dominion | Points for captures, defences and days held this season |
| 9 | Territory Ownership | Cities held now, then days held |
| 10 | Seasonal Clan Champions | Final tables of finished seasons |

Each shows your own position and your clan's, even far down. A name opens the profile of a player or clan: record, formats, clan, past seasons. They read straight from indexed tables at first, and from a one-minute copy only if that gets slow.

**A season** lasts eight weeks. At its end the clock freezes the final tables, hands out rewards once each, and opens the next one. Rewards are titles, crests and looks, never strength. Rules such as the number of members who count are fixed when a season opens and stored with it.

### 7.9 Screens

Everything stays in landscape and is designed for a phone first, with buttons of at least 44 pixels.

| Screen | Opens from | Shows |
| --- | --- | --- |
| **Competitive Arena** | The Arena in the village | Five formats with rating, division and people waiting. Party, search, history. The tab *PvP* has one against one, with a search, a word for friends and a record. The tabs *vs AI* and *Practice* exist |
| **Team battle** | A match | Two rows a side, whose turn is next, planning ahead, clock |
| **Clan Headquarters** | The Clan House | Profile, total and average MMR, division, members, roles, resources, achievements |
| **Dominion Map** | The Village Gate | Every city with owner, level, war and protection. Each can be opened |
| **City Management** | A city of your own | Structures, upgrades, repairs, formation, resources, history |
| **War** | An alarm, the map | Both clans, objectives, state of each structure, rosters, progress, result |
| **Leaderboards, profiles** | Arena and Clan Headquarters | The ten tables |

**New artwork needed:** a city with six structures, each whole, damaged and broken; city marks for the map; parts for clan crests; emblems of the eight divisions. They are drawn in the existing [art direction](02-art-direction.md) and listed there with their status. Until a piece is drawn, its screen is not called finished.

## 8. Database changes

Only new migrations. Applied ones are never edited, and each release still works with the database of the next, so it can be rolled back.

| Phase | Changes to existing tables | New tables |
| --- | --- | --- |
| 1 | The index from finding 2. `battle_participants`: seat (**done**), planned action, missed turns, played by the AI | `parties`, `party_members`, `queue_tickets`, `matches`, `match_players` |
| 2 | `ratings`: five formats, wins, losses, draws, peak, last match. `seasons`: rules | `rating_changes`, `review_flags` |
| 3 | `clans`: experience, crest. Wallet currencies: materials, war tokens | `clan_invites`, `clan_events`, `clan_power`, `clan_xp_events` |
| 4 | | `cities`, `city_structures`, `city_ownership`, `city_formations`, `city_guards`, `city_events` |
| 5 | | `wars`, `war_rosters`, `war_attacks`, `war_events`, `notifications` |
| 6 | | `season_results`, `dominion_points`, `season_rewards` |

**What the database itself guarantees,** whatever the code does:

| Guarantee | How |
| --- | --- |
| A match has one result | One match per fight, settled once behind a row lock |
| A rating changes once per match | `rating_changes` unique for match and player |
| One fight, one party, one clan per character | Primary keys and the existing column |
| One owner per city | `city_ownership` has one open row per city. A trigger copies it to `cities`, whose owner the game cannot write |
| One open war per city, one attack war per clan | Partial unique indexes |
| A reward arrives once | Unique ledger key, as today |

**Audit records,** all append-only: `rating_changes`, `clan_events`, `city_ownership` with `city_events`, `ledger_entries` (exists), `war_events`, and `audit_log` (exists) for anything staff does.

## 9. From one computer to an online game

| Stage | When | What it needs | Who can play |
| --- | --- | --- | --- |
| **A. Same network** | Phase 1 | Nothing new. `npm run dev -- --lan` already exists | People on the same Wi-Fi |
| **B. Private test** | During Phase 2 | A host, a managed PostgreSQL with backups, a domain with HTTPS, a staging copy, an access code | Invited testers anywhere |
| **C. Open beta** | After Phase 3 | Login for everybody in ranked play and clans, privacy policy, reports for names, a page to review flags, alerts | Anybody |
| **D. Growth** | Phase 7 | Two servers, live messages passed between them through PostgreSQL, load test at twice the expected peak, a rehearsed restore | Many at once |

- **Accounts carry over.** A guest who adds a login keeps everything.
- **Data of the local game** can be moved once with a normal database backup. Otherwise the online game starts fresh.
- **No rating from stage A or B counts later.** The first real season opens with stage C.

## 10. Roadmap

Each phase ends with something to play, tests, and updated documents, and is reviewed before the next begins. Every phase must keep all existing tests passing.

### Phase 1. Five formats on one engine

Large enough to split. Every step can be played when it is done.

| Step | Contents | Done when |
| --- | --- | --- |
| **1.1 Rules** (done) | Rows, a fair start for teams, a real draw, the AI choosing between rows | The same seeds give identical duels and missions before and after. In all five formats each discipline wins 45–55%, the first side 47–53%, and a tank is worth having but not needed |
| **1.2 Team battle screen** (done) | Seats, two rows a side, practice with AI allies against AI rivals in every format, marked as AI | 5v5 can be played on a small phone, names stay readable, at least 50 frames a second |
| **1.3 Real people** (done for 1v1) | Parties with a code, live channel, clock, planning ahead, lost connections, friendly fights | Two to ten people finish a fight on separate devices, also when one of them disappears |
| **1.4 Arena** (done for 1v1) | Arena screen, a queue for each format without rating, wins and losses, match history | Two parties find each other, and both see the same result in their history |

**Tests:** 100,000 random fights in all formats. Everybody acting at the same moment. Every request sent by the wrong person, out of turn, twice, or from the other team. Returning in the middle of a fight. The seed and planned actions never leave the server.
**Documents:** combat rules, a page on how a match works.

#### Result of step 1.1

**Duels and missions are unchanged.** The engine from before and the one from after played the same 24,000 fights from the same seeds: 8,000 in missions, 8,000 in practice and 8,000 duels. All 653,290 actions had the same result. A test keeps the ends of 104 such fights, so that later changes cannot alter them unnoticed.

**All formats are within the limits.** Random full-strength teams, the AI on both sides. Small formats need more fights, because fewer fighters are counted in each:

| | Goal | 1v1 | 2v2 | 3v3 | 4v4 | 5v5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fights | | 40,000 | 20,000 | 6,000 | 4,000 | 4,000 |
| Weapon Arts wins | 45–55% | 50.0% | 53.8% | 51.2% | 52.1% | 50.6% |
| Ninjutsu wins | 45–55% | 48.8% | 48.0% | 49.6% | 51.6% | 52.5% |
| Genjutsu wins | 45–55% | 51.1% | 47.0% | 47.7% | 49.3% | 50.3% |
| Taijutsu wins | 45–55% | 50.1% | 51.2% | 51.5% | 47.0% | 46.6% |
| Lowest and highest element | 45–55% | 47.1%, 54.6% | 48.0%, 53.0% | 49.3%, 50.8% | 49.5%, 50.7% | 49.2%, 50.3% |
| The side that acts first wins | 47–53% | 51.5% | 47.3% | 48.5% | 49.6% | 50.4% |
| Actions in a fight, median | | 18 | 45 | 66 | 92 | 117 |

Two values are close to a limit: Fire in 1v1 (54.6%), which is as it was before, and acting first in 2v2 (47.3%). `npm run balance` fails if either crosses it.

**A tank is worth having, but not needed.** 500 fights for each value, between two teams that differ in one fighter only:

| Wins of the team with one more Taijutsu fighter | 2v2 | 3v3 | 4v4 | 5v5 |
| --- | ---: | ---: | ---: | ---: |
| One against none | 64% | 82% | 76% | 73% |
| One against none, and the team without has 10% more attack | 21% | 36% | 28% | 19% |
| Two against one | 15% | 9% | 19% | 38% |

So one tank is a clear advantage in an otherwise equal fight. Estimated between the two measured values, it is worth as much as 3 to 7% more attack for the whole team. A second tank costs more than it gives.

**This is the weakest point of the values.** In ranked fights nobody has more attack than others, so a team without a tank wins only 18 to 36% against the same team with one. That is an underdog, not a lost fight, but it is the first number to look at again when people play.

What changed on the way:

- **Cover is shared.** The first idea, the same cover for everybody behind, made one tank compulsory in 5v5: with it, a team won 98%.
- **One gift of chakra** goes to whoever waits longest. One for everybody made acting first a handicap, and none at all made it an advantage.
- **The AI strikes together.** Before, its attacks were spread out, and no measurement of rows meant much.

**What these numbers cannot say:** no person has played a team fight. People plan, talk and notice patterns, and the AI does none of that. Team fights also last longer than before, with 117 instead of 98 actions in 5v5, which makes planning ahead in step 1.3 more important.

#### Result of step 1.2

The arena has a tab for it, *vs AI* (first called *Teams*): choose a format, your allies, their styles and who stands in front. The server finds rivals. Everybody who is played by the AI carries the mark **AI** in the picker, on the title card, over the fighters and in the result. Practice pays nothing and does not count in your record.

| Goal | Result |
| --- | --- |
| 5v5 on a small phone | Played at 568 × 320. Each of the fourteen ways in which a team can stand is checked on six phone sizes by a test |
| Names stay readable | No name lies on a face, on another name or under the buttons, by the same test |
| At least 50 frames a second | 134 to 141 while others act in 5v5, and 66 to 68 while the computer ran almost three times slower |

**How this was measured:** in Chrome on the development laptop, in a window of the size and sharpness of a phone. **No real phone has been measured yet**, and nobody but the developer has played it. In each frame, 5v5 takes 4.0 ms of work where a fight against three takes 2.9 ms, so a phone that plays today's fights smoothly has a good chance.

What changed on the way:

- **The first version managed 34 frames a second.** The cause was not the ten ninjas. The browser painted all faces of the turn bar again whenever one of them moved, and the whole ground whenever a blow shook it. Both are now moved instead of painted.
- **Bending hair, cloth and limbs takes half the time**, with the same result to a ten-thousandth of a pixel. This helps every fight.
- **Whoever only stands there moves in every second frame**, in teams only. People in big teams are also drawn smaller.
- **The places were found by a program** that looked for names on faces. The first places, chosen by eye, had seven such cases.
- **Who has fallen can skip to the end.** The server has already finished the fight by then, so there is nothing to wait for.

**What to watch:** from one of your turns to the next, 5v5 takes 10 to 12 seconds at normal speed. The button for double speed shortens it. Planning ahead in step 1.3 has to fill that time.

#### Result of steps 1.3 and 1.4 so far

One against one between real people is playable, with a search, a word for friends, and a record. So is a chat for everybody, which the plan had placed in phase 3.

| Goal | Result |
| --- | --- |
| People finish a fight on separate devices | Two players, each with a browser profile of their own, played whole fights. Whenever both screens were compared, their numbers were the same |
| Also when one of them disappears | The connection was cut during a search, during the other one's turn and during an own action. Each time the page caught up by itself within a few seconds. A fight also goes on after loading the page again |
| Somebody never acts | After 30 seconds they dodge. After three such turns in a row they have lost |
| Two people find each other | 30 people who searched at once made 15 fights, and nobody was in two |
| Both see the same result in their history | Yes |
| Acting for somebody else, out of turn or twice | Refused, each by a test. In 20 fights both pressed at the same moment, and every stored fight could be repeated with the same result |

**What was not tried:** real phones, more than 30 people at once, and the live connection through the host's own network.

What is different from the plan, and why, is in the [decision log](decisions.md): 30 seconds instead of 20, no confirming (whoever waits is connected), and no AI that takes over in a duel.

**Still missing in these steps:** teams of people, parties, planning ahead, and a queue for each format.

### Phase 2. MMR and individual leaderboards

**Contents:** login, five ratings, ranked queues, placement, divisions, rating history, leaderboards 1 to 6, profiles, limits against manipulation, private online test.
**Done when:** a result cannot be faked, doubled or lost. Glicko-2 matches its published example. In a simulated season of 1,000 players with hidden true skill, ratings find it, and teams are within 100 points in most matches.
**Tests:** 50 attempts to settle the same match at once, exactly one counts. Server stopped in the middle of settling.
**Documents:** how rating works, for players. Login and privacy.

### Phase 3. Clans and Total Clan MMR

**Contents:** founding, invitations, roles, Clan Headquarters, clan power, divisions, clan level, clan wallets, clan missions, leaderboard 7.
**Done when:** the example gives 9,200 and 1,840. Power is right after each match, join, departure and expired membership rule. The nightly recalculation finds no difference.
**Tests:** every role against every action. Simultaneous joins never exceed the places. Random sequences of events always give the same total as a calculation from scratch.
**Documents:** clan rules for players, operating the nightly check.

### Phase 4. Dominion map, cities, buildings, resources

**Contents:** city sites, map, City Management, structures, upgrades, repairs, guards, formations. Cities of the realm are claimed by beating their guards, so this phase can be played without rivals.
**Done when:** a clan can claim, improve and lose the upkeep of a city, every city on the map can be opened, and each resource can be explained from its history.
**Tests:** two officers spend the same resources at once. No way to change an owner except the two that are allowed. A simulated 90-day economy neither starves nor floods.
**Documents:** city and resource tables.

### Phase 5. War

**Contents:** declaration, notices, rosters, attacks on structures, alarms and live defence, AI defence, night raids, settlement, protection, cooldowns, War screen, leaderboards 8 and 9.
**Done when:** a war runs from declaration to capture with nobody from the staff involved, also if the server restarts in each of its phases.
**Tests:** thousands of simulated wars: equal clans win about half, coordination and live defence each make a clear difference, a clan with higher MMR does not always win. Each row of the fairness table has a test that tries it.
**Documents:** war rules for players.

### Phase 6. Seasons, rewards, balance

**Contents:** season end and start, frozen tables, champions, cosmetic rewards, achievements, balance from real matches.
**Done when:** a season of a few minutes runs on a test server from start to rewards, twice in a row, and every reward arrives once.
**Tests:** season end while matches and wars are running.
**Documents:** season calendar, balance changes with their reasons.

### Phase 7. Ready for many

**Contents:** speed and loading on real phones, animations for capture and division changes, accessibility, load test, second server, backups, alerts, release without interrupting matches.
**Done when:** twice the expected peak runs for 30 minutes, a backup has been restored in a rehearsal, and no known serious fault is open.
**Documents:** operating the live game, what to do in an incident.

## 11. Decisions for the owner

| # | Decision | Needed before | Recommendation |
| --- | --- | --- | --- |
| 1 | **Name:** decided on 2027-01-02, the game is called Shadowtoll | | Internal package names stay |
| 2 | **Login:** password, Discord, Google, or several | Phase 2 | Start with one. A password needs no outside service, but a way to reset it, and so an email sender |
| 3 | **Host** | The private test in Phase 2 | One small server and a managed database are enough for a long time |
| 4 | **Which rating counts for the clan** | Phase 3 | The best eligible format |
| 5 | **Chat:** decided on 2027-01-02, one chat for everybody | Strangers can join | It has limits, block and report, but no list of forbidden words and no page for staff. Name somebody who looks at the reports, or close it before then |

None of them blocks Phase 1.

## 12. Risks

| Risk | Likelihood | Effect | What we do |
| --- | --- | --- | --- |
| Too few people for five ranked queues | High | High | Real numbers of waiting people, set hours for big formats, AI practice that is called what it is, wars that need nobody online at a fixed time |
| 5v5 feels slow | High | High | Planning ahead, shorter clocks, faster animation in big teams. Measured with people in step 1.3, before anything is built on it |
| Ten ninjas do not fit on a phone, or load slowly | High | Medium | Solved in a phone-sized window in [step 1.2](#result-of-step-12). Still to be measured on real phones |
| One best team for everybody | Medium | High | Balance limits for every format. Adjusted at season changes, with reasons |
| Rating manipulation | Medium | High | Section 7.3, and people who decide about flags |
| Strong clans own everything | Medium | High | At most three cities, equal rosters, no rewards against the weak, protection |
| Too much at once | High | High | Seven phases, each reviewed. Phase 1 in four steps |
| Live features break what works today | Medium | High | Missions keep their code path. Same seeds must give the same fights |

## 13. Where each requirement is covered

| Specification | Section | Phase |
| --- | --- | --- |
| 1. Five modes with queue, statistics, history | 7.1, 7.2 | 1 |
| 1. Their MMR, leaderboards, rewards, seasonal ranking | 7.3, 7.8 | 2, 6 |
| 1. Parties, invitations, fair matches, queue time | 7.2 | 1, 2 |
| 2. Independent MMR, opponent strength, history, seasons, no duplicates, no manipulation | 7.3 | 2, 6 |
| 3. Seven clan numbers, eligibility, configurable number of members, automatic updates, no manual changes | 7.4 | 3 |
| 3. Eight clan divisions | 7.4 | 3 |
| 4. City with owner, level, strength, buildings, resources, health, upgrades, history | 7.5 | 4 |
| 4. Attack in nine steps, defence in seven | 7.5, 7.6 | 4, 5 |
| 4. Six structures with their own function, configurable victory, teamwork over grinding | 7.5, 7.6 | 4, 5 |
| 5. Schedule, notices, cooldowns, protection, five things to prevent | 7.6 | 5 |
| 6. Four resources, sources, uses, nothing bought | 7.7 | 3, 4 |
| 7. Ten leaderboards, own position, profiles | 7.8 | 2, 3, 5, 6 |
| 8. Five interfaces, phone first | 7.9 | 1, 3, 4, 5 |
| 9. Ten separate systems, decided on the server, transactions | 6, 8 | All |
| 9. Five audit records | 8 | 2 to 5 |
| 9. Plan toward an online backend | 9 | 1 to 7 |
| 9. Simulated players never shown as real | 5, 7.1, 7.6 | All |
| 10. Order of the seven phases | 10 | – |
| 11. Vision | All | – |
