# Playtest record

## v2.1 Alpha 1

TypeScript and all 912 automated tests passed. The website package passed desktop, narrow desktop and both phone orientation checks. The offline game kept [Winterdome](evidence/v21-winterdome.png) locked after a Finals loss, unlocked it immediately after a simulated championship and remembered it after a reload.

Two independent Chrome profiles used the website and download with a local room server. A guest’s championship did not unlock Winterdome for the host. A host with a title could bring a guest without one into the stadium. Closing the host tab paused the match and the guest resumed play at Winterdome.

## v2.0.0 stable

TypeScript and all 883 automated tests passed. All four packages contain the same standalone HTML, with SHA-256 `d1274f594728e8811826ddb583a02e8b298f09bd1225acac261f9fd0937b2a52`. Both offline entry points opened Quick Game and Game Plan. The website package passed desktop, narrow desktop and both phone orientations.

The [illustrated What’s New menu](evidence/v20-news.png) passed checks for three pictures per page, all 16 pages, wraparound, keyboard, mouse and gamepad navigation, and returning without changing settings. Touch checks covered both phone orientations. Court previews remain in Quick Game.

Separate browser profiles used local discovery and direct WebRTC connections to test [private rooms](evidence/online-home.png) in Versus, Co-op and [2 vs 2](evidence/rooms-ready.png). Tests covered invitations, ping, automatic reconnection, CPU cover, paused host transfer and resuming play. These checks used a local network and did not measure public internet connectivity.

## v1.9.0 stable

TypeScript and all 683 automated tests passed. Both offline entry points opened the game, Quick Game and Game Plan. The extracted play ZIP matched the standalone game and both text guides byte for byte. The HTML SHA-256 is `47a106b859910acb081b5df57f3d05c17d8f87f983e33a44e6653e032bd75790`. The website ZIP passed desktop, narrow desktop, portrait phone and landscape phone checks.

