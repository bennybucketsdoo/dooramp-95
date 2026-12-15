import type {Team} from './shared.ts'

/** League and Classic share one court. World measurements in feet, velocities in ft/s. */
export const HZ = 120
export const DT = 1 / HZ
export const COURT = {
  black: 6.2, springs: 6.8, ring: 7, goalY: 11, top: 34 / 12,
  tip: 0.15, halfWidth: 2.35, bar: 0.075, ball: 0.31,
  domeY: 15.7, domeRadius: 4.7, domeHeight: 5.1,
  gravity: 32.174, launch: 10.4, pump: 13.5, compressionTicks: 16,
  cos: 0.7771459615, sin: 0.629320391, // camera yaw 39 degrees
}
export const PRESET = {
  edition: '2026-10-03', quarter: 120, overtime: 60, classicTarget: 7, margin: 2,
  inputBuffer: 20, reviewTolerance: 0.03, redirectDelta: 3.5, delaySeconds: 8,
  liveLineTolerance: 0.03, bricks: false, replaySeconds: 9,
  saveSeconds:1.25, openingSeconds:3, lineStaggerTicks:8, recoveryTicks:24,
  ftRearRatio:0.6, explosionTicks:42, hornSeconds:4,
}

/** Physical calibration chosen for this game. */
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

/** Player movement, release timing and shooting assistance. */
export const TIMING = {
  shootSpeed:26, headerSpeed:24.5, redirectSpeed:28, baseCone:1.15, assistedCone:4.5,
  explosionFlight:.148, explosionLock:10, explosionCatch:18,
  approachSeconds:.105, assistedBobble:.21, practiceRate:.7,
  whistleSeconds:2.15, periodSeconds:3.5, penaltySeconds:3, exhibitionSeconds:1,
}

/** Tactical choices only. No difficulty changes the contact geometry. */
export const STYLES: Record<Team['style'], {
  spread: number; lead: number; entryPass: number; pass: number; kick: number; shade: number
}> = {
  pace:     { spread: 4.7, lead: 3.3, entryPass: .21, pass: .30, kick: .33, shade: -.08 },
  power:    { spread: 4.3, lead: 2.8, entryPass: .27, pass: .22, kick: .51, shade: .05 },
  passing:  { spread: 4.4, lead: 3.8, entryPass: .35, pass: .51, kick: .17, shade: .18 },
  pressure: { spread: 4.0, lead: 2.4, entryPass: .26, pass: .28, kick: .33, shade: -.12 },
}
export const DIFFICULTY = {
  rookie:  { delay: 24, look: .23, error: .54, shade: 1.85, pick: .22, contest: .33, heading: .31, gamble: 0 },
  pro:     { delay: 14, look: .38, error: .35, shade: 1.56, pick: .46, contest: .54, heading: .58, gamble: .16 },
  allstar: { delay: 8,  look: .53, error: .22, shade: 1.20, pick: .68, contest: .81, heading: .76, gamble: .28 },
}

/** Fictional rosters. Ratings use the 1–10 scale displayed on Team Select. */
type Bio = [name:string, number:number, speed:number, jump:number, skill:number, skin:string, hair:string]
const black='#241923', brown='#663a28', light='#a56232'
export const ROSTER: Record<Team['logo'], Bio[]> = {
  mice: [
    ['Ellis',5,10,7,8,'#a76340',black], ['Boone',24,9,8,7,'#edb780',brown], ['Miles',7,9,6,9,'#cc7951',black],
  ],
  titans: [
    ['Grant',12,7,10,8,'#ba7144',black], ['Tate',33,6,10,8,'#714336',black], ['Diaz',14,8,8,8,'#da9861',brown],
  ],
  kings: [
    ['Banks',20,7,7,10,'#814831',black], ['Hart',8,8,8,9,'#f1b07f',light], ['Vega',4,8,6,10,'#b5734f',black],
  ],
  bdt: [
    ['Dunn',9,9,8,8,'#e1a677',brown], ['Marsh',42,7,9,8,'#935433',black], ['King',16,9,7,8,'#6f422b',black],
  ],
}
