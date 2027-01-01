import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromScreen } from '../src/art/projection.ts'
import { defaultConfig } from '../src/fixture.ts'
import { broadcastCall } from '../src/game/calls.ts'
import { closeCall } from '../src/game/closecall.ts'
import { command, createGame } from '../src/game/flow.ts'
import { frame } from '../src/game/model.ts'
import { featured, featuredGame, featuredKeys, highlight, Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ } from '../src/preset.ts'
import { reconcile } from '../src/rules/state.ts'
import type { RuleEvent, TeamId } from '../src/shared.ts'
import { callVisibility, wipeLength } from '../src/ui/onAir.ts'

test('a featured header credits the real passer and the graphic ends at the restart',()=>{
  const {game:g}=featured()
  const before=structuredClone(g)
  const call=broadcastCall(g)!
  assert.equal(call.title,'FIRST POINTS')
  assert.equal(call.player,1)
  assert.equal(call.detail,'AST  Swartzfager')
  assert.deepEqual(g,before)
  for(let i=0;i<40;i++)stepGame(g)
  assert.equal(callVisibility(frame(g),true,true),1)
  assert.deepEqual(broadcastCall(g),call)
  assert.ok(command(g,{kind:'next'}))
  assert.equal(broadcastCall(g),undefined)
})

test('a disallowed shot never displays a scoring graphic',()=>{
  const {game:g}=closeCall()
  assert.equal(g.ref.review?.disallowed?.forwarded,true)
  assert.equal(broadcastCall(g),undefined)
  assert.deepEqual(g.ref.score,[0,0])
})

// Replay the same three-point finish with different prior official scores.
const score=(team:TeamId,value:number,player=team?2:0):RuleEvent=>
  ({tick:1,kind:'score',text:'GOOD',team,player,value})
function finish(...earlier:RuleEvent[]){
  const {game:g}=featured(),r=g.ref
  r.events.splice(1,0,...earlier)
  Object.assign(r,reconcile(r.events))
  return g
}
test('runs use corrected team totals, substitution-safe roster IDs and edited team names',()=>{
  const erased:RuleEvent={...score(1,-1),kind:'review',stat:'void'}
  const g=finish(score(0,2,4),score(1,1),erased)
  g.teams[0].name='Home team'
  assert.equal(broadcastCall(g)?.title,'5-0 RUN')
  assert.equal(broadcastCall(g)?.detail,'Home team')
  assert.notEqual(broadcastCall(finish(score(0,2,4),score(1,1)))?.title,'5-0 RUN')
})

test('a three can tie, flip the lead, cross ten, or bring a Classic team to game point',()=>{
  assert.equal(broadcastCall(finish(score(1,3)))?.title,'TIED AT 3')
  assert.equal(broadcastCall(finish(score(1,2)))?.title,'LEAD CHANGE')
  const g=finish(score(0,3,1),score(0,3,1),score(0,2,1))
  assert.equal(broadcastCall(g)?.title,'10-POINT MARK')
  assert.equal(broadcastCall(g)?.detail,'Ben Martinsen')
  const classic=finish(score(0,3))
  classic.ref.config.mode='classic'
  assert.equal(broadcastCall(classic)?.title,'GAME POINT')
  const tied=finish(score(0,3),score(1,3),score(1,3))
  tied.ref.config.mode='classic'
  assert.equal(broadcastCall(tied)?.title,'TIED AT 6')
})

test('a rapid exchange holds one confirmed defensive stat and leaves a quiet interval',()=>{
  // Two defensive calls are separated by live play before the tying score.
  const g=createGame({humans:0,home:2,away:4,seed:4477,config:{...defaultConfig,difficulty:'rookie'}})
  const calls:string[]=[]
  for(let i=0;i<55*HZ && calls.length<4;i++){
    stepGame(g)
    const call=broadcastCall(g)
    if(call&&call.tick===g.tick)calls.push(call.title)
  }
  assert.deepEqual(calls,['FIRST POINTS','BLOCKED!','BLOCKED!','TIED AT 3'])
  const r=g.ref
  r.phase='play'
  g.start=g.tick
  const steal=()=>r.events.push({kind:'stat',stat:'steals',value:1,text:'STEALS',tick:g.tick,player:0,team:0})
  steal()
  const first=broadcastCall(g)!
  assert.equal(first.title,'PICKED OFF!')
  g.tick+=HZ/2
  steal()
  assert.deepEqual(broadcastCall(g),first)
  g.tick+=HZ/2
  assert.equal(broadcastCall(g),undefined)
  g.tick+=3*HZ
  steal()
  assert.equal(broadcastCall(g)?.tick,g.tick)
  g.practice=5
  assert.equal(broadcastCall(g),undefined)
})

test('the sideline graphic yields to an athlete, a moving ball and a shifted nameplate',()=>{
  const s=frame(createGame())
  const place=(x:number,y:number)=>({...fromScreen(x,y),z:0})
  s.phase='play'
  for(const p of s.players)p.p=place(90+45*p.id,280)
  s.ball.p=place(260,225)
  assert.equal(callVisibility(s,true,false),1)
  s.ball.p=place(389,380)
  assert.equal(callVisibility(s,false,false),0)
  assert.equal(callVisibility({...s,court:'winterdome'},false,false),1)
  s.ball.p=place(532,374)
  assert.equal(callVisibility(s,false,false),0)
  assert.equal(callVisibility({...s,court:'winterdome'},false,false),0)
  s.ball.p=place(260,225)
  s.players[0].p=place(455,378)
  assert.equal(callVisibility(s,false,false),0)
  s.players[0].p=place(357,330)
  assert.equal(callVisibility(s,false,false),1)
  assert.equal(callVisibility(s,true,false),0)
})

test('the NDL wipe clears before the actual release and skips a short approach',()=>{
  // Replay a deliberate header instead of relying on a CPU three to open the game.
  const g=featuredGame(),tape=new Replay()
  for(let t=1;t<=500&&g.ref.phase!=='stoppage';t++){
    stepGame(g,featuredKeys(t,false))
    tape.record(g)
  }
  const play=highlight(g,tape)
  assert.ok(play)
  assert.equal(play.value,3)
  const shot=g.ref.review!.shot!.tick,first=play.frames[0].tick
  assert.equal(wipeLength(first,shot),28)
  assert.ok(first+wipeLength(first,shot)<shot)
  assert.equal(wipeLength(shot-20,shot),16)
  assert.equal(wipeLength(shot-15,shot),0)
})
