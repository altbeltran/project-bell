# Decision log

Technical decisions, newest first.

| Date | Decision | Why | Revisit when |
| --- | --- | --- | --- |
| 2026-12-27 | The game is called Shinobi Realms. Packages, tables and ids keep their old names | Players never see them. Recorded fights, constraints and the ledger's history depend on them, and renaming would add risk without a benefit | |
| 2026-12-27 | Characters are SVG drawn in the browser; scenes, logo and frames are SVG files built by `npm run art` | Any mix of hair, clothes and colours works everywhere from one drawing, at any size, with nothing to license. It is not the painted art a commercial release needs | Painted art is commissioned |
| 2026-12-27 | The look changes from ink at night to a sunlit ink cartoon, with wooden controls and parchment | Dark panels over dark scenes read as a dashboard, not as an anime ninja RPG | Painted art is commissioned |
| 2026-12-27 | Buildings and people in the village are the way into the other screens. A rail with the same places stays on the left | It feels like a place, and nobody has to search | Play-tests |
| 2026-12-27 | `npm run build` writes Brotli copies of text files, and the server sends those | The drawings are text and shrink to a fifth, with no work for the server at run time | A CDN does it |
| 2026-12-27 | Levels change the stats that go into a fight, never the rules | The engine, its tests and all recorded fights stay valid | |
| 2026-12-27 | Fights at the Training Yard pay nothing | Paid practice without limit would be the best way to earn, and the dullest | |
| 2026-12-27 | A lost stage can be tried again at once, with no cost. Giving up a mission loses its stages | Losing already costs time. A second penalty would only push people to leave | Play-tests |
| 2026-12-27 | Strengthening gear always works, and its price is shown first | No gambling, and gold gets a steady use | Shops and crafting arrive |
| 2026-12-27 | Six side or repeated missions a day pay double, saved up for at most three days, instead of an energy limit | It rewards short visits and never stops anyone from playing | Play-tests |
| 2026-12-27 | Screens are addresses after a `#`, without a routing library | Back button, links and reload work with 20 lines of code | Public pages, such as profiles |
| 2026-12-27 | The game is played in landscape, on phones too. A phone held upright is asked to turn | Fighters face each other across a wide scene, as players of the genre expect, and one layout serves every screen. The cost: no one-handed play, and an extra step for people who open a link on their phone | Play-tests: count who leaves at the request to turn |
| 2026-12-27 | An unfinished fight from an older engine version is set aside with no loss, instead of shipping two engines | Fights last minutes, and there is one engine so far | Before public launch |
| 2026-12-27 | One 24-hour limit for every unfinished fight, and starting a second is refused | One fight at a time makes double rewards and lost fights much easier to rule out | Live duels |
| 2026-12-27 | Development and tests use a real PostgreSQL installed through npm (`embedded-postgres`) | No Docker on the machine, and simultaneous requests can only be tested on a real server. The package is a beta, so production does not use it | A stable release, or if it breaks |
| 2026-12-27 | Node runs TypeScript directly; packages have no build step | Fewer tools and no stale builds. Costs a few TypeScript features (`enum`, parameter properties) | |
| 2026-12-27 | System wallets keep no running total | Every reward in the game would queue for the same row. Totals are added up from the entries instead | |
| 2026-12-27 | Accounts may have no email | Guests are real accounts from the first second | |
| 2026-12-27 | The game connects as `game_app`, which cannot change balances, history or prices | A bug or break-in cannot quietly create currency | |
| 2026-12-27 | Every random number is a keyed hash of a secret seed and a counter | Past results reveal nothing about future ones, and replays are exact | |
| 2026-12-27 | Damage previews run in the browser with the same rules code | Instant, and cannot disagree with the server's rules. The result still comes only from the server | |
| 2026-12-27 | First tap explains, second tap uses. With a mouse, pointing explains | Nobody should waste a turn by mistake on a small screen | Play-tests |
| 2026-12-27 | Sounds are generated in code | Nothing to license or download while the game is being proven | Music and recorded sound are commissioned |
