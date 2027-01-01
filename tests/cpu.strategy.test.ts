import test from 'node:test'
import assert from 'node:assert/strict'
import { ballAt, defaultConfig } from '../src/fixture.ts'
import { coverage, cpuInput } from '../src/game/cpu.ts'
import { buildReaches } from '../src/game/contacts.ts'
import { createGame, lineUp, place } from '../src/game/flow.ts'
import { overLine, toWorld } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { DIFFICULTY, HZ } from '../src/preset.ts'
import { beginInbound } from '../src/rules/index.ts'
import { neutral, vec } from '../src/shared.ts'
import type { MatchConfig } from '../src/shared.ts'

test('CPU walks on the grass and brings the ball in from different sides within the delay limit',()=>{
  function inbound(seed:number){
    const g=createGame({simpleControls:true,humans:0,seed})
    beginInbound(g.ref,0,0)
    lineUp(g)
    const p=g.players[0],start={...p.p}
    let walked=false
    while(g.ref.phase==='inbound' && g.tick<8*HZ){
      stepGame(g)
      if(!g.attempting && g.ref.phase==='inbound'){
        assert.equal(g.ball.holder,p.id)
        assert.ok(p.grounded && p.feet.every(f=>f.surface==='ground'))
        if(Math.hypot(p.p.x-start.x,p.p.y-start.y)>.4)walked=true
      }
    }
    assert.ok(walked)
    assert.equal(g.ref.penalty,null)
    assert.equal(g.ref.phase,'play')
    return {x:p.p.x,y:p.p.y,tick:g.tick}
  }
  const spots=Array.from({length:12},(_,i)=>inbound(i+1))
  assert.ok(spots.some(s=>s.x< -3) && spots.some(s=>s.x>3))
  assert.ok(spots.some(s=>s.y>0) && spots.some(s=>s.y<0))
  assert.deepEqual(inbound(1),spots[0])
})

function start(difficulty: MatchConfig['difficulty'] = 'pro') {
  const g = createGame({ humans: 0, seed: 813, config: { ...defaultConfig, difficulty } })
  beginInbound(g.ref, 0, 0)
  lineUp(g)
  return g
}

test('the teammate cuts wide, one defender shades the ball and one helps', () => {
  const g = start()
  for (const t of [1, 35]) {
    g.tick = t
    for (const p of g.players) if (p.active) cpuInput(g, p)
  }
  const minds = g.agents.slice(0,4).map(a => a.mind!)
  assert.deepEqual(minds.map(m => m.role), ['handler', 'wing', 'guard', 'help'])
  assert(minds[1].goal.x > 4.2)
  assert(minds[2].goal.y < minds[3].goal.y)
  assert(Math.hypot(minds[2].goal.x - minds[3].goal.x, minds[2].goal.y - minds[3].goal.y) > 1)
})

test('both sides leave the old passing lane and chase a missed feed before the next bounce',()=>{
  const g=start(),r=g.ref
  place(g.players[0],-2,0)
  // Keep the missed ball within the receiver's recovery range before its first bounce.
  place(g.players[1],3,-.75)
  place(g.players[2],-2,2.6)
  place(g.players[3],3,2.6)
  g.tick=r.tick=r.clockTick=100
  g.releaseAt=g.lastAction=15
  Object.assign(r,{phase:'play',status:'live',firstJump:false,inbound:false,holder:null,lastTouch:0,
    passer:0,lastRelease:{action:'pass',player:0,tick:g.releaseAt,descending:false}})
  g.ball=ballAt(0,-1.2,4)
  g.ball.v=vec(2,0,7)
  // A previous pop should not keep the passer waiting for a self-catch.
  g.agents[0].matAt=3
  g.pass={from:0,to:1,tick:g.releaseAt,arrive:68,redirect:false,aim:{x:0,y:0}}
  assert.ok(coverage(g,g.players[2],DIFFICULTY.pro))
  stepGame(g)
  assert.equal(g.pass,null)
  assert.equal(r.lastRelease?.action,'pass')
  assert.equal(coverage(g,g.players[2],DIFFICULTY.pro),undefined)
  for(let i=1;i<24;i++)stepGame(g)
  for(const team of [0,1]){
    const pair=g.players.filter(p=>p.active&&p.team===team)
    assert.deepEqual(pair.map(p=>g.agents[p.id].mind?.role).sort(),['chase','rebound'])
  }
  for(let i=24;i<60&&r.holder==null&&r.phase==='play';i++)stepGame(g)
  assert.equal(r.holder,1)
  assert.equal(r.phase,'play')
  assert.equal(r.penalty,null)
})

