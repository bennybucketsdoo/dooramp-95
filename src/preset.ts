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
  aerial:   { spread: 4.6, lead: 3.6, entryPass: .32, pass: .39, kick: .44, shade: .03 },
}
export const DIFFICULTY = {
  rookie:  { delay: 24, look: .23, error: .54, shade: 1.85, pick: .22, contest: .33, heading: .31, gamble: 0 },
  pro:     { delay: 14, look: .38, error: .35, shade: 1.56, pick: .46, contest: .54, heading: .58, gamble: .16 },
  allstar: { delay: 8,  look: .53, error: .22, shade: 1.20, pick: .68, contest: .81, heading: .76, gamble: .28 },
}

/** Names in roster order. Jerseys, 1–10 game ratings and sprite palettes are game design choices. */
export type Bio = [name:string, number:number, speed:number, jump:number, skill:number, skin:string, hair:string]
const black='#241923', brown='#663a28', light='#a56232'
export const ROSTER: Record<Team['logo'], Bio[]> = {
  mice: [
    ['Adam Swartzfager',5,10,7,10,'#a76340',black],
    ['Ben Martinsen',95,9,8,7,'#edb780',brown],
    ['Clark Sheffield',7,7,5,5,'#cc7951',black],
    ['Jaxon Gladhart',24,8,7,8,'#f2be86',light],
    ['Frank Patrone',31,7,9,7,'#96583a',brown],
  ],
  titans: [
    ['Finn Anderegg',12,7,10,10,'#ba7144',black],
    ['Eros Mejia',33,6,8,4,'#714336',black],
    ['Ben Hoag',14,8,8,8,'#da9861',brown],
    ['Jameson Bench',23,7,9,8,'#f2bc84',light],
  ],
  kings: [
    ['Ashton Anderegg',20,9,8,10,'#814831',black],
    ['Eli Huntsman',8,8,7,8,'#f1b07f',light],
    ['Jack Baker',4,7,8,8,'#b5734f',black],
    ['Daniel Hassan',21,6,5,6,'#d28b55',brown],
  ],
  bdt: [
    ['David Anderegg',9,9,9,9,'#e1a677',brown],
    ['Devin Murray',42,6,7,5,'#935433',black],
    ['Zachary Armijo',16,9,7,8,'#6f422b',black],
    ['Aiden Shipp',11,8,8,7,'#efb47f',light],
  ],
  fredholers: [
    ['Grant Bowers',1,8,10,9,'#c98252',brown],
    ['Isaac Cameron',13,8,9,7,'#efb47f',light],
    ['Archer Rugh',3,7,6,5,'#915338',black],
    ['Isaac Solomon',30,5,7,6,'#e8a46a',brown],
  ],
}
