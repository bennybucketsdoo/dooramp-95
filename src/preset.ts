import type {Signature,Team} from './shared.ts'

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
  liveLineTolerance: 0.03, replaySeconds: 9,
  saveSeconds:1.25, openingSeconds:3, lineStaggerTicks:8, recoveryTicks:24,
  ftRearRatio:0.6, explosionTicks:42, hornSeconds:4,
}

/** Physical calibration chosen for this game. */
export const PHYSICS = {
  matSpeed: 6.9, yardSpeed: 7.8, speedRating: .03, jumpRating: .018,
  yardAcceleration: 42, airAcceleration: 5.25, airDrag: .12,
  fatigueThreshold: 45, fatigueLoss: .10,
  yardLeap: 8.7, awayLimit: 9.7, approach: 10.2,
  pumpWindow: 35, springScale: .84, carry: .17,
  safeMargin: .37, shoulderWidth: 1.24,
  shoulderRestitution: .05, shoulderFriction: .12, shoulderPasses: 5,
  stealRadius: 3.65, stealWindow: 11, stealScale: .62, boostScale: 1.075,
  matRestitution: .76, springRestitution: .61, groundRestitution: .48,
  ringRestitution: .69, barRestitution: .78, wallRestitution: .72, bodyRestitution: .48,
  // Tangential grip at impact, Coulomb friction limit, and rolling resistance.
  fabricGrip: .075, grassGrip: .275, hardGrip: .05, contactFriction: .24,
  grassRoll: .12, fabricRoll: .055, releaseRoll: .2, redirectTorque: .12,
  matRecoil: .33, maxRecoil: 3, minBounce: .55, maxLiftRatio: 1.1,
  reachRadii: { hands: .98, head: .54, knee: .63, foot: .66, torso: .55, rear: .64, legs: .55 },
  nominalShotSpeed: 25, momentumXY: .17, momentumZ: .15, timingError: 2.5, assistLimit: 5,
}

