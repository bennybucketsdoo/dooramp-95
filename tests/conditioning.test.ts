import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame,command,lineUp,queueBenRule } from '../src/game/flow.ts'
import { buildReaches } from '../src/game/contacts.ts'
import { shotVelocity, releaseIntent } from '../src/game/controls.ts'
import { frame,snapshot } from '../src/game/model.ts'
import { exertion, fatigue, rotateBench } from '../src/game/conditioning.ts'
import { HZ } from '../src/preset.ts'
import { beginInbound,finishAttempt,reconcile } from '../src/rules/index.ts'
import { releaseLabel, namePositions } from '../src/ui/onCourt.ts'
import { vec } from '../src/shared.ts'
import { stepGame } from '../src/game/step.ts'

test('stamina, effort and reserve time change energy only during actual play',()=>{
  const g=createGame(), [runner,walker,,other,bench]=g.players
  runner.stamina=1;walker.stamina=3;other.stamina=3;bench.energy=50
  runner.v.x=other.v.x=7
  for(let k=0;k<HZ;k++)exertion(g)
  assert.equal(runner.energy,100)
  assert.equal(bench.energy,50)
  g.ref.phase='play'
  for(let k=0;k<HZ*12;k++)exertion(g)
  assert.ok(runner.energy<other.energy && other.energy<walker.energy)
  assert.ok(bench.energy>60)
  const before=g.players.map(p=>p.energy)
  g.practice=2
  for(let k=0;k<HZ;k++)exertion(g)
  assert.deepEqual(g.players.map(p=>p.energy),before)
  g.practice=null
  runner.energy=0;bench.energy=100
  exertion(g)
  assert.equal(runner.energy,0)
  assert.equal(bench.energy,100)
  assert.equal(fatigue(runner),1)
  assert.equal(fatigue(walker),0)
})

test('a real CPU timeout rests a tired inbounder, leaves the human pair alone and keeps the ledger',()=>{
  const g=createGame({humans:1}), r=g.ref
  for(const p of g.players.slice(0,3))p.energy=31
  const previous=snapshot(g)
  finishAttempt(r)
  assert.equal(r.possession,1)
  assert.ok(command(g,{kind:'next'}))
  assert.equal(r.timeout,null)
  assert.deepEqual(r.timeouts,[1,0])
  assert.deepEqual(r.active.slice(0,2),[0,1])
  assert.ok(!g.players[2].active && g.players[3].active)
  assert.ok(g.players[r.holder!].active && g.players[r.holder!].team===1)
  assert.equal(r.holder,g.ball.holder)
  assert.equal(g.players[2].energy,36)
  assert.equal(previous.players[2].energy,31)
  assert.equal(previous.players[2].active,true)
  assert.equal(r.events.filter(e=>e.kind==='sub').length,1)
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  g.players[3].energy=10
  rotateBench(g)
  assert.ok(g.players[3].active)
})
test('the coach respects the required quarter starter, selected shooter and two human lineups',()=>{
  const g=createGame({humans:0,benny:true})
  g.players[1].energy=0
  rotateBench(g)
  assert.equal(g.ref.holder,1)
  assert.equal(g.players[1].name,'Ben Martinsen')
  assert.ok(g.players[1].active)
  assert.equal(g.ref.timeouts[0],1)
  g.ref.phase='freeThrow';g.ref.benRequired=false;g.ref.shooter=1
  g.players[2].energy=15
  rotateBench(g)
  assert.ok(g.ref.active.includes(1) && !g.ref.active.includes(2))
  const duo=createGame({humans:2})
  duo.players.forEach(p=>{if(p.active)p.energy=20})
  finishAttempt(duo.ref);command(duo,{kind:'next'})
  assert.deepEqual(duo.ref.active,[0,1,2,3])
  assert.deepEqual(duo.ref.timeouts,[1,1])
})
test('CPU chooses the reserve that suits the plan, and waits for a legal substitution',()=>{
  const picks=[]
  for(const plan of ['passing','pressure'] as const){
    // BDT's reserves have equal stamina. Armijo leads in control, Shipp in speed and defense.
    const g=createGame({home:3,humans:0,tactics:[plan,'balanced']})
    g.players[0].energy=23
    rotateBench(g)
    assert.equal(g.ref.active[0],0)
    beginInbound(g.ref,0);rotateBench(g)
    picks.push(g.players[g.ref.active[0]].name)
  }
  assert.deepEqual(picks,['Zachary Armijo','Aiden Shipp'])
})

