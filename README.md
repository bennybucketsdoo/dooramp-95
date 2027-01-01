# Dooramp ’95

## [v2.1 Alpha 1 · Winterdome and Franchise updates](https://github.com/bennybucketsdoo/dooramp-95/releases/tag/v2.1.0-alpha.1)

**[Download Alpha 1](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v2.1.0-alpha.1/Dooramp95-play.zip)** · [Website package](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v2.1.0-alpha.1/Dooramp95-website.zip) · [Update log](docs/Update%20log.txt) · [How to play](docs/How%20to%20play.txt)

Use v2.1 Alpha 1 on every device in the room, including any optional relay.

Open [Dooramp 95.html](Play/Dooramp%2095.html) to play this build. Click anywhere during the intro to skip it. On an inbound, use **A/D** to walk around the trampoline on the ground. **W** steps on, **E** brings the ball in for a knee pop and **right-click** passes in. The CPU can enter from different sides too.

To advance your forwarding line, move closer to the dome with a live ball. Tap **E** to drop it, stay close and tap **E** again to pop it up. The catch sets your new line. On a gamepad use **RB**. On touch, **Drop** changes to **Pop Up**.

**Win the Grand Finals with your Franchise club to unlock Winterdome for Quick Game and Online hosting.** You can play or simulate the best-of-five series. Titles your club already won count, including past seasons in existing saves. The stadium stays unlocked across all slots on this local profile.

Once you win, open **Quick Game**, press **C** at Team Select and choose **Winterdome**. Play Solo under League rules to see the cheerleaders and drumline take the stage at halftime. Watch the stadium scoreboard update as you score.

**Franchise** now has 15 regular-season games, one against each opponent. Open **Settings** on the hub to change CPU difficulty, quarter length or overtime length for that save.

## [v2.0.0 · Online multiplayer, new controls and guided practice](https://github.com/bennybucketsdoo/dooramp-95/releases/tag/v2.0.0)

