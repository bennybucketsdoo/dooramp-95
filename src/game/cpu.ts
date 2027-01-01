import { COURT as C, EASY_TEAMMATE, HZ, PRESET, STYLES as styles, DIFFICULTY as difficulty, TIMING } from '../preset.ts'
import { insidePlane, PHYSICS, projectBall, surfaceAt, timeToLand } from '../physics/index.ts'
import { neutral, vec } from '../shared.ts'
import type { Ball, Input, Player, Tactic, V2, Vec } from '../shared.ts'
import { front } from '../rules/state.ts'
import { fatigue } from './conditioning.ts'
import { specialty } from './specialties.ts'
import { meterSample } from './meter.ts'
import { canGroundPop, plantedPop } from './groundPop.ts'
import { alleyCut, leadSide, lobWindow } from './alley.ts'
import { attempt, distance, human, limit, mate, overLine, random, teamHuman, toScreen } from './model.ts'
import type { Game } from './model.ts'

/** One serializable decision record per player. Never consult the next input
 * frame. The same controls, reach tests and rules handle every participant. */
export interface Mind {
  got: number
  start: number
  action: 'one' | 'two' | 'pass' | 'lob' | 'bobble' | 'clamp' | 'inbound' | 'fake' | 'pop' | 'kick'
  role: 'handler' | 'wing' | 'guard' | 'help' | 'chase' | 'rebound' | 'home'
  next: number
  goal: V2
  press: number
  side: number
  entry: V2
  inboundAngle?: number
  timing: number
  aim: V2
  order: Tactic
  tactic: Tactic
}

type Tune = typeof difficulty.pro
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
const signed = (g: Game) => random(g) * 2 - 1
const legal = (p: Player) => p.launch.every(f => f.surface === 'mat' || f.surface === 'springs')

// A player with more stamina can keep pressing on a smaller reserve.
const effortCost = (p: Player) => Math.min(1, fatigue(p) * (1.1 - p.stamina*.1))

/** Both teammates read the same scoreboard and the same visible ball carrier.
 * Keep the selected order intact when the automatic plan changes. */
function strategy(g: Game, p: Player, friend: Player): Tactic {
  const order = g.tactics[p.team]
  if (order !== 'balanced') return order
  const r = g.ref, ours = r.possession === p.team
  const deficit = r.score[1 - p.team] - r.score[p.team]
  const late = r.config.mode === 'classic' ? r.score[1 - p.team] >= PRESET.classicTarget - 2 :
    r.period >= 4 && r.clock < 30 * HZ
  if (late && deficit > 0) return ours ? 'attack' : 'pressure'
  if (ours) {
    const carrier = g.players[g.ball.holder ?? r.lastTouch ?? -1]
    if (carrier?.team === p.team) {
      const outlet = carrier.id === p.id ? friend : p
      if (effortCost(carrier) > .25 && outlet.energy > carrier.energy + 15) return 'passing'
      if (outlet.shooting > carrier.shooting + 2 && carrier.control >= 7 &&
          g.players.some(o => o.active && o.team !== p.team && distance(o.p,carrier.p) < 2.35)) return 'passing'
    }
  }
  return 'balanced'
}

function prepare(g: Game, p: Player, tune: Tune): Mind {
  const drive = signed(g)
  return {
    got: -2, start: 0, action: 'one', role: 'home',
    next: g.tick + Math.floor(tune.delay * random(g)), goal: { x: p.p.x, y: p.p.y },
    press: random(g), side: random(g) < .5 ? -1 : 1,
    entry: { x: drive * .5, y: .54 + random(g) * .32 },
    timing: 0, aim: { x: 0, y: 0 }, order: g.tactics[p.team], tactic: g.tactics[p.team],
  }
}

/** After landing most steering goes into the next impulse. Account for what
 * the previous leap already covered to avoid oscillating across a target. */
function run(p: Player, dest: V2, drive = 1): V2 {
  const onBed = Math.hypot(p.p.x, p.p.y) <= C.springs
  const t = !onBed ? .10 : p.grounded ? .085 : Math.max(.11, timeToLand(p))
  const dx = dest.x - p.p.x - t * p.v.x, dy = dest.y - p.p.y - t * p.v.y
  if (Math.hypot(dx,dy) < .21) return { x: 0, y: 0 }
  const stop = onBed ? 4.15 : 1.35
  return toScreen(limit(dx/stop * drive, dy/stop * drive))
}

function inside(target: V2, radius = C.black - .57): V2 {
  const f = Math.min(1, radius / (Math.hypot(target.x, target.y) || 1))
  return { x: target.x*f, y: target.y*f }
}

// A jump commits the player to a lane. Read only their visible drift up to
// the next landing, including when a human controls the other defender.
function drift(p: Player, look: number): V2 {
  const t = Math.min(look,timeToLand(p))
  return { x:p.p.x+p.v.x*t, y:p.p.y+p.v.y*t }
}

// Keep the second defender a step to the side of the contest. Near the rim
// the outside route may run out of black, so allow an inside recovery.
function helpLane(goal: V2, partner: V2, side: number): V2 {
  const gap = 2 * PHYSICS.shoulderWidth
  if (distance(goal,partner) >= gap) return goal
  const offset = Math.sqrt(gap*gap - (goal.y-partner.y)**2) * side
  const wide = inside({x:partner.x+offset,y:goal.y})
  if (distance(wide,partner) >= gap*.8) return wide
  return inside({x:partner.x-offset,y:goal.y})
}

