import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { COURT, DIFFICULTY, TIMING } from '../src/preset.ts'
import { neutral, vec } from '../src/shared.ts'
import { createGame } from '../src/game/flow.ts'
import { assignments, pressure, scoopTicks, specialties, specialty } from '../src/game/specialties.ts'
import { bios } from '../src/game/roster.ts'
import { snapshot } from '../src/game/model.ts'
import { featuredGame, featuredKeys, highlight, Replay } from '../src/game/replay.ts'
import { coverage } from '../src/game/cpu.ts'
import { kickTiming } from '../src/game/kicking.ts'
import { contactPose, shotVelocity } from '../src/game/controls.ts'
import { buildReaches } from '../src/game/contacts.ts'
import { stepGame } from '../src/game/step.ts'
import { landingSpot } from '../src/art/play.ts'
import { rig } from '../src/art/rig.ts'
import { projectBall } from '../src/physics/index.ts'

test('Every roster entry keeps one specialty across the bench, starter swaps and mirror matches',()=>{
  const names=teams.flatMap(t=>bios(t).map(b=>b[0]))
  assert.deepEqual(Object.keys(assignments).sort(),[...new Set(names)].sort())
  assert.deepEqual(new Set(Object.values(assignments)),new Set(Object.keys(specialties)))
  for(let i=0;i<teams.length;i++){
    const members=bios(teams[i])
    for(let j=2;j<members.length;j++){
      const g=createGame({home:i,away:i,lineups:[[0,1],[j,j===2?3:2]]})
      for(const p of g.players.filter(p=>p.active)){
        assert.ok(specialties[specialty(p)])
        const twin=g.players.find(q=>q.name===p.name&&q.team!==p.team)!
        assert.equal(specialty(twin),specialty(p))
        assert.equal(twin.active,false)
      }
    }
  }
})

test('Only the opposing player in the shooting lane crowds a release',()=>{
  const g=createGame(),[p,friend,q,far]=g.players
  p.p=vec()
  friend.p=vec(0,1)
  far.p=vec(4,0)
  q.p=vec(0,-1)
  assert.equal(pressure(g,p),0)
  q.p=vec(2,1)
  assert.equal(pressure(g,p),0)
  q.p=vec(0,1)
  const near=pressure(g,p)
  assert.ok(near>0)
  q.pose='block'
  assert.ok(pressure(g,p)>near)
  g.freeze=[q.id]
  assert.equal(pressure(g,p),0)
  g.freeze=[]
  q.active=false
  assert.equal(pressure(g,p),0)
})

test('Live specialties leave the opening and free throw flight alone',()=>{
  const g=createGame(),p=g.players[0], origin=vec(0,-3,4)
  p.grounded=false;p.v=vec(4,1,5)
  const regular={...p,name:'Frank Patrone'}
  for(const phase of ['opening','freeThrow','play'] as const){
    g.ref.phase=phase
    const a=shotVelocity(g,p,origin,'shot'),b=shotVelocity(g,regular,origin,'shot')
    if(phase==='play')assert.notDeepEqual(a,b)
    else assert.deepEqual(a,b)
  }
})

test('A Kicker gives the receiver three extra early ticks only on a low pass',()=>{
  const g=createGame({home:1,lineups:[[0,2],[0,1]]})
  const feed=g.pass={from:0,to:1,tick:0,arrive:80,low:true,redirect:false,aim:{x:0,y:0}}
  assert.equal(specialty(g.players[1]),'kicker')
  const drop=kickTiming(g,{from:0,arrive:80})
  const kick=kickTiming(g,feed)
  g.pass.to=0
  const normal=kickTiming(g,feed)
  assert.equal(kick.window,normal.window+3)
  assert.equal(kick.late,normal.late)
  assert.deepEqual(kickTiming(g,{from:0,arrive:80}),drop)
  const mice=createGame()
  assert.ok(scoopTicks(mice.players[1])<TIMING.scoopTicks)
  assert.equal(scoopTicks(mice.players[0]),TIMING.scoopTicks)
})

test('Coverage reads the real pass after a delay and splits interception from lane protection',()=>{
  const g=featuredGame(),tune=DIFFICULTY.pro
  for(let t=1;t<273+tune.delay;t++)stepGame(g,featuredKeys(t,false))
  assert.equal(g.ref.lastRelease?.action,'pass')
  const [handler,,a,b]=g.players
  assert.equal(coverage(g,a,tune),undefined)
  stepGame(g,featuredKeys(g.tick+1,false))
  const first=coverage(g,a,tune)!,second=coverage(g,b,tune)!
  assert.notEqual(first.lead,second.lead)
  assert.equal(coverage(g,handler,tune),undefined)
  assert.deepEqual(first.at,second.at)
  assert.ok((first.lead?second:first).goal.y>first.at.y)
  Object.assign(g.pass!,{low:true,redirect:false,aim:{x:-1,y:1}})
  assert.deepEqual(coverage(g,a,tune),first)
  g.ball.holder=handler.id
  assert.equal(coverage(g,a,tune),undefined)
})

