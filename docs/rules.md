# Dooramp ’95 officiating notes

League follows the [NDL Current Rules](https://www.doorampbible.com/rules) through October 3, 2026. The official page’s ten sections and dated changes were checked on December 15, 2026. The archived court description supplies the 14 ft trampoline, 4 ft gap, 34 in bar, size 3 ball, and downward triangle. Classic borrows the archived race to seven and two-point margin. Both modes use the current contact and scoring rules. Later revisions require an explicit preset update.

## Where decisions come from

The simulation reports contacts in tick and fractional-tick order. The referee reads body parts, actions, velocities, actual takeoff and landing feet, and tagged surfaces. The court reports a goal only when the trailing edge of the ball clears the triangular opening front to back. Sprite overlap has no bearing on a call.

The referee keeps the play phase, scoring eligibility, holder, possession, personal hand history, and unresolved shot separate. A loose ball can be live, a held inbound can be half-live, and an otherwise dead ground bounce can complete a released shot. Human and computer play feed the same reducer. The event journal drives the score and individual statistics. The exported `reconcile` function rebuilds both from that journal alone.

## Section checklist

Run `node --test tests/rules.test.ts` from the project folder using Node 24. Each suite has the corresponding section number. The court tests separately exercise swept contact geometry.

| NDL section | What the fixtures check |
| --- | --- |
| 1 · Pops | Ring versus springs, rising and resting attempts, downward headers, dome kicks, live rebound surfaces, optional bricks |
| 2 · Forwarding | Tip versus catch, single foot and natural stagger, alternating steps, new reception and rebound, unchanged bobble line, legal leap, waved-off make, playable miss, Spens 2 |
| 3 · Bobbling | True release and descending regrab, grounded hold, rising acquisition, immediate recovery, shooting motion, contest, stolen bounce |
| 4 · Scoring | Hand finish, drop-kick, caught and untouched headers, glancing contact, BDT, whole crossing, ground versus mat, both launch feet, one instant win from behind |
| 5 · Free throws | Continuous awards on penalties 3, 5, 6 and 7, shooter selection, legal values, airborne release and rear landing |
| 6 · Inbounds | Entry and first jump, ring balance, both pass targets, crossing and dropping, throw back out, bounce recovery, airborne interception, delay |
| 7 · Boundaries | Plane versus ground, last touch, pickup, pullback, airborne save, kick-away, return, yard jump, single outside bobble, fresh pop |
| 8 · Penalties | Waiver and decline, technical authority, deliberate and accidental hands, NPs, moving screens, fan interference, downed player and grass exception |
| 9 · Blocks | Both grounded feet, air launch and landing, provisional goaltend, horizontal trajectory, following and push exception, deflected three versus deliberate return or control, interception bobble or pass |
| 10 · Game order | Unscored opening attempt, protected rebound, quarter sequence, Ben, repeated overtime, timeouts, reserve eligibility, false injury, buzzer shot, challenge limits, exact overturn, Classic margin |

## Game choices and interpretations

The rulebook leaves these decisions to officials or does not give a numeric threshold. Settings shared by League and Classic are in [the preset](../src/preset.ts).

- **Timing.** The fixed step is 120 Hz. League defaults to four two-minute quarters and one-minute overtimes. The clock runs during play and stops for free throws, the opening, whistles and timeouts. A shot in flight at zero may finish. A loose miss has a four-second upper bound at the horn. Classic is untimed.
- **Court.** The 34 in measure is treated as the top bar’s height. Opening width, apex height, black fabric and spring radii, trajectory tolerances and the size 3 ball’s collision radius are game geometry. The black and spring surfaces count for scoring takeoff. A grounded legal block needs both feet on black.
- **Entry.** Stepping in from the yard with the ball begins the first jump. Releasing a real loose toss, mat pass, or pass before landing satisfies the first-jump requirement. A stationary inbound is treated as deliberate delay after eight seconds. A ball off the ring alone still needs a mat or spring bounce.
- **Control.** An airborne catch and release before a first landing has no new forwarding line yet. Both takeoff feet must still qualify. A natural stagger has an eight-tick allowance. A player’s own bobble preserves the original line. Receptions and rebounds establish new ones. Hand history survives passes within the same team possession and clears on a genuine change of control or new play.
- **Recovery.** A descending release must be recaptured within 42 ticks to qualify as an explosion. Immediate recovery or a legal ground exception allows 24 ticks to return to flight. An outside ground contact leaves 1.25 seconds for a save or bounce-in before the inbound is enforced. A yard jumper returning with possession must start a fresh pop sequence.
- **Redirects.** The referee compares the incoming and outgoing unit directions. It multiplies their distance by the outgoing speed. At 3.5 ft/s or more, a deliberate non-hand strike can qualify for two or three. A speed change alone cannot upgrade a shot. A glancing finish gets at most one. A legal leg throw is a separate two-point action. A three-status rear finish adds three and ends the game even if the winner still trails on points.
- **Penalty counts.** Each fouled player has a personal count. A team separately accumulates technical fouls and NPs committed against it. The categories do not pool. Each count awards at 3, 5, 6, 7 and every further infraction. Accepted illegal screens are personal fouls. Counts persist through overtime and reset on a new match. Declined calls add nothing.
- **Free throws.** An attempt starts with a setup ball. A setup alone does not exhaust hand-free eligibility. Both feet must launch from the rear part of the trampoline, behind the line at 60% of the black radius. Both feet must land on the yard behind center. A missed awarded free throw gives the opposition an inbound. At the unscored opening the shooter instead gets a protected rebound opportunity. A loose missed opening attempt has a three-second recovery window.
- **Reviews.** A live forwarding decision gives 0.03 ft of observation tolerance. A challenge remeasures the original takeoff feet against the recorded line without tolerance. An overturn removes the make and dependent credit, keeps the attempt, adds a turnover, restores the stopped clock and awards the proper inbound. Forwarding does not increment any free throw counter. Other calls stand when there is no contrary measured evidence. A restart closes the review window. A failed computer review exhausts both challenges.
- **Administration.** One team timeout is available in each regulation half. Unused second-half timeouts carry into overtime. A fresh possession attempt opens each overtime. The default shooting side alternates, and the reducer permits either team’s active shooter. Ben’s regulation override ends after the fourth quarter.

## Scope of the evidence

The automated contact fixtures establish referee behavior independently of player dexterity or camera position. They include rare calls such as interference, forced versus moving screens, a pushed defender clearing the lane, and a downed save. Some of these need explicit evidence from an official or a fixture. A passing fixture does not imply a dedicated controller move, a simulated spectator collision, or a human playtest.