// Closest approach along a cut. A good destination on the far side can still
// force the wing through the ball handler on the way there.
function cutSpace(from: V2, spot: V2, carrier: V2, landing: V2) {
  const ax=from.x-carrier.x, ay=from.y-carrier.y
  const dx=spot.x-landing.x-ax, dy=spot.y-landing.y-ay
  const along=clamp(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1)
  return Math.hypot(ax+along*dx,ay+along*dy)
}

/** Estimate the narrowest gap between a passing lane and either defender.
 * Project only their current movement, stopping at the next landing. */
function laneSpace(g: Game, from: Player, to: V2, horizon: number) {
  const dx = to.x - from.p.x, dy = to.y - from.p.y
  const length2 = dx*dx + dy*dy
  if (length2 < 1) return 0
  let gap = 4
  for (const d of g.players) {
    if (!d.active || d.team === from.team) continue
    const u = clamp(((d.p.x-from.p.x)*dx + (d.p.y-from.p.y)*dy)/length2, .18, 1)
    const t = Math.min(timeToLand(d), horizon * u)
    const x = d.p.x + d.v.x*t, y = d.p.y + d.v.y*t
    gap = Math.min(gap, Math.hypot(x-from.p.x-u*dx, y-from.p.y-u*dy))
  }
  return gap
}

/** Choose a wide outlet, a shorter cut or a switch when the preferred side
 * is crowded. All destinations stay on the mat. */
function outletGoal(g: Game, p: Player, friend: Player, wing: V2, tune: Tune, passing: boolean): V2 {
  const side = Math.sign(wing.x)
  const handler = drift(friend,tune.look)
  if (!passing && cutSpace(p.p,wing,friend.p,handler) >= 3) return wing
  const options = [wing, inside({x:side*4.6,y:wing.y-2.3}),
    inside({x:side*3.65,y:wing.y+2.65}), {x:-wing.x,y:wing.y},
    inside({x:-side*4.6,y:wing.y-2.3}), inside({x:-side*3.8,y:handler.y-3.65})]
  let best = wing, high = -Infinity
  for (const spot of options) {
    const separation = distance(spot,handler)
    const traffic = Math.max(0,3-cutSpace(p.p,spot,friend.p,handler))
    const travel = distance(spot,p.p)
    const score = laneSpace(g,friend,spot,tune.look) + Math.min(7,separation)*.48 -
      travel*(.16 + effortCost(p)*.18) - (separation < 3.5 ? 3 : 0) - traffic*2
    if (score > high) { high = score; best = spot }
  }
  return best
}

/** Approximate one floor bounce from visible velocity. The live simulation
 * still resolves other players, bar contacts and local fabric deformation. */
function forecast(b: Ball, seconds: number): Vec {
  const dest = projectBall(b, seconds)
  if (dest.z >= C.ball) return dest
  const t = (b.v.z + Math.sqrt(b.v.z**2 + 2*C.gravity*Math.max(0, b.p.z - C.ball))) / C.gravity
  const hit = projectBall(b, t)
  const surface = surfaceAt(hit.x, hit.y)
  const gain = surface === 'mat' ? PHYSICS.matRestitution : surface === 'springs' ?
    PHYSICS.springRestitution : surface === 'ring' ? PHYSICS.ringRestitution : PHYSICS.groundRestitution
  const up = Math.max(0, C.gravity*t - b.v.z) * gain
  return { ...dest, z: C.ball + Math.max(0, (seconds-t) * (up - C.gravity*(seconds-t)*.5)) }
}

function intercept(p: Player, b: Ball, horizon: number) {
  const land = timeToLand(p)
  let best = b.p, cost = Infinity
  for (let i = 1; i <= 5; i++) {
    const t = horizon * i / 5, target = forecast(b, t)
    const air = Math.min(land,t), after = Math.max(0, t - land - (p.compress || C.compressionTicks)/HZ)
    const z = Math.max(0, p.p.z + air*(p.v.z - C.gravity*air*.5),
      after*(C.launch - C.gravity*after*.5))
    const drift = Math.hypot(target.x - p.p.x - p.v.x*air, target.y - p.p.y - p.v.y*air)
    const gap = Math.max(0, drift - PHYSICS.matSpeed * Math.max(0, t - air) - 1.25)
    const miss = gap + Math.max(0, Math.abs(target.z - z - 3.4) - 2.65) + t*.44
    if (miss < cost) { cost = miss; best = target }
  }
  return { at: best, cost }
}