test('Landing cue follows the latest free arc and hides for held, dead or goal-bound balls',()=>{
  const s=snapshot(createGame())
  s.phase='play'
  assert.equal(landingSpot(s),undefined)
  const b=s.ball
  b.holder=null;b.p=vec(0,0,3);b.v=vec(4,0,2)
  const first=landingSpot(s)!
  const end=projectBall(b,first.t)
  assert.ok(Math.abs(end.z-COURT.ball-first.p.z)<1e-6)
  assert.equal(first.p.x,end.x)
  b.v.x=-4
  assert.equal(landingSpot(s)?.p.x,-first.p.x)
  b.v.y=35
  assert.equal(landingSpot(s),undefined)
  b.v=vec()
  s.phase='stoppage'
  assert.equal(landingSpot(s),undefined)
})

function scored(){
  const g=featuredGame(),tape=new Replay()
  for(let t=1;t<=400 && g.ref.phase!=='stoppage';t++){
    stepGame(g,featuredKeys(t,false))
    tape.record(g)
  }
  return {g,tape}
}

test('Automatic replay selects a real header and assist without changing the game or replay tape',()=>{
  const {g,tape}=scored(),state=structuredClone(g),frames=tape.last.slice()
  const play=highlight(g,tape)!
  assert.equal(play.title,'HEADER')
  assert.equal(play.assist,0)
  assert.equal(play.player,1)
  assert.equal(play.value,3)
  assert.equal(g.players[1].pose,'celebrate')
  assert.equal(g.players[0].pose,'cheer')
  assert.equal(play.frames.at(-1)?.tick,g.tick)
  assert.ok(play.frames.some(f=>f.tick===g.ref.review!.shot!.tick))
  assert.ok(play.frames[0].tick>frames[0].tick)
  assert.deepEqual(g,state)
  assert.deepEqual(tape.last,frames)
  stepGame(g,[neutral(),neutral()])
  assert.equal(highlight(g,tape),undefined)
})

test('Routine scores, practice, awards, overturned calls and incomplete tapes do not interrupt play',()=>{
  const {g,tape}=scored(),r=g.ref,review=r.review!,shot=review.shot!
  const score=r.events.find(e=>e.kind==='score')!
  assert.equal(highlight(g,new Replay()),undefined)
  g.practice=1
  assert.equal(highlight(g,tape),undefined)
  g.practice=null
  review.result='overturned'
  assert.equal(highlight(g,tape),undefined)
  review.result='pending'
  for(const rule of ['9.1','8.6']){
    score.rule=rule
    assert.equal(highlight(g,tape),undefined)
  }
  score.rule='4.2';score.value=shot.value=1;shot.action='shot'
  r.score=[1,0]
  assert.equal(highlight(g,tape),undefined)
  r.period=4;r.clock=120
  assert.equal(highlight(g,tape)?.title,'TAKES THE LEAD')
  r.clock=0
  assert.equal(highlight(g,tape)?.title,'GAME WINNER')
  r.score=[1,1]
  assert.equal(highlight(g,tape)?.title,'AT THE HORN')
})

test('Shoulder impacts and late kicks animate without changing possession or generating a ball strike',()=>{
  const g=featuredGame(),p=g.players[1]
  contactPose(g,{tick:g.tick,kind:'collision',player:p.id,other:2,part:'torso',p:p.p,before:vec(4),after:vec(1)})
  assert.equal(p.pose,'bump')
  assert.equal(g.players[2].pose,'bump')
  assert.equal(g.ball.holder,0)
  const a=g.agents[p.id]
  a.drop='dropkick';a.kick={from:p.id,arrive:40,kickAt:4}
  g.tick=48;g.ball.holder=null
  assert.ok(!buildReaches(g).some(r=>r.player===p.id&&r.action==='dropkick'))
  assert.equal(p.pose,'whiff')
  const before=rig(p,g.tick,g.ball).legs[1].toe
  p.poseAge=14
  const after=rig(p,g.tick+14,g.ball).legs[1].toe
  assert.ok(after.y>before.y+1)
  assert.equal(g.ball.holder,null)
})
