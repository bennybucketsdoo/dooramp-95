# Dooramp ’95 v1.9 Beta 2 injury rates

The chance of at least one injury was **13.96%** for a randomly selected Year 1 player over 22 regular-season games. Including playoff appearances raised it to **15.26%**. These are game simulation results.

## By severity and opening lineup

The first three columns cover the regular season. The last column adds playoff games for the teams that qualified.

| Injury | All players | Starters | Bench | All players including playoffs |
|---|---:|---:|---:|---:|
| Any injury | 13.96% | 22.58% | 5.35% | 15.26% |
| Minor | 9.31% | 15.12% | 3.51% | 10.22% |
| Moderate | 4.94% | 8.07% | 1.80% | 5.43% |
| Season-ending | 0.232% | 0.378% | 0.0865% | 0.256% |
| Career-ending | 0.0387% | 0.0636% | 0.0138% | 0.0429% |

In the regular season, 4,641 players per 2,000,000 player-seasons had a season-ending injury, about 1 in 431. Career-ending injuries affected 774, about 1 in 2,584.

## By injury

| Injury | Effect | Regular-season player count | Regular season | Including playoffs |
|---|---|---:|---:|---:|
| Sore ankle | Minor | 64,718 | 3.24% | 3.57% |
| Bruised knee | Minor | 64,313 | 3.22% | 3.55% |
| Tight calf | Minor | 64,936 | 3.25% | 3.58% |
| Sprained ankle | Moderate | 33,553 | 1.68% | 1.85% |
| Strained calf | Moderate | 33,345 | 1.67% | 1.84% |
| Sprained wrist | Moderate | 33,695 | 1.68% | 1.86% |
| Torn knee ligament | Season-ending | 1,578 | 0.0789% | 0.0867% |
| Torn hamstring | Season-ending | 1,524 | 0.0762% | 0.0855% |
| Fractured wrist | Season-ending | 1,539 | 0.0770% | 0.0840% |
| Severe knee injury | Career-ending | 388 | 0.0194% | 0.0216% |
| Severe back injury | Career-ending | 386 | 0.0193% | 0.0213% |

Minor injuries lower Speed and Jump by one for the rest of the game and the next game. A moderate injury takes a player out immediately. The regular-season chances of a one-, two- or three-game absence after that were 1.67%, 1.67% and 1.69%, respectively. Season-ending injuries include the playoffs. A career-ending injury permanently retires the player from that Franchise.

## How to read these numbers

- The [simulation](../tools/injury-balance.mjs) ran 31,250 fresh Year 1 leagues and 6,092,584 games, including 5,500,000 regular-season games. All 16 teams drafted three players alongside their captain. That gave 2,000,000 player-seasons split evenly between starters and bench players.
- Each league used the game's Sim Game logic with two-minute quarters, default starters, automatic CPU trades and no manual transactions. The managed club rotated among all 16 teams. Opening lineup groups stay fixed for reporting even if a player moves to another team or changes roles.
- Each row counts a player once per season if they experienced that outcome at least once. A player can appear in several rows. The overall rate counts them once. Captains with two team editions count separately.
- Sim Game accounts for playing time, stamina and quarter length. Different roster sizes and settings will change these estimates. Live games use actual collisions, hard landings and fatigue.
- Reproduce the counts from the repository root with `node tools/injury-balance.mjs 31250`.