function plan(g: Game, p: Player, m: Mind, tune: Tune) {
  const r = g.ref, friend = mate(g,p), a = g.agents[p.id]
  const style = styles[g.teams[p.team].style]
  m.tactic = strategy(g,p,friend)
  const passing = m.tactic === 'passing', attack = m.tactic === 'attack'
  const tired = effortCost(p)
  const lead = r.score[p.team] - r.score[1 - p.team]
  const protect = lead > 0 && (r.config.mode === 'classic' ? r.score[p.team] >= PRESET.classicTarget - 1 : r.clock < 22*HZ)
  const hurry = r.config.mode === 'league' && r.clock < HZ*1.3
  const crunch = r.config.mode==='classic' ? r.score[1-p.team]>=PRESET.classicTarget-2 :
    r.period>=4 && r.clock<25*HZ
  const needThree = lead<=-2 && crunch
  const pressure = g.players.some(o => o.active && o.team !== p.team && distance(o.p,p.p) < 2.35)
  const scale = tune.error * (1 + (8 - p.shooting)*.045) * (pressure ? 1.24 : 1)
  m.got = a.got
  m.role = 'handler'
  m.start = g.tick + Math.max(2, tune.delay + Math.round(signed(g)*4))
  m.aim = { x: signed(g)*scale, y: signed(g)*scale*.56 }
  m.timing = .65 + signed(g)*scale*6
  if(g.setup.simpleControls)m.timing=(m.timing-.65)*.85
  const roll = random(g)
  if (attempt(g)) {
    m.action = g.setup.simpleControls || r.phase !== 'freeThrow' ? 'one' :
      needThree || roll < .09 ? 'lob' : roll < .4 ? 'two' : 'one'
    m.start += 36
    return
  }
  if (r.phase === 'inbound') {
    const entry = style.entryPass + (passing ? .24 : attack ? -.12 : 0) + (p.control-7)*.018
    m.action = m.tactic!=='alley' && roll < entry && laneSpace(g,p,friend.p,tune.look) > .85 ? 'pass' : 'inbound'
    if(m.tactic==='alley')m.entry={x:.43*leadSide(p,friend),y:.86}
    m.start += 22 + Math.floor(random(g)*28)
    if(g.setup.simpleControls){
      // Measured from the back of the trampoline. Keep the alley-oop
      // inbounder on the side opposite the outlet. Hurry late in a period.
      const alley=m.tactic==='alley'
      const side=alley?leadSide(p,friend):m.side
      m.inboundAngle=side*(.32+m.press*(hurry?.26:alley?.68:2.4))
    }
    return
  }
  const room = laneSpace(g,p,friend.p,tune.look)
  const lane = insidePlane(friend.p) && distance(friend.p,p.p) > 2.9 &&
    room > 1.38 - p.control*.06 + effortCost(friend)*.38
  // The next pass can set up a three even if the cutter handled the ball
  // earlier in the possession. Judge the lane and the current jump.
  const clean = lane && legal(friend) && !overLine(g,friend)
  const marked = clean && g.players.some(o=>o.active && o.team!==p.team && distance(o.p,friend.p)<2.7)
  const forcedPass = r.mustBobble === p.id && (pressure || timeToLand(p) < .28)
  const advantage = (p.control-7)*.032 + (friend.shooting-p.shooting)*.025 +
    (tired - effortCost(friend))*.2
  const role=specialty(p)
  const passChance = clamp(style.pass + advantage + (pressure ? .22 : 0) + (role==='playmaker'?.1:0) +
    (passing ? .33 : attack ? -.21 : 0), .04, .92)
  const two = clamp(style.two + (attack ? .24 : 0) + (p.control-7)*.035 - tired*.22 +
    (role==='aerial'||role==='spens'?.12:role==='shooter'?-.09:0) - (pressure?.08:0), .08, .88)
  const clock = r.config.mode === 'classic' ? Infinity : r.clock/HZ
  if(g.setup.simpleControls){
    // Before making the ball live the team can still set it on the mat for
    // a leg pickup or a three. A live possession never turns into a kick.
    if(r.status!=='live'){
      const kick=clamp(.075+(role==='kicker'?.13:0)+(p.shooting-7)*.01,.025,.25)
      const spens=role==='spens'?.28:.1
      if(r.clamp===p.id)m.action='clamp'
      else if(m.tactic==='alley')m.action='pop'
      else if(roll<(needThree && lead<=-3?Math.max(.38,kick):kick))m.action='kick'
      else if(roll<kick+spens)m.action='clamp'
      else m.action='pop'
      return
    }
    // On the return, secure the pass and finish at the front. No header,
    // tip or other redirect should substitute for the receiver's catch.
    if(m.tactic==='alley' && !r.openingRebound && clock>.8 && insidePlane(friend.p)){
      m.action=g.alley?.returning?'one':'pass'
      if(g.alley?.wing===p.id)m.start=Math.min(m.start,g.tick+10)
    }else if(r.mustBobble===p.id){
      m.action=lane && (forcedPass || roll<passChance)?'pass':'one'
      m.start=g.tick+4
    }else if(!hurry && lane && r.passer==null && roll<passChance && g.tick-g.start<8*HZ){
      m.action='pass'
    }else{
      const close=p.p.y>0 && Math.hypot(p.p.x,C.goalY-p.p.y)<C.goalY
      m.action=close && !hurry && !protect && (needThree || random(g)<two*.55)?'two':'one'
    }
    return
  }
  if(m.tactic==='alley'&&r.status==='live'&&r.clamp==null&&r.mustBobble==null&&!r.openingRebound){
    // The cutter catches the return first. A two comes from their own
    // exposed toss, never from redirecting the wing's pass.
    if(g.alley?.returning||clock<=.8||!insidePlane(friend.p)){
      m.action=clock>.8&&!protect&&legal(p)&&(needThree||roll<two)?'two':'one'
    }else{
      m.action='pass'
      if(g.alley?.wing===p.id)m.start=Math.min(m.start,g.tick+10)
    }
    return
  }
  // Only force a three-point header for a late tie or lead. A handled
  // self-header or a Spens can still tie a two-point deficit.
  const forceHeader = needThree && (r.config.mode==='classic' ?
    lead===-3 && r.score[1-p.team]>=PRESET.classicTarget-1 : lead>=-3 && clock<=20)
  if (r.mustBobble === p.id) {
    m.action = lane && (forcedPass || roll < passChance) ? 'pass' : 'bobble'
    m.start = g.tick + 4
  } else if (forceHeader && clean && clock > .8 && r.passer === null && (!marked || lead<=-3)) {
    // With a tie available, prefer a self-header to a lob into coverage.
    // Down three, take the chance if the passing lane is still open.
    m.action = 'lob'
  } else if (needThree && clock > .38 && legal(p)) {
    m.action = 'two'
  } else if (hurry || protect || g.tick - g.start > HZ*8) {
    m.action = 'one'
  } else if (lane && r.passer === null && roll < passChance) {
    // An open specialist gets a few more looks. Scale the small base chance
    // so the Passing plan still tends to set up catches and ordinary shots.
    const lob = tune.heading * (1 + (passing ? .35 : 0) + (friend.control-7)*.06 +
      (specialty(friend)==='aerial'?.5:0))
    m.action = clean && !marked && random(g) < lob ? 'lob' :
      pressure && p.control >= 5 && timeToLand(p) > .36 ? 'fake' : 'pass'
  } else if (roll < Math.min(.94, (lane && r.passer === null ? passChance : 0) + two) && legal(p)) {
    m.action = (role==='spens'||roll<.18) && p.control >= 6 && tired < .5 ? 'clamp' : 'two'
  } else m.action = 'one'
}

