import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ballAt, defaultConfig } from '../src/fixture.ts'
import { coverage, cpuInput } from '../src/game/cpu.ts'
import { createGame, lineUp, place, stopped } from '../src/game/flow.ts'
import { distance } from '../src/game/model.ts'
import type { Game } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { bodyPoint } from '../src/physics/index.ts'
import { createLesson } from '../src/practice/index.ts'
import { COURT, DIFFICULTY, HZ } from '../src/preset.ts'
import { beginInbound, reconcile } from '../src/rules/index.ts'
import type { Tactic } from '../src/shared.ts'
import { plans } from '../src/ui/settings.ts'

// One visible half-court situation for comparing the decisions of both sides.
function court(order: Tactic = 'balanced') {
  const g=createGame({humans:0,seed:813,tactics:[order,order],fixedPlans:true})
  beginInbound(g.ref,0,0)
  lineUp(g)
  place(g.players[0],-1,-2.7)
  g.ball.p=bodyPoint(g.players[0],'hands')
  Object.assign(g.ref,{phase:'play',status:'live',firstJump:false,inbound:false})
  return g
}

function decide(g: Game) {
  const before=structuredClone([g.players,g.ref,g.ball])
  for (const t of [1,35]) {
    g.tick=t
    for (const p of g.players) if (p.active) cpuInput(g,p)
  }
  assert.deepEqual([g.players,g.ref,g.ball],before)
  return g.agents.slice(0,4).map(a=>a.mind!)
}

// Start with the ordinary legal pop and catch from the passing drill. All
// four players continue through the match controller and physics.
function liveCatch() {
  const g=createLesson(3)
  g.setup.humans=0
  g.controlled=[null,null]
  g.freeze=[]
  g.practice=null
  return g
}

test('Pressure closes on the carrier and leaves a separate defender in the passing lane', () => {
  const g=court('pressure'), owner=g.players[0]
  const [, ,guard,help]=decide(g), balanced=decide(court())
  assert.deepEqual([guard.role,help.role],['guard','help'])
  assert.ok(distance(owner.p,guard.goal)<distance(owner.p,balanced[2].goal))
  assert.ok(distance(guard.goal,help.goal)>2)
  assert.ok(help.goal.x>owner.p.x && help.goal.x<g.players[1].p.x)
  assert.ok(Math.hypot(guard.goal.x,guard.goal.y)<COURT.black)
})

test('Passing finds a wide outlet and skips a pass when a defender fills the lane', () => {
  const open=decide(court('passing')), attack=decide(court('attack'))
  assert.ok(open[1].goal.x>attack[1].goal.x)
  assert.ok(open[1].goal.y<attack[1].goal.y)
  assert.ok(['pass','lob'].includes(open[0].action))
  const g=court('passing')
  const [from,to]=g.players
  place(g.players[2],(from.p.x+to.p.x)/2,(from.p.y+to.p.y)/2)
  const marked=decide(g)
  assert.ok(['one','two','clamp'].includes(marked[0].action))
})

test('the wing opens a return pass instead of cutting through the ball handler',()=>{
  const g=court()
  const [carrier,wing,left,right]=g.players
  place(carrier,1.6,0)
  place(wing,4.4,0)
  place(left,-2,2)
  place(right,2,2)
  const goal=decide(g)[1].goal
  assert.ok(goal.x>carrier.p.x && goal.y<carrier.p.y)
  assert.ok(distance(goal,carrier.p)>3.5)
  assert.ok(Math.hypot(goal.x,goal.y)<COURT.black)
})

test('help defense leaves room for the primary defender to finish a moving contest',()=>{
  const g=court()
  const [owner,receiver,partner,helper]=g.players
  place(owner,-.5,-1)
  place(receiver,.9,-1)
  place(partner,-1,2)
  place(helper,2,2)
  partner.grounded=false
  partner.p.z=1
  partner.v.x=4
  partner.v.z=5
  const [,,guard,help]=decide(g)
  assert.equal(guard.role,'guard')
  assert.equal(help.role,'help')
  const projected={x:partner.p.x+partner.v.x*DIFFICULTY.pro.look,y:partner.p.y}
  assert.ok(distance(help.goal,projected)>2)
  assert.ok(help.goal.x>projected.x && help.goal.y>receiver.p.y)
  assert.ok(Math.hypot(help.goal.x,help.goal.y)<COURT.black)
})

