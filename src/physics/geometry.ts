import { COURT as C } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Body, Feet, Foot, Player, Surface, V2, Vec } from '../shared.ts'
import type { Bar } from './api.ts'
import { PHYSICS } from './settings.ts'

/** Contact radii include the room to move the named body part during an action.
 * The sweep adds the radius of the ball separately. */
export const reachRadii: Record<Body, number> = PHYSICS.reachRadii

export const leftCorner = vec(-C.halfWidth, C.goalY, C.top)
export const rightCorner = vec(C.halfWidth, C.goalY, C.top)
export const bottomCorner = vec(0, C.goalY, C.tip)

function bar(a: Vec, b: Vec, tag: Bar['tag']): Bar {
  return { a, b, tag, r: tag === 'bar' ? C.bar : C.bar * .72 }
}

/** The triangles the renderer draws are the same capsules the ball strikes. */
export const goalBars: Bar[] = [
  bar(leftCorner, rightCorner, 'bar'),
  bar(leftCorner, bottomCorner, 'bar'),
  bar(rightCorner, bottomCorner, 'bar'),
]

function buildDome(): Bar[] {
  // Alternate staggered rings, with the front facet cut out for the marked goal.
  const count = 8
  const base: Vec[] = [], middle: Vec[] = [], bars: Bar[] = []
  const apex = vec(0, C.domeY, C.domeHeight)
  const vertex = (i: number, r: number, h: number) => {
    const a = Math.PI * 2 * i / count
    return vec(r * Math.sin(a), C.domeY - r * Math.cos(a), h)
  }
  for (let i = 0; i < count; i++) {
    base.push(i === 0 ? bottomCorner : vertex(i, C.domeRadius, C.tip))
    middle.push(i === 0 ? rightCorner : i === count - 1 ? leftCorner :
      vertex(i + .5, C.domeRadius * .84, C.top))
  }
  const rod = (a: Vec, b: Vec) => bars.push(bar(a, b, 'dome'))
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count
    rod(base[i], base[j])
    if (i !== 0) rod(base[i], middle[i])
    if (j !== 0) {
      rod(base[j], middle[i])
      rod(middle[i], middle[j])
    }
    rod(middle[i], apex)
  }
  return bars
}
export const domeBars = buildDome()

export function surfaceAt(x: number, y: number): Surface {
  const d = x*x + y*y
  return d <= C.black**2 ? 'mat' : d <= C.springs**2 ? 'springs' :
    d <= C.ring**2 ? 'ring' : 'ground'
}

export function feetAt(player: Pick<Player, 'p' | 'face' | 'grounded'>): Feet {
  const { p, face, grounded } = player
  // Independent sole anchors. A player turned sideways has a forward and a back foot.
  const foot = (delta: number): Foot => {
    const x = p.x + delta * face.y, y = p.y - delta * face.x
    return { x, y, z: p.z, surface: grounded ? surfaceAt(x, y) : 'air' }
  }
  return [foot(-.35), foot(.35)]
}

/** World point at an active body part. A held ball uses the same hand anchor. */
export function bodyPoint(player: Pick<Player, 'p' | 'face' | 'pose'>, part: Body): Vec {
  const { p, face, pose } = player
  const point = (forward: number, z: number) =>
    vec(p.x + face.x * forward, p.y + face.y * forward, p.z + z)
  switch (part) {
    case 'head':  return point(.23, 5.15)
    case 'knee':  return point(.5, 1.44)
    case 'foot':  return point(.86, .62)
    case 'torso': return point(0, 3.33)
    case 'rear':  return point(-.53, 2.52)
    case 'legs':  return point(.25, 1.56)
    case 'hands':
      if (pose === 'block') return point(.7, 6.22)
      if (pose === 'steal') return point(1.23, 3.85)
      return point(.85, 3.78)
  }
}

/** Center-line predicate only. Swept bar collisions enforce radius clearance. */
export function inOpening(p: Pick<Vec, 'x' | 'z'>): boolean {
  return p.z > C.tip && p.z < C.top && Math.abs(p.x) * (C.top - C.tip) < C.halfWidth * (p.z - C.tip)
}

export function insidePlane(p: V2): boolean {
  return p.x*p.x + p.y*p.y <= C.ring**2
}

/** Tunable game interpretation of the strip under the goal and its flanks.
 * The referee, not this tag, decides whether a particular touch interfered. */
export function zoneAt(p: V2): 'zone' | 'red' | undefined {
  if (p.y > C.ring && p.y <= C.goalY && Math.abs(p.x) < C.halfWidth) return 'zone'
  if (!insidePlane(p) && p.y >= C.black && p.y <= C.goalY && Math.abs(p.x) <= C.domeRadius) return 'red'
  return undefined
}
