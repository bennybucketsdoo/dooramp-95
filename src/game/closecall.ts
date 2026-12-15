import { HZ } from '../preset.ts'
import { neutral } from '../shared.ts'
import type { Input, Pair } from '../shared.ts'
import { stopped } from './flow.ts'
import { featuredGame, featuredKeys, Replay } from './replay.ts'
import { stepGame } from './step.ts'

/** The same opening as the header feature, followed by two assisted bobbles.
 * Residual forward motion carries the leading foot just past the original line. */
export function closeCallKeys(t:number):Pair<Input> {
  if (t<=272) return featuredKeys(t,false)
  const attack=neutral()
  attack.shoot=t>=416 && t<448
  return [attack,neutral()]
}

/** Leave the original decision pending so the booth can challenge it live.
 * The referee's review.tick identifies the disputed takeoff in the replay. */
export function closeCall() {
  const game=featuredGame(), replay=new Replay()
  replay.record(game)
  while (!stopped(game) && game.tick<5*HZ) {
    stepGame(game,closeCallKeys(game.tick+1))
    replay.record(game)
  }
  return {game,frames:replay.frames}
}