function advancePeriod(g:ReturnType<typeof createGame>){
  Object.assign(g.ref,{phase:'period',shooter:null,holder:null,attempt:null,clock:0})
  assert.ok(command(g,{kind:'next'}))
}

test('even a short game gives a reserve a Q2 shift and returns the rested starter at halftime for free',()=>{
  const g=createGame({humans:1,home:1,away:0}),r=g.ref
  r.timeouts=[0,0]
  g.players[1].energy=10
  advancePeriod(g)
  assert.deepEqual(r.active.slice(0,3),[0,1,2])
  const reserve=r.active[3]
  assert.ok(reserve>=4 && g.players[reserve].active && !g.players[3].active)
  assert.deepEqual(r.timeouts,[0,0])
  advancePeriod(g)
  assert.deepEqual(r.active,[0,1,2,3])
  assert.ok(!g.players[reserve].active && g.players[3].active)
  assert.deepEqual(r.events.filter(e=>e.kind==='sub').map(e=>e.player),[reserve,3])
  assert.ok(!r.events.some(e=>e.kind==='timeout'))
})

test('a pending Ben Rule reserves his opening slot without an extra CPU substitution',()=>{
  const g=createGame({humans:1,home:1,away:0,lineups:[[0,1],[0,2]]}),r=g.ref
  assert.ok(queueBenRule(g,true))
  const ben=r.pendingBen
  assert.ok(ben!=null && !r.active.includes(ben))
  g.players[3].energy=0
  advancePeriod(g)
  assert.deepEqual(r.events.filter(e=>e.kind==='sub').map(e=>e.player),[ben])
  assert.equal(r.active[3],ben)
  assert.equal(g.ball.holder,ben)
  assert.ok(r.benRequired)
})

test('both CPU coaches can rest an exhausted pair and restore their starters for Q4',()=>{
  const g=createGame({humans:0}),r=g.ref
  for(const p of g.players)if(p.active)p.energy=0
  advancePeriod(g)
  assert.ok(r.active.every(id=>id>=4))
  for(const p of g.players)p.energy=p.active?0:100
  r.period=3
  advancePeriod(g)
  assert.equal(r.period,4)
  assert.deepEqual([...r.active].sort(),[0,1,2,3])
  assert.deepEqual(r.timeouts,[1,1])
  assert.equal(g.ball.holder,r.holder)
})

test('CPU uses a human timeout without spending another or disturbing the inbound',()=>{
  const g=createGame({humans:1}),r=g.ref
  beginInbound(r,0);lineUp(g)
  const holder=g.ball.holder,position={...g.players[2].p}
  g.players[2].energy=10
  assert.ok(command(g,{kind:'timeout',team:0}))
  assert.ok(command(g,{kind:'resume'}))
  const reserve=g.players[r.active[2]]
  assert.ok(!g.players[2].active && reserve.active)
  assert.deepEqual(reserve.p,position)
  assert.equal(g.ball.holder,holder)
  assert.deepEqual(r.timeouts,[0,1])
  assert.equal(r.events.filter(e=>e.kind==='timeout').length,1)
})

