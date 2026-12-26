import type { Court } from '../courts.ts'
import type { Action, Body, Player, PlayerId, Vec, V2 } from '../shared.ts'

/** Normalized world direction. Array index is the player's stable roster id. */
export interface Move extends V2 {
  pump?: boolean       // a press buffered into the upcoming launch
  chargeJump?: boolean // keep the mat loaded until Jump is released
  face?: V2            // independent look direction, e.g. backing up for a free throw
  hold?: boolean       // stand at the current location once grounded
  walkOn?: boolean     // finish a grounded inbound stride before bouncing
  edge?: boolean       // permit leaving the trampoline without a high pump
}

/** One effective, moving contact region. No implicit magnetic pickup. */
export interface Reach {
  player: PlayerId
  part: Body
  action?: Action
  radius?: number      // in feet before adding the radius of the ball
  offset?: Vec         // optional world offset from the soles instead of bodyPoint()
}

/** A swept intersection awaiting a decision from the controller. */
export interface Hit {
  player: Player
  part: Body
  action?: Action
  passive: boolean
  p: Vec               // center of the ball at impact
  before: Vec          // incoming velocity at impact
  normal: Vec          // unit vector from the contacted region toward the ball
  sub: number          // fraction of the current tick
}

/** Omit both grab and v for an elastic deflection. Use null to decline a hit. */
export interface Response {
  action: Action
  grab?: boolean
  v?: Vec
  intentional?: boolean
  lock?: number        // cooldown in ticks before this player can touch it again
}

export interface BallOptions {
  court?: Court        // omit for an isolated ball/goal simulation
  passive?: boolean    // optional accidental body deflections, off by default
  reaches?: Reach[]
  previous?: readonly Player[] // optional previous poses for precise limb motion
  respond?: (hit: Hit) => Response | null
}

export interface Aim {
  aim?: V2             // normalized x = left/right aim, y = lower/higher aim
  velocity?: Vec       // momentum at release, ft/s
  timing?: number      // -1 early, 0 near apex, +1 late
  arc?: number         // live hand shot, 0 = low to 1 = peak. Omit for a direct strike.
  speed?: number       // nominal horizontal speed, ft/s
  assist?: number      // maximum angular correction in degrees, default zero
}

export interface Bar {
  a: Vec
  b: Vec
  r: number
  tag: 'bar' | 'dome'
}
