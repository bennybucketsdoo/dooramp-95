import type {Signature,Stamina,Team} from './shared.ts'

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
  reviewTolerance: 0.03, redirectDelta: 3.5, delaySeconds: 8,
  replaySeconds: 9,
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
  jumpChargeTicks: Math.round(.6 * HZ), jumpChargeBoost: .2,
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
  kickLead:7, scoopTicks:10,
  whistleSeconds:2.15, periodSeconds:3.5, penaltySeconds:3, exhibitionSeconds:1,
}

// The Winterdome show plays three eight-count phrases at halftime.
export const WINTER_BEAT = TIMING.periodSeconds / 8

/** Tactical choices only. No difficulty changes the contact geometry. */
export const STYLES: Record<Team['style'], {
  spread: number; lead: number; entryPass: number; pass: number; two: number; shade: number
}> = {
  pace:     { spread: 4.7, lead: 3.3, entryPass: .21, pass: .30, two: .33, shade: -.08 },
  power:    { spread: 4.3, lead: 2.8, entryPass: .27, pass: .22, two: .51, shade: .05 },
  passing:  { spread: 4.4, lead: 3.8, entryPass: .35, pass: .51, two: .17, shade: .18 },
  pressure: { spread: 4.0, lead: 2.4, entryPass: .26, pass: .28, two: .33, shade: -.12 },
  aerial:   { spread: 4.6, lead: 3.6, entryPass: .32, pass: .39, two: .44, shade: .03 },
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

/** Six 0–10 skills, followed by a separate 1–3 stamina level. */
export type Bio = [name:string, number:number, speed:number, jump:number, shooting:number,
  popUps:number, defense:number, control:number, stamina:Stamina, signature:Signature, skin:string, hair:string,
  rookieSeed?:number, mysteryDecline?:number]
export const MYSTERY_PLAYER='Mickey Houston'
export const FREDDIE='Freddie Johnson'
export const BRET_GOLD='Bret Gold'
export const LEGACY_GOLD='Brett Gold' // Player ID in earlier franchise saves and recordings.
// A spelling correction should leave seeded careers and mannerisms unchanged.
export const playerSeedName=(name:string)=>name===BRET_GOLD?LEGACY_GOLD:name

// Menus and Season Mode share the same weighted average, rounded once out of 100.
export function overall([,,speed,jump,shooting,popUps,defense,control]:Bio){
  const weighted=speed+jump+2*shooting+popUps+2*defense+1.5*control
  return Math.round(10*weighted/8.5)
}
const black='#241923', brown='#663a28', light='#a56232'
export const ROSTER: Record<Team['logo'], Bio[]> = {
  mice: [
    ['Adam Swartzfager',5,9,10,9,10,10,10,3,'snap','#a76340',black],
    ['Ben Martinsen',95,7,7,6,7,8,6,2,'glide','#edb780',brown],
    ['Clark Sheffield',7,4,5,5,3,4,3,2,'scissor','#cc7951',black],
    ['Jaxon Gladhart',24,6,6,7,7,7,6,3,'arch','#f2be86',light],
    ['Frank Patrone',31,6,6,6,5,6,5,2,'windmill','#96583a',brown],
  ],
  titans: [
    ['Finn Anderegg',12,8,8,10,9,8,9,3,'windmill','#ba7144',black],
    ['Eros Mejia',33,6,6,6,5,5,5,3,'arch','#714336',black],
    ['Ben Hoag',14,6,8,6,6,5,6,2,'scissor','#da9861',brown],
    ['Jameson Bench',23,6,6,7,6,7,6,3,'snap','#f2bc84',light],
  ],
  kings: [
    ['Ashton Anderegg',20,10,9,9,10,9,10,3,'glide','#814831',black],
    ['Eli Huntsman',8,7,7,5,6,8,7,3,'snap','#f1b07f',light],
    ['Jack Baker',4,8,7,7,7,6,7,3,'arch','#b5734f',black],
    ['Daniel Hassan',21,5,5,6,3,5,3,2,'windmill','#d28b55',brown],
  ],
  bdt: [
    ['David Anderegg',9,9,10,10,10,9,10,3,'scissor','#e1a677',brown],
    ['Devin Murray',42,4,5,3,3,3,4,1,'snap','#935433',black],
    ['Zachary Armijo',16,3,3,8,8,5,7,2,'glide','#6f422b',black],
    ['Aiden Shipp',11,6,6,5,2,6,3,2,'windmill','#efb47f',light],
  ],
  fredholers: [
    ['Grant Bowers',1,7,8,8,9,6,9,2,'arch','#c98252',brown],
    ['Isaac Cameron',13,6,7,7,7,6,7,3,'windmill','#efb47f',light],
    ['Archer Rugh',3,3,4,2,2,2,2,1,'glide','#915338',black],
    ['Isaac Solomon',30,4,5,3,4,3,3,2,'scissor','#e8a46a',brown],
  ],
  mice25: [
    ['Adam Swartzfager',5,8,9,9,9,8,9,3,'snap','#a76340',black],
    ['Ben Martinsen',95,6,6,4,4,9,4,2,'glide','#edb780',brown],
    ['Orion Anderegg',22,2,2,1,1,1,1,1,'windmill','#dc935c',brown],
    ['Isaac Cameron',13,6,6,5,5,6,5,3,'windmill','#efb47f',light],
    ['Frank Patrone',31,5,6,3,3,5,4,2,'windmill','#96583a',brown],
  ],
  reapers: [
    ['Ashton Anderegg',20,10,9,9,9,8,9,3,'glide','#814831',black],
    ['Eli Huntsman',8,6,6,3,4,5,5,2,'snap','#f1b07f',light],
    ['Jaxon Gladhart',24,6,6,6,5,5,6,3,'arch','#f2be86',light],
    ['Zachary Armijo',16,3,4,7,7,5,6,2,'glide','#6f422b',black],
  ],
  jackracker: [
    ['Finn Anderegg',12,8,7,8,8,7,8,2,'windmill','#ba7144',black],
    ['Jack Baker',4,5,6,4,3,3,3,2,'arch','#b5734f',black],
    ['Cooper Armijo',18,1,1,2,1,6,1,1,'scissor','#bd7842',black],
    ['Archer Rugh',3,3,4,2,1,1,1,1,'glide','#915338',black],
  ],
  bobblers: [
    ['Owen Buckwalter',10,8,8,8,9,7,8,3,'snap','#c88351',brown],
    ['Grant Bowers',1,8,8,8,8,7,8,3,'arch','#c98252',brown],
    ['Owen Simmons',11,5,6,5,5,4,5,1,'glide','#975739',black],
    ['Liam Cook',34,6,6,6,7,5,6,3,'scissor','#f0ad75',light],
    ['Max Goodman',2,5,7,4,3,4,3,3,'windmill','#b77249',brown],
  ],
  vatos: [
    ['Marcus Lopez',3,9,8,9,8,8,9,3,'snap','#bb744e',black],
    ['Bernardo Lopez',15,6,6,6,7,5,8,2,'glide','#d3915e',brown],
    ['Pedro Martinez',20,7,6,5,5,6,6,1,'windmill','#844831',black],
    ['Dan Johnson',41,5,7,5,5,8,4,1,'arch','#f2be86',light],
    ['Denize Rodrigez',6,8,7,8,8,7,8,2,'scissor','#a76340',brown],
    ['Ben Quadernos',12,8,8,7,7,6,7,2,'scissor','#ce885e',black],
  ],
  sharks: [
    ['Henry Richeston',2,9,10,10,10,10,10,3,'windmill','#ba7144',black],
    ['Tony Johnston',11,10,9,10,10,9,10,2,'snap','#edb780',brown],
    ['Joseph Garig',23,10,9,10,10,10,9,2,'glide','#975739',black],
    ['Nate Clackston',14,9,10,10,9,9,10,2,'scissor','#f2be86',light],
    ['Mack Diaz',33,9,9,9,9,10,10,1,'arch','#c98252',black],
    ['Richard Long',45,9,10,10,10,8,10,1,'windmill','#814831',brown],
    ['Benson Macklemore',12,9,8,10,8,8,9,2,'snap','#dc9b70',brown],
    ['Rodrick Hemsworth',32,8,9,7,9,8,7,2,'glide','#96583a',black],
  ],
  berries: [
    ['Alwick Inglewood',8,9,8,8,9,8,10,2,'glide','#96583a',black],
    ['Marcus Eubanc',24,9,10,10,9,9,10,3,'arch','#a76340',brown],
    ['Arnold Smitts',16,8,8,7,8,8,8,2,'snap','#b77653',black],
    ['Kenny Smith',4,7,7,7,6,6,6,2,'scissor','#d79062',brown],
    ['Thannagon Inglewood',32,3,3,2,2,2,3,1,'glide','#713e32',black],
    ['Carter Thompson',11,5,4,6,4,4,4,2,'snap','#efb47f',light],
    ['Tyler Thueson',2,2,2,0,0,3,0,1,'arch','#ca8752',brown],
  ],
  hoppers: [
    ['Dakary Simons',1,10,10,10,10,9,10,3,'windmill','#814831',black],
    ['Markus Johnson',13,9,9,9,8,10,10,3,'scissor','#edb597',brown],
    ['Zach Collier',31,8,7,9,7,7,8,2,'snap','#ac6641',black],
    ['Max Culligan',55,6,7,6,7,8,6,2,'arch','#784333',black],
    ['Langston Crawford',6,6,6,6,6,6,6,2,'glide','#efb47f',light],
    ['Isaac Smith',11,6,6,5,6,5,6,2,'scissor','#c88b64',brown],
  ],
  kruck: [
    ['Doofus Kruckbuckles',99,7,9,8,6,9,7,2,'arch','#c98252',light],
    ['John Spuns',17,5,4,3,4,4,4,2,'glide','#ffdac2',light],
    ['David Dooey',27,4,3,2,3,2,2,1,'snap','#a36346',black],
    // Only identity and artwork are fixed. matchBio supplies all seven ratings per game.
    [MYSTERY_PLAYER,13,0,0,0,0,0,0,1,'windmill','#202032','#191822'],
  ],
  scooters: [
    ['David Anderegg',9,10,10,10,10,10,10,3,'scissor','#e1a677',brown],
    ['Creighton Strong',21,9,10,10,9,10,10,2,'windmill','#a76340',black],
    ['Tim Spens',7,10,10,10,10,9,10,3,'glide','#edb780',brown],
    ['Tim Daley',18,9,9,9,9,8,10,2,'snap','#844831',black],
    ['John Spens',22,9,10,10,10,9,10,2,'scissor','#e1a677',brown],
    [BRET_GOLD,34,9,10,9,10,10,10,3,'arch','#f2bc84',light],
    ['Joey Anderson',10,10,9,10,10,9,9,2,'snap','#b5734f',black],
    ['Tyler Herd',5,8,7,8,8,7,9,2,'glide','#e5a58c','#332523'],
  ],
  stallions: [
    ['Markus Smith',1,9,8,9,8,8,9,3,'snap','#a56542',black],
    ['Mack Seymour',8,8,9,8,9,7,7,3,'windmill','#e8ab78',light],
    ['Arthur Moore',34,7,8,7,7,8,7,2,'arch','#714235',black],
    ['Ricky Berg',4,8,7,7,7,6,8,2,'glide','#efba8e',brown],
    ['Thomas White',22,7,7,7,8,6,7,2,'scissor','#d6996b',brown],
    ['Thomas Black',23,7,7,6,7,8,6,2,'arch','#ad6d49',black],
    ['Asher Pickins',11,7,6,6,7,6,8,2,'glide','#f5c198',light],
    ['Max Turner',16,6,7,7,6,6,7,2,'scissor','#c58259',brown],
  ],
  bobcats: [
    ['Tony Patchouli',3,9,9,9,8,9,8,3,'snap','#ce855b',black],
    ['Justin Barrington',7,9,8,8,7,8,9,3,'glide','#ebae7d',brown],
    ['Arthur Barrington',17,7,9,8,7,7,7,2,'windmill','#df9a69',brown],
    ['Clint Roughwood',44,6,7,6,6,9,6,2,'arch','#b9714e',light],
    ['John Leon',9,7,6,7,7,6,6,2,'scissor','#834632',black],
    ['Parker Spens',21,7,8,7,8,7,7,2,'glide','#f0b889',light],
    ['Malaki Jackson',12,6,7,5,6,6,6,2,'windmill','#63382e',black],
  ],
}