test('a tired bench or a practice session never triggers a CPU timeout',()=>{
  const g=createGame({humans:0})
  beginInbound(g.ref,0)
  for(const p of g.players)p.energy=10
  rotateBench(g)
  assert.deepEqual(g.ref.timeouts,[1,1])
  g.practice=1
  for(const p of g.players)if(!p.active)p.energy=100
  rotateBench(g)
  assert.deepEqual(g.ref.active,[0,1,2,3])
  assert.deepEqual(g.ref.timeouts,[1,1])
})
test('Pop Ups affects knee and head pop reach on a descending ball',()=>{
  const g=createGame(),p=g.players[0]
  g.ref.phase='play';g.ref.attempt=null;g.ref.possession=p.team;g.ref.mat=true
  g.ball.holder=null;g.ball.p={...p.p,z:2};g.ball.v.z=-2
  g.agents[0].current.redirect=true
  const reach=(popUps:number)=>{
    p.popUps=popUps
    return buildReaches(g).filter(r=>r.player===p.id && r.action==='pop')
  }
  const low=reach(1),high=reach(10)
  assert.deepEqual(low.map(r=>r.part),['knee','head'])
  for(const [i,r] of low.entries())assert.ok(high[i].radius!>r.radius!)
})

test('ball control governs moving passes independently of Pop Ups and shooting',()=>{
  const pass=(control:number,popUps=7)=>{
    const g=createGame(),p=g.players[0]
    beginInbound(g.ref,0)
    p.v.x=4;p.control=control;p.popUps=popUps
    g.agents[0].passUntil=20
    const c=releaseIntent(g,p,{x:0,y:0})
    assert.equal(c?.action,'inbound')
    return c!.after
  }
  assert.ok(pass(5).x>pass(10).x)
  assert.deepEqual(pass(7,1),pass(7,10))
  const g=createGame(),p=g.players[0]
  p.grounded=false;p.v.z=5
  const aimed=shotVelocity(g,p,vec(0,-3,4),'shot')
  p.shooting=3
  assert.notDeepEqual(shotVelocity(g,p,vec(0,-3,4),'shot'),aimed)
  p.energy=0;p.shooting=10
  assert.notDeepEqual(shotVelocity(g,p,vec(0,-3,4),'shot'),aimed)
  g.ref.phase='play';g.ref.status='live';g.ref.attempt=null
  g.ball.holder=null;g.ball.p={...p.p,z:4};g.agents[0].current.toss=true
  const reach=()=>buildReaches(g).find(a=>a.player===0 && a.part==='hands')!.radius!
  p.control=5
  const wide=reach()
  p.control=9
  assert.ok(reach()>wide)
  g.ref.possession=1
  p.defense=5
  const defending=reach()
  p.defense=10
  assert.ok(reach()>defending)
})

test('nameplates separate nearby seats and release feedback uses the apex',()=>{
  const g=createGame({humans:2})
  g.players[2].p={...g.players[0].p}
  const [a,b]=namePositions(frame(g),405)
  assert.equal(a.name,'A. Swartzfager')
  assert.equal(b.name,'F. Anderegg')
  assert.ok(a.x+a.w<=b.x || b.x+b.w<=a.x || a.y+a.h<=b.y || b.y+b.h<=a.y)
  for(const rect of [a,b])assert.ok(rect.x>=0 && rect.x+rect.w<640 && rect.y+rect.h<=405)
  assert.deepEqual([4,0,-4].map(releaseLabel),['EARLY','ON TIME','LATE'])
})

test('a full CPU exhibition rotates both benches and leaves every credited point on the right team',()=>{
  const g=createGame({humans:0})
  while(g.ref.phase!=='final' && g.tick<200000)stepGame(g)
  assert.equal(g.ref.phase,'final')
  for(const team of [0,1]){
    assert.ok(g.ref.events.some(e=>e.team===team && e.kind==='sub'))
    assert.equal(g.players.filter(p=>p.active && p.team===team).length,2)
    assert.equal(g.players.filter(p=>p.team===team).reduce((n,p)=>n+g.ref.stats[p.id].points,0),g.ref.score[team])
  }
  assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
})