// Start a shot just as a human would. A hold that started in the air may
// need another bounce to put the ball on the bed before the actual launch.
function simpleCarrier(g:Game,p:Player,m:Mind):Input {
  const input=neutral(),r=g.ref,a=g.agents[p.id],t=g.tick
  if(a.fire>=0 || a.popping)return input
  const setPlay=attempt(g)
  if(setPlay && (r.shooter!==p.id || r.attempt?.released || t<m.start))return input
  if(r.phase==='inbound'){
    // Use the same ground controls as a human, including acceleration
    // and collisions. Leave time to step on even if the lane gets blocked.
    if(!g.attempting && m.inboundAngle!=null && t-r.startTick<3.6*HZ){
      const delta=m.inboundAngle-Math.atan2(p.p.x,-p.p.y)
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
      if(Math.abs(turn)>.09){
        if(t>=m.next)input.x=clamp(turn*4,-1,1)
        return input
      }
    }
    if(t>=m.start){
      if(m.action==='pass')input.pass=true
      else input.y=1
    }
    return input
  }
  const left=timeToLand(p)
  if(!setPlay && a.charge<0){
    if(p.grounded && !insidePlane(p.p))return Object.assign(input,run(p,vec()))
    if(p.grounded && r.firstJump)Object.assign(input,toScreen(m.entry))
    if(r.status==='live'){
      // A planted pop leaves the cutter at the back. Take the first
      // bounce forward before passing wide so the return reaches the front.
      const onPop=a.got>a.popAt && t-a.popAt<HZ
      if(onPop && m.tactic==='alley' && !g.alley && m.action==='pass' &&
          (p.grounded || p.p.y< -3.5 && left>.14))
        return Object.assign(input,toScreen({x:0,y:1}))
      if(!p.grounded && (!legal(p) || overLine(g,p))){
        input.pass=true
        return input
      }
      if(p.grounded && onPop)Object.assign(input,toScreen(m.entry))
      else if(p.grounded){
        const line=r.lines[p.id]
        if(line!=null && front(p.feet)>line-.2)return Object.assign(input,run(p,{x:p.p.x,y:line-.55}))
      }
      if(t<m.start && (p.grounded || left>.14))return input
      if(m.action==='pass'){
        // Let the lead finish the cut before returning the ball. Sending
        // the lob too early meets the cutter on the way down and forces
        // a bobble instead of a catch on the next rise.
        if(g.alley?.wing===p.id && !g.alley.returning && t-g.alley.tick<1.35*HZ &&
            (r.config.mode==='classic' || r.clock>HZ*.8)){
          const cutter=mate(g,p)
          if(timeToLand(cutter)>lobWindow || cutter.p.y<1)return input
        }
        input.pass=true
        return input
      }
      // Leave a required or late-landing bobble to the shared handler.
      if(r.mustBobble===p.id || !p.grounded && left<.22 && t-g.start<8*HZ &&
          (r.config.mode==='classic'||r.clock>HZ*.38))return input
    }else if(m.action==='pop'){
      // One press starts the entire plant, drop and knee pop. A pass
      // taken in the air carries that same action through the landing.
      input.redirect=true
      return input
    }
  }
  const horn=!setPlay && r.config.mode==='league' && r.clock<.38*HZ
  const two=a.finish==='header'||a.finish==='spens'||!a.finish && (m.action==='two'||m.action==='clamp')
  // Decisions run after the tick advances. Use the displayed ground meter
  // from the preceding tick, independent of where the player's bounce is.
  const kick=a.finish==='kick'?meterSample(g,p):undefined
  const hold=a.charge<0 || (kick ? !horn && kick.vz+C.gravity/HZ>m.timing :
    p.grounded || a.setupReady===false || !horn && p.v.z>m.timing)
  if(hold){
    if(two)input.mod=true
    else input.shoot=true
  }else Object.assign(input,toScreen({x:m.aim.x*.65,y:m.aim.y*.7}))
  return input
}

