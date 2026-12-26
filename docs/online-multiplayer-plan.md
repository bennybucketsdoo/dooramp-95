# Dooramp ’95 online multiplayer

**v2.0 Beta 1** uses browser hosting. Choose **Online → Host Game** on the website or in the standalone HTML. **Internet** is the default. PeerJS Cloud provides free signaling without an account. WebRTC connects guests directly to the host and may reveal IP addresses to peers. Only invite trusted friends.

Keep the host tab open and active. If the host leaves, the Internet room closes. If direct connections fail, try the [local Node relay](Room%20server.txt) or [configure a hosted relay](Hosting.md). Opening the game from Node selects the relay automatically. With a relay, the host leaving ends the match and returns connected guests to the lobby with a new host. Enter `auto` in **Online → Room Service** to restore Internet mode.

The CPU covers a guest who disconnects. The guest can reconnect automatically or use **Rejoin Game** after a refresh in the same tab when session storage is available. The private credential rotates on each successful rejoin.

Captains control substitutions, timeouts and game plans. The calling captain can end a 30-second timeout early. Each quarter break lasts 15 seconds. Opening shots and free throws allow 12 seconds to start an attempt. Online matches use the default free throw shooter and do not write to Replay Booth or Franchise.

## Home menu

**ONLINE** takes the second position between Quick Game and Practice. **Quick Game → Players → Local VS** keeps the original same-device matches available offline.

## What friends can play

| Mode | Home | Away |
| --- | --- | --- |
| Versus | One person and a CPU teammate | One person and a CPU teammate |
| Co-op | Two friends | Two CPU opponents |
| 2 vs 2 | Two friends | Two friends |

All three modes use the same two-on-two court. Build them on one four-slot match model from the beginning. Each person joins from their own device. Keep the offline modes and Franchise saves usable without any connection.

- When two friends share a team, each controls one position. A pass changes possession without switching people. A substitution gives the same person control of the incoming player. The receiver catches automatically.
- With a single person on a team, follow the receiver automatically. After an opponent catches a pass or takes possession, select the defender clearly closer to the ball. Show each person their own control prompts, player marker and shot meter, including touch buttons on the away side.
- When a guest connection drops, the CPU immediately takes over the disconnected person's role. Reserve that role for them for the rest of the match. When they rejoin, restore the current game and the current player in that position, clear stale button presses, and hand control back once. A host disconnect ends the match.

## From invitation to rematch

1. Choose **Online**, then **Host Game** or **Join Room**. Connect when the player selects online play. Show a clear return to offline play if the service is unavailable.
2. Share a six-character code with friends using the same service. In Internet mode, a downloaded file shares only the code. A host playing from an HTTP or HTTPS site can also copy a link to the game page's path with the code filled in. Friends can open that link or paste it into **Join Room**.
3. Show the two teams side by side with two court positions each. Players choose sides. The host selects the mode, court, League or Classic rules, quarter length, Ben Rule, and CPU difficulty. Display the final settings for everyone.
4. Give the first person on each side the captain controls for team selection, starters, substitutions, timeouts and game plans. In co-op the host picks the CPU opponent. Show CPU, waiting and ready indicators on each slot. A change to the format, lineup or shared rules clears ready status.
5. Start on a shared countdown. Clear held buttons at the transition so confirming ready cannot fire the opening shot.
6. Show the same score, winner and box score to everyone. Offer **Rematch**, **Back to Room** and **Leave**. A rematch needs a full room and unanimous votes.

Start with private games and temporary guest identities. Public matchmaking, chat, ranked play, persistent accounts and online Franchise leagues can be separate decisions.

## The host and the two connection options

One inline worker runs the [match](../src/online/driver.ts) in the host browser at 120 simulation steps per second. It sends a full snapshot on start, reconnect and final, with compact updates at 20 Hz during play. Inputs are sequenced and bound to the sender's room position. The [room coordinator](../src/online/hub.ts) manages the opening countdown and accepts match updates only from the host. It runs in the host browser for Internet rooms and in the [Node service](../src/online/server.ts) for relay rooms. Guest recovery uses a separate private ticket.

Internet rooms send gameplay over direct WebRTC data channels. Relay rooms forward controls and match updates over WebSockets. Both trust the host to report the result. Network delay, stability on sleeping devices and upload bandwidth still need testing on separate networks. The next improvements to consider are host migration and latency compensation.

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
| 3. Complete online matches | Finish each mode, including a timeout, a substitution and a rematch. Test a charged jump, shot release, self-header, three-point header and Alley Oop with simulated round-trip delays of 40, 100 and 180 ms. Compare every score and whistle across devices. |
| 4. Recovery and release | Disconnect during a shot, substitute for a CPU stand-in and reconnect. Verify the returning person controls the replacement. Test a host leaving, a phone going to sleep and the server being unavailable. Confirm all clients agree on the result. Verify replay playback and the most recent three-game limit. Run the existing offline tests. |

The first online release includes all three modes. The milestones are internal playtests. Before a public rollout, test direct connections across networks and measure how many rooms an optional relay can support.
