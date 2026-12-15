# Playtest record

These are automated checks of the offline Windows build, version 1.4.1. The match tests use the game simulation. The end-to-end tests open the production HTML over `file://` with browser networking disabled and drive it with keyboard, pointer and simulated gamepad inputs. No human usability session or physical gamepad test is included.

The full browser suite passed in Chrome 159.0.8154.59 and Edge 159.0.4402.55. Edge ran the extracted portable ZIP. Neither run made an external request or produced a browser error. The SHA-256 of the tested standalone HTML was `63aa6a1f3175fb310bad098ec41d9b04f657d33673adc502828c930e368cf5ee`.

## Try the evidence

| Play | What to look for |
| --- | --- |
| [Opening view](evidence/opening.png) | The dome sits 10 pixels higher. The opening instructions and status panel leave the frame and towels visible. |
| [Header contact](evidence/quick-header.png) → [three points](evidence/quick-goal.png) | The receiver meets the pass with his head and the whole opening flashes. |
| [Automatic highlight](evidence/highlight.png) | Half-speed replay of Ben Martinsen’s header with the assist credited to Adam Swartzfager. |
| [Landing marker](evidence/kick-timing.png) | The amber mark is under the ball while the mint ring projects where the low pass would land untouched. |
| [Bar rebound](evidence/quick-bar.png) | The aim alone changes. Sparks appear on the left bar, the ball comes back and the score stays level. |
| [Close call](evidence/challenge.png) → [overturn](evidence/overturn.png) | Adam Swartzfager was 0.16 in ahead of his line. Review removes the point and awards the Titans the inbound. |
| [Guided rally](evidence/guided.png) and [miss feedback](evidence/retry.png) | Decisions wait for a button in the eleventh drill. The shorter drills explain the missed step. |
| [Team Select](evidence/teams.png) and [two players](evidence/local.png) | Player ratings and controls for each local seat. |
| [Fredholers and Mice](evidence/fredholers.png) and [River Kings vs. BDT's](evidence/river-bdt.png) | All five clubs and 21 players appear across these screens and Team Select. |
| [Saved starters](evidence/lineup.png) and [visitors’ box score](evidence/away-lineup.png) | Frank Patrone moves into the second starting spot and keeps his jersey after reload. |
| [Game Plan](evidence/game-plan.png) | Switch between four plans for the home or away computer players. |
| [Meter](evidence/shot-meter.png) → [release](evidence/release.png) | The moving marker becomes an on-time grade when the shot leaves Adam’s hand. |
| [Options](evidence/options.png) → [clear view](evidence/clean-court.png) | Hide shot timing and player names independently of the training prompts. |
| [Individual assists](evidence/assistance.png) | Shooting is off while Bobbling and the other four assists stay on. |
| [Low pass](evidence/kick-timing.png) → [kick](evidence/kick-three.png) | The foot meets the low pass without a hand catch. |
| [Ground catch](evidence/leg-catch.png) → [Spens](evidence/spens.png) | The ball remains half-live through the pickup and leg shot. |
| [Drop-kick](evidence/drop-kick.png) | The meter signals when to tap again. Holding the first press misses the kick. |
| [Bench](evidence/bench.png) | The Mice can choose from three substitutes. All other clubs have two. |
| [League final](evidence/league-final.png) and [box score](evidence/league-stats.png) | 73–57 after four two-minute quarters. |
| [Classic final](evidence/classic-final.png) and [box score](evidence/classic-stats.png) | 7–0, first to seven with a seven-point lead. |

**Replay Booth** plays both input recordings through the normal fixed-step simulation. Left and right step through contact frames. **Challenge the Call** opens an actual review after the play. The controller can choose a normal or computer challenge. The original input recordings live in [replay.ts](../src/game/replay.ts) and [closecall.ts](../src/game/closecall.ts).

**Practice → The Full Rally** pauses the clock before each input with a fixed assisted lineup. The second human seat stays neutral, with an active CPU teammate on each side. All ball movement, contacts and scoring still use the regular game. The ten individual drills use short lead-ins or practice placements and hold some players out of the play.

## Reproduce the Quick Game rally

The browser test also plays the rally outside practice, against both default computer opponents on Normal. It starts Quick Game with a fresh settings profile, taps L, takes the awarded inbound at match tick 186 and starts the run-up immediately. The following input times count from the start of the run-up, in 120 Hz simulation ticks.

| Ticks held, inclusive | Input |
| --- | --- |
| 1–11 | Space |
| 46–95 | J |
| 106–263 | I |
| 273–279 | K |
| 283–342 | I for the goal, A + I for the rebound |

In this run the toss occurs at tick 74, the mat release at 148, the pop at 255, the catch at 272 and the header at 329. The centered ball clears at 389. The left-aimed shot hits a bar at 388. Changing the entry timing can give a defender time to intercept it.

## Shot balance

The v1.4.1 patch changes the view only. The following results come from the v1.3.0 and v1.4.0 simulations. Each version played the same 20 full League exhibitions, one per ordered pairing, with default starters and Normal difficulty. The starting seed is 1400 plus five times the home club index plus the visiting club index. Each game reached the final whistle and reconciled its box score against the event log. These are CPU results. Human timing and assist settings can change the balance.

| Measure | v1.3.0 | v1.4.0 |
| --- | ---: | ---: |
| One-point goals / attempts | 979 / 1,779 (55.0%) | 891 / 1,776 (50.2%) |
| Two-point goals / attempts, all finishes | 754 / 1,087 (69.4%) | 497 / 1,042 (47.7%) |
| Three-point goals / attempts | 263 / 923 (28.5%) | 187 / 730 (25.6%) |
| Drop-kick goals / drops | 658 / 1,350 (48.7%) | 395 / 1,278 (30.9%) |
| Steals | 1,194 | 1,354 |
| Blocks | 889 | 985 |

The first three rows use the official box score, which can include goals awarded for defensive violations. The drop-kick row counts each setup, including releases that never reach the shoe. It covers only drop-kicks. The two-point row also includes other finishes such as Spens. To repeat the comparison, use the same v1.4 copy of `tools/shot-balance.mjs` in each checkout.

## Testing commands

Use Node.js 22.18 or later. Install the locked development dependencies with `npm ci` before building. Tests run with the native Node test runner. The offline browser checks use an installed Chrome or Edge through Playwright Core.

```sh
npm run check
npm test
npm run build
npm run smoke -- --full --evidence
npm run smoke -- --browser=msedge --full
npm run benchmark -- --seconds=30
npm run capture
node tools/verify-download.mjs
node tools/shot-balance.mjs
node tools/cpu-sim.mjs --mode=league --seed=1995 --verify
node tools/cpu-sim.mjs --mode=classic --seed=1995 --verify
node tools/cpu-sim.mjs --mode=league --seed=2026 --quarter=15 --overtime=10 --runs=20 --rotate --verify --benny
node tools/qa-simulation.mjs 1 1000 500000
```

- The suite includes 234 tests for court geometry, fixed-step physics, referee decisions, keyboard actions, CPU play, drill outcomes, audio and art. The same recorded possession resolves identically with simulated 30, 60 and 144 Hz render schedules.
- Roster checks compare all 21 names and rating ranges, all possible starting pairs on either side, last-reserve substitutions in all 25 matchups and the regulation-only Ben Martinsen rule. The ten individual drills run in 1,500 combinations of team selections, timing buffers and assistance settings, plus 210 runs with each player leading every drill.
- The browser checks verify automatic replay, keyboard and pad skips, the frozen match clock, focus loss during playback, automatic return and disabling highlights. They cover custom assists via mouse, keyboard and simulated pad, settings saved across reload, game plans from the lineup and pause menu, F4, plan persistence, the release meter and independent name and timing preferences. They also include starter selection with a mouse and simulated pad, automatic lineup recall, Ben Martinsen as both a home and visiting inbounder, the original two-on-two rally, all eleven drills and five guided outcomes, team renaming, rebinding, settings reload, a failed drill, two simulated pads, one pad plus keyboard, disconnect pause, focus loss, replay scrubbing, zoom, challenges, substitutions, free throw selection and clean rematches. The suite uses an accelerated rendering clock. The separate performance run uses the browser’s real clock.
- On v1.4.0, a 30-second real-time exhibition in headless Chrome 159.0.8154.59 at 1280 × 960 recorded 4,836 animation frames and 3,601 simulation steps. That is 161.17 frames per second and 120.01 steps per second. The 95th-percentile frame interval was 6.2 ms, with 1 interval over 25 ms. Automatic highlights were off because they intentionally freeze the live clock. These measurements apply to this machine and browser.
- The seeded League exhibition finished 73–57 in 84,236 steps. Classic finished 7–0 in 4,148. The repeated runs matched their complete state digests and event-derived box scores. All 20 distinct home and away matchups also produced identical repeat digests with 15-second quarters and Benny Buckets enabled. One needed a single overtime and another needed two.
- The v1.4.0 randomized one- and two-seat test finished 1,000 games across all 16 plan pairings and 64 assist combinations over 12,876,219 steps with 2,628 substitutions and no reported mismatches in ownership, clocks, scoring or stat reconciliation. Its shortened clocks and random decisions sometimes caused many scoreless overtimes. The longest test took 104,660 steps. The per-game cap was 500,000.
- `node tools/verify-download.mjs` checks that the tracked game matches the production HTML byte for byte. It starts the game in an offline Chrome profile from both `index.html` and `Play/Dooramp 95.html`, enters Quick Game and opens Game Plan. Supply the path of an extracted GitHub download as the first argument to verify that copy.
- The original title illustration is embedded. The game has no network dependency and the supplied DOS files remain outside both the build and Git history. The local reference archive yielded 1,701 files. Static menu and court images served as visual references. No DOS executable was launched.
- `npm run capture` records the game canvas and its synthesized sound. The sample clip runs about 27 seconds at 640 × 480. It shows both finishes followed by the interactive review. It uses neither the system desktop nor the microphone.

## Assumptions and limits

The [NDL interpretation notes](rules.md) distinguish the rulebook from game-specific timings, geometry and referee judgments. [Court and flight](physics.md) details the physical approximations. The body model uses moving regions and independent foot coordinates. Some exceptional rulings, including spectator interference, an official miscall or a forced screen, are covered through referee fixtures. There is no general-purpose human official or spectator collision simulator.

One backyard is included, with an optional brick rebound wall. Matches are local. Settings stay in browser storage when available, and the replay buffer lasts for the current session. Different browsers or a different local file path can have separate settings. The game targets desktop keyboards and standard gamepads.
