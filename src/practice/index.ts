import { ballAt } from '../fixture.ts'
import { createGame, defaultSetup, lineUp, place, stopped } from '../game/flow.ts'
import type { Game, Setup } from '../game/model.ts'
import { shotWindow, timedRelease } from '../game/shooting.ts'
import { stepGame } from '../game/step.ts'
import { enabled } from '../game/assists.ts'
import { kickTiming } from '../game/kicking.ts'
import { COURT, HZ } from '../preset.ts'
import { beginFreeThrow, beginInbound, callPenalty, officiate, resolvePenalty, tickRef } from '../rules/index.ts'
import { neutral, vec } from '../shared.ts'
import type { Input, TeamId } from '../shared.ts'

export interface Lesson {
  name: string
  goal: string
  keys: string
}
export const lessons: Lesson[] = [
  {name:'MAT TO KNEE', goal:'Bounce it on the mat. Pop the falling ball and catch.', keys:'PRESS I TO POP UP'},
  {name:'BOBBLE', goal:'Toss before landing. Catch again on the rise.', keys:'HOLD J'},
  {name:'FORWARD LEAP', goal:'Launch from the line. Score in front of it.', keys:'W+D WITH L, RELEASE AT THE PEAK'},
  {name:'CLEAN HEADER', goal:'Pass to your teammate for a hands-free three.', keys:'K AND I TOGETHER'},
  {name:'BLOCK AND BOBBLE', goal:'Catch the shot, then bobble through one landing.', keys:'J TO INTERCEPT, THEN J AGAIN'},
  {name:'EDGE SAVE', goal:'Keep one foot on black or jump from the mat.', keys:'HOLD I TO RETURN THE BALL'},
  {name:'FREE THROW', goal:'Shoot in the air and land behind the trampoline.', keys:'L FOR 1, I FOR 2, SHIFT+I FOR 3'},
  {name:'TIMED KICK', goal:'Send a low pass. Tap I as it reaches the foot.', keys:'SHIFT+K, THEN TAP I'},
  {name:'SPENS 2', goal:'Catch off the mat with your legs. Shoot without a pop.', keys:'HOLD SHIFT+I, RELEASE I AT PEAK'},
  {name:'SELF HEADER', goal:'Toss the live ball and head it yourself for two.', keys:'TAP I WITH NEUTRAL AIM'},
]

/** Substitute the current device labels only for complete button names. */
export function lessonText(text: string, button: (key:string) => string) {
  return text.replace(/\b(W|D|K|I|L|J|SPACE|SHIFT)\b/g, name => button(name))
}

function drive(g: Game, side: TeamId, input: Partial<Input>) {
  const keys = {...neutral(), ...input}
  stepGame(g, side === 0 ? [keys, neutral()] : [neutral(), keys])
}

/** Run a short, deterministic lead-in through the ordinary controls. This
 * gives each save a genuine bounce phase, foot history, and loose-ball path. */
function leadIn(g: Game, side: TeamId, lesson: number) {
  const id = side * 2, player = g.players[id], r = g.ref
  const {assisted,assists} = r.config
  r.config.assisted = false
  delete r.config.assists
  beginInbound(r, side, id)
  lineUp(g)
  g.freeze = r.active.filter(k => k !== id)
  if (side === 0) {
    place(g.players[1], 3.7, 1)
    place(g.players[2], -4, 2)
    place(g.players[3], -2.75, 4.8)
  } else {
    // Contest the release before the arc gets above a defender's hands.
    if(lesson===4)place(g.players[0],-.64,-1.15)
    else place(g.players[0], -.30, 3.2)
    place(g.players[1], -4, -1)
  }

  for (let t = 0; t < HZ; t++) {
    drive(g, side, {pump:t === 0})
    if (!player.grounded && player.v.z < 3.6) break
  }
  if (lesson !== 0) {
    for (let t = 0; t < HZ * 2; t++) {
      drive(g, side, r.status === 'live' ? {toss:true} : {redirect:true})
      if (r.status === 'live' && (lesson === 5 || r.holder === id)) break
    }
  }
  if (lesson !== 0 && lesson !== 5) {
    // In the leap drill a descending explosion gives the player a legal
    // grounded instant to choose a direction. The other drills start rising.
    drive(g, side, {})
    for (let t = 0; t < HZ; t++) {
      drive(g, side, {toss:true, mod:lesson !== 2})
      if (lesson === 2 ? player.grounded : r.holder === id && r.lines[id] != null) break
    }
  }
  if (lesson === 4) {
    g.freeze = [1, 3]
    for (let t = 0; t < HZ && !r.shot; t++) drive(g, side, {shoot:player.v.z > 1})
  }
  // The two-tick catch animation must finish before a zero-buffer manual tap.
  if (lesson === 1) {
    drive(g, side, {})
    drive(g, side, {})
  }
  // A low jumper may catch during mat compression. Clear the lead-in toss
  // and reach takeoff before the first pass or self toss, even at zero buffer.
  if (lesson === 3 || lesson === 7 || lesson === 9) {
    g.agents[id].tossUntil = -1
    for (let n = player.compress; n > 0; n--) drive(g, side, {})
  }
  r.config.assisted = assisted
  if(assists)r.config.assists=assists
}