/** Player movement, release timing and shooting assistance. */
export const TIMING = {
  shootSpeed:26, headerSpeed:24.5, redirectSpeed:28, baseCone:1.15, assistedCone:4.5,
  explosionFlight:.148, explosionLock:10, explosionCatch:18,
  approachSeconds:.105, assistedBobble:.21, practiceRate:.7,
  kickLead:7, kickWindow:7, assistedKickWindow:15, scoopTicks:10,
  dropSpeed:9.6, dropWindow:4, assistedDropWindow:7,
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
// Keep an Easy player's teammate responsive to cuts and defensive switches.
export const EASY_TEAMMATE = {
  delay: 24, look: .23, error: .54, shade: 1.85, pick: .22, contest: .33, heading: .03, gamble: 0,
}
export const DIFFICULTY = {
  rookie:  { delay: 32, look: .17, error: .84, shade: 2.35, pick: .10, contest: .16, heading: .03, gamble: 0 },
  pro:     { delay: 14, look: .38, error: .35, shade: 1.56, pick: .46, contest: .54, heading: .06, gamble: .16 },
  allstar: { delay: 8,  look: .53, error: .22, shade: 1.20, pick: .68, contest: .81, heading: .09, gamble: .28 },
}

/** Names in roster order. Jerseys, 1–10 game ratings and sprite palettes are game design choices. */
export type Bio = [name:string, number:number, speed:number, jump:number, shooting:number,
  passing:number, defense:number, control:number, stamina:number, signature:Signature, skin:string, hair:string]
// One 100-point summary of the seven attributes. Shooting and ball control
// each count twice. OVR is display-only and never adds a second skill bonus.
export function overall([,,speed,jump,shooting,passing,defense,control,stamina]:Bio){
  return Math.round(10*(speed+jump+2*shooting+passing+defense+2*control+stamina)/9)
}
const black='#241923', brown='#663a28', light='#a56232'
export const ROSTER: Record<Team['logo'], Bio[]> = {
  mice: [
    ['Adam Swartzfager',5,10,7,10,9,7,10,10,'snap','#a76340',black],
    ['Ben Martinsen',95,9,8,7,8,7,9,8,'glide','#edb780',brown],
    ['Clark Sheffield',7,7,5,5,5,7,5,6,'scissor','#cc7951',black],
    ['Jaxon Gladhart',24,8,7,8,9,6,8,8,'arch','#f2be86',light],
    ['Frank Patrone',31,7,9,7,6,9,7,8,'windmill','#96583a',brown],
  ],
  titans: [
    ['Finn Anderegg',12,7,10,10,8,10,9,9,'windmill','#ba7144',black],
    ['Eros Mejia',33,6,8,4,5,6,5,6,'arch','#714336',black],
    ['Ben Hoag',14,8,8,8,7,8,8,9,'scissor','#da9861',brown],
    ['Jameson Bench',23,7,9,8,6,9,8,7,'snap','#f2bc84',light],
  ],
  kings: [
    ['Ashton Anderegg',20,9,8,10,10,8,10,8,'glide','#814831',black],
    ['Eli Huntsman',8,8,7,8,10,6,8,8,'snap','#f1b07f',light],
    ['Jack Baker',4,7,8,8,8,9,7,7,'arch','#b5734f',black],
    ['Daniel Hassan',21,6,5,6,7,4,6,6,'windmill','#d28b55',brown],
  ],
  bdt: [
    ['David Anderegg',9,9,9,9,8,10,8,10,'scissor','#e1a677',brown],
    ['Devin Murray',42,6,7,5,5,8,4,6,'snap','#935433',black],
    ['Zachary Armijo',16,9,7,8,7,9,8,7,'glide','#6f422b',black],
    ['Aiden Shipp',11,8,8,7,7,8,7,10,'windmill','#efb47f',light],
  ],
  fredholers: [
    ['Grant Bowers',1,8,10,9,9,8,9,10,'arch','#c98252',brown],
    ['Isaac Cameron',13,8,9,7,9,7,8,7,'windmill','#efb47f',light],
    ['Archer Rugh',3,7,6,5,5,5,7,6,'glide','#915338',black],
    ['Isaac Solomon',30,5,7,6,6,5,6,7,'scissor','#e8a46a',brown],
  ],
  mice25: [
    ['Adam Swartzfager',5,9,8,10,9,8,10,9,'snap','#a76340',black],
    ['Ben Martinsen',95,7,6,5,6,5,7,6,'glide','#edb780',brown],
    ['Orion Anderegg',22,7,7,6,5,5,5,6,'windmill','#dc935c',brown],
    ['Isaac Cameron',13,6,7,5,7,5,6,6,'windmill','#efb47f',light],
    ['Frank Patrone',31,5,7,5,5,8,5,6,'windmill','#96583a',brown],
  ],
  reapers: [
    ['Ashton Anderegg',20,9,9,9,10,8,9,9,'glide','#814831',black],
    ['Eli Huntsman',8,7,5,5,8,4,6,6,'snap','#f1b07f',light],
    ['Jaxon Gladhart',24,7,5,6,7,5,6,6,'arch','#f2be86',light],
    ['Zachary Armijo',16,8,8,8,6,9,8,7,'glide','#6f422b',black],
  ],
  jackracker: [
    ['Jack Baker',4,6,7,5,5,7,5,6,'arch','#b5734f',black],
    ['Finn Anderegg',12,7,9,8,7,9,8,8,'windmill','#ba7144',black],
    ['Cooper Armijo',18,6,6,6,5,6,7,5,'scissor','#bd7842',black],
    ['Archer Rugh',3,6,6,5,5,5,7,6,'glide','#915338',black],
  ],
  bobblers: [
    ['Owen Buckwalter',10,9,9,10,9,8,9,9,'snap','#c88351',brown],
    ['Grant Bowers',1,8,9,8,7,7,8,9,'arch','#c98252',brown],
    ['Owen Simmons',11,6,5,6,8,5,6,6,'glide','#975739',black],
    ['Liam Cook',34,5,7,5,5,8,5,7,'scissor','#f0ad75',light],
    ['Max Goodman',2,7,6,6,5,5,7,7,'windmill','#b77249',brown],
  ],
  vatos: [
    ['Marcus Lopez',3,9,7,8,8,7,7,8,'snap','#bb744e',black],
    ['Bernardo Lopez',15,7,7,8,9,7,8,8,'glide','#d3915e',brown],
    ['Pedro Martinez',20,7,6,5,5,6,6,6,'windmill','#844831',black],
    ['Dan Johnson',41,5,7,5,5,8,4,6,'arch','#f2be86',light],
    ['Denize Rodrigez',6,7,5,6,5,6,7,6,'scissor','#a76340',brown],
  ],
  sharks: [
    ['Henry Richeston',2,9,10,9,8,10,8,9,'windmill','#ba7144',black],
    ['Tony Johnston',11,10,8,10,9,8,10,8,'snap','#edb780',brown],
    ['Joseph Garig',23,8,7,7,9,7,8,8,'glide','#975739',black],
    ['Nate Clackston',14,7,9,8,7,8,7,8,'scissor','#f2be86',light],
    ['Mack Diaz',33,6,7,5,5,7,6,6,'arch','#c98252',black],
    ['Richard Long',45,6,8,5,5,5,5,6,'windmill','#814831',brown],
  ],
  berries: [
    ['Alwick Inglewood',8,8,7,8,9,7,8,7,'glide','#96583a',black],
    ['Marcus Eubanc',24,9,10,10,8,8,9,9,'arch','#a76340',brown],
    ['Wyatt Thorn',16,5,6,5,7,7,5,6,'snap','#f0ad75',light],
    ['Finn Patch',4,7,6,5,6,5,6,7,'scissor','#d28b55',brown],
    ['Cole Mullberry',32,6,5,6,5,4,6,7,'glide','#ba7144',black],
  ],
  hoppers: [
    ['Dakary Simmons',1,10,10,9,8,8,9,9,'windmill','#814831',black],
    ['Chase Clover',13,8,9,8,6,7,8,8,'scissor','#efb47f',brown],
    ['Jett Clover',31,8,7,5,4,5,4,6,'glide','#e1a677',brown],
    ['Blake Reed',55,5,7,5,6,8,4,6,'arch','#b5734f',black],
  ],
  kruck: [
    ['Doofus Kruckbuckle',99,7,9,8,6,9,7,8,'arch','#c98252',light],
    ['Casey Watson',17,6,6,5,7,5,5,6,'glide','#714336',black],
    ['Milo Ryder',27,7,5,6,5,5,6,6,'snap','#edb780',brown],
    ['Axel Buckett',44,5,8,5,5,5,6,6,'windmill','#ba7144',black],
  ],
  scooters: [
    ['David Anderegg',9,9,9,9,8,10,8,10,'scissor','#e1a677',brown],
    ['Creighton Strong',21,9,10,10,8,9,9,8,'windmill','#a76340',black],
    ['Tim Spens',7,9,9,10,9,7,10,9,'glide','#edb780',brown],
    ['Tim Daley',18,8,7,8,9,7,8,8,'snap','#844831',black],
    ['John Spens',22,8,8,8,7,6,9,8,'scissor','#e1a677',brown],
    ['Brett Gold',34,7,8,7,6,9,7,9,'arch','#f2bc84',light],
    ['Joey Anderson',10,9,7,8,7,7,8,8,'snap','#b5734f',black],
    ['Jordan Nelson',5,7,5,6,6,5,6,6,'glide','#efb47f',brown],
  ],
}
