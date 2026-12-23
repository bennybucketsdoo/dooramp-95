# Court and flight

The simulation advances in 1/120 s steps. Positions use feet and velocities use ft/s. The origin is the center of the mat. The crossbar runs across X at Y = 11, and positive Z goes up. A player's position is the midpoint of the soles. The ball's position is its center.

The editable [game preset](../src/preset.ts) contains the dimensions, clock, movement speeds, contact strengths, reach, assistance, CPU styles and fictional player ratings. The renderer uses the same bar endpoints as the collision solver. Manual and CPU launches use a 1.15° base aim cone. Assisted launches by the controlled player use a 4.5° cone, reduced to 2.2° on drop-kicks. An active opponent between the shooter and goal, within 3.6 ft forward and 1.9 ft sideways, narrows that cone and increases the cost of poor timing. The effect scales with distance, height, defensive rating and an active block or steal. Opening attempts and free throws keep their original trajectories. The ball receives no correction after launch.

The optional landing cue solves the current free flight down to the ball radius above the local surface. It estimates the mat depression from the current players and updates with each change of velocity. It skips held balls, short hops, projected landings beyond the goal plane and distant flights. The amber mark is directly under the ball. Neither marker affects catches or collisions.

The 640 × 480 court view maps the scoring triangle onto three existing bars just below the crown of the dome. A lofted shot aims for the center of the panel, with more clearance below the crossbar on a steep descent. Movement, aim and release timing still affect the shot. The physical gap, 34-inch crossbar height and collision rules are unchanged.

During a free flight, the camera projects the ball’s actual crossing point and spreads the change in perspective along the arc. This keeps the path smooth over the rim and through the opening. The ball, streak and goal flash share that projection. The shadow stays on the grass. A block, catch or bounce ends the projection for that flight, including in replays.

During live play, releasing Shoot locks the arc to the height of the bar at that instant. The green band covers vertical speeds within 1.6 ft/s of the apex. Lift tapers linearly to zero at 9.6 ft/s in either direction. Assistance can delay the throw while preserving that input. Tips get 55% lift. The launch calculation includes aim, motion, pressure and timing, with up to 0.43 seconds of extra flight for lift. Flight is capped at 1.12 seconds and shortened close to goal. A defender can time a block in the lane even on green. Opening shots, free throws and body redirects keep their original trajectories.

## Layout choices

| Part | In-game measurement |
| --- | --- |
| Black fabric | Radius 6.2 ft |
| Springs | Through radius 6.8 ft |
| Ring and boundary cylinder | Radius 7 ft |
| Front gap | 4 ft between ring and dome |
| Crossbar | Height 34 in, half-width 2.35 ft |
| Bottom vertex | 0.15 ft above the yard |
| Dome | Center Y = 15.7 ft, radius 4.7 ft, apex 5.1 ft |
| Ball | Radius 0.31 ft as a size 3 approximation |
| Marked bars | Radius 0.075 ft including towel |

The planner supplies the 14 ft diameter, gap, crossbar height and ball size. The other dimensions are game choices. The only goal area is the strip from the front of the ring to the goal, where 7 < Y ≤ 11 ft and |X| < 2.35 ft. The referee uses the midpoint between the defender’s feet for this check. The usual takeoff and landing rules for a block apply across the court.

## Bounce, bodies and timing

The mat compresses over 16 ticks. A half-sine curve connects the downward impact speed to the next launch speed. A pump within 35 ticks of launch can add lift. If a late pump or a competing landing changes the launch, a cubic correction keeps the position and speed continuous. The visible recoil stays at the takeoff point as the player moves away. At a jump rating of 7, initial upward speed is 10.4 ft/s or 13.5 ft/s pumped. The respective heights above the bed are about 1.68 and 2.83 ft. A second player landing nearby during compression can take some of the first player's lift. The collision log preserves the two slot identifiers and the affected player's next landing records the stolen state.

Holding Jump without the ball pauses the bounce at maximum mat compression. Each tick of the hold adds power up to 72 ticks (0.6 seconds). Releasing resumes the push-off and adds up to 20% to pumped launch speed. The ball, other players and game clock keep moving. Carriers, intended pass receivers and players using the modifier keep their usual bounce.

Players choose most of their horizontal movement at takeoff. Air steering is limited. A normal launch checks its predicted landing against the rim. Pumping with outward movement allows a committed edge leap. Independent left and right sole samples record surface types at takeoff, in the air and on landing. The paired soles usually land on the same tick. The referee has separate fixtures for single-foot and staggered rulings.