function carrier(g: Game, p: Player, m: Mind, tune: Tune): Input {
  const input = neutral(), a = g.agents[p.id], r = g.ref, t = g.tick
  if (m.got !== a.got || m.role !== 'handler' ||
      g.setup.simpleControls && m.action==='inbound' && r.phase==='play')plan(g,p,m,tune)
  if(g.setup.simpleControls)return simpleCarrier(g,p,m)
  if (attempt(g)) {
    if (r.shooter !== p.id || r.attempt?.released || t < m.start) return input
    if (m.action === 'two' || m.action === 'lob') {
      input.redirect = m.action==='two' || p.grounded || p.v.z>m.timing
      input.mod = m.action === 'lob'
    }
    else {
      input.shoot = p.grounded || p.v.z > m.timing
      if (!input.shoot) Object.assign(input, toScreen(m.aim))
    }
    return input
  }
  if (r.phase === 'inbound') {
    if (t < m.start) return input
    if (m.action === 'pass') input.pass = true
    else Object.assign(input, toScreen(m.entry))
    return input
  }
  if (r.clamp === p.id) {
    input.redirect = p.grounded || p.v.z > m.timing
    input.mod = true
    if (!input.redirect) Object.assign(input, toScreen(m.aim))
    return input
  }
  const left = timeToLand(p), line = r.lines[p.id]
  if (p.grounded) {
    if (!insidePlane(p.p)) Object.assign(input, run(p, vec()))
    else if (r.firstJump) Object.assign(input, toScreen(m.entry))
    else if (line != null && front(p.feet) > line - .2) {
      // Recover the individual line before the next launch.
      Object.assign(input, run(p, { x: p.p.x, y: line - .55 }))
    }
    return input
  }
  // Decide before a buffered action or a late release can turn into a shot.
  if (r.status==='live' && overLine(g,p)) {
    input.pass=true
    return input
  }
  // A scoop caught just before touchdown still uses button edges. Release
  // the catch button for one tick before asking for a fresh toss.
  if (t === a.got + 1 && (a.previous.toss || a.previous.redirect)) {
    if (left <= 3/HZ) input.pass = true
    return input
  }
  if (r.status !== 'live') {
    if (p.v.z < 3.7 + m.timing*.2 || left < .09) input.redirect = true
    return input
  }
  const finalChance = r.config.mode === 'league' && r.clock < HZ*.38
  const ready = t >= m.start || left < .14
  if (!ready) return input
  if (!legal(p) || (r.mustBobble === p.id && left < .14)) {
    input.pass = true
    return input
  }
  if (m.action === 'bobble' || r.mustBobble === p.id && m.action !== 'pass') {
    input.mod = true
    input.toss = true
    return input
  }
  if (m.action === 'pass' || m.action === 'lob' || m.action === 'fake') {
    if (m.action === 'fake') {
      input.shoot = true
      if (left > .105 && (a.charge < 0 || t - a.charge < 14)) return input
    }
    input.pass = true
    input.redirect = m.action === 'lob' && m.tactic!=='alley'
    // Carry the passer's sampled aim through a CPU feed instead of always
    // feeding the center. The pass and header share the usual control axes.
    if(input.redirect && !teamHuman(g,p.team)){
      const aerial=specialty(mate(g,p))==='aerial'
      const spread=g.setup.recordedFeed?(aerial?.6:.9):(aerial?1.85:2.2)
      Object.assign(input,toScreen({x:m.aim.x*spread,y:m.aim.y*spread}))
    }
    return input
  }
  if (left < .22 && a.charge < 0 && g.tick - g.start < HZ*8 && !finalChance) {
    input.toss = input.mod = true
    return input
  }
  if (m.action === 'two' || m.action === 'clamp') {
    if (p.v.z < 6.7 + m.timing) {
      input.redirect = true
      input.mod = m.action === 'clamp'
    }
    return input
  }
  input.shoot = a.charge < 0 || (!finalChance && p.v.z > m.timing)
  if (!input.shoot) Object.assign(input, toScreen({x:m.aim.x*.65,y:m.aim.y*.7}))
  return input
}

/** Read released passes and falling setups only after the reaction delay.
 * Estimate interception from the ball's motion, never the queued finish.
 * The closer defender attacks the ball. The other closes the shooting lane. */
export function coverage(g:Game,p:Player,tune:Tune){
  const b=g.ball,r=g.ref,age=g.tick-g.releaseAt
  if(p.team===r.possession || b.holder!=null || r.status!=='live' || age<tune.delay ||
     r.shot || !insidePlane(b.p))return
  const from=r.lastRelease
  if(!from || from.tick!==g.releaseAt)return
  const pass=from.action==='pass' && g.pass!=null
  const falling=from.action==='bobble' && age<46 && b.v.z<-3 && b.p.z<4.8
  if(!pass && !falling)return
  const carrier=g.players[from.player]
  const target=pass?mate(g,carrier):carrier
  const dx=target.p.x-b.p.x,dy=target.p.y-b.p.y
  const speed2=b.v.x*b.v.x+b.v.y*b.v.y
  const time=pass?clamp((dx*b.v.x+dy*b.v.y)/Math.max(1,speed2),.03,tune.look):.065
  const at=projectBall(b,time*.74)
  const cost=(d:Player)=>{
    const drift=Math.min(time*.74,timeToLand(d))
    return Math.hypot(at.x-d.p.x-d.v.x*drift,at.y-d.p.y-d.v.y*drift)+
      effortCost(d)*.6-d.defense*.047
  }
  const partner=mate(g,p),me=cost(p),other=cost(partner)
  const lead=me<other || (me===other && p.id<partner.id)
  const line=pass?projectBall(b,time):target.p
  const depth=Math.min(2.05,Math.max(.8,(C.goalY-line.y)*.18))
  const lane=inside({x:line.x*(1-depth/Math.max(1,C.goalY-line.y)),y:line.y+depth})
  const side=Math.sign(line.x-at.x || p.p.x-partner.p.x || 1)
  return {lead,pass,at,goal:lead?inside(at):helpLane(lane,inside(at),side)}
}