The [title screen](https://github.com/bennybucketsdoo/dooramp-95/blob/v1.9.0/docs/evidence/title.png) uses the Winterdome illustration. The [What’s New menu](evidence/v19-news.png) has 20 v1.9 pages. Offline Chrome checked page navigation, wraparound and Dome Cam with keyboard, mouse and gamepad. The [menu tests](../tests/updates.test.ts) check text widths, new content and removal of the earlier notes.

## v1.9 Beta 2 · Franchise injuries, trades and coaching

TypeScript and all 672 automated tests passed. The [injury simulation](injury-rates.md) followed 2,000,000 players across 31,250 fresh Year 1 leagues. The regular-season chance of an injury was 13.96% overall, 22.58% for opening starters and 5.35% for the opening bench.

Offline Chrome verified the Beta 2 title and release notes, player switching, substitutions, both exhibition formats, controls and replays. The standalone download and website package opened offline on desktop. The embedded build also passed narrow, portrait phone and landscape phone checks.

The [Alley Oop checks](../tests/alley.test.ts) cover a one-point finish after a catch, a two-point self-header and the three points earned when a human redirects the return directly. The CPU uses a regular return pass even when trailing by three at game point.

## v1.9 Beta 1 · Alley Oop and Crowd Cam

The [Alley Oop tests](../tests/alley.test.ts) follow the pop-up, both passes and the header against live defenders. They also cover an intercepted pass, switching plans mid-flight and a late return for a catch and hand shot. The [Self Header drill](evidence/practice-header.png) occupies the former drop-kick slot.

The [Crowd Cam tests](../tests/atmosphere.test.ts) compare each scoring side with a quiet frame at the same tick. They count visible changes to the fans at [Midville Elementary](evidence/crowd-school.png) and [Pine Hollow](evidence/crowd-hills.png), excluding the moving scenery and captions.

Offline Chrome opened the Beta 1 title, all 24 pages of What’s New and the 16 team courts in Crowd Cam. The first two pages covered Alley Oop and Crowd Cam.

## v1.9 Alpha 4 · Trades and draft classes

TypeScript and all 605 tests passed. Eleven draft classes introduced all 100 named players over the first six years and filled the boards with [generated rookies](evidence/draft-rookie.png) inside the requested ranges. Tests covered saved appearances and ratings, two slots with the same generated name, returning players, older draft boards, roster limits and future pick ownership.

In offline Chrome, [the trade screen](evidence/franchise-trades.png) opened from the draft and the Franchise hub. Declining a [counteroffer](evidence/trade-counter.png) kept the original rosters. Accepting it persisted the new terms after reloading. A touch run exchanged first-round picks and verified both owners after reloading. Run `node tools/verify-trades.mjs` to repeat those checks.

A separate 11-season simulation finished 367 games, including 37 playoff games. Trading a Year 3 first-round pick for a Year 2 first-round pick gave the managed team three selections in Year 2 and one in Year 3. The save reopened after every pick and all 16 cuts. Trading closed during the playoffs and reopened after each championship.

## v1.9 Alpha 3 · Franchise Extras

TypeScript and all 586 tests passed. The opening draft contains 100 unique players, including 33 Extras. The tests checked that each Extra appears once, keeps their ratings and appearance after being drafted and stays out of Quick Game. Drafts saved with earlier player pools retained their picks and gained the new players at the next draft.

Offline Chrome opened the extracted play ZIP, browsed all four Extras pages and drafted [Evan Kuhnke](evidence/franchise-evan-kuhnke.png) for the Jolly Jackrackers. The saved roster showed jersey 15 and 15 OVR. A separate test resumed the [Sleepy Hills draft](evidence/franchise-draft-alpha3.png), browsed teams in both directions and advanced through the playoffs to Year 2. Keyboard, mouse and controller checks covered the [Franchise Extras page](evidence/franchise-extras-news.png) in What’s New. Phone checks covered the draft, team navigation and saved games.

The offline game in the play ZIP matched the tracked copy byte for byte. The website package passed desktop, narrow desktop and both phone orientations.

## v1.9 Alpha 2 · Franchise Mode

TypeScript and all 570 tests passed. The [captain screen](evidence/franchise-setup.png) shows the opening picks for each team. Finn Anderegg’s [first pick](evidence/franchise-first-pick.png) offers all 67 eligible players. Checks covered all 16 draft positions, the best edition of each noncaptain, both snake orders, protected captains and roster cuts using a test save with full rosters.

Offline Chrome opened the extracted ZIP, resumed a [draft](evidence/franchise-draft.png) after a reload, played through the schedule and playoffs, and displayed [Year 2 history](evidence/franchise-history.png). A second run passed twice and confirmed the two-player lineup in an actual game. Touch checks covered drafting, rotation, simulation and resuming a scheduled match. The website package also passed in desktop, narrow desktop and both phone orientations.

A separate simulation completed 1,537 managed games in 50 years. The save reopened after each championship and retained both groups, the year, the record and the playoff count. Once every eligible player was on a team, the league continued with the same rosters.

[Conference standings](evidence/franchise-standings.png) show eight clubs and mark the first four. A test made every A team beat every B team and verified that the [playoff bracket](evidence/franchise-playoffs.png) still took four from each. The two conference champions met in the Finals. An older 17-team slot also resumed and advanced to Year 2 with its original format.

The simulation checks in [season.simulation.test.ts](../tests/season.simulation.test.ts) use 120-second quarters and alternate home and away games. Across 8,192 games per matchup, equal rosters won 50.39% for the managed side. A uniform advantage of 10 OVR raised the managed win rate to 69.65%. A separate check across 256 drafts and 4,096 team selections found identical scores when switching managers with the same starters. With the first available pick on every turn and the default starters, each team's regular-season win rate over 200 new franchises ranged from 40.62% to 60.02%. Results depend on the draft, starters and opponents.

## v1.9 Alpha 1 · Team updates

TypeScript and all 551 tests passed. [Team Select](evidence/bobcats-select.png) and [Set Starters](evidence/bobcats-roster.png) show all seven Bobcats. Tony Patchouli and Justin Barrington started at [Pine Hollow](evidence/bobcats-opening.png). Tests checked the drifting mist and the [birds](evidence/crowd-hills.png) that take flight after goals. Offline Chrome covered all 17 court previews, replays, a [Classic win](evidence/bobcats-victory.png), the newspaper and a rematch. The [Bobcats notes](evidence/bobcats-news.png) appear on page eight of What’s New.

The [new season screen](evidence/bobcats-season.png) shows 17 teams, 32 games and two byes. Desktop and phone checks covered the schedule, standings and saved lineup. A full season ran through the playoffs. All 940 save states generated with the earlier 15- and 16-team schedules retained their results, standings and next fixtures.

The [Stallions lineup](evidence/stallions-roster.png) shows all eight players. In offline Chrome, Max Turner started from the eighth slot at [Midville Elementary](evidence/stallions-opening.png). The [playground](evidence/crowd-school.png) swings react to goals. Checks covered the fence and the 30-game schedule from the [16-team build](evidence/stallions-season.png). The [Midville notes](evidence/stallions-news.png) appear on page seven of What’s New.

The [Vatos lineup](evidence/vatos-roster.png) and [mobile preview](evidence/vatos-season.png) show all six players. Ben Quadernos and Ben Hoag started against each other without triggering Ben Rule. A saved season retained Ben Quadernos and Denize Rodrigez as starters. Offline Chrome completed a full Vatos season and a [7–4 Classic game](evidence/vatos-victory.png). Low Scoop still shows Bernardo’s catch at tick 715. The [Vatos notes](evidence/vatos-news.png) appear on page six of What’s New.

The [KruckBuckles lineup](evidence/kruck-roster.png), [mobile preview](evidence/kruck-season.png) and [box score](evidence/kruck-stats.png) hide Mickey Houston’s ratings. Tests verified that a rematch changes his skills and a saved fixture preserves them. A full Classic game ended in a [7–5 shadow victory](evidence/kruck-victory.png) with Mickey on the bench. The team also passed a full season and mobile save checks, including the second-round bye in the regular season. The [KruckBuckles notes](evidence/kruck-news.png) appear on page five of What’s New.

The [Midwood lineup](evidence/berries-roster.png) shows Tyler Thueson’s three zero ratings and 12 OVR. Tests verified those skills in a match and replay snapshot. Carter Thompson and Tyler stayed in the starting lineup after simulation and reload. The offline build passed a full Midwood season and [mobile checks](evidence/berries-season.png). The [Midwood notes](evidence/berries-news.png) appear on page four of What’s New.

The [Grasshoppers lineup](evidence/grasshoppers-roster.png) shows Zach Collier’s 9 Shooting and Langston Crawford’s six 6s. The [mobile Season Mode preview](evidence/grasshoppers-season.png) shows all six players. Both reserve pairs stayed selected after simulation and reload. The offline build passed a full Green Hollow season, playoffs and touch controls. The [Grasshoppers notes](evidence/grasshoppers-news.png) appear on page three of What’s New.

The [Sharks lineup](evidence/sharks-roster.png) and [mobile Season Mode preview](evidence/sharks-season.png) show all eight players. A save test started Benson Macklemore and Rodrick Hemsworth together, simulated a game and confirmed both were still starting after reload. The offline build passed a full Sharks season, playoffs and touch controls. The [Sharks notes](evidence/sharks-news.png) appear on page two of What’s New.

The [Cutters lineup](evidence/cutters-roster.png) and [mobile Season Mode preview](evidence/cutters-season.png) show all eight players and the full 100 OVR. The roster tests verify David’s separate ratings for the Cutters and BDT’s. Offline Chrome started Tyler Herd, checked substitutions and replayed the two-hand block. The [Cutters update](evidence/v19-news.png) opens first in What’s New.

## v1.8.0 stable

TypeScript and all 527 automated tests passed. The standalone game and the HTML extracted from the play ZIP have the same SHA-256 of `19ff232e128d0de64eeaa0ddd2770b4be5bad93e3871ab741abc5985e9c5d155`. Both offline entry points and the website package passed their launch checks. The [winter title](https://github.com/bennybucketsdoo/dooramp-95/blob/v1.8.0/docs/evidence/title.png) shows v1.8.0 in the standalone game and website preview. The stable release carries forward the tested gameplay from Beta 2.

The [shot tests](../tests/shot.flight.test.ts) cover 145 locations, four starting heights and four flight settings. All 2,320 unopposed, centered shots cleared the goal without a bounce. The old camera made 1,037 of those shots turn upward again without contact. The new camera produced zero such turns. The [opening shot comparison](evidence/shot-approach.png) shows the same tick with identical input in both builds. The tests also cover three release timings, a replay longer than the contact history, a deliberate bar rebound and a defender’s block.

The [intro tests](../tests/intro.input.test.ts) check held, repeated and overlapping inputs. The [offline browser check](../tools/verify-intro.mjs) runs 16 scenarios, including a remapped numeric keypad Enter, simulated gamepad buttons, mouse clicks and touch. With the Ben Rule on, Ben keeps the inbound until the first deliberate pass. A normal possession shot can still start directly from the intro.

The [goal-area tests](../tests/physics.motion.test.ts) cover both edges of the strip between the trampoline and goal. Incidental contact on either side stays in play. In **Replay Booth → On the Line**, the clip loops through the entire play. The [menu and replay tests](../tests/qa.closecall.test.ts) check that **C** opens the courts in Team Select, leaves a game or replay alone with default controls, and that the booth preserves the original match and recording.

The [Backyard preview](evidence/backyard-ramp.png) shows the [RAMP sign](evidence/ramp-sign.png) by the white fence. The [art test](../tests/lawns.test.ts) checks the red lettering and four seal colors across all 15 courts. The [Christmas Court tests](../tests/christmas.walls.test.ts) check the [cocoa stand](evidence/christmas-cocoa.png) from the base to the roof. Shots rebound off both walls, disappear behind the timber and stay visible above the sloped roof.

[What’s New](evidence/v18-news.png) uses one v1.8 label across all nine pages. The [update tests](../tests/updates.test.ts) check the label and the space available for each line. The browser checks visit every page, confirm that the old photo shortcuts are gone and return from Full Court to the same page of notes.

The [dome tests](../tests/dome.art.test.ts) check that the [goal](evidence/dome-beta2.png) uses exactly three of the frame’s 65 bars and that all 26 joints belong to the frame. They sample 21 positions along each scoring bar. The fence tests also check that lifting the goal leaves the walls upright. Offline Chrome passed previews, timed shots and replays on all 15 courts.

The [match tests](../tests/ben.rule.test.ts) cover both Mice rosters, home and away, a Mice matchup, both starter slots, cancelling a change and overtime. In Chrome, [Bench Ben](evidence/ben-warning.png) gave the replacement the inbound during a timeout and at the next quarter break. Reopening the bench left the substitution intact. Switching the rule off during Q2 changed Q3 possession. [Turning it back on in Q3](evidence/ben-next-quarter.png) restored Ben for Q4. Full League and Classic games, touch controls, Season saves and rematches passed offline.

## v1.8 Beta 1 · NDL News, self headers, charged jumps and the dome

TypeScript and all 505 automated tests passed. Both offline entry points and the website package passed their launch checks. The standalone HTML SHA-256 is `46d3ae3845ebc723b8d3a5212fdf411d40e37864cd115ea925176b346882d891`.

The [self-header check](../tools/verify-self-header.mjs) scored two in Quick Game on Rookie with both keyboard and [two-finger touch](evidence/self-header.png). The engine tests check a defender stealing the exposed toss, a header on the next bounce, and scoring without a self-assist. A clean header off a teammate’s pass still scored three.

The paper lands in the center in 135 milliseconds and settles at a tilt of about three degrees. Both tilt directions keep all four corners on screen. The [news tests](../tests/paper.test.ts) check Sid’s column against the score, corrected quarter totals, box scores, and the series record.

The [front supports and bolts](evidence/dome-beta1.png) stay visible over the towels in every venue. The [art tests](../tests/dome.art.test.ts) sample the angled support from top to bottom in a preview and at two points in the towel swing. They also check that an approaching ball remains visible and that the three scoring bars still match the goal.

The [jump check](../tools/verify-jump.mjs) used the same matchup with keyboard and emulated touch. A full [charge](evidence/jump-beta1.png) held the player in place until release. At the same point after takeoff, the jersey was 23 pixels higher than after a tap.

Offline Chrome finished a League exhibition 82–77 and a Classic exhibition 9–7. A separate 7–2 game between Jolly Jackracker and the River Kings showed [Jack's chair toss](evidence/jack-loss.png), the winning lineup and [one final edition](evidence/ndl-news.png) in order. The [season check](../tools/verify-season.mjs) also turned off NDL News, reloaded, simulated a game in another save slot and checked both saves.

## v1.8 Alpha 2 · Player ratings

TypeScript and all 483 automated tests passed. All 273 rating values across the 39 dated roster entries matched the supplied table. The roster tests check all 71 OVRs and verify that switching Stamina between 1, 2 and 3 leaves OVR unchanged.

The [season](../tools/verify-season.mjs) and [touch](../tools/verify-touch.mjs) checks passed on the extracted play ZIP in offline Chrome. These covered season completion and reload, lineup changes, overwrite cancellation, emulated touch, rotation and timing controls. Both offline entry points and the website ZIP passed their launch checks, including desktop and emulated phone layouts. The standalone HTML SHA-256 is `f4502f29aaf4df6c419ec2892b2a17eb75ab917f5a52003274deab7e3c748538`.

## v1.8 Alpha 1 · Season Mode

All 481 automated tests and TypeScript checks passed. The [offline season check](../tools/verify-season.mjs) used the extracted play ZIP to create a save, edit the lineup, simulate a full season with a midseason reload and verify a [completed bracket](evidence/season-bracket.png). It also verified that canceling a replacement preserves the season.

The [phone layout](evidence/season-phone.png) was tested with emulated touch in Chrome. The check started a game on the scheduled home court, reloaded and reopened the correct saved round, then switched to portrait. Separate tests cover home and away results, reviews, instant wins, unavailable storage and all 15 clubs. The standalone HTML SHA-256 is `bfa6b53e949af73a6af361009fd4a5c77fc48f4b31b2a0b9e484c27e2c53d983`.

## v1.7.1 stable

[Team Select](evidence/jackracker-bobblers.png) and [Team Photos](evidence/roster-jackracker.png) show Cooper Armijo as No. 18 for Jolly Jackracker. The standalone HTML matches v1.7.0 byte for byte after substituting the corrected first name and version. Its SHA-256 is `17b167ab2efb140001887efc4445aaff0c278f18c79c1c09615121099965f733`.

TypeScript and all 468 tests passed. Offline Chrome completed both exhibition modes and checked saved lineups, all 15 team photos and all five pages of What’s New. The extracted play ZIP matched the build, and the website ZIP passed desktop and phone checks in both orientations.

## v1.7.0 stable

The version label and [What’s New](evidence/v17-news.png) are the only game source changes since the approved Beta 2 build. The HTML in Play, the player ZIP and the website ZIP has SHA-256 `a2a1e23def1cdbc4d18cdaefa901ea66993f30760bc2fe02a83b053192bc51b9`. The v1.6.0 and v1.7 test archives remain separate.

- TypeScript and all 468 automated tests passed. The full Chrome playthrough completed League and Classic exhibitions, stats and rematches with no external requests or browser errors. The forwarding line stayed visible across the 27 loose-ball frames of the CPU pass.
- The [mobile checks](../tools/verify-touch.mjs) ran on the game extracted from the play ZIP. They covered the [portrait reminder](evidence/v17-portrait-menu.png), rotation, all three control sizes, green timing indicators, disabling the meter, defense, a two-finger header and the continuous Drop to Pop Up hold.
- The browser suite checked all five pages of release notes, all 15 team photos, 15 Crowd Cam venues, nine defense clips, ten celebrations, all eleven practice drills and the on-court controls.

## v1.7 Beta 2

The standalone game, play ZIP, website ZIP and phone preview contain identical game HTML. SHA-256 is `461020b6f6006a3716919bc2fbf7e7de77d1a13102b1b7f7e3d6bf2f2c84808a`. TypeScript and all 468 automated tests passed.

### Phone controls

- [Touch tests](../tools/verify-touch.mjs) cover the [portrait reminder](evidence/mobile-portrait-menu.png), all three [control sizes](evidence/mobile-options-large.png), a reload, rotating the screen, two fingers, a held release and a [timed kick](evidence/mobile-kick.png). The guided drop-kick worked both with and without Shot timing enabled.
- [Timing tests](../tests/touchTiming.test.ts) compare button feedback to the existing meter at each tick, including assisted and manual kicks, Spens and free throws.
- Two 15-second Quick Games in Chrome 159.0.8154.59 with Pixel 5 emulation and real touch events maintained 120 simulation ticks per second at 844 × 390 and 390 × 844. These measurements are from desktop emulation. Physical phone testing is pending.

### Spacing and match presentation

In 45 CPU exhibitions, teammates spent less time crowding each other at every difficulty. Each difficulty used 15 matchups with 30-second quarters and eight-second overtime. Match `i` used seed `1995 + 101 * i`, home team `i` and the next team away. The table shows the share of samples in which defenders were within two feet of each other. Samples were taken every fourth tick in play, excluding active shots and exclusive ball rights.

| Difficulty | Beta 1 | Beta 2 |
| --- | ---: | ---: |
| Easy | 10.66% | 9.98% |
| Normal | 10.60% | 5.17% |
| Hard | 6.59% | 2.48% |

- All 15 court previews, opening shots, replays and venue audio checks passed in Edge. Team Photos showed all 15 rosters in full-body and close-up views. The [appearance checks](../tests/appearance.test.ts) cover all 58 player designs, including four custom builds.
- The [crowd checks](../tests/dynamicCrowds.test.ts) cover close fourth quarters and overtime. Player reactions distinguish misses from unfavorable calls. The interception and shoulder check happened one tick earlier with the new spacing, so their playback markers moved one tick earlier. All nine [hustle clips](../tests/hustleReels.test.ts) passed the same contact checks.
- In the recorded CPU pass, the forwarding line remained visible for all 27 loose-ball frames through reception.

## v1.7 Beta 1

The standalone game, play ZIP and website ZIP contain the same game HTML. Its SHA-256 is `ac9099327d66f61893f158d81313de0ee23c03f9141dddb3da7b9375897c8fbd`. TypeScript and all 455 tests passed.

### Touch and menus

- [Touch checks](../tools/verify-touch.mjs) ran in Chrome and Edge with phone and tablet emulation. They cover [landscape](evidence/mobile-landscape.png), [portrait](evidence/mobile-portrait.png), orientation changes, moving diagonally while charging a shot, a two-finger header in Practice, pause, and the team gallery. No physical phone was used.
- The [attack buttons](evidence/mobile-attack.png) change to [Block, Steal and Switch on defense](evidence/mobile-defense.png). The Mat to Knee drill verifies that [Pop Up](evidence/mobile-pop-up.png) replaces Drop during one uninterrupted hold, including the visible lettering and accessible name. The player completes the catch and no button stays pressed.
- The [website ZIP](../tools/verify-website.mjs) passed launch, game input, pause and direct-link checks in both phone orientations. The controls remained hidden on desktop at widths of 375 and 1280 pixels, including an embed with controller access blocked.
- [What’s New](evidence/v17-beta-news.png) opens on Beta 1. The desktop browser checks cover four pages of notes since v1.6, all 15 team photos and both Dome Cam views.

### Match timing

The [recorded miss](../tests/rules.integration.test.ts) kept the full time through the first mat contact at tick 185. The clock ran during the flight over the edge and the bar hit, then paused on the ground at tick 448. Rolling off and back onto the trampoline also passed. [Rule tests](../tests/rules.test.ts) cover fresh inbounds, whistles, free throws and buzzer shots.

Chrome 159.0.8154.59 completed the offline suite, including League, Classic and both rematches. Edge 159.0.4402.55 checked timed shots and replays at every court. The CPU’s shorter pass kept the forwarding line for 30 loose-ball frames, followed by the receiver’s landing dots.

### CPU balance

Each difficulty used the same 15 League matchups with two-minute quarters in both versions. Match `i` uses seed `1995 + 101 * i`, team `i` at home and the next team away, wrapping to team zero.

| Three-point headers scored | Alpha 5 | Beta 1 |
| --- | ---: | ---: |
| Easy | 54 | 7 |
| Normal | 116 | 11 |
| Hard | 170 | 31 |
| Share of all goals | 340 / 3,689 (9.2%) | 49 / 4,961 (1.0%) |

The count also fell from 100 to 21 over 135 Classic games. In 60 games with the two Easy versions switching sides, the new CPU averaged 10.9 points against 19.8 for the previous CPU and recorded 131 blocks against 384. These are simulated games. [Strategy tests](../tests/cpu.strategy.test.ts) also check the open lane, covered receivers and teammate response.

## v1.7 Alpha 5

The standalone game, play ZIP and website ZIP contain identical game HTML with SHA-256 `e3d59d4dbe2f6488d2132bd6de601eb432e1215b41c8699c630ccd8a9d202749`.

- TypeScript and all 438 tests passed. The [dome tests](../tests/dome.art.test.ts) check the outward slope of the left support, ten grounded feet, 65 connected rails, all three scoring bars and ball visibility across the 15 courts. [The Backyard](evidence/lower-triangles.png) shows the corrected left corner.
- The same 255 plays ran for 88,087 ticks in Alpha 4 and Alpha 5. The game states, events and stats matched. A further 1,786 ball flights produced the same contacts and final states. The new struts are visual only. The original scoring and collision geometry remains in use.
- The [Berry Farm tests](../tests/farm.test.ts) follow each bill through the [drain](evidence/money-down-the-drain.png) and compare previews, gameplay and replay frames. The [title screen](evidence/title.png) uses the new [David Anderegg cover](evidence/david-anderegg.png).
- Chrome 159.0.8154.59 ran the play ZIP offline through both exhibition formats and clean rematches with no external requests or browser errors. Edge 159.0.4402.55 tested the website ZIP offline, including court selection, timed shots, pauses and replay backgrounds at all 15 venues. The embed passed desktop and phone viewport checks.

## v1.7 Alpha 4

The standalone game, play ZIP and website ZIP all contain the same HTML. Its SHA-256 is `ce6ed2f079d77bf2d3a6531088507461d884558c4efab49b4d7381fc068aec4b`.

- TypeScript and all 432 tests passed. [The Huntsman](evidence/the-huntsman.png) was checked on both Eli rosters, including the approach, both palms on the mat, sideways foot contact and recovery. The [save tests](../tests/huntsman.test.ts) reject airborne attempts, near misses, passes, shots and dead balls.
- [Los Vatos](evidence/los-vatos.png) and [FNPHTW](evidence/fnphtw.png) have their own victory poses. The [celebration tests](../tests/afterPlay.test.ts) cover Frank entering as a reserve on either roster, three timed accents, paused and reversed time, and an overturned score.
- [Hair and faces](../tests/hair.test.ts) were checked across all eight viewing angles. The [crowd tests](../tests/dynamicCrowds.test.ts) compare live, scoring and rewound frames on all 15 courts, including the [river fans](evidence/tube-wave.png).
- Chrome 159.0.8154.59 ran the offline suite from the play ZIP, including both match modes and clean rematches. Edge 159.0.4402.55 ran the website ZIP offline through all nine defense clips, ten celebrations, 15 venues, team photos, notes and quarter substitutions. Neither run reported browser errors or external requests. The website passed desktop and phone viewport checks.

## v1.7 Alpha 3

The [Scooter Cutters](evidence/roster-scooters.png) open the gallery. Compare the [eight close-ups](evidence/portrait-scooters.png) with [the Kruckbuckles](evidence/portrait-kruck.png). The standalone game and both playable ZIPs share SHA-256 `1619f7b1abf179d778fefae2be8ca95de622dd2d8b9797e073e9149b3f4b25be`.

- TypeScript and all 417 tests passed. The [appearance tests](../tests/appearance.test.ts) cover all 58 players in 71 roster slots, four previous build overrides, and the new headwear, beards and hairstyles. Casey’s hair falls over his shoulders, so an additional render checks the straps under his hair.
- Chrome 159.0.8154.59 completed the offline suite from the play ZIP. It checked all 15 rosters and close-ups, rotation, earlier updates, Dome Cam, substitutions, replays, League and Classic matches and rematches.
- Edge 159.0.4402.55 tested the game extracted from the website ZIP. The lineup checks included Joey Anderson and Jordan Nelson starting together against Casey Watson, then Bret Gold and Creighton Strong. Both browsers completed their runs without external requests or browser errors. The website also passed desktop and phone viewport checks.

## v1.7 Alpha 2

The [Murray Mice](evidence/roster-mice.png) show the raised neckline and shoulder straps. TypeScript and all 416 tests passed after the jersey change. The new test checks both shoulders on all 71 roster entries facing forward and backward while idle and blocking. All 568 samples passed. The play ZIP, website ZIP and standalone game now share SHA-256 `062d2f8298f138d70d5b068e2463682b2c03afa7600e19228d5bf2e468f74352`.

The full Chrome suite ran offline against the updated play ZIP. Edge checked lineups, rotation, celebrations and quarter substitutions using the website ZIP. Both passed without external requests or browser errors.

### Original Alpha 2 build

The [Bowling Bobblers](evidence/roster-bobblers.png) show Owen Buckwalter and Owen Simmons on the same floor. See [Orion](evidence/roster-mice25.png), [Cooper](evidence/roster-jackracker.png) and [Zachary](evidence/roster-bdt.png) in their teams’ full-body views. The original offline game and both ZIPs contained the same HTML with SHA-256 `d776c2c429506474e2056baca7b4cc467614a092b0cef716456bd1b7a7ed3b76`.

- TypeScript and all 415 tests passed. The [appearance tests](../tests/appearance.test.ts) check the 27 named looks, all four build overrides, returning players, relative size on screen, foot placement, catches and headers.
- Chrome 159.0.8154.59 ran the full offline suite against the extracted play ZIP, including League and Classic matches, replays, substitutions and rematches. Additional lineup checks put both shorter players on the same court and matched Cooper against Zachary.
- Edge 159.0.4402.55 ran the website ZIP’s HTML offline. Both browsers checked nine lineups and close-ups, rotation, keyboard, mouse, simulated controller, earlier notes and Dome Cam. Neither reported external requests or browser errors.
- The website embed passed desktop and phone viewport checks. Both ways to start a source download opened Quick Game and Game Plan offline.

## v1.7 Alpha 1

The 2026 Murray Mice have [front](evidence/mice-photo.png) and [side](evidence/mice-side.png) views in What’s New. The offline game and the copy in the website ZIP share SHA-256 `ffd69eefe4a0ded3a16a9934a80d3a11dea204ec1cc88b5800e612feba2742c0`.

- All 412 tests passed. The [appearance checks](../tests/appearance.test.ts) cover the five named players on both sides, alternate lineups, fallback to the earlier artwork for other teams, propeller timing, the jump marker, unchanged player data and body outlines at eight angles.
- Chrome and Edge checked eight distinct views, a full turn back to the opening frame, mouse and simulated gamepad navigation, Dome Cam and unchanged match preferences. Both exercised the lineup intro, Double Pump, quarter breaks and substitutions. Edge used the HTML extracted from the website ZIP.
- To inspect art, run `node tools/mice-preview.mjs`. The front, full-body and eight-angle views use the game renderer.

## v1.6 testing history

These are automated checks of the offline Windows build, version 1.6.0. The match tests use the game simulation. The end-to-end tests open the production HTML over `file://` with browser networking disabled and drive it with keyboard, pointer and simulated gamepad inputs. No human usability session or physical gamepad test is included.

The full browser suite passed in Chrome 159.0.8154.59 and Edge 159.0.4402.55. Edge ran the game extracted from the website ZIP. Neither run made an external request or produced a browser error. The SHA-256 of the tested standalone HTML was `34f671f01f7853d36ffce12d5378ab07bb6692d82ec94ec236d9a610ef9ad6c1`.

## Stable v1.6.0

- [What’s New](evidence/whats-new.png) covers changes since v1.5 in 15 pages. The [browser suite](../tools/smoke.mjs) visits every page, checks wraparound in both directions, changes venues, toggles [full court](evidence/full-court.png) and returns to the same page. It also reopens the notes with a mouse and simulated controller and checks that saved preferences remain unchanged.
- [Layout tests](../tests/updates.test.ts) check each heading and story against the 640 × 480 menu, compare the title version with the package version and check the [short update log](Update%20log.txt) against the 2,000-character limit with Windows line endings. Both ZIPs contain the same log.
- The release keeps the gameplay from Beta 2. The simulations below are labeled by the build on which they ran.

## Beta 2 checks

- [The Backyard](evidence/tour-bdt.png) and [The Old Yard](evidence/tour-cutters.png) each have one straight side and one far turn. [The Mouse House](evidence/tour-mice.png) has a taller wall and a mulched bed on the right. [Lawn](../tests/lawns.test.ts) and [collision checks](../tests/walls.test.ts) compare the visible fence with the rebound surface, test the full grass footprint and verify that the back door stays clear.
- [Ben Rule](evidence/ben-rule.png) starts eligible games with Martinsen in possession. A separate simulation of all 56 ordered pairings involving either Mice roster used ten-second quarters and overtimes. Martinsen started all 224 regulation quarters. Only the 11 overtime periods started with a shot for possession. Every score and box score matched the event log.
- [Break controls](evidence/quarter-menu.png) wait for human decisions before Q2, Q3, Q4 and overtime. The [bench](evidence/quarter-bench.png) lets both local teams make changes. [Tests](../tests/quarter.subs.test.ts) check that the clock and timeouts stay unchanged, including with no timeouts left, and that swaps leave saved starters alone. The browser test covers keyboard, pointer and simulated pad actions with Broadcast on and off.
- [Forwarding tests](../tests/forwarding.art.test.ts) compare the actual court pixels with a second render that omits only the guide. They cover an airborne catch before the first foot plants, bobbling, a manual switch, a CPU pass, both spring edges and Training off. A [solo game](evidence/forward-pass.png) at The Summit reproduced the old loss of the blue line at tick 291. The offline game now shows 265 cyan pixels on the trampoline both before and after the pass. The line stays visible through all 39 measured loose-ball ticks. Changing possession clears the prior team's waiting and established lines.
- All 2,250 CPU matchups finished across 15 courts, with 1,125 Classic games and 1,125 League games using eight-second quarters and six-second overtimes. Checks covered 17,579,168 steps, 7,932 blocks and 1,172 wall bounces. Every score and box score reconciled. All 225 mixed-input games finished in 3,236,389 steps without hitting the per-game cap.

## Beta 1 checks

- Compared all 15 dome close-ups against the Alpha 6 renders at the same tick. [Dome Cam](evidence/beta-news.png) and [full court](evidence/beta-full.png) show the same ground under the entire frame. Keyboard, pointer and simulated gamepad checks verify both views, wraparound and returning without changing the court selection.
- [Lawn checks](../tests/lawns.test.ts) compare the turf pixel by pixel in five venues. [Scenery checks](../tests/courts.test.ts) sample 60 moments per court, including crowd reactions. [Wall checks](../tests/walls.test.ts) project the top and bottom of each collision panel and verify that the dome stays clear.
- [Contact checks](../tests/contacts.art.test.ts) cover crossing arms, headers, drop kicks and interceptions. [CPU checks](../tests/cpu.strategy.test.ts) cover loose passes, banked balls and looking for a tying two late in a game.
- [Matchups](../tools/matchups.mjs) ran 10 games for each of 225 ordered team pairings, including mirror matches. The 2,250 games split evenly between Classic and League, with 150 at every court. League used eight-second quarters and six-second overtimes. All games finished and scores and statistics reconciled with the official events. Across 17,681,635 simulation steps there were 7,969 blocks and 1,151 wall bounces.
- The mixed-input simulation finished 225 games in 2,839,443 steps with no game reaching the cap of 500,000 steps. Chrome and Edge both completed a full League game at The Mouse House in 83,008 steps (65–59) and a Classic game in 2,195 (8–2).

## Alpha 6 checks

- [Crowd Cam](evidence/booth-crowd.png) uses preview rosters and a short event log. [Tests](../tests/atmosphere.test.ts) cover five plays on each of the 15 courts. They compare the visible camera region with a score, with no score and with a visiting score at the same tick, then check that looping reproduces the same pixels.
- An actual forwarding challenge reverses the audience response and stops the venue reaction. Checks cover disallowed points, upheld calls, disputed penalties, defensive stats, scored shots at the horn, late pressure in League and Classic, and resets at the inbound.
- [Spectator checks](../tests/stands.test.ts) cover both Mice years and scan the onlookers against the dome, trampoline and lower prompts. [Court checks](../tests/courts.test.ts) crop the moving scenery separately. The [river, Summit, Sewer and Christmas tests](../tests/riverSummit.test.ts) exercise each special reaction.
- [Audio checks](../tests/atmosphere.audio.test.ts) cover all 15 home melodies, clapping, chants, gasps, volume controls, mute, repeated snapshots and interrupted scores. The [preview](evidence/crowd-finish.png) compresses the last seconds into one short loop. Live matches keep their usual clock. The [browser audio checks](../tools/verify-courts.mjs) count Web Audio sources to check the home and visitor mix, the combined crowd and river loops, pause, mute and the handoff back to menu music.
- The browser checks cycle through all 15 venues and five plays with keyboard, pointer and simulated pad controls. The pause check compares the held image byte for byte and verifies that the game tick, score and saved preferences stay unchanged.

## Alpha 5 checks

- All 15 court openings and the starter screens use the chosen venue. A separate local Chrome rendering check exercised 225 home and away combinations, including matching teams, custom names, new starters and both Mice seasons.
- The [pregame](evidence/broadcast-lineup.png) holds the game at tick zero. Automated browser checks cover the full five seconds, losing focus during the intro and skipping via keyboard, mouse and simulated controller. The first shot still works directly with default and remapped buttons. The [Broadcast switch](evidence/broadcast-setting.png) persists independently of automatic highlights.
- [Callout tests](../tests/calls.test.ts) follow scoring, block and steal events, including reviews, and check that a wipe ends before the key play. The live Quick Game test scores a three with Ben Martinsen and checks the [first points](evidence/broadcast-first.png) caption.
- The [break tests](../tests/breaks.test.ts) cover corrected scores, overtime, substitutes and the final award. A local CPU game reached double overtime with five-second quarters and five-second extra periods. The period totals reconciled with the referee. The shorter browser test skips each break. The full run lets all three reports end on their own.
- Four original stereo music cues use the Music slider. Tests cover early stops, mute, zero volume, distinct samples and a single play on the victory screen. All audio is generated locally.

## Alpha 4.4 checks

- [Defense & Hustle](evidence/booth.png) has eight quarter-speed clips. The [recordings](../src/game/hustleReels.ts) use four CPU matchups, a practice save and a two-player [pump fake](evidence/pump-fake.png). The tests seek both ways through every recorded frame, including contacts between regular frame intervals, then compare the original pixels after replay.
- The [swat](evidence/one-hand-swat.png), [interception](evidence/interception.png) and [low scoop](evidence/low-scoop.png) each bring one hand to the ball. The square block uses both. Tests cover preparation, missed reaches, fingertip touches and the transition from a difficult catch to a normal hold.
- Tests cover the [loose-ball slide](evidence/loose-ball-slide.png), [edge save](evidence/edge-save.png), shoulder checks, stolen bounces and uneven landings. The body can keep recovering after the ball changes hands. The replay needs no future frames.
- A local comparison against Alpha 4.3 checked the complete game state after every step and after recording and rendering. A 2,040-step CPU opening on The Bowling Alley and ten individual drills matched throughout, with 3,129 steps and 251 contacts in all. Both League and Classic repeated the earlier scores and simulation digests.
- In two full CPU games (seed 1995 with the default teams and seed 2017 with Jolly Jackracker and Bowling Bobblers on The Bowling Alley), a projected palm or fingertip was within eight native pixels of the drawn ball center on 186 blocks and 827 hand catches. The measurement uses the animation at the contact frame.

## Alpha 4.3 checks

- The Replay Booth shows all eight moves. Browser checks cycle through them with keyboard, mouse and simulated gamepad inputs. Pausing holds the same pixels. The [Double Pump](evidence/double-pump.png) has two knee lifts in one jump. Geometry tests check that the shoes stay under the knees, both palms meet in the middle, and both Mice rosters use Ben's signature with the optional inbound rule off.
- Tests follow [Mouse Ears](evidence/mouse-ears.png) through each bounce, the [Boulder Roll](evidence/boulder-roll.png) through the squat, lift and low release, and a [high five](evidence/high-five.png) through palm contact. A scan of 210 victory frames for each of the 15 default rosters found no clipping or overlap between athletes.
- In a [Quick Game](evidence/celebration-match.png), Ben's header scores three. The [manual replay](evidence/celebration-replay.png) includes the celebration. A separate test compares the pixels at the same tick in live play and replay, checks the referee's decision frame is unchanged and suppresses the dance after an overturned score.
- The movement tests cover six name-based styles and reactions to blocks, missed shots, fatigue and referee decisions. The bench tests cover substitutions, close games, threes, overturned calls, wins and sight lines on every court.
- The League and Classic simulations with seed 1995 reproduced the same state digests as Alpha 4.2. No celebration changes an input window, possession, score or restart time.

## Alpha 4.2 checks

[Compare a hand shot in Alpha 4.1.1 and 4.2](evidence/shot-motion.png). The two rows show the same four simulation ticks, from the gather through recovery. Other players are hidden for clarity.

- Six matching input sequences produced the same shooter positions, ball states and contacts on every tick in both versions. The hand shot and tip each scored one, the drop-kick and ground Spens each scored two, and the direct kick and header each scored three.
- Tests check how the shooting elbow tucks during a charge, how the follow-through changes with the meter and how a mat drop differs from a toss. A timed kick swings through the ball. A missed tap keeps the heel back. Ground Spens follows the actual scoop between the ankles.
- A recorded pass branches into a catch, a tip or a header. The tests check each approach, including a bump just before the header, and compare replay pixels after seeking away and resetting the live recorder. A separate check covers a rear redirect after the expected arrival time.
- The Alpha 4.2 League and Classic simulations on The Original with seed 1995 reproduced the Alpha 4.1.1 scores, tick counts and full state digests.

## Alpha 4.1.1 checks

- A player passes, gets a low return pass and kicks it without handling the return. The shot, box score and replay all show three, and the teammate receives an assist. The guided rally checks a [timed kick](evidence/kick-three.png) for three and a drop-kick for two.
- A shot aimed at the same coordinates [rebounds off the fence](evidence/wall-rebound.png) in The Backyard and flies freely on the open riverbank. Tests cover both sides of each panel, the top, open ends, rolling balls, high clearances, the score value, replay data and a playable return to the mat. The F3 overlay shows the measured edges in world space.
- Full League games with seed 1995 finished on all 15 courts. The referee journal reproduced every final score. The runs included 95 wall contacts. With the new rebounds, these scores can differ between venues. In both browsers, the Mice home game ended 55–74 after 83,099 ticks.
- Chrome and Edge checked a remapped H with Training cues off, H alongside L with cues on and holding H in practice. None changed the saved option. Separate render tests check that alerts leave action prompts visible and that the forwarding line follows the preference in manual replay.

## Movement tests

[Compare the same jump in Alpha 3 and 4.1](evidence/movement.png). Both renderers received the same player position, velocity, pose and tick. The comparison uses a single player to keep the footwork visible.

- Running and backpedaling tests track the planted shoe in court pixels. A half turn during compression checks that the knees and shoes stay apart at takeoff. A separate test checks that the projected ankles stay over the two physical contact points as the shoulders turn.
- The tests follow ordinary, pumped and stolen bounces through takeoff, tuck, landing and recovery. The hands stay around the held ball throughout a jump. The mat tests check the fixed rim, recoil at the launch spot and absence of a ripple from a yard jump.
- Turns advance at 120 Hz, including between saved frames. A replay test seeks away and back to the middle of a reversal, then compares the rendered pixels. Holding the ball, attempting a block and starting a new play take precedence over the turn.
- Before wall collisions were introduced, the Alpha 4.1 League and Classic simulations with seed 1995 matched Alpha 3 on every reported field except the time needed to run the tests. Their respective state digests were `0a10206a8aaf7614` and `31c26314fd6f2c1f`.

## Court tests

[Select a court](evidence/preview-mice.png) to see all 16 team venues. Both Murray Mice rosters play in the same yard. Older preferences for the retired neutral venue now select Home Court.

| Alpha 3 court | What changes on a goal |
| --- | --- |
| [The Summit](evidence/tour-titans.png) | Above the cliffs, the campfire by Freddie J’s flares and throws sparks. |
| [The Graveyard](evidence/tour-graveyard.png) | The bats scatter and the lanterns light up. |
| [The Bowling Alley](evidence/tour-alley.png) | Three racks of pins fall. |
| [The Shark Tank](evidence/tour-sharks.png) | Bubble jets rise past the sharks. |
| [The Berry Farm](evidence/tour-farm.png) | The tractor’s headlight flashes and a taller puff rises from its exhaust. |
| [The Junkyard](evidence/tour-junkyard.png) | The magnetic crane lifts the car. |

The six new courts leave open ground around the goal. Each animation is sampled at 60 different ticks, alternating between idle, partial and full celebrations. The tests compare the region from x = 380 through 639 and y = 0 through 188 against the same scene before animating. This checks for moving objects crossing the goal. The [opening view at The Summit](evidence/opening-titans.png) shows the two flight paths, cabin sign, loose shoe and sideline spectator. Additional tests check bird movement and clearance, the height of the can during a sip, and the spectator’s pose after a rewind.

Alpha 2 added [King’s Landing](evidence/tour-river.png), [El Patio](evidence/tour-vatos.png), [the Lumber Mill](evidence/tour-mill.png) and [Christmas Court](evidence/tour-christmas.png). The rendering tests isolate reactions in the inner tubes, the chain-link fence, the mill chains and the holiday lights. They also check the alligators in the Sewer. At Alpha 2 the lights and alligators reacted only to three-pointers. Alpha 6 extends both reactions to all goals.

The first team venues were [the Mouse House](evidence/tour-mice.png), [the Backyard](evidence/tour-bdt.png), [the Old Yard](evidence/tour-cutters.png) and [the Sewer](evidence/tour-sewer.png). The Mouse House has a connected balcony roof and an open lawn leading to the back door. Only the right edge has a garden wall. Both Murray Mice teams share this setting.

The browser tests compare actual court pixels at the opening and on the first recorded frame. They check preview changes, the full-size tour, saved choices, cancel, a local match, a random CPU exhibition and a rematch. An older settings file with the brick wall enabled retains the selected court and quarter length on save, and drops the obsolete wall setting. Each court now uses its own visible boundaries. The same header rally produces identical events, player statistics, ball motion and game random state on every court.

The browser suite also tracks active Web Audio loops through all ten venues with ambient audio, the menu, live play, mute, pause and loss of focus. Separate audio tests measure the generated sounds and check that court volume works independently of music and effects.

## Website package

The [website ZIP](../Website/Dooramp95-website.zip) contains the same game as the Play folder. The website check compares the six archived files with their sources, then loads the actual embed and game on a simulated site with networking disabled. At 1280 and 375 pixels wide, it checks the 4:3 fit, canvas scaling, Quick Game, live match progress, Shift + Tab to leave the game, automatic pause and the new-tab link. The narrower test also blocks gamepad access and verifies keyboard play. These are desktop browser tests at two widths. Matches still require a keyboard or supported gamepad.

## Try the evidence

| Play | What to look for |
| --- | --- |
| [Rising](evidence/arc-rising.png) → [green](evidence/arc-green.png) | Holding Shoot as the player rises takes the cursor from low lift to maximum lift. Timing is preserved when assistance buffers a tap. |
| [Late one-pointer](evidence/one-point-arc.png) | The cursor holds on the chosen arc. A separate test puts a blocker at 3.2 ft along the court. Jumping at tick 29 blocks a green release. Waiting until tick 55 lets the same shot score. |
| [Mouse controls](evidence/mouse-controls.png) | Right click moves to Shoot while L stays bound. A reload, a shot, a P2 reassignment and Delete to clear all passed. |
| [Cutters and Kruckbuckles](evidence/cutters-kruckbuckles.png), [Grasshoppers and Berry Pickers](evidence/grasshoppers-berries.png), [Sharks and Vatos](evidence/sharks-vatos.png) | All six undated teams show club codes, individual badges and numeric OVR. |
| [Starters](evidence/cutters-starters.png), [bench](evidence/cutters-bench.png) and [stats](evidence/cutters-stats.png) | Jordan Nelson starts from the eighth roster spot. The six reserves can all enter a match. |
| [Opening view](evidence/opening.png) | The dome sits 10 pixels higher. The opening instructions and status panel leave the frame and towels visible. |
| [Header contact](evidence/quick-header.png) → [three points](evidence/quick-goal.png) | The receiver meets the pass with his head and the whole opening flashes. |
| [Automatic highlight](evidence/highlight.png) | Half-speed replay of Ben Martinsen’s header with the assist credited to Adam Swartzfager. |
| [Landing marker](evidence/kick-timing.png) | The amber mark is under the ball while the mint ring projects where the low pass would land untouched. |
| [Bar rebound](evidence/quick-bar.png) | The aim alone changes. Sparks appear on the left bar, the ball comes back and the score stays level. |
| [Close call](evidence/challenge.png) → [overturn](evidence/overturn.png) | Adam Swartzfager was 0.16 in ahead of his line. Review removes the point and awards the Titans the inbound. |
| [Guided rally](evidence/guided.png) and [miss feedback](evidence/retry.png) | Decisions wait for a button in the eleventh drill. The shorter drills explain the missed step. |
| [Team Select](evidence/teams.png) and [two players](evidence/local.png) | Player ratings and controls for each local seat. |
| [Fredholers and Mice](evidence/fredholers.png) and [River Kings vs. BDT's](evidence/river-bdt.png) | The original five 2026 rosters and all 21 entries appear across these screens and Team Select. |
| [2025 Mice and Reapers](evidence/mice-reapers.png) and [Jackracker and Bobblers](evidence/jackracker-bobblers.png) | The four 2025 rosters add 18 spots. Each card shows the season, colors, emblem and OVR. |
| [Mice vs. Mice](evidence/mice-years.png) → [opening shot](evidence/mice-game.png) → [away box score](evidence/mice25-box.png) | The 2025 and 2026 rosters can meet on court. The 2025 roster keeps Ben’s 60 OVR while the 2026 roster has him at 80. |
| [Bowling Bobblers lineup](evidence/bobblers-lineup.png) | Max Goodman swaps into the second starting spot. Each player has seven attributes and one overall rating. |
| [Saved starters](evidence/lineup.png) and [visitors’ box score](evidence/away-lineup.png) | Frank Patrone moves into the second starting spot and keeps his jersey after reload. |
| [Game Plan](evidence/game-plan.png) | Select any of five plans. Alley Oop sends the first passer up front for the return. |
| [Meter](evidence/shot-meter.png) → [release](evidence/release.png) | The moving marker becomes an on-time grade when the shot leaves Adam’s hand. |
| [Options](evidence/options.png) → [clear view](evidence/clean-court.png) | Hide shot timing and player names independently of the training prompts. |
| [Individual assists](evidence/assistance.png) | Shooting is off while Bobbling and the other four assists stay on. |
| [Low pass](evidence/kick-timing.png) → [kick](evidence/kick-three.png) | The foot meets the low pass without a hand catch. |
| [Ground catch](evidence/leg-catch.png) → [Spens](evidence/spens.png) | The ball remains half-live through the pickup and leg shot. |
| [Self Header](evidence/practice-header.png) | Tap I with a live ball to head your own toss for two. |
| [Bench](evidence/bench.png) | Both Mice rosters and the Bowling Bobblers have three reserves. The Scooter Cutters have six reserves. |
| [League final](evidence/league-final.png) and [box score](evidence/league-stats.png) | 65–59 at The Mouse House after four two-minute quarters. |
| [Classic final](evidence/classic-final.png) and [box score](evidence/classic-stats.png) | 8–2, first to seven with a two-point lead. |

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

In this run the toss occurs at tick 74, the mat release at 148, the pop at 255, the catch at 272 and the header at 328. The centered ball clears at 390. The left-aimed shot hits a bar at 388. Changing the entry timing can give a defender time to intercept it.

## Shot balance

The same 15 seeded League matchups ran on v1.5.5 and v1.5.6 with two-minute quarters and default difficulty. Each club played once at home and once away. Run the v1.5.6 copy of `tools/arc-balance.mjs` from either project root. Every game finished and the score and player statistics matched the event log.

| Live shots across both teams | v1.5.5 | v1.5.6 |
| --- | ---: | ---: |
| Three-point headers made / attempted | 153 / 561 | 107 / 477 |
| Hand shots made / attempted | 815 / 1,286 | 830 / 1,429 |
| Hand shots touched by a block | 410 (31.9%) | 495 (34.6%) |

CPU teams made 30% fewer three-point headers in this sample. A block touch can still lead to a score. These are simulated exhibitions, and results will vary with timing and opponents.

The following historical results come from the v1.3.0 and v1.4.0 simulations. Each version played the same 20 full League exhibitions, one per ordered pairing, with default starters and Normal difficulty. The starting seed is 1400 plus five times the home club index plus the visiting club index. Each game reached the final whistle and reconciled its box score against the event log. These are CPU results. Human timing and assist settings can change the balance.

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

Use Node.js 22.18 or later. Install the locked development dependencies with `npm ci` before building. Tests run with the native Node test runner. The offline browser checks use an installed Chrome or Edge through Playwright Core. Packaging and checking the website ZIP use Windows `tar.exe` or the `zip` and `unzip` commands on other platforms.

```sh
npm run check
npm test
npm run website
npm run test:website
npm run test:courts
npm run smoke -- --full --evidence
npm run smoke -- --browser=msedge --full
npm run benchmark -- --seconds=30
npm run capture
node tools/verify-download.mjs
node tools/arc-balance.mjs
node tools/shot-balance.mjs
node tools/cpu-sim.mjs --mode=league --seed=1995 --verify
node tools/cpu-sim.mjs --mode=classic --seed=1995 --verify
node tools/cpu-sim.mjs --mode=league --seed=2026 --quarter=15 --overtime=10 --runs=72 --rotate --verify --benny
node tools/matchups.mjs 10 6
node tools/qa-simulation.mjs 7000 225 500000
```

- The suite includes 409 tests for court geometry, fixed-step physics, referee decisions, keyboard actions, CPU play, drill outcomes, audio and art. The same recorded possession resolves identically with simulated 30, 60 and 144 Hz render schedules.
- Roster checks compare all 71 entries and rating ranges for 58 distinct players, all possible starting pairs on either side, last-reserve substitutions in all 225 matchups and the regulation-only Ben Martinsen rule. The ten individual drills run in 13,500 combinations of team selections, timing buffers and assistance settings, plus 710 runs with each roster entry leading every drill.
- The CPU tests compare both takeoff feet to the original forwarding line, check legal aerial drift and test a queued redirect converted into a catch. In six v1.5.5 exhibitions with 30-second quarters involving all six new clubs, 104 non-exempt shots had a recorded line and launch. None crossed the line at takeoff. The tests also check that the scores and statistics reconcile with the referee logs.
- The browser checks verify automatic replay, keyboard and pad skips, the frozen match clock, focus loss during playback, automatic return and disabling highlights. They cover custom assists via mouse, keyboard and simulated pad, settings saved across reload, game plans from the lineup and pause menu, F4, plan persistence, the release meter and independent name and timing preferences. They also include starter selection with a mouse and simulated pad, automatic lineup recall, Ben Martinsen as both a home and visiting inbounder, the original two-on-two rally, all eleven drills and six guided outcomes, team renaming, rebinding, settings reload, a failed drill, two simulated pads, one pad plus keyboard, disconnect pause, focus loss, replay scrubbing, zoom, challenges, substitutions, free throw selection and clean rematches. The suite uses an accelerated rendering clock. The separate performance run uses the browser’s real clock.
- On the v1.6 Beta 1 build, a 30.01-second real-time exhibition in headless Chrome 159.0.8154.59 at 1280 × 960 recorded 4,932 animation frames and 3,601 simulation steps. That is 164.37 frames per second and 120.01 steps per second. The 95th-percentile frame interval was 6.2 ms, with two intervals over 25 ms. Automatic highlights were off because they intentionally freeze the live clock. These measurements apply to this machine and browser.
- On The Original, the seeded League exhibition finished 68–83 in 93,764 steps (digest `086c9578ca3d0dbd`). Classic finished 8–2 in 2,195 (digest `31c26314fd6f2c1f`). The repeated runs matched their complete state digests and event-derived box scores. The earlier nine-team test of all 72 ordered pairings of different rosters produced identical repeat digests with 15-second quarters and Ben Rule enabled. Seven needed a single overtime and another needed two.
- The v1.4.0 randomized one- and two-seat test finished 1,000 games across all 16 plan pairings and 64 assist combinations over 12,876,219 steps with 2,628 substitutions and no reported mismatches in ownership, clocks, scoring or stat reconciliation. Its shortened clocks and random decisions sometimes caused many scoreless overtimes. The longest test took 104,660 steps. The per-game cap was 500,000.
- `node tools/verify-download.mjs` checks that the tracked game matches the production HTML byte for byte. It starts the game in an offline Chrome profile from both `index.html` and `Play/Dooramp 95.html`, enters Quick Game and opens Game Plan. Supply the path of an extracted GitHub download as the first argument to verify that copy.
- The original title illustration is embedded. The game has no network dependency and the supplied DOS files remain outside both the build and Git history. The local reference archive yielded 1,701 files. Static menu and court images served as visual references. No DOS executable was launched.
- `npm run capture` records the game canvas and its synthesized sound. The sample clip runs about 27 seconds at 640 × 480. It shows both finishes followed by the interactive review. It uses neither the system desktop nor the microphone.

## Assumptions and limits

The [NDL interpretation notes](rules.md) distinguish the rulebook from game-specific timings, geometry and referee judgments. [Court and flight](physics.md) details the physical approximations. The body model uses moving regions and independent foot coordinates. Some exceptional rulings, including spectator interference, an official miscall or a forced screen, are covered through referee fixtures. There is no general-purpose human official or spectator collision simulator.

All 15 courts share the same trampoline and dome geometry. Marked walls and fences can rebound the ball. Scenery and spectator animations leave those collision surfaces unchanged. Matches are local. Settings stay in browser storage when available, and the replay buffer lasts for the current session. Different browsers or a different local file path can have separate settings. The game targets desktop keyboards and standard gamepads.
