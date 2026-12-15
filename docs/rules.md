# Dooramp ’95 officiating notes

League follows the [NDL Current Rules](https://www.doorampbible.com/rules) through October 3, 2026. The official page’s ten sections and dated changes were checked on December 15, 2026. The archived court description supplies the 14 ft trampoline, 4 ft gap, 34 in bar, size 3 ball, and downward triangle. Classic borrows the archived race to seven and two-point margin. Both modes use the current contact and scoring rules. Later revisions require an explicit preset update.

## Where decisions come from

The simulation reports contacts in tick and fractional-tick order. The referee reads body parts, actions, velocities, actual takeoff and landing feet, and tagged surfaces. The court reports a goal only when the trailing edge of the ball clears the triangular opening front to back. Sprite overlap has no bearing on a call.

The referee keeps the play phase, scoring eligibility, holder, possession, personal hand history, and unresolved shot separate. A loose ball can be live, a held inbound can be half-live, and an otherwise dead ground bounce can complete a released shot. Human and computer play feed the same reducer. The event journal drives the score and individual statistics. The exported `reconcile` function rebuilds both from that journal alone.

## Section checklist

Run `node --test tests/rules*.test.ts tests/qa.closecall.test.ts` from the project folder using Node 24. The numbered suites in `tests/rules.test.ts` follow the official sections. The integration, substitution and review tests exercise decisions across consecutive plays. The court tests separately exercise swept contact geometry.

| NDL section | What the fixtures check |
| --- | --- |
| 1 · Pops | Ring versus springs, rising and resting attempts, downward headers, dome kicks, live rebound surfaces, optional bricks |
| 2 · Forwarding | Tip versus catch, single foot and natural stagger, alternating steps, new reception and rebound, unchanged bobble line, legal leap, waved-off make, playable miss, Spens 2 |
| 3 · Bobbling | True release and descending regrab, grounded hold, rising acquisition, immediate recovery, shooting motion, contest, stolen bounce |
| 4 · Scoring | Hand finish, drop-kick, caught and untouched headers, glancing contact, BDT, whole crossing, ground versus mat, both launch feet, one instant win from behind |
| 5 · Free throws | Continuous awards on penalties 3, 5, 6 and 7, shooter selection, legal values, airborne release and rear landing |
| 6 · Inbounds | Entry and first jump, ring balance, both pass targets, crossing and dropping, throw back out, bounce recovery, airborne interception, delay |
| 7 · Boundaries | Plane versus ground, last touch, pickup, pullback, airborne save, kick-away, return, yard jump, single outside bobble, fresh pop |
| 8 · Penalties | Waiver and decline, technical authority, deliberate and accidental hands, NPs, moving screens, fan interference, downed player and grass exception, same-tick whistle and goal |
| 9 · Blocks | Both grounded feet, air launch and landing, provisional goaltend, horizontal trajectory, following and push exception, deflected three versus deliberate return or control, interception bobble or pass |
| 10 · Game order | Unscored opening attempt, protected rebound, quarter sequence, Ben, repeated overtime, timeouts, midair substitutions, false injury, buzzer shot, challenge limits, penalty and score corrections, Classic margin |

## Game choices and interpretations

The rulebook leaves these decisions to officials or does not give a numeric threshold. Settings shared by League and Classic are in [the preset](../src/preset.ts).

- The **clock** runs at 120 Hz. League defaults to four two-minute quarters and one-minute overtimes. Time runs during play and stops for free throws, the opening, whistles and timeouts. A shot in flight at zero may finish, including a block awaiting its landing. An unrelated collision after zero cannot create a new foul. An unresolved buzzer shot expires four seconds after release. Classic is untimed.
- **Court.** The 34 in measure is treated as the top bar’s height. Opening width, apex height, black fabric and spring radii, trajectory tolerances and the size 3 ball’s collision radius are game geometry. The black and spring surfaces count for scoring takeoff. A grounded legal block needs both feet on black.
- **Entry.** Stepping in from the yard with the ball begins the first jump. Releasing a real loose toss, mat pass, or pass before landing satisfies the first-jump requirement. A stationary inbound is treated as deliberate delay after eight seconds. A ball off the ring alone still needs a mat or spring bounce.
- **Control.** An airborne catch and release before a first landing has no new forwarding line yet. Both takeoff feet must still qualify. A natural stagger has an eight-tick allowance. A player’s own bobble preserves the original line. Receptions and rebounds establish new ones. Hand history survives passes within the same team possession and clears on a genuine change of control or new play.
- **Recovery.** A descending release must be recaptured within 42 ticks to qualify as an explosion. Immediate recovery or a legal ground exception allows 24 ticks to return to flight. An outside ground contact leaves 1.25 seconds for a save or bounce-in before the inbound is enforced. A yard jumper returning with possession must start a fresh pop sequence.
- **Redirects.** The referee compares the incoming and outgoing unit directions. It multiplies their distance by the outgoing speed. At 3.5 ft/s or more, a deliberate non-hand strike can qualify for two or three. A speed change alone cannot upgrade a shot. A glancing finish gets at most one. A legal leg throw is a separate two-point action. The local **Spens 2** rule allows a non-live ground pickup between the legs followed directly by a shot from the legs. No knee pop is required. This exception applies only to the player who secured the leg catch and only to that release. It never turns the ball live. A made Spens counts for two regardless of previous hand history. Normal takeoff and full goal clearance still apply. A three-status rear finish adds three and ends the game even if the winner still trails on points.
- **Penalty counts.** Each fouled player has a personal count. A team separately accumulates technical fouls and NPs committed against it. The categories do not pool. Each count awards at 3, 5, 6, 7 and every further infraction. Accepted illegal screens are personal fouls. Counts persist through overtime and reset on a new match. Declined calls add nothing.
- **Free throws.** An attempt starts with a setup ball. A setup alone does not exhaust hand-free eligibility. Both feet must launch from the rear part of the trampoline, behind the line at 60% of the black radius. Both feet must land on the yard behind center. A missed awarded free throw gives the opposition an inbound. At the unscored opening the shooter instead gets a protected rebound opportunity. A loose missed opening attempt has a three-second recovery window.
- Each side gets one **team timeout** in each regulation half. Unused second-half timeouts carry into overtime. A fresh possession attempt opens each overtime. The default shooting side alternates, and the reducer permits either team’s active shooter.
- The optional **Benny Buckets** rule follows Ben Martinsen (#95) on the Murray Mice. He starts and personally inbounds each regulation quarter, even if he was substituted out earlier. The override ends after the fourth quarter. It follows the club through renaming and only the home copy in a Mice mirror match.
- Teams have four players each except the five-player Murray Mice. Exactly two per team play at a time. On Team Select, a starter can trade places with a teammate. A substitution during a timeout or free throw changes the current match without changing the saved starters.
- Computer teams can call a timeout before their inbound to replace a player at or below 45% energy. They can also rotate at a free throw. A reserve must have at least 24 more energy points than the player leaving. The CPU considers its game plan when choosing a replacement. The designated shooter and a required Ben Martinsen inbound are protected. Human teams keep manual control of their substitutions.
- A **substitution** during an injury or referee timeout preserves the player’s position in flight and any current forwarding line, grounded recovery deadline, outside pickup, bobble, explosion or clamp. A pending blocker and the shooter on that jump must land before either can be replaced. Each player retains their individual statistics and personal foul history. A completed pass still earns its original passer the assist.

## Challenges and the deciding frame

Under [NDL §10.4](https://www.doorampbible.com/rules), the review window opens at the whistle. A pending penalty can be challenged before the other team decides to accept or decline. An unsuccessful review leaves that decision open. Acceptance keeps the original contact available during any remaining stoppage, including free throw selection. Choosing play-on ends the penalty review. An inbound, free throw or new overtime attempt closes the previous window. A quarter break or final whistle alone keeps the last ruling available.

Two unsuccessful normal challenges exhaust a team’s allowance for the match. After one unsuccessful challenge the team can still request a computer review. A failed computer review exhausts the allowance immediately. Both use the same measurements. A successful challenge costs nothing, and its correction cannot be applied twice.

The following details implement the game’s review procedure.

- The referee copies the deciding evidence before play resumes. For a **forwarding call**, the replay points to the launch frame, including tick zero. If the record has takeoff feet without a launch timestamp, it points to release. The later whistle tick is stored separately. A disallowed goal retains the measured feet and line separately from any credited score.
- The live **forwarding tolerance** is 0.03 ft. Review compares the original forwardmost planted foot to the recorded line at full precision. An overturn removes the make and any assist or special-win credit, keeps the attempt, adds a turnover, restores the stopped clock and awards the proper inbound. Forwarding leaves free throw counters unchanged.
- A **penalty review** uses the contact at the whistle. Contrary facts can show a forced screen, incidental contact, an accidental hand touch, airborne release or a legal save. The save check measures sole positions against the fabric and spring radii. Missing or unrelated evidence leaves a call in place. An overturned penalty cancels its free throw, reverses only the personal or team count and statistics actually charged, and returns possession to the wrongly penalized team for an inbound.
- If a released ball **fully crosses in the whistle tick** and no landing decision is outstanding, reversing the whistle applies the ordinary scoring and inbound rules once. A shot after zero cannot be newly initiated. A corrected tie at the end of regulation or overtime opens another overtime. A result that still stands keeps the original final whistle.

The recorded-input rally in `tests/qa.closecall.test.ts` checks the measured takeoff against the replay and reproduces a successful forwarding challenge. The independent fixtures in `tests/rules.review.test.ts` also supply mistaken official calls with contrary physical evidence. Those fixtures model rare officiating errors that the normal contact classifier often avoids.

## Scope of the evidence

The automated contact fixtures establish referee behavior independently of player dexterity or camera position. They include rare calls such as interference, forced versus moving screens, a pushed defender clearing the lane, and a downed save. Some of these need explicit evidence from an official or a fixture. A passing fixture does not imply a dedicated controller move, a simulated spectator collision, or a human playtest.
