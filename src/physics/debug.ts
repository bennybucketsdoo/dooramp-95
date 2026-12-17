import { COURT as C } from '../preset.ts'
import { vec } from '../shared.ts'
import type { Snapshot, V2, Vec } from '../shared.ts'
import { projectBall } from './flight.ts'
import { bodyPoint, goalBars } from './geometry.ts'
import { timeToLand } from './motion.ts'
import { matHeight } from './ball.ts'
import { courtWalls, sweepWalls } from './walls.ts'

/** Developer overlay drawn after the scene. It never updates gameplay state. */
export function drawPhysicsDebug(ctx: CanvasRenderingContext2D, frame: Snapshot, project: (p: Vec) => V2) {
  ctx.save()
  ctx.lineWidth = 1
  ctx.globalAlpha = .88
  function segment(a: Vec, b: Vec, color: string) {
    const from = project(a), to = project(b)
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function dot(p: Vec, color: string, size = 1.5) {
    const at = project(p)
    ctx.fillStyle = color
    ctx.fillRect(Math.round(at.x - size), Math.round(at.y - size), size*2, size*2)
  }
  const mint = '#51ffd3', pink = '#ff578d', white = '#fffad4', yellow = '#ffe324'
  for (const sign of [-1, 1]) {
    segment(vec(sign*C.halfWidth, C.ring), vec(sign*C.halfWidth, C.goalY), pink)
    segment(vec(sign*C.domeRadius, C.black), vec(sign*C.domeRadius, C.goalY), '#ff6645')
    segment(vec(sign*C.halfWidth, C.goalY), vec(sign*C.domeRadius, C.goalY), '#ff6645')
  }
  for (const r of [C.black, C.springs, C.ring]) {
    let last = vec(r)
    for (let j = 1; j <= 64; j++) {
      const a = j * Math.PI / 32, here = vec(r * Math.cos(a), r * Math.sin(a))
      segment(last, here, r === C.black ? mint : r === C.ring ? pink : yellow)
      last = here
    }
  }
  const court=frame.court??'original'
  for (const {a,b,topA,topB} of courtWalls[court]){
    segment(a,b,mint)
    segment(a,topA,mint)
    segment(b,topB,mint)
    segment(topA,topB,yellow)
  }
  for (const { a, b } of goalBars) {
    segment(a, b, yellow)
    segment({ ...a, y: a.y + C.ball }, { ...b, y: b.y + C.ball }, mint)
  }
  for (const p of frame.players) if (p.active) {
    const tone = p.team === 0 ? yellow : mint
    for (const foot of p.launch) dot(foot, '#3d95ff', 2)
    for (const foot of p.feet) dot(foot, foot.surface === 'ground' ? pink : white, 2)
    for (const part of ['head', 'hands', 'torso', 'knee', 'foot', 'rear'] as const) dot(bodyPoint(p, part), tone)
    if (!p.grounded) {
      const t = timeToLand(p)
      const at = vec(p.p.x + t*p.v.x, p.p.y + t*p.v.y)
      segment(p.p, at, tone)
      dot(at, tone, 2)
    }
  }
  const b = frame.ball
  segment(b.p, vec(b.p.x, b.p.y, matHeight(frame.players, b.p.x, b.p.y)), white)
  dot(b.p, b.crossing ? mint : pink, 2)
  if (b.holder === null) for (let i = 1; i <= 36; i++) {
    const future = projectBall(b, i / 30)
    if (future.z < C.ball || sweepWalls(court,b.p,future,.5*C.gravity*(i/30)**2)) break
    dot(future, white, 1)
  }
  for (const impact of frame.contacts) dot(impact.p, pink, 3)
  ctx.restore()
}