Shoulder contacts exchange momentum along the line between players. A limited friction impulse reduces sideways slip. A player braced on the mat can hold their ground. Up to five separation passes resolve a crowd without repeating the impact impulse.

Energy falls during play and recovers on the bench and at breaks. Stamina 2 sets the baseline. At the same workload, players with Stamina 1 lose energy 15.2% faster and those with Stamina 3 lose it 15.2% slower. Reserves recover 1.24, 1.31 or 1.38 energy points per second of play at levels 1, 2 and 3 respectively. Neither Stamina nor current energy changes [OVR](rosters.md).

Below 45% energy, horizontal mobility decreases linearly to 90% at zero. Vertical lift still follows jump rating, timing and nearby landings. The fatigue factor increases from zero to one over this same range.

The shooting rating scales the effect of releasing above or below the ideal vertical speed. The optional meter marks speeds within 1.6 ft/s of the jump apex as on time. It reads the hand’s release event, so a buffered input can produce a different time from the original keypress.

A pass inherits a fraction of the passer’s horizontal velocity equal to `0.08 + 0.024 × (9 − Ball Control) + 0.065 × fatigue`. The Playmaker specialty multiplies that fraction by 0.45. Ball Control also affects tracking and the regrab window. Defense affects tracking, block duration and the recovery between steal attempts.

Before the ball goes live, a Pop Ups rating of 7 gives a knee reach of 0.77 ft and a head reach of 0.53 ft for pop-ups. Each point above or below 7 adds or subtracts 0.015 ft. Live headers and kicks use separate contact checks.

Held balls follow the active hand or leg anchor. A release creates a loose ball with a short per-player cooldown. Other players can still intercept it. Active regions are swept along their motion. The caller decides whether to take a catch, redirect, block, ignore the encounter or accept a passive deflection. A player’s collider approximates their reachable pose with spheres. Contact testing uses interpolated world positions even when a sprite turns or a touch occurs partway through a tick.

## Kicks and leg catches

A live low pass targets the arriving teammate’s lower leg. A drop-kick starts with a real release at 9.6 ft/s downward relative to the player. The ideal tap is seven simulation ticks before predicted arrival. A low pass allows seven ticks early to six ticks late, extending to fifteen ticks early with Kicking enabled. A Kicker receiving a low pass adds three ticks to the early window. A drop-kick allows four ticks either way, extending to seven early and six late with Kicking enabled. The swing must still intersect the ball. A moving defender can intervene.

The Spens set-down aims at the mat near the shoes. The catch uses an ankle-height reach after surface contact. A player can also scoop a loose ball near the ground. The ball follows the legs up to the knee anchor over ten ticks, or seven for a Spens specialist. Release sends the ball directly from that anchor. The Spens assist widens the leg reach and can delay an early release as the player rises from a non-live pickup.

## Flight and goal detection

Free flight uses gravity of 32.174 ft/s². Aim assistance rotates the initial velocity by a bounded angle and preserves its magnitude. During flight the ball has no target and no random success check. The first impact splits a tick, so a deflection and a second collision can occur in order.

The ball carries angular velocity. On impact, friction couples spin to tangential motion. The impulse is capped by the normal impact, allowing a glancing hit to keep moving. Roll resistance slows both translation and spin. Grass slows a rolling ball more quickly than the mat.

Each rod is a closed capsule. The sweep solves the ball's parabolic approach to that finite segment, including its end caps. A center crossing in the triangular aperture starts a pending goal. If the center retreats in front of the plane, the pending crossing clears. The goal event arrives when the sphere's rear edge clears the plane at center Y = 11.31. A graze can still fall through or bounce back according to the resulting velocity.

The optional debug view displays mat boundaries, the goal plane and clearance plane, current and launch feet, reach anchors, contact marks, approximate landing positions and the ball's unobstructed flight. The dotted forecast ends at floor height and omits future deflections.

## Verification

Run `node --test tests/physics*.test.ts tests/gameplay.physics.test.ts tests/conditioning.test.ts` in Node 24. Tests include two players carrying out a mat rebound, descending knee pop, catch, hand pass and header with center and off-center launches. Those independent physics fixtures enable contact requests directly. They exercise a lower layer than a keyboard or controller replay. Additional tests cover a complete opening throw, high-speed crossings, reversed and partial goals, motion between frames, staggered bounce energy, two overlapping blockers, rim exits and yard returns.
