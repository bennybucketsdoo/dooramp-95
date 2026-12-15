import { vec } from '../shared.ts'
import type { Vec } from '../shared.ts'

export interface Sweep {
  fraction: number
  normal: Vec
}

/** Time of first contact against the finite segment [a,b], including its caps.
 * The ball follows the exact parabola, not a chord. The offset above the chord
 * at fraction t is lift*t*(1-t). A moving sphere is a degenerate segment in
 * its moving frame of reference. */
export function sweepSegment(from: Vec, to: Vec, a: Vec, b: Vec, radius: number,
  lift = 0, acceptOverlap = false): Sweep | null {
  if (Math.min(from.x, to.x) > Math.max(a.x, b.x) + radius ||
      Math.max(from.x, to.x) < Math.min(a.x, b.x) - radius ||
      Math.min(from.y, to.y) > Math.max(a.y, b.y) + radius ||
      Math.max(from.y, to.y) < Math.min(a.y, b.y) - radius ||
      Math.min(from.z, to.z) > Math.max(a.z, b.z) + radius ||
      Math.max(from.z, to.z) + lift * .25 < Math.min(a.z, b.z) - radius) return null

  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z
  const rx = from.x - a.x, ry = from.y - a.y, rz = from.z - a.z
  const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z
  const length2 = ex*ex + ey*ey + ez*ez
  let qx = 0, qy = 0, qz = 0
  function separation(t: number) {
    const x = rx + t*dx, y = ry + t*dy, z = rz + t*(dz + lift*(1 - t))
    const u = length2 ? Math.max(0, Math.min(1, (x*ex + y*ey + z*ez) / length2)) : 0
    qx = x - u*ex
    qy = y - u*ey
    qz = z - u*ez
    return qx*qx + qy*qy + qz*qz - radius*radius
  }
  const slope = (t: number) => qx*dx + qy*dy + qz*(dz + lift*(1 - 2*t))
  const gap0 = separation(0)
  const velocity0 = slope(0)
  let hit = 0
  if (gap0 <= 1e-12) {
    if (!acceptOverlap && velocity0 >= -1e-12) return null
  } else {
    let lo = 0, hi = 1
    if (separation(1) > 0) {
      // Both endpoints outside. Find the closest approach even if a fast ball
      // exits the other side of the bar before the tick has finished.
      if (velocity0 >= 0 || slope(1) <= 0) return null
      for (let i = 0; i < 32; i++) {
        const t = (lo + hi) * .5
        separation(t)
        if (slope(t) <= 0) lo = t
        else hi = t
      }
      if (separation(hi) > 1e-12) return null
      lo = 0
    }
    for (let i = 0; i < 32; i++) {
      const t = (lo + hi) * .5
      if (separation(t) > 0) lo = t
      else hi = t
    }
    hit = hi
    separation(hit)
  }
  const length = Math.hypot(qx, qy, qz)
  if (length > 1e-10) return { fraction: hit, normal: vec(qx / length, qy / length, qz / length) }
  const speed = Math.hypot(dx, dy, dz)
  return { fraction: hit, normal: speed ? vec(-dx/speed, -dy/speed, -dz/speed) : vec(0, 0, 1) }
}
