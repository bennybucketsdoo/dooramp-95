import { COURT as C } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Ball, Vec } from '../shared.ts'
import type { Aim } from './api.ts'
import { PHYSICS as T } from './settings.ts'

/** Ballistic segment before the next impact, in seconds. */
export function projectBall(ball: Pick<Ball, 'p' | 'v'>, seconds: number): Vec {
  const { p, v } = ball
  return vec(p.x + v.x * seconds, p.y + v.y * seconds,
    p.z + seconds * (v.z - .5 * C.gravity * seconds))
}

/** Inverse of projectBall. No post-release homing or outcome selection. */
export function solveArc(from: Vec, to: Vec, seconds: number): Vec {
  if (!(seconds > 0 && Number.isFinite(seconds))) throw RangeError('Flight duration must be positive')
  return vec((to.x - from.x) / seconds, (to.y - from.y) / seconds,
    (to.z - from.z) / seconds + .5 * C.gravity * seconds)
}

/** Rotate a launch toward the intended trajectory by at most the configured cone.
 * This does not add energy. Longitudinal movement still changes a shot's range. */
function turnToward(raw: Vec, ideal: Vec, degrees: number): Vec {
  if (degrees <= 0) return raw
  const speed = Math.hypot(raw.x, raw.y, raw.z), desired = Math.hypot(ideal.x, ideal.y, ideal.z)
  if (speed < 1e-8 || desired < 1e-8) return raw
  const cosine = (raw.x*ideal.x + raw.y*ideal.y + raw.z*ideal.z) / (speed * desired)
  const angle = Math.acos(Math.max(-1, Math.min(1, cosine)))
  if (angle < 1e-8 || angle > Math.PI - 1e-8) return raw
  const turn = Math.min(angle, degrees * Math.PI / 180)
  const a = Math.sin(angle - turn) / Math.sin(angle)
  const b = Math.sin(turn) / Math.sin(angle) * speed / desired
  return vec(raw.x*a + ideal.x*b, raw.y*a + ideal.y*b, raw.z*a + ideal.z*b)
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v))
const height = C.top - C.tip
const incenterZ = C.top - C.halfWidth * height /
  (C.halfWidth + Math.hypot(C.halfWidth, height))
const centerZ = C.top - height / 3

// Aim through the centroid of the new upper panel. A descending ball passes
// closest to the crossbar *before* its center reaches the scoring plane.
// Reserve the swept radius along the arrival tangent and another radius
// for release error. The existing loft target is the lower limit so a
// close, steep shot never gets pushed down into the narrowing tip.
function entryHeight(from: Vec, seconds: number, lift: number) {
  const descent = (from.z - centerZ + .5 * C.gravity * seconds**2) / Math.max(1, C.goalY - from.y)
  const clearance = (C.ball + C.bar) * (Math.hypot(1, descent) + 1)
  return Math.max(1.68 - .08 * lift, Math.min(centerZ, C.top - clearance))
}

/** Solve once at release. Aim, motion and mistiming can still clip a rail. */
export function aimShot(from: Vec, options: Aim = {}): Vec {
  const { aim, velocity, speed = T.nominalShotSpeed, timing = 0, assist = 0 } = options
  const target = vec(clamp(aim?.x ?? 0) * C.halfWidth * .76, C.goalY, incenterZ)
  const distance = Math.hypot(target.x - from.x, target.y - from.y)
  const flight = Math.max(.15, distance / Math.max(8, Math.min(42, speed)))
  const slope = (from.z - target.z + .5 * C.gravity * flight**2) / Math.max(1, C.goalY - from.y)
  target.z += .91 * clamp(aim?.y ?? 0) - Math.max(0, Math.min(.22, (slope - 1.2) * .12))
  const ideal = solveArc(from, target, flight)
  const raw = vec(ideal.x + (velocity?.x ?? 0) * T.momentumXY, ideal.y + (velocity?.y ?? 0) * T.momentumXY,
    ideal.z + (velocity?.z ?? 0) * T.momentumZ - clamp(timing) * T.timingError)
  const release=turnToward(raw, ideal, Math.min(assist, T.assistLimit))
  if(options.arc==null || release.y<=0)return release
  // Carry the original release error into the lofted path. A steep angle
  // narrows the usable opening, so lower the center and scale vertical
  // deviations. The ball receives no correction after it leaves the hand.
  const crossing=(C.goalY-from.y)/release.y
  // Even a green release stays within reach of a well-timed leaping block.
  const lift=Math.min(1,Math.max(0,options.arc))
  const high=Math.min(1.12,.32+.026*distance+.43*lift,.105*(C.goalY-from.y))
  if(crossing<=0 || crossing>=high)return release
  const end=projectBall({p:from,v:release},crossing)
  end.z=entryHeight(from,high,lift)+(end.z-incenterZ)*.58+.34*clamp(aim?.y??0)
  return solveArc(from,end,high)
}