// A missed feed or wall rebound ends the route. The referee still keeps the
// passer for attribution, so lastRelease alone cannot identify a pass in flight.
function brokenPass(g:Game){
  return !g.pass && g.ref.status==='live' && g.ref.lastRelease?.action==='pass'
}

function position(g: Game, p: Player, m: Mind, tune: Tune) {
  const t = g.tick, r = g.ref, ball = g.ball, friend = mate(g,p)
  const style = styles[g.teams[p.team].style]
  const opp = p.team !== r.possession
  const owner = g.players[ball.holder ?? r.lastTouch ?? r.active[r.possession*2]]
  const loose = ball.holder === null && !g.pass && !r.shot &&
    (r.lastRelease == null || brokenPass(g) || t - r.lastRelease.tick > HZ * 1.25)
  const bound = r.shot && ball.v.y > 0 && ball.p.y < C.goalY
  m.tactic = strategy(g,p,friend)
  const press = m.tactic === 'pressure', attack = m.tactic === 'attack'
  const tired = effortCost(p)
  m.next = t + tune.delay + Math.floor(random(g)*5)
  if (!insidePlane(p.p) && r.entitled !== p.team) {
    m.role = 'home'
    m.goal = { x: p.p.x * .2, y: 0 }
    return
  }
  if (r.shot || r.entitled != null || loose || r.openingRebound) {
    const me = intercept(p, ball, tune.look), partner = intercept(friend, ball, tune.look)
    // Both players make the same comparison. Send the fresher, surer pair
    // of hands when the two routes are nearly equal.
    const cost = me.cost + tired*.55 - p.control*.026
    const other = partner.cost + effortCost(friend)*.55 - friend.control*.026
    const lead = cost < other || (cost === other && p.id < friend.id)
    const target = me.at
    if (!bound && (lead || r.openingRebound)) {
      m.role = 'chase'
      m.goal = inside(target, r.entitled === p.team ? PHYSICS.awayLimit - .35 : C.black - .5)
    } else {
      m.role = 'rebound'
      const side = Math.sign((lead ? target : partner.at).x || m.side)
      m.goal = inside({ x: lead ? target.x : -side * (attack ? 2.1 : 2.6),
        y: lead ? Math.min(attack ? 5.1 : 4.3, target.y + .7) : attack ? 3.65 : 2.65 })
    }
    return
  }
  if (opp) {
    const off = mate(g, owner)
    const near = distance(p.p, owner.p) + distance(friend.p, off.p)
    const far = distance(p.p, off.p) + distance(friend.p, owner.p)
    const advantage = press ? (p.defense-friend.defense)*.14 + (effortCost(friend)-tired)*.65 : 0
    const primary = near < far + advantage || (near === far + advantage && p.id < friend.id)
    const mark = primary ? owner : off
    // Sometimes commit to contesting the pop. Closing this far gives up
    // the lane when the first pass goes wide.
    const gamble = primary && r.status !== 'live' && m.press < tune.gamble
    const cushion = press ? 1.45 + tired : gamble ? 2.24 : r.status === 'live' ? 3.05 : 4.35
    const y = clamp(mark.p.y + (primary ? cushion : press ? 1.2 : 3.05),
      primary && (press || gamble) ? -2.55 : primary ? .8 : press ? .65 : 1.9, 4.75)
    const along = clamp((y - mark.p.y) / Math.max(1, C.goalY - mark.p.y), .08, .83)
    const lane = mark.p.x * (1 - along)
    const shade = press ? (.18 + tune.shade*.44 + tired*.45) * (1.2-p.defense*.055) :
      gamble ? .55 : (m.press - .5)*1.2 + style.shade + tune.shade
    m.role = primary ? 'guard' : 'help'
    m.goal = inside({ x: lane + m.side * shade, y })
    if (press && !primary) {
      // Take away the pass but leave the carrier to the primary defender.
      const x = mark.p.x + (owner.p.x-mark.p.x)*.23
      const side = Math.sign(mark.p.x-owner.p.x || m.side)
      m.goal = inside({x:Math.abs(x-owner.p.x)<1.8 ? owner.p.x + side*1.8 : x,y})
    }
    if(r.status==='live' && ball.holder!=null){
      const lead=Math.min(tune.look*.6,timeToLand(mark))
      // Keep the help defender on the moving receiver's goal side. The
      // primary tightens the lane when a real leg catch is visible.
      const cut=r.clamp===owner.id && primary
      const read=clamp(.23+.035*p.defense+(specialty(p)==='anchor'?.16:0)-tired*.23,.15,.8)
      const track=mark.p.x+mark.v.x*lead
      const depth=cut?1.45:primary?cushion:press?1.2:2.35
      const nextY=clamp(mark.p.y+mark.v.y*lead+depth,-2.55,4.7)
      const nextX=track*(1-depth/Math.max(4,C.goalY-mark.p.y))
      m.goal=inside({x:m.goal.x+(nextX-m.goal.x)*read,y:m.goal.y+(nextY-m.goal.y)*read})
    }
    if (!primary) {
      const side = Math.sign(mark.p.x-owner.p.x || p.p.x-friend.p.x || m.side)
      m.goal = helpLane(m.goal,drift(friend,tune.look),side)
    }
    return
  }
  // A weak-side run opens a cross-court passing lane. Teams differ in how
  // far and how early they break, with room left behind the shot for rebounds.
  const side = Math.abs(friend.p.x) > 1 ? -Math.sign(friend.p.x) : Math.sign(p.p.x || m.side)
  m.role = 'wing'
  const passing = m.tactic === 'passing'
  const width = style.spread + .22*m.side + (passing ? .85 : attack ? -.75 : 0)
  const y = clamp(friend.p.y + style.lead + (attack ? 1.65 : 0), attack ? .75 : -.9, attack ? 3.65 : 2.4)
  const wing = inside({ x: side*width, y })
  m.goal = outletGoal(g,p,friend,wing,tune,passing)
}