test('even a Passing offense with a header specialist usually sets up a catch',()=>{
  for(const difficulty of ['rookie','pro','allstar'] as const){
    const g=createGame({humans:0,home:1,away:0,tactics:['passing','balanced'],
      config:{...defaultConfig,difficulty}})
    beginInbound(g.ref,0,0)
    lineUp(g)
    place(g.players[0],-1,-2.7)
    Object.assign(g.ref,{phase:'play',status:'live',firstJump:false,inbound:false})
    for(const covered of [false,true]){
      if(covered)place(g.players[3],3.65,.45)
      let passes=0,lobs=0
      for(let seed=1;seed<=512;seed++){
        g.agents[0].mind=undefined
        g.rng=seed*17
        cpuInput(g,g.players[0])
        const action=g.agents[0].mind!.action
        if(action==='pass')passes++
        if(action==='lob')lobs++
      }
      assert.ok(passes>100,difficulty+' should still use the open passing lane')
      if(covered)assert.equal(lobs,0)
      else assert.ok(lobs>0 && lobs*4<passes,difficulty+' should save lobs for occasional chances')
    }
  }
})

test('a late two can tie against a covered outlet, but a three-point deficit still warrants the lob',()=>{
  const plan=(deficit:number,marked:boolean)=>{
    const g=start()
    place(g.players[0],-1,-2.7)
    if(marked)place(g.players[3],3.65,.45)
    Object.assign(g.ref,{phase:'play',status:'live',firstJump:false,inbound:false,
      score:[0,deficit],period:4,clock:12*HZ})
    cpuInput(g,g.players[0])
    return g.agents[0].mind!.action
  }
  assert.equal(plan(2,true),'two')
  assert.equal(plan(2,false),'lob')
  assert.equal(plan(3,true),'lob')
  assert.equal(plan(4,false),'two')
})

test('Easy opponents contest later and less often without slowing a human teammate',()=>{
  const contest=(humans:1|2,age:number,press:number)=>{
    const g=start('rookie')
    g.setup.humans=humans
    lineUp(g)
    const shooter=g.players[0], defender=g.players[3]
    place(shooter,0,-2)
    place(defender,0,1)
    g.ball.p=vec(0,-1.3,4)
    Object.assign(g.ref,{phase:'play',status:'live',firstJump:false,inbound:false})
    g.tick=100
    cpuInput(g,defender)
    g.agents[3].mind!.press=press
    shooter.pose='shoot'
    shooter.poseAge=age
    return cpuInput(g,defender).shoot
  }
  // Seat two is either the opposing CPU or a local player with a CPU partner.
  assert.equal(contest(1,HZ/4,.01),false)
  assert.equal(contest(2,HZ/4,.01),true)
  assert.equal(contest(1,HZ/3,.01),true)
  assert.equal(contest(1,HZ/3,.25),false)
  assert.equal(contest(2,HZ/3,.25),true)
})

