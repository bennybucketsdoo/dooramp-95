import assert from 'node:assert/strict'
import { test } from 'node:test'
import { manner, personality, reactionFor } from '../src/art/personality.ts'
import { reactionFace } from '../src/art/afterPlay.ts'
import { depth } from '../src/art/projection.ts'
import { snapshot } from '../src/game/model.ts'
import { featured, featuredGame } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { callPenalty, resolvePenalty } from '../src/rules/index.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, openingFixture, playerAt } from '../src/fixture.ts'
import { ROSTER } from '../src/preset.ts'
import { vec } from '../src/shared.ts'
import type { Contact, RuleEvent, Vec } from '../src/shared.ts'

const distance=(a:Vec,b:Vec)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

test('player mannerisms follow names through different seasons, slots and jerseys',()=>{
  const names=new Set<string>()
  for(const roster of Object.values(ROSTER)){
    const styles=new Set<string>()
    for(const bio of roster){
      const p=playerAt(0,0,0,0,bio)
      assert.equal(personality(p),personality({...p,id:7,team:1,number:1,signature:'snap'}))
      names.add(p.name)
      styles.add(personality(p))
    }
    assert.ok(styles.size>=3)
  }
  const idle=new Set<string>(),runs=new Set<string>(),jumps=new Set<string>()
  for(const name of names){
    const p=playerAt(0,0,0)
    p.name=name
    idle.add(JSON.stringify(manner(p,24)?.hands))
    p.pose='run';p.v.y=7
    runs.add(JSON.stringify(manner(p,24)))
    p.pose='rise';p.grounded=false;p.p.z=2
    jumps.add(JSON.stringify(manner(p,24)))
  }
  for(const set of [idle,runs,jumps])assert.equal(set.size,6)
})

test('the shot mannerism enters after release and yields to the shared recovery',()=>{
  const p=playerAt(0,0,0),b=ballAt(0,.85,3.78)
  p.pose='shoot';p.poseTicks=34
  const hit:Contact={player:p.id,kind:'release',part:'hands',action:'shot',
    tick:100,before:vec(),after:vec(0,18,7),p:b.p}
  const arms=(name:string,age:number)=>rig({...p,name,poseAge:age+1},100+age,b,hit).arms
  for(const age of [0,4,34])
    assert.deepEqual(arms('Adam Swartzfager',age),arms('Ben Martinsen',age))
  assert.notDeepEqual(arms('Adam Swartzfager',14),arms('Ben Martinsen',14))
  assert.equal(manner(p,114,{...hit,kind:'touch',action:'tip'}),undefined)
  p.pose='block'
  assert.equal(manner(p,114,hit),undefined)
})

function play(){
  const s=openingFixture()
  s.tick=124;s.phase='play';s.status='live'
  s.ball=ballAt(3,2,4)
  s.players[0].pose='idle'
  s.events=[{kind:'stat',stat:'attempt',player:0,team:0,tick:55,text:'ATTEMPT',value:1}]
  return s
}

test('a miss needs evidence and a confirmed block belongs only to that shooter',()=>{
  const s=play(),p=s.players[0]
  s.contacts=[{kind:'bounce',surface:'bar',tick:90,before:vec(),after:vec(),p:s.ball.p}]
  assert.equal(reactionFor(s,p),undefined)
  const rebound:RuleEvent={tick:94,kind:'stat',stat:'rebounds',player:2,team:1,text:'REBOUNDS',value:1}
  s.events.push(rebound)
  const miss=reactionFor(s,p)
  assert.equal(miss?.kind,'miss')
  for(const t of [rebound.tick,rebound.tick+86])
    assert.deepEqual(manner(p,t,undefined,miss),manner(p,t))
  const r=rig(p,s.tick,s.ball,undefined,false,undefined,{reaction:miss})
  assert.ok(r.arms.every(a=>distance(a.palm,r.head)<.6))
  s.events.push({...rebound,stat:'blocks',tick:95,text:'BLOCKS'})
  assert.equal(reactionFor(s,p)?.kind,'blocked')
  for(const other of s.players.slice(1))assert.equal(reactionFor(s,other),undefined)
  s.windup=[{kind:'catch',amount:.2}]
  assert.equal(reactionFor(s,p),undefined)
  s.windup=undefined
  s.ball.holder=0
  assert.equal(reactionFor(s,p),undefined)
  s.ball.holder=null
  s.events.push({kind:'restart',team:1,text:'INBOUND',tick:120})
  assert.equal(reactionFor(s,p),undefined)
})