// Defend the visible play with one action. These are the same internal
// block/steal requests generated from a human pressing Pass/Defend.
function contest(g:Game,p:Player,m:Mind,tune:Tune,input:Input,safe:boolean){
  const {ref:r,ball:b,tick:t}=g,a=g.agents[p.id]
  const d=distance(p.p,b.p),height=b.p.z-p.p.z
  const carrier=b.holder==null?null:g.players[b.holder]
  const charge=carrier?g.agents[carrier.id].charge:-1
  const pressing=m.tactic==='pressure',fatigue=effortCost(p)
  if(r.shot || charge>=0){
    const visible=r.shot?b.v.y>0 && b.p.y<C.goalY && b.p.y<=p.p.y+1.3 &&
      t-r.shot.tick>=Math.round(tune.delay*.65):t-charge>=tune.delay && d<3.75
    const chance=tune.contest+(pressing?.12+p.defense*.014:0)-fatigue*.16
    if(safe && visible && m.press<chance)input.shoot=true
    return
  }
  if(!safe || r.status!=='live' || r.entitled!=null || r.out || r.clamp!=null || r.inbound ||
      p.grounded || timeToLand(p)<.1 || d>2.35 || height<.75 || height>6.5)return
  // Respect the delay after a catch, pass or pop, and don't reach again
  // while the previous swipe is recovering.
  const seen=carrier?g.agents[carrier.id].got:Math.max(g.releaseAt,
    r.lastTouch==null?-Infinity:g.agents[r.lastTouch].popAt)
  if(t-seen<tune.delay || t-a.stealAt<Math.round(.62*HZ))return
  const chance=tune.pick+(pressing?.14:0)+.022*p.defense-fatigue*.18
  if(m.press>=chance && m.role!=='chase')return
  if(carrier){
    const exposed=(b.p.x-carrier.p.x)*(p.p.x-carrier.p.x)+(b.p.y-carrier.p.y)*(p.p.y-carrier.p.y)
    if(exposed<=0 || Math.abs(height-3.8)>1.2 || d>2.1)return
  }
  input.toss=true
}