test('a straight pass draws one interceptor and leaves the other defender a separate lane',()=>{
  const g=court()
  place(g.players[1],0,2)
  g.ball=ballAt(0,0,4)
  g.ball.v.y=9
  g.tick=DIFFICULTY.pro.delay
  g.releaseAt=0
  g.ref.holder=null
  g.ref.lastRelease={action:'pass',player:0,tick:0,descending:false}
  g.pass={from:0,to:1,tick:0,arrive:40,redirect:false,aim:{x:0,y:0}}
  const [first,second]=g.players.slice(2,4).map(p=>coverage(g,p,DIFFICULTY.pro)!)
  const [lead,help]=first.lead?[first,second]:[second,first]
  assert.equal(lead.lead,true)
  assert.equal(help.lead,false)
  assert.ok(distance(lead.goal,help.goal)>2)
  assert.ok(help.goal.y>lead.goal.y)
})

test('Balanced adapts to fatigue and late deficits while leaving the coach selection intact', () => {
  const tired=court()
  tired.players[0].energy=14
  assert.deepEqual(decide(tired).slice(0,2).map(m=>m.tactic),['passing','passing'])
  const trailing=court()
  Object.assign(trailing.ref,{score:[0,3],period:4,clock:12*HZ})
  const [handler,wing]=decide(trailing)
  assert.deepEqual([handler.tactic,wing.tactic,handler.action],['attack','attack','lob'])
  assert.deepEqual(trailing.tactics,['balanced','balanced'])
  const defending=court()
  Object.assign(defending.ref,{score:[2,0],period:5,clock:12*HZ})
  assert.deepEqual(decide(defending).slice(2).map(m=>m.tactic),['pressure','pressure'])
})

test('One teammate chases a loose ball and the other covers the rebound', () => {
  for (const tired of [0,1]) {
    const g=court('attack')
    place(g.players[0],-2,0)
    place(g.players[1],2,0)
    g.players[tired].energy=10
    g.ball=ballAt(0,0,4)
    g.ref.holder=null
    const minds=decide(g)
    assert.equal(minds[tired].role,'rebound')
    assert.equal(minds[1-tired].role,'chase')
    assert.ok(distance(minds[0].goal,minds[1].goal)>2)
  }
})

test('A new order changes the next cut and preserves a shot already being charged', () => {
  const g=liveCatch()
  g.rng=425
  const a=g.agents[0]
  for (let t=0;t<HZ && a.charge<0 && !stopped(g);t++) stepGame(g)
  assert.ok(a.charge>=0)
  assert.equal(a.mind?.action,'one')
  const aim={...a.mind.aim}
  g.tactics[0]='attack'
  stepGame(g)
  assert.equal(g.agents[1].mind?.tactic,'attack')
  assert.equal(a.mind.action,'one')
  assert.deepEqual(a.mind.aim,aim)
  for (let t=0;t<HZ && !g.ref.shot && !stopped(g);t++) stepGame(g)
  assert.equal(g.ref.shot?.action,'shot')
  assert.equal(g.ref.shot?.player,0)
})

test('the CPU saves a forced three for a late deficit, not an early quarter break',()=>{
  const plansAt=(period:number)=>{
    const actions=[]
    for(let seed=1;seed<=24;seed++){
      const g=court()
      g.rng=seed*17
      Object.assign(g.ref,{period,clock:20*HZ,score:[0,3]})
      cpuInput(g,g.players[0])
      actions.push(g.agents[0].mind!.action)
    }
    return actions
  }
  assert.ok(plansAt(1).some(action=>action!=='lob'))
  assert.ok(plansAt(4).every(action=>action==='lob'))
})

test('Matching catches produce more passes on Passing and more two-point finishes on Attack', () => {
  const checkpoint=liveCatch()
  function contacts(order:Tactic) {
    let passes=0, twos=0
    for (let seed=1;seed<=32;seed++) {
      const g=structuredClone(checkpoint)
      g.tactics[0]=order
      g.rng=seed*17
      for (let t=0;t<2*HZ && !stopped(g);t++) {
        stepGame(g)
        const action=g.contacts.find(c=>c.player===0 && ['pass','header','spens','shot'].includes(c.action??''))
        if (!action) continue
        if (action.action==='pass') passes++
        if (action.action==='header'||action.action==='spens') twos++
        break
      }
    }
    return {passes,twos}
  }
  const passing=contacts('passing'), attack=contacts('attack'), normal=contacts('balanced')
  assert.ok(passing.passes>normal.passes && normal.passes>attack.passes)
  assert.ok(attack.twos>normal.twos && normal.twos>passing.twos)
})

test('Every plan can finish a full CPU match with a reconciled box score', () => {
  for (const [i,tactic] of plans.entries()) {
    const g=createGame({humans:0,home:i,away:i+1,seed:1995+i,
      tactics:[tactic,plans[(i+1)%plans.length]],config:{...defaultConfig,mode:'classic'}})
    for (let t=0;t<300*HZ && g.ref.phase!=='final';t++) stepGame(g)
    assert.equal(g.ref.phase,'final',tactic)
    assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  }
})
