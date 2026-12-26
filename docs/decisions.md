# Decision log

Technical decisions, newest first.

| Date | Decision | Why | Revisit when |
| --- | --- | --- | --- |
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
| 2026-12-27 | Characters and sounds are generated in code | Nothing to license or download while combat is being proven | Final art is commissioned |
| 2026-12-27 | Code name "Project Bell" everywhere | The final name has not been chosen | It is chosen |