function offBall(g: Game, p: Player, m: Mind, tune: Tune): Input {
  const input = neutral(), r = g.ref, b = g.ball, t = g.tick, a = g.agents[p.id]
  const ours = p.team === r.possession
  const d = distance(p.p, b.p), high = b.p.z - p.p.z
  if ((a.headerUntil??-1)>=t && b.ignore===p.id && r.lastRelease?.player===p.id) {
    Object.assign(input,toScreen(m.aim))
    return input
  }
  if (attempt(g) || r.openingRebound && p.id !== r.shooter) return input
  if(g.setup.simpleControls && (a.popping || plantedPop(g,p.id)))return input
  if (a.drop) {
    input.mod=true
    if(!g.setup.simpleControls)input.redirect=true
    return input
  }
  if(g.setup.simpleControls && g.practice==null && ours && canGroundPop(g,p)){
    // Give a nearby human first choice. Two CPU teammates should never
    // reach for the same loose ball or interrupt a leg pickup.
    const q=mate(g,p),other=g.agents[q.id]
    const theirs=distance(q.p,b.p)
    if(!other.drop && !other.popping && (g.freeze.includes(q.id) || !canGroundPop(g,q) ||
        !human(g,q) && (d<theirs || d===theirs && p.id<q.id)))input.redirect=true
    return input
  }
  if (g.pass?.to === p.id) {
    if(g.setup.simpleControls){
      // Leave ordinary passes to auto-catch. A secured return resets the
      // cutter's previous line before the referee judges their new shot.
      input.shoot=r.status==='live' && !!g.alley?.returning && g.alley.lead===p.id &&
        t-g.pass.tick>=tune.delay && g.pass.arrive-t<=28
      return input
    }
    // A stand-in can take a timed low feed even after a mid-pass disconnect.
    if (g.pass.low) input.redirect = t === g.pass.arrive - TIMING.kickLead
    else if (g.pass.redirect && r.status === 'live') input.redirect = true
    else input.toss = true
    return input
  }
  if(ours&&g.tactics[p.team]==='alley'&&!r.shot&&!r.openingRebound&&r.entitled==null){
    const friend=mate(g,p)
    if(g.alley?.lead===p.id&&!g.alley.returning){
      m.role='wing'
      return Object.assign(input,toScreen(alleyCut(p,g.alley.side)))
    }
    if(!g.alley&&!brokenPass(g)&&(b.holder??r.lastTouch)===friend.id){
      // Get wide during the pop. Pick the clearer of two passing lanes
      // on the opposite side and keep the front corner free for the cut.
      if(m.role!=='wing'||t>=m.next){
        const x=-leadSide(friend,p)*4.45
        const wide={x,y:-.45}, back={x,y:-2.2}
        m.goal=laneSpace(g,friend,back,tune.look)>laneSpace(g,friend,wide,tune.look)+.4?back:wide
        m.role='wing'
        m.next=t+tune.delay
      }
      return Object.assign(input,run(p,m.goal))
    }
  }
  if (ours && !r.shot && b.holder == null && !brokenPass(g)) {
    const own = r.lastRelease?.player === p.id && t - r.lastRelease.tick < HZ*1.8
    if (t - a.matAt < HZ*2.1 || own || t - a.popAt < HZ*.85) {
      // Follow a self-bobble back toward the original line during compression.
      // The plant is fixed now, so this steers the *next* landing.
      const line=r.lines[p.id]
      if(own && r.lastRelease?.action==='bobble' && p.grounded && line!=null)
        Object.assign(input,run(p,{x:p.p.x,y:line-.55}))
      if(g.setup.simpleControls)return input
      if (r.status !== 'live' && r.mat && b.v.z < 0) input.redirect = true
      else if (r.status === 'live' || own && r.lastRelease?.action !== 'mat') input.toss = true
      return input
    }
  }
  if (m.role === 'handler' || t >= m.next) position(g,p,m,tune)
  const safe = p.grounded ? p.feet.every(f => f.surface === 'mat') : p.launch.every(f => f.surface === 'mat')
  const cover=safe?coverage(g,p,tune):undefined
  Object.assign(input, run(p, cover?.goal??m.goal))
  if(g.setup.simpleControls){
    if(!ours)contest(g,p,m,tune,input,safe)
    return input
  }
  if(cover && cover.lead && d<2.25 && !p.grounded && timeToLand(p)>.1 &&
      m.press<tune.pick+.025*p.defense-effortCost(p)*.18){
    if(high<5.1 && high>0)input.toss=true
    else if(high>=5.1 && high<7)input.shoot=true
    return input
  }
  const shot = r.shot
  const incoming = shot && b.v.y > 0 && b.p.y < C.goalY && b.p.y <= p.p.y + 1.3
  const visible = b.holder == null ? null : g.players[b.holder]
  if (!ours && safe && (incoming || visible?.pose === 'shoot' && r.status === 'live')) {
    const charge = visible && visible.poseAge >= tune.delay && d < 3.75
    const responding = shot && t - shot.tick >= Math.round(tune.delay * .65)
    const close = m.tactic === 'pressure' ? .12 + p.defense*.014 : 0
    if ((charge || responding) && m.press < tune.contest + close - effortCost(p)*.16) {
      const low = shot && (shot.value===2 || shot.action==='kick') && high < 4.55 && timeToLand(p) > .12
      if (low) input.toss = true
      else input.shoot = true
      input.pump = !!p.compress && Math.hypot(p.p.x, p.p.y) < 3.5 && !shot
      return input
    }
  }
  if (b.holder != null || incoming) return input
  const left = timeToLand(p)
  const ready = !p.grounded && left > .09
  // Commit to a recoverable edge ball only when launched from the bed.
  // After crossing the plane, use the ordinary hands-free save control.
  if (m.role === 'chase' && !shot && r.out && r.status === 'live' && d < 4.1 &&
      p.compress && safe && Math.hypot(b.p.x,b.p.y) < PHYSICS.awayLimit && high > 1.1) {
    Object.assign(input, run(p, b.p, 1.3))
    input.pump = true
  }
  if (r.out && !insidePlane(b.p) && d < 2.15 && !r.shot) {
    if (r.entitled === p.team && !insidePlane(p.p)) input.toss = true
    else if (safe || !p.grounded && legal(p)) input.redirect = true
    return input
  }
  if (r.status !== 'live') {
    if (ours && r.mat && d < 2.1 && b.v.z < 0) input.redirect = true
    return input
  }
  if (!ready || d > 2.8 || high < .75 || high > 7.2) return input
  if (ours) {
    if (!g.pass && m.role === 'chase') input.toss = true
    return input
  }
  // A pop changes which moves are legal. Start the reaction clock on the
  // visible pop, not the preceding release toward the bed.
  const recentPop = r.lastTouch == null ? -Infinity : g.agents[r.lastTouch].popAt
  const react = Math.max(g.releaseAt + tune.delay, recentPop + tune.delay)
  const pressure = (g.teams[p.team].style === 'pressure' ? .025 : 0) +
    (m.tactic === 'pressure' ? .14 + p.defense*.016 : 0) - effortCost(p)*.16
  const loose = m.role === 'chase' || !!r.shot
  if (t >= react && (loose || m.press < tune.pick + pressure) && d < 2.35) {
    if (d < 1.15 && high > 4 && high < 5.7 && !r.shot && legal(p) && m.press < tune.pick * .18) {
      input.redirect = true
      input.x = input.y = 0
    } else input.toss = true
  }
  return input
}

export function cpuInput(g: Game, p: Player): Input {
  const a = g.agents[p.id], level = g.ref.config.difficulty
  const tune = level==='rookie' && teamHuman(g,p.team) ? EASY_TEAMMATE : difficulty[level]
  const m = a.mind ??= prepare(g,p,tune)
  if (m.order !== g.tactics[p.team]) {
    m.order = g.tactics[p.team]
    m.next = g.tick
    // Replan an uncommitted possession. A charged shot or a pass in flight
    // must still finish through the ordinary button and contact path.
    if (a.charge < 0 && !attempt(g) && !a.drop && g.ref.clamp !== p.id) m.got = -2
  }
  return g.ball.holder === p.id ? carrier(g,p,m,tune) : offBall(g,p,m,tune)
}
