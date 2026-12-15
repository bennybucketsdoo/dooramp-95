/** Game tuning, not measurements from the rulebook. See COURT for common dimensions. */
export const PHYSICS = {
  matSpeed: 6.9, yardSpeed: 7.8, speedRating: .03, jumpRating: .018,
  yardAcceleration: 42, airAcceleration: 5.25, airDrag: .12,
  yardLeap: 8.7, awayLimit: 9.7, approach: 10.2,
  pumpWindow: 35, springScale: .84, carry: .17,
  safeMargin: .37, shoulderWidth: 1.24,
  stealRadius: 3.65, stealWindow: 11, stealScale: .62, boostScale: 1.075,
  matRestitution: .76, springRestitution: .61, groundRestitution: .48,
  ringRestitution: .69, barRestitution: .78, wallRestitution: .72, bodyRestitution: .48,
  wallX: -9.2, wallStartY: -1, wallEndY: 9, wallHeight: 3.6,
  reachRadii: { hands: .98, head: .54, knee: .63, foot: .66, torso: .55, rear: .64, legs: .55 },
  nominalShotSpeed: 25, momentumXY: .17, momentumZ: .15, timingError: 2.5, assistLimit: 5,
}