/** The loose feed is a practice placement just outside the plane, following
 * a legal pop. Every save contact and return uses the live simulation. */
function edgeFeed(g: Game) {
  place(g.players[0], 5.8, .2)
  place(g.players[1], -3, -3)
  place(g.players[2], .7, 2.6)
  place(g.players[3], -2.4, 3)
  g.ball = ballAt(COURT.ring + .08, .2, 3.8)
  g.ball.v = vec(.5, 0, -3.1)
  officiate(g.ref, {kind:'outside', surface:'plane', p:vec(COURT.ring,0,4),
    tick:g.tick, before:{...g.ball.v}, after:{...g.ball.v}})
  tickRef(g.ref, g.tick)
}

function foulLine(g: Game) {
  for (let n=0; n<3; n++) {
    beginInbound(g.ref, 0)
    callPenalty(g.ref, {kind:'foul', player:2, victim:0})
    resolvePenalty(g.ref, true)
  }
  beginFreeThrow(g.ref, 0)
  lineUp(g)
}

// One checkpoint per drill, replaced if teams, assistance or settings change.
const saves: ({key:string; game:Game} | undefined)[] = []
export function createLesson(index: number, setup: Setup = defaultSetup): Game {
  if (!Number.isInteger(index) || !lessons[index]) throw new RangeError('Unknown practice lesson')
  const key = JSON.stringify(setup)
  const saved = saves[index]
  if (saved?.key === key) return structuredClone(saved.game)
  const defense = index === 4 || index === 5
  const g = createGame({...setup, simpleControls:false,benny:false, humans:defense ? 2 : 1, fixedPlans:true,
    config:{...setup.config, ben:null, quarter:Math.max(12, setup.config.quarter)}})
  g.practice = index
  if (index === 6) foulLine(g)
  else {
    leadIn(g, defense ? 1 : 0, index===8?0:index)
    if (index === 5) edgeFeed(g)
    if (index === 8) {
      // Stop on the real mat contact, just before a leg reach could grab it.
      for(let t=0;t<HZ && !g.ref.mat;t++)drive(g,0,{mod:true,redirect:true})
      g.agents[0].drop=null
    }
  }
  g.setup.humans = 1
  g.controlled = [0, null]
  g.freeze = [2, 3]
  g.inputs = [neutral(), neutral()]
  for (const a of g.agents) {
    a.previous = a.current = neutral()
    a.tossUntil = a.passUntil = a.redirectUntil = a.blockUntil = -1
  }
  g.contacts = []
  g.recent = []
  g.note = ''
  g.noteUntil = 0
  g.start = g.lastAction = g.lastMotion = g.tick
  saves[index] = {key, game:structuredClone(g)}
  return g
}

export interface LessonResult {
  result: 'playing' | 'miss' | 'success'
  message: string
  hint: string
}
const playing = (hint: string): LessonResult => ({result:'playing',message:'',hint})
const miss = (message: string, hint: string): LessonResult => ({result:'miss',message,hint})
const success = (message: string, hint: string): LessonResult => ({result:'success',message,hint})

