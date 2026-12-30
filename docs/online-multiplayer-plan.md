# Dooramp ’95 online multiplayer

**v2.0.0** uses browser hosting. Choose **Online → Host Game** on the website or in the standalone HTML. The game connects players automatically. PeerJS Cloud provides free signaling without an account. WebRTC connects guests directly to the host and may reveal IP addresses to peers. Only invite trusted friends.

Keep game tabs open and active. Use matching builds on all devices. If direct connections fail, try the [local Node relay](Room%20server.txt) or [configure a hosted relay](Hosting.md) from the same build. Opening the game from Node selects the relay automatically. Share the full invite link with anyone joining from a different site or the regular download.

## Host changes and rejoining

If the host disconnects during the opening countdown or match, play pauses while a connected player takes over. Leave the remaining tabs open. The replacement starts from the latest shared state, so a very recent input may need repeating. Play resumes after a shared countdown. The CPU covers missing players.

| Connection | How hosting moves | What must stay available |
| --- | --- | --- |
| Direct | A remaining browser tries to register the same room code through PeerJS. Other guests reconnect to the browser that claims it. | Signaling, a connected replacement with room state and direct WebRTC connectivity. Use HTTPS, localhost or downloaded HTML so browsers can verify rejoin credentials. |
| Node relay | The relay chooses a connected browser and sends it the saved match. | The original Node process. Hosting a match can move between players, but the relay itself stays put. A restart loses the rooms in memory. |

A guest who drops can reconnect automatically or use **Online → Rejoin Game** after a refresh in the same tab when session storage is available. A private credential identifies the reserved position and rotates on each successful rejoin. The public code alone cannot reclaim a seat. Choosing **Leave Match** gives up the position.

## Match settings and controls

Captains control substitutions, timeouts and game plans. The calling captain can end a 30-second timeout early. Each quarter break lasts 15 seconds. Opening shots and free throws allow 12 seconds to start an attempt. Online matches use the default free throw shooter and do not write to Replay Booth or Franchise.

**Match Settings** lets the host choose League quarter length and overtime independently. Overtime defaults to one minute. Available durations in seconds are 10, 15, 30, 45, 60, 90, 120 and 180. Classic plays to seven, win by two, without a clock.

**My Settings** is available in the lobby and from the match menu. Press **Esc**, press **Start** or tap **Menu**. Each player can adjust bindings, audio, display cues and touch button size on their own device. Personal changes leave everyone ready in the lobby. The game keeps running while you browse during a match.

## What friends can play

| Mode | Home | Away |
| --- | --- | --- |
| Versus | One person and a CPU teammate | One person and a CPU teammate |
| Co-op | Two friends | Two CPU opponents |
| 2 vs 2 | Two friends | Two friends |

All three modes use the same two-on-two court. Each person joins from their own device. Quick Game offers Solo and CPU vs CPU. Offline modes and Franchise saves remain available without a connection.

- When two friends share a team, each controls one position. A pass changes possession without switching people. A substitution gives the same person control of the incoming player. The receiver catches automatically.
- With a single person on a team, follow the receiver automatically. After an opponent catches a pass or takes possession, select the defender clearly closer to the ball. Show each person their own control prompts, player marker and shot meter, including touch buttons on the away side.
- When a guest connection drops, the CPU immediately takes over the disconnected person's role. Rejoining restores the current player in that position, including any substitute, and clears stale button presses.

## From invitation to rematch

