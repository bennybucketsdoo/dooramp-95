# Dooramp ’95

Two teams of two, one backyard and a single towel-marked goal. Play solo against the computer, share the screen with a friend or watch a CPU exhibition. The game uses a 640 × 480 canvas, a 120 Hz simulation and locally synthesized audio.

![Dooramp ’95 title screen](docs/evidence/title.png)

## Start playing

**Downloading from GitHub?** Choose **Code → Download ZIP**, then **Extract All**. Inside the extracted folder, open **Play → Dooramp 95.html** in Chrome or Edge. Press **Enter twice** to start a quick game. The game runs offline and needs no installation.

**Building from source?** Use Node.js 22.18 or later with npm. Run the following commands from the project folder.

```sh
npm ci
npm run build
```

Open **Release/Dooramp 95.html**. Keep this one file to play anywhere. The build also places a [short control guide](docs/How%20to%20play.txt) alongside it. For live development, use `npm run dev` and open the local URL it prints.

## Try a full rally

1. Select **Practice**, press **Up** once, and choose **08 The Full Rally**. Each decision waits for a button. The drill uses the same assisted lineup as the featured replays.
2. Tap **Space** to enter, **J** to toss before landing, then **I** to send the ball into the mat. Watch the knee pop turn the ball live.
3. Choose **L** for a hand shot worth one, **I** for a drop-kick worth two or **K** to pass. During the pass, **I** heads the ball for three and **L** tips it for one.
4. For a rebound, hold **A** while heading the pass. Press **G** to try another finish or **R** to inspect the play.

| Clean header | Bar rebound |
| --- | --- |
| ![A three-point header clears the opening](docs/evidence/three.png) | ![The ball strikes the left towel and rebounds](docs/evidence/rebound.png) |

## Play a match

Press **Enter** twice for Quick Game. Hold **L** to jump, then release at the peak. This first shot decides possession and scores no points. Tap **Space** to enter from the yard or **K** to pass in. Once the ball is live, a teammate raising an arm signals a clean redirect opportunity.

League starts with four two-minute quarters and repeat one-minute overtimes. Change the clocks, assistance, input buffer, training cues or Benny Buckets option in **Options**. Classic uses the same on-court mechanics in an untimed race to seven, win by two. A clean three-point rear redirect wins instantly, even from behind.

## Teams and starters

Choose from the Freaky Fredholers, Trampoline Titans, River Kings, Murray Mice and BDT's. All [21 players](docs/rosters.md) have speed, jump and skill ratings out of 10. The first two players on each roster start by default.

1. On **Team Select**, press **Down** from **Start Game** to highlight the home team. Use **Left** and **Right** to change teams, **E** to edit the name and **Enter** to open the lineup. Press **Down** again from the home team to select the visitors.
2. Select a starter and a teammate to swap their spots. **Done** returns to **Start Game**. The game remembers separate home and away lineups for each club. The seven individual practice drills use these starters. The guided rally uses the fixed replay lineup.
3. Between plays with possession, press **T** for a timeout. Pick the outgoing player and any reserve, then select **End Timeout**. **B** shows the full box score. Gold numbers mark the players on court.

| Team Select | Starting lineup |
| --- | --- |
| ![Fredholers and Mice](docs/evidence/fredholers.png) | ![Changing the second starter](docs/evidence/lineup.png) |

**Options → Benny Buckets** is off by default. Turning it on starts Ben Martinsen (#95) for the Murray Mice and gives him the inbound each regulation quarter. If the Mice play themselves, it applies to the home side. The setting has no effect in overtime or games without the Mice.

## Controls

Select **Players** to switch between solo, local versus and CPU versus CPU.

| Action | Player 1 | Player 2 | Xbox-style pad |
| --- | --- | --- | --- |
| Move and aim | WASD | Arrows | Left stick or D-pad |
| Pump or enter | Space | Num 0 | A |
| Toss, catch or steal | J | Num 1 | X |
| Pass, inbound or switch | K | Num 2 | B |
| Shoot or block | L | Num 3 | Y |
| Knee, header or kick | I | Num 5 | RB |
| Modifier | Left Shift | Right Shift | LT |
| Pause, replay | Esc, R | Esc, R | Start, View |

One connected pad controls player two in Local Versus. Two pads provide one per player. The keyboard remains available. Use **Options → Control Mapping** to remap either keyboard or the pad. **F1** opens the playbook and **Q** cycles device diagrams.

- Hold **J** for assisted bobbles. Tap it again on descent after a bobble to release and regrab before landing.
- Hold **Shift + I** while carrying a live ball to clamp it, then release **I** airborne for a Spens 2. With a loose ball behind you, the same combination requests the rear redirect.
- Release **L** in the air on a free throw, use **I** for a drop-kick, or start with **Shift + I** for a three-point foot attempt.
- Press **H** for training, **F3** for physical contact markers, **B** for the box score, **T** for a team timeout, **M** to mute and **F** for fullscreen.
- At a whistle, the offended team can accept with its pass button or play on with its toss button. Use **C** before restart to review. **Replay Booth → Challenge the Call** lets you overturn a real close call.
- In replay, **Space** pauses, **Left/Right** step through stored frames, **Up/Down** change playback speed and **Z** zooms. **Esc** returns.

## How to verify it

```sh
npm run check
npm test
npm run build
npm run smoke -- --full
npm run benchmark -- --seconds=30
```

The browser checks use an installed Chrome. For Edge use `npm run smoke -- --browser=msedge --full`. See [playtest results and test commands](docs/verification.md), [rule coverage](docs/rules.md), [physics and dimensions](docs/physics.md) and the [editable game preset](src/preset.ts).

The supplied DOS archive was inspected as a visual reference. No original executable, artwork or sound is required or included. The [cover notes](docs/title-art.md) document the generated title illustration. All game action, menus, emblems, athlete poses and sound are original.
