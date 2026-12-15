# Court and flight

The simulation advances in 1/120 s steps. Positions use feet and velocities use ft/s. The origin is the center of the mat. The crossbar runs across X at Y = 11, and positive Z goes up. A player's position is the midpoint of the soles. The ball's position is its center.

The editable [game preset](../src/preset.ts) contains the dimensions, clock, movement speeds, contact strengths, reach, assistance, CPU styles and fictional player ratings. The renderer uses the same bar endpoints as the collision solver. Manual and CPU launches use a 1.15° base aim cone. Assisted launches by the controlled player use a 4.5° cone. The ball receives no correction after launch.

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

The planner supplies the 14 ft diameter, gap, crossbar height and ball size. The other dimensions are game choices. For officiating, the central strip beyond Y = 7 spans the width of the goal. Adjacent red areas run from Y = 6.2 to 11 outside the boundary cylinder and within 4.7 ft of the middle. The referee still tests the shot, feet and applicable exceptions. The optional brick rebound wall occupies X = −9.2 from Y = −1 to 9, with a height of 3.6 ft.

## Bounce, bodies and timing

The black bed stores a half-sine compression for 16 ticks, and a press within 35 ticks of launch can add lift. At a jump rating of 7, initial upward speed is 10.4 ft/s or 13.5 ft/s pumped. The respective heights above the bed are about 1.68 and 2.83 ft. A second player landing nearby during compression can take some of the first player's lift. The collision log preserves the two slot identifiers and the affected player's next landing records the stolen state.

Players choose most of their horizontal movement at takeoff. Air steering is limited. A normal launch checks its predicted landing against the rim. Pumping with outward movement allows a committed edge leap. Independent left and right sole samples record surface types at takeoff, in the air and on landing. The paired soles usually land on the same tick. The referee has separate fixtures for single-foot and staggered rulings.

Held balls follow the active hand or leg anchor. A release creates a loose ball with a short per-player cooldown. Other players can still intercept it. Active regions are swept along their motion. The caller decides whether to take a catch, redirect, block, ignore the encounter or accept a passive deflection. A player’s collider approximates their reachable pose with spheres. Contact testing uses interpolated world positions even when a sprite turns or a touch occurs partway through a tick.

## Flight and goal detection

Free flight uses gravity of 32.174 ft/s². Aim assistance rotates the initial velocity by a bounded angle and preserves its magnitude. During flight the ball has no target and no random success check. The first impact splits a tick, so a deflection and a second collision can occur in order.

Each rod is a closed capsule. The sweep solves the ball's parabolic approach to that finite segment, including its end caps. A center crossing in the triangular aperture starts a pending goal. If the center retreats in front of the plane, the pending crossing clears. The goal event arrives when the sphere's rear edge clears the plane at center Y = 11.31. A graze can still fall through or bounce back according to the resulting velocity.

The optional debug view displays mat boundaries, the goal plane and clearance plane, current and launch feet, reach anchors, contact marks, approximate landing positions and the ball's unobstructed flight. The dotted forecast ends at floor height and omits future deflections.

## Verification

Run `node --test tests/physics*.test.ts` in Node 24. Tests include two players carrying out a mat rebound, descending knee pop, catch, hand pass and header with center and off-center launches. Those independent physics fixtures enable contact requests directly. They exercise a lower layer than a keyboard or controller replay. Additional tests cover a complete opening throw, high-speed crossings, reversed and partial goals, motion between frames, staggered bounce energy, two overlapping blockers, rim exits and yard returns.