1. Choose **Online**, then **Host Game** or **Join Room**. If a disconnected player has a spot reserved, **Rejoin Game** takes the place of **Join Room**.
2. In the lobby, use **Invite → Copy Code** to share the six-character code. Friends can enter it in **Join Room**. When **Copy Link** is available, friends can open the link or paste it into **Join Room**. Direct links use `#join=ABCDEF` on the game page. Relay links use `#room=ABCDEF` on the relay site.
3. Pick a side or choose **Change Position**. The host selects the mode, court, League or Classic rules, quarter and OT lengths, Ben Rule and CPU difficulty. Everyone can see the selected rules.
4. Give the first person on each side the captain controls for team selection, starters, substitutions, timeouts and game plans. In co-op the host picks the CPU opponent. Show CPU, waiting and ready indicators on each slot. A change to the format, lineup or shared rules clears ready status.
5. Start on a shared countdown. Clear held buttons at the transition so confirming ready cannot fire the opening shot.
6. Show the same score, winner and box score to everyone. Offer **Rematch**, **Back to Room** and **Leave**. A rematch needs a full room and unanimous votes.

Start with private games and temporary guest identities. Public matchmaking, chat, ranked play, persistent accounts and online Franchise leagues can be separate decisions.

## How the game connects players

One inline worker runs the [match](../src/online/driver.ts) in the host browser at 120 simulation steps per second. It sends a full snapshot on start, reconnect and final, with compact changes up to 30 times a second during play. A delayed worker sends the latest update instead of a burst of stale frames. The client sends changed inputs promptly, skips duplicates and numbers each input for the player's assigned position.

The [room coordinator](../src/online/hub.ts) manages the countdown and accepts match updates only from the current host. It runs in the host browser for direct rooms and in the [Node service](../src/online/server.ts) for relay rooms. Direct rooms send gameplay over WebRTC data channels. Relay rooms forward controls and match updates over WebSockets. Both trust the host to report the result.

**Ping bars** in the lobby and on court show the round-trip time in milliseconds between each device and the room coordinator. A lower number and more bars indicate less delay. In direct rooms the host's connection is local. On a relay, each player's number covers their own trip to the relay. The additional trip between the relay and the host also affects when an input appears on screen.

## Why control routing comes first

The [input code](../src/game/controls.ts) now routes each person's controls separately. With two human teammates, each keeps their position. The receiver catches automatically and can hold Shoot for an alley-oop. The [game state](../src/game/model.ts), [substitution logic](../src/game/flow.ts), HUD, touch controls and [replay recorder](../src/game/archive.ts) share the same assignments.

In five 30-second scripted runs of the two-person game on the same computer, Node and Chrome produced the same final scores. Tiny differences in player velocity appeared between runs of the two engines. This checks that the match logic can run without rendering.

Alpha 1 tests cover four independent inputs, a receiver scoring three while the passer is idle, a disconnected player's replacement, and replay seeks across a handoff. The browser checks use simulated gamepads. Four physical controllers, real network delay and separate devices still need testing.

Alpha 1 screenshots · [Controller assignments](evidence/online.png) · [Four-player court and timing meters](evidence/online-four.png)

## Build and playtest order

| Milestone | Playable test |
| --- | --- |
| 1. Four independent controls · Alpha 1 | Run all three modes locally with scripted inputs. Two teammates can move in different directions. The passer can release every button while the receiver heads the pass for three. Substitutions preserve control. |
| 2. Private room prototype · Alpha 2 | Join the same room from the website and a downloaded copy. Pick teams, ready up and see the same opening possession. Reject expired codes, occupied positions and incompatible versions. |
| 3. Complete online matches | Finish each mode, including a timeout, a substitution and a rematch. Test a shot release, self-header, three-point ground kick and Alley Oop with simulated round-trip delays of 40, 100 and 180 ms. Compare the ping bars, scores and whistles across devices. Verify a tied fourth quarter starts the chosen OT clock. |
| 4. Recovery and release | Disconnect during a shot, substitute for a CPU stand-in and reconnect. Verify the returning person controls the replacement. Disconnect the host during countdown and play in each transport. Check the pause, replacement host, shared score, countdown and CPU stand-in. Test a phone going to sleep and the service being unavailable. Confirm all clients agree on the result. Run the existing offline tests. |

The first online release includes all three modes. The milestones are internal playtests. Before a public rollout, test direct connections across networks and measure how many rooms an optional relay can support.