**[Download stable v2.0.0](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v2.0.0/Dooramp95-play.zip)** · [Website package](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v2.0.0/Dooramp95-website.zip) · [Stable update log](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v2.0.0/Update-log.txt) · [How to play](https://github.com/bennybucketsdoo/dooramp-95/blob/v2.0.0/docs/How%20to%20play.txt) · [Release notes and optional servers](https://github.com/bennybucketsdoo/dooramp-95/releases/tag/v2.0.0)

Extract the play ZIP and open **Dooramp 95.html** in Chrome or Edge. You can also open the [standalone game](Play/Dooramp%2095.html) from this checkout.

![New Year’s title screen](docs/evidence/title.png)

Press **R** on the title screen, press **Y** on a gamepad or tap [What’s New](docs/evidence/v21-news.png) to see the alpha changes followed by the v2.0 pages. Each page has three illustrated sections. Use the arrow keys to turn pages, or press **Enter**, press **A** or tap **Next** to advance. Choose **Back** to return to the title.

Open **Practice** for 14 guided lessons with live demos, saved progress and optional help that pauses your shot meter in green. Try the new self-header motion, steal the ball up close and watch 12 new team celebrations in **Replay Booth**.

### Play with friends

Use the same game version on every device and on any optional relay. In the [Online menu](docs/evidence/online-home.png), pick Versus to face a friend, Co-op to take on the CPU together, or 2 vs 2 for four players.

Choose **Online → Host Game** on the website or in the download. In the lobby, use **Invite → Copy Code** to share the six-character code. Friends choose **Online → Join Room** and enter it. If **Copy Link** is available, friends can open the link or paste it into **Join Room**. Keep the game tab open and active.

![Private room with four players ready](docs/evidence/rooms-ready.png)

- **Winterdome** is available for a new online match if the host has won a Franchise championship. That lets the host choose the stadium directly or get it through **Random**. Guests can join without a title.
- **Match Settings** lets the host set League quarters and overtime independently. OT defaults to one minute. Everyone readies up again after shared changes.
- **My Settings** is available in the room and from the match menu with **Esc**. Change controls, audio, timing cues and display options on your own device. Play continues while you browse. With **Player names** on, only connected players get on-court name tags and energy bars. A player’s tag returns when they rejoin.
- **Ping** bars in the room and on court show each player's round-trip time to the host or relay. Lower milliseconds mean less network delay. The host runs the simulation at 120 Hz and sends up to 30 updates a second.
- **Host changes** pause play during the countdown or match. Keep your tab open while another connected player takes over and the countdown restarts. In direct rooms, recovery depends on a remaining browser reclaiming the same code through PeerJS. A relay can transfer the match while its service stays online.

The CPU covers a disconnected player. A guest can use **Online → Rejoin Game** in the same tab if browser session storage is available. Choosing **Leave Match** gives up the spot. Captains can change their game plan with **F4**, call a 30-second timeout with **T** before an inbound, or make substitutions during timeouts and 15-second quarter breaks. A unanimous rematch vote in a full room starts another game.

[Game plans](docs/evidence/rooms-plans.png) · [Bench](docs/evidence/rooms-bench.png) · [How to play](docs/How%20to%20play.txt)

The game connects you automatically. [PeerJS Cloud](https://peerjs.com/server/cloud) helps browsers find each other for free, then WebRTC carries gameplay directly between them. Share invites only with trusted friends because players may see your IP address. If a network blocks direct play, open the game from an optional [Wi-Fi server](docs/Room%20server.txt) or [hosted relay](docs/Hosting.md) and share the full invite link. See the [multiplayer notes](docs/online-multiplayer-plan.md) for details.

**Development** · With Node.js 22.18 or later and dependencies installed, run `npm run website`, `npm run rooms:package` and `npm run rooms:host` in order. Run `npm run test:internet` for WebRTC with local discovery or `npm run test:internet:live` for a private test using PeerJS Cloud. Use `npm run rooms` for a local relay test or `npm run rooms:lan` on a trusted network. Use `npm run test:rooms` for all three relay formats and `npm run test:coaching` for a full two-browser Co-op match.

### Pick a game

Choose **Quick Game → Solo** to play against the CPU or **CPU vs CPU** to watch a match. On the Players row, press **Left** for Solo or **Right** for CPU vs CPU. Press **Enter** to toggle. For multiplayer, choose **Online**. Each person plays on a separate device.

| Online format | Players | Teams |
| --- | --- | --- |
| Versus | 2 | Each player has a CPU teammate |
| Co-op | 2 | Both players face a CPU team |
| 2 vs 2 | 4 | Two players per side |

With a human teammate, you control one position and take over its substitute. If you disconnect, the CPU covers your spot until you rejoin.

Move with **WASD**, tap **E** for a knee pop before the ball is live or a drop afterward and **right-click** to pass, steal or block. Hold **Q** to shoot two, or hold **left-click** for one or a ground kick for three. Release in green. With a CPU teammate, control follows the catch automatically. See [Controls](#controls) for gamepad buttons.

Run `npm run build` and `npm run test:multiplayer` to check the online menu and Quick Game player choices in Chrome.

The release history below describes earlier versions and their original controls. See [Practice the finishes](#practice-the-finishes) for the current shot controls.

## [v1.9.0 · Franchise Mode](https://github.com/bennybucketsdoo/dooramp-95/releases/tag/v1.9.0)

**[Download the game](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v1.9.0/Dooramp95-play.zip)** · [Website package](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v1.9.0/Dooramp95-website.zip) · [Update log](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v1.9.0/Update-log.txt) · [How to play](docs/How%20to%20play.txt)

Extract **Dooramp95-play.zip** and open **Dooramp 95.html** in Chrome or Edge. To keep existing saves, use the same browser profile and file location.

Start with your captain, draft a team and take it through as many seasons as you like. Trade players and picks, manage injuries and plan for retirement. Replay Booth keeps your last three completed games.

![David lifts the Winterdome trophy](https://github.com/bennybucketsdoo/dooramp-95/blob/v1.9.0/docs/evidence/title.png)

David holds the Winterdome trophy on the [new title screen](https://github.com/bennybucketsdoo/dooramp-95/blob/v1.9.0/docs/evidence/title.png). Press **R**, press **Y** on a gamepad or tap [What’s New](docs/evidence/v19-news.png) to browse the 20 pages of v1.9 changes. Use **↑ ↓** to turn pages and **← →** to switch courts in Dome Cam.

## Injuries, trades and coaching

Follow injuries and recovery on **Teams**, review incoming offers from rival clubs and read the week's results in **NDL News**. The [Franchise guide](#franchise-mode) covers the current schedule, playoff format and settings.

See [injury rates by player role and severity](docs/injury-rates.md) from 31,250 simulated seasons.

The CPU now rotates players and switches game plans. Turn on **Manual switching** in Options to stay with your player between possessions. Press **U** to switch without passing.

Press **F4** and select [Alley Oop](docs/evidence/game-plan.png). Pop the ball up, pass wide with **K**, then let go of movement to cut toward the dome. Press **K** to pass back. Catch the return and use **L** for one point or **I** for a two-point self-header.

Drop kicks are gone. Tap **I** with a live ball for a self header or use **Shift + I** for Spens. The [Self Header drill](docs/evidence/practice-header.png) replaces the old practice drill. Timed kicks off a teammate’s low pass still earn three.

Each of the 16 clubs has a home court. Winterdome is a separate neutral venue. A saved selection of The Original now defaults to Home Court. Watch the two new cheering sections in **Replay Booth → Crowd Cam** or during a game.

| Midville Elementary | Pine Hollow |
| --- | --- |
| ![Students raise a GO! sign and wave pom-poms](docs/evidence/crowd-school.png) | ![Bobcats fans hold up foam paws and a scarf](docs/evidence/crowd-hills.png) |

## Trades and draft classes

Open [the game](Play/Dooramp%2095.html) and choose **Franchise Mode**. Select **Trade** or press **T** during the draft, cuts, regular season or after the Finals. Offer up to two players or future picks per side. Captains stay with their teams. The CPU considers player value and team needs and may send a [counteroffer](docs/evidence/trade-counter.png).

![Two rosters and their picks for the next two years](docs/evidence/franchise-trades.png)

Use **Q / E** to change teams, **← / →** to switch sides and **Enter** to toggle each item. Press **R** to review and confirm. On a controller, use the bumpers, D-pad, A and Y. On touchscreens, tap rows and **Review Trade**. Picks show the year, round, original team and estimated value. The original club’s record sets the position and the new owner gets the pick.

Use **Q / E** or the arrows on the **Teams** tab to browse in either direction. Score with Tyler Herd for [Double Point](docs/evidence/double-point.png) or Daniel McCullough for [Baby Oil](docs/evidence/baby-oil.gif).

## Franchise Mode

Open [the game](Play/Dooramp%2095.html), choose **Franchise Mode**, select a save slot and choose your team. You start with your captain. The other 15 teams draft automatically.

The **Teams** tab shows each player's career year. After 3–5 seasons at full ratings, Speed and Jump fall by one each year for two seasons. All skills and Stamina then drop by one per year for another 2–4 seasons before retirement. Players keep their career year through trades and promotions.

**Freddie Johnson** joins the team with the worst regular-season record before each draft from Year 2 on. He has 100 OVR and 3/3 Stamina, never ages and cannot be injured. You can trade him for the rest of the season. The Trade screen discounts Freddie and retiring players as the season winds down.

![Generated player on the first-year draft board](docs/evidence/draft-rookie.png)

- **The league** splits 16 teams at random into two conferences of eight. Murray fields its 2026 team. Its 2025 team remains in Quick Game. The draw stays with your save across years.
- **The regular season** lasts 15 games. Face each opponent once. Each matchup switches home teams the following year.
- **Older saves** with conference rematches switch to the shorter schedule if you still have a game to play in weeks 1–15. If you’ve finished week 15, finish that year on the original schedule. Your results and playoff brackets stay intact.
- **Playoffs** take the top four in each conference. First plays fourth and second plays third. Both conference rounds are best of three. The conference champions play the best-of-five Grand Finals at Winterdome. The first team to win three games takes the title. Neither side gets a home advantage in simulations.
- **Draft night** brings each of your picks onstage in team colors. Press Enter to skip. In Draft Results, highlight any pick and press R or Y to replay the walk.
- **Incoming offers** appear on Overview. Open **Offer** or press **T** to accept, counter or decline. Back keeps it open until the next game. Other teams also trade with one another.
- **NDL News** reports completed deals, injuries, recoveries and results. Use the arrows to read the inside pages.
- **Franchise injuries** are rare and can follow a hard collision or landing off the mat. Fatigue raises the risk. Sims account for playing time and stamina. A minor injury costs one point of Speed and Jump through the next game. A moderate injury ends a player's game and costs another 1–3 games. Major injuries end the season, including playoffs. Career-ending injuries permanently retire the player from that save.
- **Teams** shows who’s out, who’s limited and how many games remain. Substitutes come in automatically. Clubs with fewer than two eligible players forfeit 1–0. Forfeits count toward recovery. Byes don't. Recovery follows players through trades. If a captain retires, the strongest returning teammate becomes captain next year.
- **Settings** on the hub lets you change CPU difficulty, quarter length and overtime length midseason. Use ↑ ↓ to choose a row and ← → to adjust it, or tap the arrows. Choose **Save** to apply changes to future games in that slot, including later years.
- **Year 1** has three rounds. The lowest-rated captain picks first. Every round reverses the order. Finn Anderegg’s Jolly Jackrackers get picks 1, 32 and 33.
- **Draft classes** introduce the 100 named players in six random groups of 30, 20, 15, 15, 10 and 10. Undrafted players return. The game generates [new rookies](docs/rosters.md#draft-classes) for any open spots on the 48-player opening board and 32-player boards after that. Existing saves keep the draft already underway.
- **Extras** include [Winston Mattews, Mikey Wilson and Uncle Jerry](docs/evidence/franchise-extras-ten.png). [Evan Kuhnke](docs/evidence/franchise-evan-kuhnke.png) is the 100th player to join the draft pool.
- **Draft controls** use ↑ ↓ to browse players and ← → for pages. Enter reviews and confirms the pick. E switches between available players, draft results and your roster. R passes. On a controller use A, X and Y. You need at least one teammate to play.
- **Year 2 onward** keeps your team together. The worst regular-season record picks first and the second round goes in reverse. Undrafted players return. Any picks left when the pool empties are skipped. After the draft choose cuts down to eight, with your captain protected.
- **History** lists your record and the champion for every completed year. In **Teams**, use **Q / E**, the **LB / RB** bumpers or the arrows beside the team number to browse rosters in either direction. Your picks, lineup and results save to the selected slot. Existing single-season saves can still be finished.

## Sleepy Hills Bobcats

In Quick Game, press **Down**, then **Left** from the default home team to pick the [Sleepy Hills Bobcats](docs/rosters.md#sleepy-hills-bobcats). Tony Patchouli (87 OVR) and Justin Barrington (82 OVR) start. Open [Set Starters](docs/evidence/bobcats-roster.png) to see all seven players. Their home court, Pine Hollow, sits in a clearing where morning mist drifts through the pines between two hills.

![The Bobcats at Pine Hollow](docs/evidence/bobcats-opening.png)

## Midville Stallions

Pick the [Midville Stallions](docs/rosters.md#midville-stallions) by pressing **Down**, then **Left** twice from the default Quick Game screen. Markus Smith (85 OVR) and Mack Seymour (78 OVR) lead the eight-player [lineup](docs/evidence/stallions-roster.png). They play at Midville Elementary. Watch the [student section](docs/evidence/crowd-school.png) after a goal, or bank a low pass off the fence.

![Midville Elementary school field and playground](docs/evidence/midville-elementary.png)

## Other v1.9 team updates

The six returning undated teams have updated rosters. [Vatos](docs/rosters.md#vatos) now have six players. Marcus Lopez (85 OVR) and Bernardo Lopez (62 OVR) start. Ben Quadernos joins as a 70 OVR kicker, and Denize Rodrigez reaches 76 OVR.

![Vatos in Set Starters](docs/evidence/vatos-roster.png)

The [KruckBuckles](docs/rosters.md#kruckbuckles) start Doofus Kruckbuckles and John Spuns. David Dooey and masked number 13, Mickey Houston, are on the bench. Mickey gets new hidden ratings each game. A single shadow replaces the usual lineup when his team wins.

![Mickey Houston’s mask at seven times game size and five game-scale views](docs/evidence/kruck-mask.png)

[Midwood](docs/rosters.md#midwood-berry-pickers) has seven players. Alwick Inglewood (86 OVR) and Marcus Eubanc (95 OVR) start. Tyler Thueson has 12 OVR with zero Shooting, Pop Ups and Ball Control.

![Midwood Berry Pickers in Set Starters](docs/evidence/berries-roster.png)

[Green Hollow](docs/rosters.md#green-hollow-grasshoppers) has six players. Dakary Simons (98 OVR) and Markus Johnson (93 OVR) start. Zach Collier brings 9 Shooting off the bench, and Langston Crawford has a 6 in every skill.

![Green Hollow Grasshoppers in Set Starters](docs/evidence/grasshoppers-roster.png)

The [Sharks](docs/rosters.md#centerville-sharks) now have eight players. Henry Richeston leads the team at 99 OVR. Benson Macklemore joins as a shooter and Rodrick Hemsworth as a header specialist. The original six keep their lineup slots.

![Centerville Sharks in Set Starters](docs/evidence/sharks-roster.png)

The [Cutters roster](docs/rosters.md#scooter-cutters) now has the league’s only 100 OVR player, David Anderegg. He stays at 96 with BDT’s. Creighton Strong and Tim Spens each reach 98 with different strengths. Tyler Herd takes the eighth spot as the new number 5.

![Scooter Cutters in Set Starters](docs/evidence/cutters-roster.png)

## v1.8 archive

**[v1.8.0](https://github.com/bennybucketsdoo/dooramp-95/releases/tag/v1.8.0)** · Play a full season, start a two-on-two game against the computer, share the screen with a friend or watch a CPU exhibition. There are 15 teams and 15 courts.

[Download the game](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v1.8.0/Dooramp95-play.zip) · [Website package](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v1.8.0/Dooramp95-website.zip) · [Short update log](https://github.com/bennybucketsdoo/dooramp-95/releases/download/v1.8.0/Update-log.txt) · [Control guide](https://github.com/bennybucketsdoo/dooramp-95/blob/v1.8.0/docs/How%20to%20play.txt)

### Winter cover, courts and Ben Rule

- The [v1.8 winter cover](docs/evidence/david-anderegg-winter.png) featured Dave in a Santa hat above a snow-covered backyard.
- **Goaltending** uses the strip directly between the trampoline and the goal. Incidental deflections to either side stay in play. Take off and land with both feet on black to block.
- **[The Backyard](docs/evidence/backyard-ramp.png)** has a RAMP thank-you sign. On **[Christmas Court](docs/evidence/christmas-cocoa.png)** the ball can rebound off the front and side of the cocoa stand.
- **Forwarding** uses the exact position of the leading foot at takeoff.
- **Skipping the intro** with Enter leaves the Mice holding the Ben Rule inbound. Press **K** to pass or **Space** to step in.
- **[The goal](docs/evidence/dome-beta2.png)** uses the upside-down triangle just below the crown. The towels tuck behind the adjoining bars, leaving the lower row open. [Shots follow a smooth arc](docs/evidence/shot-approach.png) into the upper opening.
- **[Bench Ben](docs/evidence/ben-warning.png)** lets you confirm a swap before his inbound. His replacement starts with the ball. Ben returns the following quarter if the rule stays on.
- **Options → Ben Rule** takes effect at the next regulation quarter when changed mid-match. In Q4, overtime or Classic the change applies to the next game.

### NDL News and charged jumps

- **[NDL News](docs/evidence/ndl-news.png)** lands with a slap after each game, including your Season simulations. Look for Sid’s take on a comeback, a breakout game or the playoff race. Press **Enter**, press **A** or tap to continue. Turn it off in **Options → NDL News** independently of Broadcast.
- **Self headers** score two. With a live ball, tap **I** or **Header** on touch to head your own toss. **J + I** still works. A clean header off a teammate’s pass still scores three.
- **Charged jumps** let you wait for a rebound. Without the ball, hold **Space** or **Jump** as you land on the mat or springs. Release to launch. The meter reaches **JUMP MAX** in 0.6 seconds for 20% more takeoff speed than a regular pump.
- **Chair Toss** plays when Jack Baker’s team loses, even if he’s on the bench. His opponent ducks and the chair bounces off the mat. Preview it in **Replay Booth → Celebrations**.

### Player ratings

All 39 roster spots on the 2025 and 2026 teams received [updated ratings](docs/rosters.md) in v1.8. **Pop Ups** replaces Passing. Six skills determine OVR, with a separate 1–3 Stamina rating.

### Season Mode

Season Mode debuted in v1.8. In v1.9, choose **Franchise Mode** to open an existing season or start a multi-year save.

Finish a legacy single season on its original schedule. New years in a 16-team franchise use the [15-game schedule](#franchise-mode). Your lineup and game plan are saved with your slot. Simulations use the chosen starters and compare each team’s attack with the other’s defense. Stamina determines how much the bench contributes. CPU difficulty applies when you play.

Use **← →** for tabs, **E** for the next page, and **↑ ↓** to choose an action. On a controller, press **X** for the next page. On touchscreens, tap the tabs and page counter. The three save slots are local to your browser. Reopen the same file or site to resume after a completed game.

## v1.7 release history

**v1.7.1** corrects the spelling of Cooper Armijo’s name on Jolly Jackracker. His number, ratings and appearance stay the same.

**v1.7.0** adds touch controls. Turn your phone sideways to put the movement pad on the left and action buttons on the right. [Portrait mode](docs/evidence/mobile-portrait.png) places both controls below the court. Tap **Quick Game → Start Game**.

Choose **Options → Touch size** for Small, Medium or Large. When the button turns green, tap **Kick** or lift your thumb from **Release**. Turning **Shot timing** off hides both the glow and meter. Try **Practice → The Full Rally** for a guided finish.

The buttons stay in place and change names as you play. Before the ball is live, hold **Drop** as it changes to **Pop Up**. With a live ball, tap **Header** for two. For a clean header worth three, tap **Pass** and hold **Header**. On defense, look for **Block**, **Steal** and **Switch**. See the [control guide](docs/How%20to%20play.txt) for more moves and multiplayer.

![Green Kick button during The Full Rally](docs/evidence/mobile-kick.png)

- **League clock.** Time starts on the ball’s first mat or spring contact each play. Ground contact outside the trampoline pauses it. A ball in the air or bouncing off a wall keeps the clock running. Classic stays untimed.
- **CPU opponents.** Teammates spread out and defenders cover passing lanes. Three-point headers are rare. Choose **Easy** at Team Select to face less aggressive defenders and less accurate shooters.
- **What’s New.** Press **R** on the title screen, press **Y** on a gamepad or tap **What’s New**. Use **↑ ↓** to read the notes. Tap **Full Court** to enlarge the preview.

![v1.7.1 notes and Dome Cam](docs/evidence/v17-news.png)

## David Anderegg on the cover

David Anderegg wears No. 9 for the BDT’s. Download the [Winterdome trophy cover](docs/evidence/david-anderegg-winterdome.png), the [winter scissor kick](docs/evidence/david-anderegg-winter.png) or the [original cover](docs/evidence/david-anderegg.png) without the menu.

In **Quick Game**, open the court picker and select the preview to explore the venues. From The Mouse House, try these views.

- **→ once** shows [The Backyard](docs/evidence/lower-triangles.png). The rebuilt dome has a five-sided crown, ten feet and a full row of triangles around the base. Two towel corners hang below the V. All 17 courts keep the same scoring opening and ball physics.
- **← once** shows **Winterdome**, the neutral court for the Grand Finals.
- **← twice** shows [Pine Hollow](docs/evidence/sleepy-hills.png). Look for mist moving across the valley.
- **← three times** shows [Midville Elementary](docs/evidence/midville-elementary.png). The playground sits behind a low fence along the school field.
- **← five times** shows [The Berry Farm](docs/evidence/money-down-the-drain.png). Follow the bills below the tractor for the Midwood Berry Pickers’ nod to *Money Down the Drain*.

## Match reactions

All players blink and change expression during play. Watch their faces after a miss or a call against them. Fans clap more in tight fourth quarters and overtime. Hair follows cuts, jumps and landings. Fans track the action, lean in for a close save and cheer in waves when the lead changes. Open **Replay Booth → Crowd Cam** to watch from the sidelines on all 17 courts.

**Replay Booth** saves the last three completed games on this device, newest first. Choose a game to watch the full match with its original lineup, subs, court and final score. **Q / E** or **LB / RB** skip ten seconds. Click or tap the timeline to jump to a play. Practice, Sim Game and unfinished games leave all three slots intact. If the browser blocks storage, the replays last for the current session.

| Replay Booth | Clip or shortcut | What to look for |
| --- | --- | --- |
| Defense & Hustle | **←** once | **The Huntsman**. With Eli Huntsman on the River Kings or Reno Reapers, move to the rim as a live loose ball drops just outside. He plants both palms on the mat and spreads his legs sideways automatically. His shoe has to make contact. |
| Celebrations | **14–25** | Twelve team routines, from the Titans’ Summit Slam to the Bobcats’ Crossed Claws. Press **←** once from the first clip to start at the end. |
| Celebrations | **13** | Draft Daniel McCullough in Franchise Mode and score with him to see [Baby Oil](docs/evidence/baby-oil.gif). He pours baby oil on the trampoline. The animation leaves the bounce and grip unchanged. |
| Celebrations | **12** | [Double Point](docs/evidence/double-point.png). Tyler Herd grins and points both hands at the camera. Start number 5 on the Scooter Cutters or draft him in Franchise Mode. |
| Celebrations | **11** | [Chair Toss](docs/evidence/jack-loss.png). Jack Baker throws a chair and his opponent ducks. |
| Celebrations | **10** | [FNPHTW](docs/evidence/fnphtw.png). Frank Patrone fires three arcade bursts overhead. Start Frank or sub him in on either Mice team. |
| Celebrations | **9** | [Los Vatos](docs/evidence/los-vatos.png). Both teammates draw pixel knives, wave them out to the sides and put them away. |

Press **Enter** to pause. In **Defense & Hustle**, use **↑ ↓** to step through the contact. The celebration props only appear after play stops and in the previews.

![Eli stretches sideways to save the ball at the rim](docs/evidence/the-huntsman.png)

## Player artwork

All players have individual pixel art. Returning players keep their look across teams, on the bench and in replays. [Owen Simmons](docs/evidence/roster-bobblers.png) (#11) and [Orion Anderegg](docs/evidence/roster-mice25.png) have smaller frames. [Cooper Armijo](docs/evidence/roster-jackracker.png) and [Zachary Armijo](docs/evidence/roster-bdt.png) have wider builds. The changes are cosmetic. Ratings, reach, collisions and timing stay the same.

## Start playing

**For a quick game**, press **Enter** twice or tap **Quick Game → Start Game**.

**Downloading the source from GitHub?** Choose **Code → Download ZIP**, then right-click the ZIP and choose **Extract All**. Open the extracted project folder and double-click **index.html**. You can also open **Play → Dooramp 95.html** directly in Chrome or Edge.

**Sharing the game?** Send just **Dooramp 95.html** from the **Play** folder, or zip it with the [control guide](docs/How%20to%20play.txt). Anyone with that file can play offline without installing anything or logging into GitHub.

**Adding the game to a website?** Download [Dooramp95-website.zip](Website/Dooramp95-website.zip) and send it to your website developer or Claude with the [installation message](Website/README.md). The ZIP has a self-contained HTML game, a responsive embed, artwork, controls and the short update log. For a fresh package from source, run `npm run website` after `npm ci`. Verify it with `npm run test:website` and `npm run test:touch` using an installed Chrome.

**Building from source?** Use Node.js 22.18 or later with npm. Run the following commands from the project folder.

```sh
npm ci
npm run build
```

Open **Release/Dooramp 95.html**. Keep this one file to play anywhere. The build also places a [short control guide](docs/How%20to%20play.txt) alongside it. For live development, use `npm run dev` and open the local URL it prints.

## Browse the courts

In **Quick Game**, open the court picker from Team Select to browse the 16 home courts and Winterdome. Win a Franchise championship to select Winterdome. Choose **Back** to leave the current venue unchanged.

| Action | Keyboard | Gamepad | Mouse or touch |
| --- | --- | --- | --- |
| Open the court picker | C | X with Start Game selected | Select the court name |
| Start the tour | R | Y | Select the preview |
| Browse the courts | ← → | D-pad left/right | Select the court arrows |
| Pick a court | Enter | A | Choose Select |
| Go back | Esc | B | Select Back |

## Previous update · v1.6.0

- **Play at home.** All 16 clubs have a home court. Both Murray Mice rosters share The Mouse House. Low balls rebound off fences and walls, and high shots can clear them.
- **Build a lineup.** Compare overall ratings across 17 rosters. Make free substitutions between League quarters and before overtime. With **Ben Rule** on, Ben Martinsen inbounds for his team at the start of each regulation quarter.
- **Time your finish.** Use the shot meter to vary the arc of a one-pointer. Kick a live pass directly for three or try Spens or a self header for two. Watch the forwarding line through catches and bobbles, and check the [goaltending rules](docs/rules.md) before chasing a shooter off the trampoline.
- **Watch the crowd.** The Mice make ears with their hands and the Bobblers roll an imaginary boulder. The NDL ’95 broadcast adds lineup introductions, period reports and Player of the Game. Try **Replay Booth → Crowd Cam** to see how fans react to a home three.
- **Choose your controls.** Bind mouse buttons alongside the keyboard or gamepad, and tune individual assists in **Options**.

## Playtest history

<details>
<summary>v1.6 alpha and beta notes, screenshots and drills</summary>

### v1.6 Beta 2 · Backyards and quarter breaks

The white fence in The Backyard and the wooden fence in The Old Yard run straight to the far corner before turning behind the dome. The Mouse House has trees, a taller garden wall and a mulched border along the far right. The approach to the back door stays open. Press **R** at the title screen, then **Enter** and **→** to see the three yards.

| The Mouse House | The Backyard | The Old Yard |
| --- | --- | --- |
| ![Murray Mice trees, garden wall and mulch](docs/evidence/tour-mice.png) | ![BDT’s white fence behind the dome](docs/evidence/tour-bdt.png) | ![Scooter Cutters wooden fence behind the dome](docs/evidence/tour-cutters.png) |

Choose **Substitutions** between quarters or press **T** (**X** on a gamepad). Pick the player coming out and the reserve coming in. In Local Versus, use **← →** or click the team header to change sides. Choose **Done**, then **Start Q2**, **Start Q3**, **Start Q4** or the overtime start button. The game waits for you. These swaps cost no timeout and leave saved starters unchanged.

Turn on **Options → Ben Rule** with either Mice roster. The **BEN RULE** banner replaces the opening shot and Ben Martinsen starts with possession. Use **K** to pass or **Space** to step onto the trampoline.

With **Training cues** on, white dots preview where an airborne receiver will land. Gold or blue dashes mark the actual forwarding line after the first foot plants. The dashes stay visible through a bobble, a pass or a switch of control. A new possession clears the previous team's line.

| Opening possession | Quarter break | Change the lineup |
| --- | --- | --- |
| ![Ben Martinsen ready to inbound](docs/evidence/ben-rule.png) | ![Start Q2 or make substitutions](docs/evidence/quarter-menu.png) | ![Choosing who comes out](docs/evidence/quarter-bench.png) |

### v1.6 Beta 1 · Dome Cam

To tour the courts in the current build, open **Quick Game**, press **C** and then **R**, or click the court name and its preview. Use **← →** to browse all 17 courts. **Enter** or **A** selects the venue. **Esc** or **B** backs out of the tour.

| Dome Cam | Full court |
| --- | --- |
| ![The Mouse House in Dome Cam](docs/evidence/beta-news.png) | ![All eight dome feet on the same lawn](docs/evidence/beta-full.png) |

The dome sits on one continuous surface at every venue. Fences, canal edges and the mill chains clear the frame. The goal size, trampoline and scoring rules stay the same.

CPU players chase loose passes and rebounds sooner. When trailing by two late, they can take a tying self header if a defender covers the lob. Watch the clock count tenths in the last ten seconds of a period. Replays keep the goal in view as shots arrive.

### v1.6 Alpha 6 · Crowd & Atmosphere

Open **Replay Booth → Crowd Cam** to watch all 17 courts from the sidelines. Press **← →** to change courts, **↑ ↓** to change the play and **Enter** to pause or resume. On a controller, use the D-pad and A. With a mouse, click the arrows, the blue play label or the scene. Esc or B returns to the booth.

From the Mouse House, press **Left** once for [Bobcat Paws at Pine Hollow](docs/evidence/crowd-hills.png) or twice for [Recess Rally at Midville Elementary](docs/evidence/crowd-school.png). Switch between **Home Three** and **Away Three** to see the home fans celebrate or slump.

| Mouse Ears | Tube Wave | Mountain Doo Toast |
| --- | --- | --- |
| ![Two Mice fans cup their hands by their ears](docs/evidence/crowd-mice.png) | ![Fans throw their arms up on the river](docs/evidence/crowd-river.png) | ![A Titans fan toasts the home crowd](docs/evidence/crowd-titans.png) |

Compare a home three with a visiting three, watch a block or a waved-off shot, or listen as the clock runs down. These are staged previews that use the game's crowd and sound effects. In matches, the stands follow the actual calls. The benches get up in a close fourth quarter or overtime, and near game point in Classic.

The **Court audio** slider controls the applause, chants and venue sounds. **Music** controls the short home scoring melodies and the victory theme. **M** mutes the game. All sounds are generated locally. There is no spoken commentary.

### v1.6 Alpha 5 · NDL ’95 Broadcast

Start **Quick Game** or **Local Versus** for a five-second tour of the selected court and starting lineups. Press **Enter**, tap **A** on a controller or click **Skip** to go straight to play. For a normal opening shot, holding Shoot starts the attempt. With the Ben Rule, skipping leaves the inbound ready.

| On the air | Starting lineups | First points |
| --- | --- | --- |
| ![The Mouse House on game day](docs/evidence/broadcast-court.png) | ![Murray Mice and Trampoline Titans starters and ratings](docs/evidence/broadcast-lineup.png) | ![Martinsen opens the scoring off an assist from Swartzfager](docs/evidence/broadcast-first.png) |

The scoreboard shows both badges and underlines the team with possession. Look for short captions after a block, interception, scoring run or lead change. Big plays get an animated replay transition. Quarter and halftime reports show the points scored each period and the leaders for both teams. Overtime points share an OT column.

The winning team’s **Player of the Game** gets a gold marker during the victory celebration. An instant win takes priority. Otherwise points decide, with assists, steals, blocks and rebounds breaking ties.

| Halftime | Final |
| --- | --- |
| ![Quarter totals and leaders at halftime](docs/evidence/broadcast-half.png) | ![Trampoline Titans and the Player of the Game](docs/evidence/broadcast-final.png) |

**Options → Broadcast** toggles the TV graphics and original instrumental music. **Auto highlights** is independent. Adjust **Music** for the themes or press **M** to mute everything. Practice keeps the training display. No voice recordings or online services are required.

### v1.6 Alpha 4.4 · Defense and hustle

Open **Replay Booth → Defense & Hustle** for nine plays at quarter speed. Press **← →** to switch clips, **Enter** to pause or resume and **↑ ↓** to step one frame back or forward. Click the arrows to switch clips or the center to pause. The D-pad, A and B work on a controller.

| One-hand swat | Edge save | Interception |
| --- | --- | --- |
| ![Grant Bowers swatting a header](docs/evidence/one-hand-swat.png) | ![Adam Swartzfager returning a ball with his knee at the edge of the mat](docs/evidence/edge-save.png) | ![Grant Bowers intercepting a shot](docs/evidence/interception.png) |

Right-click next to the carrier to steal a live ball from any angle, even during a rack windup. From a step away, approach from the front or side. Once the shooter releases, right-click to block. Defenders raise both hands for a square block or swat a crossing ball with one hand. Watch a defender lean into a missed steal or bite on a fake. Players chase loose balls, brace after shoulder checks, fight for balance near the rim and bring difficult catches into both hands. Saves follow the foot, knee or head that actually touched the ball.

Try **Practice → 05 Block and Bobble** with **J** to intercept and **J** again to bobble. In **06 Edge Save**, hold **I** to keep the ball in play. These animations use the existing controls and leave scoring, collisions and timing unchanged.

### v1.6 Alpha 4.3 · Player personalities and celebrations

Open **Replay Booth → Celebrations**. Use **← →** to cycle through the moves, **Enter** to pause and **Esc** to return. On a controller use the D-pad, A and B.

| The Double Pump | Mouse Ears | Boulder Roll |
| --- | --- | --- |
| ![Ben Martinsen lifting his bent knees mid-jump](docs/evidence/double-pump.png) | ![Adam Swartzfager with his hands at his ears](docs/evidence/mouse-ears.png) | ![Owen Buckwalter rolling an imaginary boulder](docs/evidence/boulder-roll.png) |

Ben does the Double Pump on both Mice rosters, including when the Ben Rule option is off. Other players sometimes copy him. Both Mice teams make ears with their hands. The whole Bowling Bobblers roster rolls an imaginary boulder together after a win.

Six hidden personalities change idle stances, running and shooting style. Watch for reactions to blocks, misses, referee calls and fatigue. Reserves lean forward in close games and jump up for big plays. Up to three reserves per side are visible, with longer benches rotating by period.

Press **R** after a score to see the celebration again. The same input still produces the same contact and score. **K** can still start the next play immediately.

### v1.6 Alpha 4.2 · Shots and ball handling

Try **Practice → 11 The Full Rally**. Follow the prompts until the ball is live. Use **K then I** for a header, press **G** to retry and use **K then L** for a one-handed tip. Try **Shift + K then I** to meet a low pass with your foot. Press **R** to replay, **Space** to pause and **Z** to zoom.

Watch the shooting elbow tuck and the wrist follow the height of the shot. Receivers open their hands for a catch and sweep their arms back for a header. In drill 09, the legs close around the ball on the ground for Spens. Controls, timing windows, ball physics and scoring are unchanged from 4.1.1.

![The same hand shot from gather to recovery in Alpha 4.1.1 and 4.2](docs/evidence/shot-motion.png)

### v1.6 Alpha 4.1.1 · Kicks, walls and training cues

- Kick an incoming ball directly for **3**, even if you handled a previous pass. Try **Practice → The Full Rally** and use **Shift + K**, then **I** when prompted.
- Low balls bounce off the visible walls and fences. High shots can clear them. Rebounds stay playable under normal rules. Press **F3** to see the boundaries.
- Change **Training cues** in **Options**. **H** is available to bind. Brief alerts now appear beside the meter so you can still read the next action.

### v1.6 Alpha 4.1 · Movement playtest

Press **Enter** twice for Quick Game. Hold **L** and release on the opening shot. Try a sharp change of direction with **WASD**, then tap **Space** as you land on the trampoline. Press **R** to replay, **Space** to pause and **Z** to zoom. Use **← →** to step through the landing.

Watch for the arm swing as players run, shorter steps at the springs and a low stance on side steps. A pumped jump pulls the knees higher. The mat dips under both feet and springs back from the takeoff spot. A yard landing gets its own recovery. The same controls, ball physics and scoring apply on all 17 courts.

![The same jump rendered in Alpha 3 and Alpha 4.1](docs/evidence/movement.png)

### v1.6 Alpha 3 · Every club has a home court

Press **Enter → C → R** from the title screen to tour all 17 courts. Browse with **← →**, press **Enter** to choose one, then **Enter** to start. You can also click the court name and the preview, or use **X** from Start Game and **Y** from Select Court on a gamepad.

The Titans play outdoors at **The Summit**. Look for **Freddie J’s** and the lone red sneaker near the campfire. Five birds fly above the cabin while a bald eagle swoops low over the snow. A fan takes a sip beside his cooler. Each goal sends sparks up from the fire. All six new venues leave open ground around the goal so you can see the bars and towels.

| The Summit · Trampoline Titans | The Graveyard · Reno Reapers |
| --- | --- |
| ![Freddie J’s, a bald eagle and the snowy mountain ridge](docs/evidence/tour-titans.png) | ![Bats above a moonlit field](docs/evidence/tour-graveyard.png) |
| **The Bowling Alley · Bowling Bobblers** | **The Shark Tank · Centerville Sharks** |
| ![Neon lanes and three racks of pins](docs/evidence/tour-alley.png) | ![Sharks swim above the coral reef](docs/evidence/tour-sharks.png) |
| **The Berry Farm · Midwood Berry Pickers** | **The Junkyard · KruckBuckles** |
| ![Berry fields and a red barn at sunset](docs/evidence/tour-farm.png) | ![A magnetic crane lifts a wreck](docs/evidence/tour-junkyard.png) |
| **King's Landing · River Kings** | **El Patio · Vatos** |
| ![Spectators float on inner tubes near the dock](docs/evidence/tour-river.png) | ![The LOS VATOS mural, Mexican flag and chain-link fence](docs/evidence/tour-vatos.png) |
| **The Lumber Mill · Green Hollow Grasshoppers** | **Christmas Court · Jolly Jackracker** |
| ![Chains suspend a timber deck inside the mill](docs/evidence/tour-mill.png) | ![Christmas trees, lights, cocoa stand and candy canes](docs/evidence/tour-christmas.png) |
| **The Mouse House · Murray Mice** | **The Backyard · BDT's** |
| ![Brick house and summer lawn](docs/evidence/tour-mice.png) | ![White fence and string lights](docs/evidence/tour-bdt.png) |
| **The Old Yard · Scooter Cutters** | **The Sewer · Freaky Fredholers** |
| ![Wooden fence and autumn trees](docs/evidence/tour-cutters.png) | ![Mikey graffiti and alligators](docs/evidence/tour-sewer.png) |

**Home Court** and **Away Court** follow the corresponding team. Both Mice rosters share the Mouse House. Choose any named court for a fixed setting, or use **Random** to draw a court once per new match. Rematches and replays keep that court. Practice follows the home team. Defense & Hustle also features The Old Yard, The Bowling Alley, The Sewer and El Patio. The celebration previews use each featured team's home court.

Use **Options → Court audio** to adjust venue sounds separately from music and game effects. Listen for a fire crackling, a strike scattering the bowling pins or a crane lifting a car. The six new courts and the four added in Alpha 2 have their own soundscapes.

</details>

## Previous update · v1.5.6

- **One-point shot meter** — Hold L or left click. The [short bars](docs/evidence/arc-rising.png) give a flatter shot. Release in [green](docs/evidence/arc-green.png) for the highest arc. A defender can still time a block in the lane.
- **CPU headers** — Teams throw fewer lobs to covered players and save their most aggressive three-point plays for late comebacks.
- **Goaltending** — The referee checks the defender’s feet, follows the landing on an aerial block and allows legal follows off the tramp. Threes and butt ins are exempt. See the [rulings](docs/rules.md) for deflections and possession.

## Previous update · v1.5.5

- **One-point shots** arc over defenders in the lane. A defender who closes the gap can still block the release. Opening shots and free throws keep their previous flight.
- **CPU forwarding** checks the forwardmost takeoff foot even on a queued redirect. Training cues show the ball handler's line.
- **Mouse controls** work alongside both keyboards. P1 uses left click for shoot or block, right for redirect, middle for bobble or catch, Side 1 for pass or switch and Side 2 for pump. Open **Options → Control mapping**, choose a player, select an action and click the new button. Delete clears its mouse binding during capture.
- **Eight undated clubs** join the nine 2025 and 2026 teams. On Team Select, press **Down** from Start Game, then **Left** from the Murray Mice to find Sleepy Hills Bobcats, Midville Stallions, Scooter Cutters, KruckBuckles, Green Hollow Grasshoppers, Midwood Berry Pickers, Centerville Sharks and Vatos.

| One-point arc | Mouse bindings |
| --- | --- |
| ![A live shot above the court](docs/evidence/one-point-arc.png) | ![Rebinding a mouse button](docs/evidence/mouse-controls.png) |

The two Murray Mice rosters can face each other. Each season has its own [player ratings](#teams-and-starters).

| 2025 Murray Mice and Reno Reapers | Jolly Jackracker and Bowling Bobblers |
| --- | --- |
| ![Burgundy Mice and lime Reapers](docs/evidence/mice-reapers.png) | ![Cyan Jackracker and orange Bobblers](docs/evidence/jackracker-bobblers.png) |

## Gameplay and competition

- **Read the defense.** One defender can cut off the pass while the other guards the lane. A defender in front of you makes a rushed release harder. Take the one-point hand shot in traffic or create space for a timed kick.
- **Choose a specialty.** Open either club on Team Select to see each player's strength. Try Adam Swartzfager for moving shots, Ben Martinsen for Spens or Frank Patrone for blocks and steals. See the [full roster](docs/rosters.md).
- **Follow the ball.** The amber mark sits under the ball. The mint ring shrinks toward its projected first bounce. An interception or rebound changes that prediction.
- **Watch the finish.** Threes, buzzer beaters, late go-ahead scores and game winners play back at half speed. The clock stays frozen. Press **Esc**, **Space** or **A** on a pad to skip. You can switch **Auto highlights** and **Landing marker** off separately in **Options**.
- **Read the contact.** Airborne saves, missed kicks, shoulder contact and teammate celebrations have separate animations.

| Player specialties | Half-speed replay |
| --- | --- |
| ![Murray Mice starters and bench](docs/evidence/lineup.png) | ![Ben Martinsen scores off Adam Swartzfager's pass](docs/evidence/highlight.png) |

## Practice the finishes

**Practice** has 14 guided lessons, from **Move and Bounce** to **Full Possession**. Select any move to watch a looping demo with your starters. The coach waits for the starting action, then shows each step using your controls. After a miss, look for a tip about what to change. Check marks and Timing Help are saved in this browser. Opening Practice highlights your first unfinished lesson.

Use **↑ ↓** to choose a lesson, **← →** to change pages and **Enter** to play. **R** restarts the menu demo. Toggle **Timing Help** with **E** on the menu or tap the button. With help on, play runs slower and waits at green for you to let go. Turn it off for full-speed reps. Press **G** to retry. After a play, **Enter** continues or tries again and **Tab** returns to the lesson list. Complete lesson 14 by popping up, passing and timing a green one-point shot in a single possession.

In **Practice → 02 Pop Up**, try a knee pop. Before the ball goes live, tap **E** once, even in midair. Your player finishes the bounce, plants both feet briefly and bounces the ball off the mat. The knee pops it up to make it live. Your player catches it automatically and resumes bouncing.

| Finish | How to shoot |
| --- | --- |
| One point | Hold left-click with a live ball and release in green. Close to the dome, your player winds up behind the head for a more accurate rack. |
| Self header for two | Hold **Q** to lift a live ball to your forehead. Release in green to head it. |
| Spens for two | Hold **Q** before the pop. Wait for the leg catch and release in green. |
| Ground kick for three | Hold left-click beside a loose ball on the mat. If carrying an unpopped ball, your player sets it down by the shoe. Release in green before a defender can knock it away. |

## Play a match

Press **Enter** twice for Quick Game. Unless the Ben Rule applies, the opening shot decides possession and scores no points. Skip the intro with **Enter** or a click. Hold left-click and release in green. Tap **E** to enter from the yard and pop up or **right-click** to pass in.

League starts with four two-minute quarters and repeat one-minute overtimes. Change the clocks, assistance, training cues or Ben Rule in **Options**. Classic uses the same on-court mechanics in an untimed race to seven, win by two.

## Teams and starters

The [17 rosters](docs/rosters.md) include 93 spots for 80 players. The first two players on each roster start by default. Each player has a signature animation and six skills rated from 0 to 10.

**OVR** rates a player out of 100. Speed, Jump and Pop Ups count once each, Shooting and Defense count twice each, and Ball Control counts 1.5 times. Ben Martinsen has 56 OVR on the 2025 Mice and 68 OVR on the 2026 Mice.

Look for **Pop Ups** to reach the rebound with a knee and **Ball Control** to keep passes on target while moving. **Stamina** has its own 1–3 scale. A higher rating slows energy loss and speeds up recovery on the bench. Stamina stays out of OVR.

1. On **Team Select**, press **Down** from **Start Game** to highlight the home team. Use **Left** and **Right** to change teams, **E** to edit the name and **Enter** to open the lineup. Press **Down** again from the home team to select the visitors.
2. Select a starter and a teammate to swap their spots. **Done** returns to **Start Game**. The game remembers separate home and away lineups for each club and year. Practice demos and lessons use your starters.
3. Between plays with possession, press **T** for a timeout. Pick the outgoing player and any reserve, then select **End Timeout**. **B** shows the full box score. Gold numbers mark the players on court.
4. Before Q2, Q3, Q4 and each overtime in League, choose **Substitutions** or press **T** (**X** on a gamepad). Select the outgoing player and a reserve. Choose **Done**, then **Start** for the next period. The game waits even with Broadcast off. Break substitutions cost no timeout and leave saved starters unchanged.

| Team Select | Starting lineup |
| --- | --- |
| ![Fredholers and Mice](docs/evidence/fredholers.png) | ![Changing the second starter](docs/evidence/lineup.png) |

**Options → Ben Rule** is off by default. Turning it on skips the opening shot and gives Ben Martinsen the inbound for his team. In Franchise Mode the rule follows him to his drafted club. If the Mice play themselves in Quick Game, it applies to the home side. Confirm **Bench Ben** to give his replacement that inbound. Mid-game changes take effect next regulation quarter. The setting has no effect in overtime or games without Ben.

## Game plans and shot timing

Press **F4** on Team Select or during a match. **Game Plan** is also available from the lineup and pause menus. Choose home or away with **Left/Right**, pick a plan with **Up/Down**, then press **Enter**. The plan guides that club’s computer players, including your teammate. The game remembers each club’s home and away choices separately.

**CPU Coach** is the default for computer teams. It picks an opening plan for the players on court and can change it at breaks based on energy, turnovers, the score and time left. Watch for **PLAN** under the scoreboard. In Quick Game, choose a specific plan to lock it in or select **CPU Coach** to hand tactics back. In a played Franchise game, F4 shows the opponent’s current plan alongside yours.

- **Balanced** adapts to the score, available space and energy.
- **Pressure** closes down the ball and cuts off passing lanes.
- **Pass First** spreads players out for open catches.
- **Shoot First** drives toward goal and chases rebounds.
- **Alley Oop** runs a zigzag. After the pop-up, **right-click** to pass wide. Leave movement neutral so the first passer cuts toward the dome. **Right-click** again to pass back. Hold left-click as the ball arrives and release in green for a one-point rack up front.

With a CPU teammate, control follows the catch. Try **Practice → 08 Auto Defense**. Move to start, then watch your marker shift to the defender nearest the catch. When two teammates each have their own device in Co-op or 2 vs 2, each controls their position and takes over its substitute.

Watch the energy bar under your name or check everyone’s energy with **B**. Below 45%, a player slows down and loses accuracy on moving passes and mistimed shots. Reserves recover during play. Computer teams can rotate players at quarter breaks, timeouts and free throws, then bring rested starters back. **IN** and **OUT** show each change. You manage the bench for your team.

The curved meter beside your player shows the point value. Release as the yellow marker crosses the widest green bars for best accuracy. Moving toward the dome widens the zone for every shot. Twos have a smaller window than ones, and threes have the smallest. Toggle **Shot timing** and **Player names** separately in **Options**.

## Controls

Choose **Solo** or **CPU vs CPU** in Quick Game. For a private multiplayer room, choose **Online**.

| Action | Keyboard and mouse | Xbox-style pad |
| --- | --- | --- |
| Move and aim | WASD | Left stick or D-pad |
| Pass, steal or block | Right-click or Space | B |
| Shoot 1 or kick 3 | Left-click or L | Y |
| Shoot 2 | Q | A |
| Drop / pop up | E | RB |
| Pause, replay | Esc, R | Start, View |

Use **Options → Control mapping** to change your keys, mouse buttons or gamepad buttons. Press **Tab** to switch between keyboard and mouse settings and gamepad settings. **F1** opens the playbook.

- On defense, **right-click** next to the carrier for a steal. Once the shooter releases, the same button attempts a block.
- For opening shots and free throws, hold left-click and release in green.
- Press **F3** for wall boundaries and physical contact markers, **B** for the box score, **T** for a team timeout, **M** to mute and **F** for fullscreen.
- At a whistle, **right-click** to accept or tap **E** to play on. Press **R** for instant replay. Open **Replay Booth** after the game to watch a close call again.
- In manual replay, **Space** pauses, **Left/Right** step through stored frames, **Up/Down** change playback speed and **Z** zooms. **Esc** returns.

## How to verify it

```sh
npm run check
npm test
npm run build
npm run test:courts
node tools/matchups.mjs 10 6
npm run smoke -- --full
npm run benchmark -- --seconds=30
```

The build writes to `Release`. To update the playable GitHub download, copy the tested `Release/Dooramp 95.html` to `Play/Dooramp 95.html`, then run `node tools/verify-download.mjs` to check the files match and both launch paths work offline.

The browser checks use an installed Chrome. For Edge use `npm run smoke -- --browser=msedge --full`. See [playtest results and test commands](docs/verification.md), [rule coverage](docs/rules.md), [physics and dimensions](docs/physics.md) and the [editable game preset](src/preset.ts).

The supplied DOS archive was inspected as a visual reference. No original executable, artwork or sound is required or included. The [cover notes](docs/title-art.md) document the generated title illustration. All game action, menus, emblems, athlete poses and sound are original.