test('an overturned score prompts a question and an overturned penalty clears it',()=>{
  const s=play(),p=s.players[0]
  s.phase='stoppage'
  const event={tick:92,text:'CALL',team:p.team,player:p.id}
  s.events.push({...event,kind:'score',value:1})
  assert.equal(reactionFor(s,p),undefined)
  s.events.push({...event,kind:'review',stat:'void',value:-1})
  assert.equal(reactionFor(s,p)?.kind,'call')
  s.events=[{...event,kind:'penalty',rule:'6.3'}]
  const before=structuredClone(s)
  const reaction=reactionFor(s,p)
  assert.equal(reaction?.kind,'call')
  const appeal=manner(p,s.tick,undefined,reaction)!
  assert.ok(appeal.hands![1].x-appeal.hands![0].x>3)
  s.events.push({...event,kind:'review',tick:118})
  assert.equal(reactionFor(s,p),undefined)
  assert.deepEqual(manner(p,before.tick,undefined,reactionFor(before,p)),appeal)
  assert.equal(reactionFor({...before,tick:300},p),undefined)
})

test('a tired idle braces both knees while the feet stay fixed, then gives up the pose on a pass',()=>{
  const s=play(),p=s.players[0]
  const idle=rig(p,s.tick,s.ball)
  assert.equal(reactionFor(s,p),undefined)
  p.energy=18
  const state=structuredClone(s),reaction=reactionFor(s,p)
  assert.equal(reaction?.kind,'tired')
  const tired=rig(p,s.tick,s.ball,undefined,false,undefined,{reaction})
  assert.ok(tired.head.z<idle.head.z-.6)
  for(const i of [0,1]){
    assert.ok(distance(tired.arms[i].palm,tired.legs[i].knee)<.4)
    assert.deepEqual(tired.legs[i].ankle,idle.legs[i].ankle)
  }
  assert.deepEqual(s,state)
  s.ready=true;s.target=p.id
  assert.equal(reactionFor(s,p),undefined)
})

test('the real bar miss keeps its shooter through the delayed ruling, then settles back',()=>{
  const {game}=featured(true)
  const shot=game.ref.events.find(e=>e.stat==='attempt')!
  const before=snapshot(game),id=shot.player!
  assert.equal(reactionFor(before,before.players[id]),undefined,'a bounce can still go in')
  for(let i=0;i<120&&game.ref.phase==='play';i++)stepGame(game)
  assert.equal(game.ref.review?.rule,'7')
  for(let i=0;i<80;i++)stepGame(game)
  const s=snapshot(game),p=s.players[id]
  assert.ok(s.tick-shot.tick>240,'the original attempt predates the usual visual history')
  const r=reactionFor(s,p)!
  assert.equal(r.kind,'miss')
  assert.equal(r.stopped,true)
  for(const q of s.players)if(q.id!==id)assert.equal(reactionFor(s,q),undefined)
  const away={x:0,y:1},turned=reactionFace(away,r,s.tick)
  assert.ok(depth(turned.x,turned.y)>.9,'the viewer can see the expression')
  assert.deepEqual(reactionFace(away,r,r.tick),away)
  assert.deepEqual(reactionFace(away,r,r.tick+120),away)
  assert.deepEqual(reactionFace(away,{...r,stopped:false},s.tick),away)
  assert.deepEqual(reactionFace(away,r,s.tick),turned)
  assert.deepEqual(snapshot(game),s)
})

test('a whistled ball carrier can question the call, and play-on ends it immediately',()=>{
  const game=featuredGame()
  callPenalty(game.ref,{kind:'grounding',player:0})
  const held=snapshot(game)
  assert.equal(held.ball.holder,0)
  assert.equal(reactionFor(held,held.players[0])?.kind,'call')
  assert.equal(reactionFor(held,held.players[1]),undefined)
  resolvePenalty(game.ref,false)
  const resumed=snapshot(game)
  assert.equal(reactionFor(resumed,resumed.players[0]),undefined)
  assert.equal(resumed.ball.holder,0)
})