/** The drill reads the same whistle, contacts and scores as a match. It never
 * changes the ball or awards a make. Inspect after each simulation tick. */
export function inspectLesson(g: Game): LessonResult {
  const i = g.practice ?? 0, r = g.ref, p = g.players[0], a = g.agents[0]
  const age = g.tick - g.start
  const recent = g.recent
  const contact = recent.find(c => c.kind === 'release' && c.player === 0)
  const shot = r.review?.shot ?? r.shot
  const bar = recent.find(c => c.surface === 'bar')
  const keys = lessons[i].keys
  if (r.penalty) {
    if (r.penalty.rule === '9.3') return miss('YOU SHOT BEFORE THE BOBBLE.', 'TOSS WITH J, LAND, THEN CATCH.')
    if (r.penalty.rule === '7') return miss('YOU REACHED FROM THE YARD.', 'KEEP A FOOT ON BLACK OR LEAP FROM IT.')
    if (r.penalty.kind === 'grounding') return miss('YOU LANDED HOLDING THE BALL.', keys)
    return miss(r.penalty.text ?? 'WHISTLE', keys)
  }
  const timedOut = age > HZ * 4
  const done = stopped(g) || timedOut
  if(i===9){
    if(shot && (shot.player!==0 || shot.action!=='header' || shot.assist!=null || shot.value!==2))
      return miss('TRY A SELF HEADER.',keys)
    if(shot && r.score[0]===2)
      return success('SELF HEADER FOR TWO.', 'YOU HEADED YOUR OWN TOSS.')
    if(done||bar||r.status!=='live')return miss('THE HEADER MISSED.',keys)
    if(shot)return playing('TRACK THE HEADER THROUGH THE TOWELS.')
    if(g.pass || age>HZ)return miss('HEAD YOUR OWN TOSS.',keys)
    return playing(g.ball.holder===0?keys:'MEET THE BALL WITH YOUR HEAD.')
  }
  if(i===7){
    if(r.score[0]===3 && shot?.action==='kick' && shot.part==='foot')
      return success('KICK FOR THREE.', 'THE RECEIVER KEPT BOTH HANDS CLEAR.')
    if(shot)return done||bar||r.status!=='live'?miss('THE KICK MISSED.', 'AIM NEUTRAL AND TAP I IN THE GREEN.'):playing('TRACK THE KICK.')
    if(!g.pass)return age===0?playing(keys):miss('NO LOW PASS.', 'PRESS SHIFT AND K TOGETHER.')
    if(!g.pass.low)return miss('THAT PASS WAS HIGH.', 'USE SHIFT+K FOR A LOW PASS.')
    const timing=kickTiming(g,g.pass,g.pass.kickAt)
    if(g.tick>g.pass.arrive+7 || done){
      const why=g.pass.kickAt==null?'NO KICK.':timing.grade==='EARLY'?'EARLY KICK.':timing.grade==='LATE'?'LATE KICK.':'OUT OF REACH.'
      return miss(why,'TAP I WHEN THE BALL REACHES THE SHOE.')
    }
    if(g.pass.kickAt!=null && timing.grade==='ON TIME')return playing('FOOT READY. WATCH THE CONTACT.')
    const now=kickTiming(g,g.pass).grade
    if(g.pass.kickAt!=null && now==='EARLY')return playing('EARLY. WAIT BEFORE TAPPING AGAIN.')
    return playing(now==='EARLY'?'WAIT FOR THE LOW PASS.':now==='LATE'?'TOO LATE.':'TAP I NOW FOR THREE.')
  }
  if(i===8){
    if(r.score[0]===2 && shot?.action==='spens')return success('SPENS FOR TWO.', 'GROUND TO LEGS TO GOAL. NO POP NEEDED.')
    if(shot)return done||bar?miss('THE LEG SHOT MISSED.', 'RELEASE I AT THE TOP OF THE JUMP.'):playing('WATCH THE LEG SHOT.')
    if(r.clamp===0)return playing(p.grounded||p.v.z>shotWindow(2,p.p)?'LEGS LOCKED. HOLD I AS YOU RISE.':
      timedRelease(p.v.z,shotWindow(2,p.p)).green?'RELEASE I TO SHOOT FROM THE LEGS.':'LATE. RELEASE I IN GREEN.')
    if(age>30 || done || r.holder!=null || r.status==='live')return miss('MISSED THE LEG CATCH.', 'HOLD SHIFT AND I TOGETHER AT GROUND LEVEL.')
    return playing('HOLD SHIFT+I TO TRAP IT BETWEEN YOUR LEGS.')
  }
  if (i === 0) {
    if (r.status === 'live' && r.holder === 0 && a.popAt > g.start)
      return success('LIVE BALL SECURED.', 'THE MAT AND KNEE MADE IT LIVE.')
    if (contact && contact.action !== 'mat') return miss('NO MAT BOUNCE.', 'USE I WHILE HOLDING THE BALL.')
    if (done || g.agents[1].got > g.start)
      return miss(r.status === 'live' ? 'THE POP GOT AWAY.' : 'THE KNEE MISSED.', keys)
    if (r.status === 'live') return playing('LIVE! MOVE UNDER THE BALL TO CATCH.')
    if (r.mat) return playing('HOLD I. LET THE BALL COME DOWN.')
    return playing('HOLD I TO BOUNCE IT OFF THE MAT.')
  }
  if (i === 1 || i === 4) {
    const bobble = a.lastBobble > g.start
    const complete = bobble && p.landTick > a.lastBobble && a.got > p.landTick &&
      r.holder === 0 && r.mustBobble == null
    if (complete && (i === 1 || r.stats[0].blocks > 0))
      return i === 1 ? success('CLEAN BOBBLE.', 'THE BALL WAS LOOSE AT LANDING.') :
        success('STOP AND RECOVERY.', 'ONE FULL BOBBLE CLEARED THE SHOT.')
    if (contact && contact.action !== 'bobble')
      return miss(contact.action === 'pass' ? 'LEGAL PASS. TRY THE BOBBLE.' : 'USE A FULL BOBBLE.', keys)
    if (i === 4 && recent.some(c => c.player === 0 && (c.action === 'deflect' || c.action === 'block')))
      return miss('YOU TIPPED IT AWAY.', 'USE J TO CATCH THE SHOT INSTEAD.')
    if (i === 4 && r.holder === 1) return miss('YOUR TEAMMATE GOT THERE FIRST.', keys)
    if (i === 4 && (r.score[1] || (r.possession === 1 && age > HZ)))
      return miss('THE SHOT GOT PAST YOU.', 'HOLD J TO CATCH THE SHOT.')
    if (done || (bobble && g.tick - a.lastBobble > HZ * 1.5))
      return miss('NO REGRAB AFTER LANDING.', 'KEEP J HELD AS YOU RISE.')
    if (i === 4 && r.possession === 1) return playing('HOLD J TO INTERCEPT THE SHOT.')
    if (bobble) return playing('KEEP J HELD THROUGH THE LANDING.')
    if (i === 4 && !enabled(r.config,'bobbling')) return playing('LET GO, THEN HOLD J AGAIN.')
    return playing('HOLD J TO TOSS AND CATCH.')
  }
  if (i === 5) {
    const save = recent.find(c => c.player === 0 && c.action === 'save')
    if (save && recent.some(c => c.kind === 'return' && c.tick >= save.tick) && r.status === 'live')
      return success('BACK IN PLAY.', 'THE BALL RETURNED BEFORE HITTING THE YARD.')
    if (r.status === 'dead' || done) return miss('THE BALL HIT THE YARD.', 'HOLD I WHILE IT IS STILL IN THE AIR.')
    if (r.holder != null) return miss('THAT WAS A CATCH.', 'USE I FOR A HANDS-FREE SAVE.')
    return playing(save ? 'WATCH THE BALL RETURN.' : 'HOLD I TO SAVE THE FALLING BALL.')
  }
  if (i === 3) {
    if (r.stats[1].made[2] > 0 && shot?.part === 'head')
      return success('CLEAN HEADER FOR THREE.', 'NO HAND TOUCH BY THE RECEIVER.')
    if (g.agents[1].got > g.start) return miss('YOUR TEAMMATE CAUGHT IT.', 'HOLD I BEFORE THE PASS ARRIVES.')
    if (shot && (shot.part !== 'head' || shot.value !== 3 || shot.player !== 1))
      return miss('THAT WAS NOT A CLEAN HEADER.', keys)
    if (contact && contact.action !== 'pass') return miss('NO PASS TO YOUR TEAMMATE.', keys)
    if (!shot && g.pass) return playing('HOLD I AS THE PASS ARRIVES.')
    if (!done && !shot && !contact) return playing('PRESS K AND I TOGETHER.')
    if (!shot && !g.pass) return miss('THE PASS WAS OUT OF REACH.', 'LET GO OF MOVEMENT BEFORE PASSING.')
  }
  if (i === 2) {
    if (shot?.forwarded || r.review?.rule === '2.3')
      return miss('TAKEOFF WAS PAST THE LINE.', 'LEAP ON THE FIRST BOUNCE.')
    if (shot && (shot.line == null || shot.origin.y < shot.line + 1.2))
      return miss('YOU STAYED BEHIND THE LINE.', 'HOLD W+D THROUGH TAKEOFF.')
    if (r.score[0] > 0) return success('LEGAL FORWARD LEAP.', 'YOUR FEET LEFT FROM THE LINE.')
    if (contact && contact.action !== 'shot') return miss('NO HAND SHOT THIS JUMP.', keys)
    if (p.grounded && age <= COURT.compressionTicks) return playing('HOLD W+D AND L TOGETHER.')
  }
  if (i === 6) {
    if (r.score[0] > 0) return success('FREE THROW GOOD.', 'YOU RELEASED IN AIR AND LANDED BEHIND.')
    if (r.review?.text === 'LAND OFF THE BACK')
      return miss('NO LEGAL RELEASE AND LANDING.', 'RELEASE L AT THE TOP OF THE JUMP.')
    if (!g.attempting && !done) return playing('HOLD L FOR ONE, TAP I FOR TWO OR SHIFT+I FOR THREE.')
    if(g.ball.setupFoot)return playing(p.grounded||p.v.z>shotWindow(3,p.p)?'HOLD I. BALANCE THE BALL ON THE SHOE.':
      timedRelease(p.v.z,shotWindow(3,p.p)).green?'RELEASE I AT THE TOP FOR THREE.':'LATE. RELEASE I IN GREEN.')
    if(g.ball.holder===0 && a.redirectUntil>=g.tick)return playing('SELF HEADER READY. KEEP YOUR AIM NEUTRAL.')
    if(!shot && (a.headerUntil??-1)>=g.tick)return playing('MEET YOUR TOSS WITH YOUR HEAD.')
    if (r.attempt?.through) return playing('THROUGH! WAIT FOR THE LANDING.')
  }
  if (bar && bar.after.y < 0) return miss('OFF THE BAR.', 'AIM NEUTRAL AT THE TOP OF THE JUMP.')
  const missed = r.status === 'dead' || (i === 6 && r.attempt?.missTick != null)
  if (done || (missed && (!r.shot || g.ball.v.y <= 0 || g.ball.p.y > COURT.goalY + COURT.ball))) {
    const release = recent.find(c => c.action === 'shot')
    const timing = a.lastMeter?.vz??release?.before.z
    const window = a.lastMeter?.window??shotWindow(1,p.p)
    const why = bar ? 'OFF THE BAR.' : timing == null ? 'MISSED THE OPENING.' :
      timing > window ? 'EARLY RELEASE.' : timing < -window ? 'LATE RELEASE.' : 'MISSED THE OPENING.'
    return miss(why, i === 3 ? 'PASS WITH NEUTRAL AIM.' : 'LET GO OF L AT THE PEAK.')
  }
  if (shot) return playing('TRACK THE BALL THROUGH THE TOWELS.')
  const window=shotWindow(1,p.p)
  return playing(p.grounded || p.v.z>window ? 'HOLD L AS YOU RISE.' :
    timedRelease(p.v.z,window).green ? 'RELEASE L NOW.' : 'LATE. RELEASE L IN GREEN.')
}