test('a defender only reacts after the visible pop, with difficulty-dependent delay', () => {
  const first = (difficulty: MatchConfig['difficulty']) => {
    const g = start(difficulty), p = g.players[2]
    g.tick = 100
    place(p, -1, 0)
    p.grounded = false
    p.p.z = 1.1
    p.v.z = 1.5
    g.ball.holder = g.ref.holder = null
    g.ball.p = vec(-1, 1.7, 4.6)
    g.ref.phase = 'play'
    g.ref.status = 'live'
    g.ref.lastTouch = 0
    g.agents[0].popAt = g.tick
    g.releaseAt = 5
    cpuInput(g,p)
    const m = g.agents[2].mind!
    m.press = .01
    m.next = 1_000
    m.role = 'guard'
    for (; g.tick < 160; g.tick++) if (cpuInput(g,p).toss) return g.tick - 100
    throw Error('defender never reacted')
  }
  const rookie = first('rookie'), pro = first('pro'), star = first('allstar')
  assert(star > 0 && star < pro && pro < rookie)
})

test('opposing uncommitted buttons have no effect on CPU choices or physics', () => {
  const g = start(), clone = structuredClone(g)
  const hidden = { ...neutral(), x: 1, shoot: true, toss: true, redirect: true, pump: true }
  clone.inputs[0] = hidden
  clone.agents[0].current = hidden
  const before = structuredClone([g.ref, g.ball, g.players])
  for (let i = 0; i < 120; i++) {
    g.tick = clone.tick = i + 1
    assert.deepEqual(cpuInput(g,g.players[2]), cpuInput(clone,clone.players[2]))
  }
  assert.deepEqual(before, [g.ref, g.ball, g.players])
})

test('a grounded carrier retreats behind the line and passes if the last takeoff was illegal', () => {
  const g = start(), p = g.players[0]
  place(p, 0, 0)
  Object.assign(g.ref, { phase: 'play', status: 'live', firstJump: false, inbound: false })
  g.ref.lines[0] = -1.2
  g.tick = 20
  assert(toWorld(cpuInput(g,p)).y < 0)
  p.grounded = false
  p.p.z = 1.45
  g.tick += 35
  const input = cpuInput(g,p)
  assert(input.pass && !input.shoot)
})

test('CPU checks both takeoff feet at review precision and allows legal forward drift',()=>{
  const g=start(), p=g.players[0]
  place(p,0,0)
  Object.assign(g.ref,{phase:'play',status:'live',firstJump:false,inbound:false})
  g.ref.lines[0]=0
  p.grounded=false
  p.p=vec(0,2,1.4)
  assert.equal(overLine(g,p),false)
  p.launch[1].y=.01
  assert.equal(overLine(g,p),true)
  assert.equal(cpuInput(g,p).pass,true)
})

test('a queued CPU lob becomes a catch when the receiver launches beyond the line',()=>{
  const g=start(), p=g.players[1]
  place(p,0,0)
  Object.assign(g.ref,{phase:'play',status:'live',holder:null,inbound:false})
  g.ball.holder=null
  g.ball.p=vec(0,0,5)
  p.grounded=false
  p.p.z=1
  p.v.z=2
  g.ref.lines[p.id]=-.2
  g.pass={from:0,to:1,tick:0,arrive:30,redirect:true,aim:{x:0,y:0}}
  g.agents[p.id].current.redirect=true
  const reaches=buildReaches(g).filter(q=>q.player===p.id)
  assert.equal(g.pass.redirect,false)
  assert.ok(reaches.length>0 && reaches.every(q=>q.action==='catch'))
})

test('a lead near the horn favors the safe hand finish unless a transition bobble is due', () => {
  const g = start(), p = g.players[0]
  place(p, 0, 0)
  p.grounded = false
  p.p.z = 1.4
  p.v.z = 1
  Object.assign(g.ref, { phase: 'play', status: 'live', firstJump: false, inbound: false, clock: 700, score: [3,2] })
  cpuInput(g,p)
  g.tick = 32
  assert(cpuInput(g,p).shoot)
  g.ref.mustBobble = p.id
  const transition = cpuInput(g,p)
  assert(transition.toss && !transition.shoot)
})
