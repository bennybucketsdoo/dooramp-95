import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextHint } from '../src/game/controls.ts'
import { createGame, lineUp, place, stopped } from '../src/game/flow.ts'
import { frame, setSeatConnected } from '../src/game/model.ts'
import type { Game } from '../src/game/model.ts'
import { featuredKeys } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { HZ, TIMING } from '../src/preset.ts'
import { beginInbound, reconcile } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'
import type { Input, MatchInputs } from '../src/shared.ts'
import { touchActions, touchHint } from '../src/ui/touchActions.ts'
import { namePositions } from '../src/ui/onCourt.ts'

test('touch and nameplates follow the actual P1 slot through a pass and a CPU handoff',()=>{
  const g=live(0)
  press(g,0,{pass:true})
  assert.equal(g.pass?.to,1)
  const keys=touchActions(g)
  assert.notEqual(keys.pass,'SWITCH')
  assert.match(touchHint(g,keys).join(' '),/GET OPEN/)
  const tags=()=>namePositions(frame(g),375).map(n=>n.name.slice(0,2))
  assert.deepEqual(tags(),['P1','P2','P3','P4'])
  setSeatConnected(g,0,false)
  assert.deepEqual(tags(),['P2','P3','P4'])
  assert.ok(Object.values(touchActions(g)).every(label=>label==='-'))
  setSeatConnected(g,0,true)
  assert.deepEqual(tags(),['P1','P2','P3','P4'])
})

function press(g:Game,seat:number,buttons:Partial<Input>,partner:Partial<Input>={}){
  const inputs:MatchInputs=[neutral(),neutral(),neutral(),neutral()]
  inputs[seat]={...neutral(),...buttons}
  inputs[seat^1]={...neutral(),...partner}
  stepGame(g,inputs)
}

// Real inbound, bobble, pop and catch. Leave an open lane in 2v2 to isolate
// the receiving player's contact. In Co-op the defense stays active.
function live(id:number,multiplayer:'duos'|'coop'='duos'){
  const g=createGame({multiplayer}),team=id<2?0:1
  beginInbound(g.ref,team,id)
  lineUp(g)
  if(multiplayer==='duos')place(g.players[team?1:3],5,2)
  for(let t=1;t<=278;t++)press(g,id,t<264?featuredKeys(t,false)[0]:{})
  assert.equal(g.ref.status,'live')
  assert.equal(g.ball.holder,id)
  g.ref.config.assisted=false
  return g
}

test('four simultaneous controls move independently and cannot switch teammates',()=>{
  const g=createGame({multiplayer:'duos'})
  beginInbound(g.ref,0)
  lineUp(g)
  const keys:MatchInputs=[
    {...neutral(),x:1,pump:true,switch:true}, {...neutral(),x:-1,pass:true},
    {...neutral(),y:1,shoot:true}, {...neutral(),y:-1,toss:true,switch:true},
  ]
  for(let t=0;t<26;t++)stepGame(g,keys)
  assert.deepEqual(g.seats!.map(s=>s.player),[0,1,2,3])
  assert.deepEqual(g.agents.slice(0,4).map(a=>a.current),keys)
  assert.ok(g.players[0].v.x>0 && g.players[1].v.x<0)
  assert.ok(g.players[2].v.y>0 && g.players[3].v.y<0)
  for(const p of g.players.filter(p=>p.active))assert.doesNotMatch(nextHint(g,p).join(' '),/SWITCH/)
  keys[0].x=-1
  assert.equal(g.inputs[0].x,1)
  stepGame(g)
  assert.deepEqual(g.inputs,[neutral(),neutral(),neutral(),neutral()])
})

for(const from of [0,2])test('P'+(from+2)+' can head for three or tip for one with the passer idle',()=>{
  const to=from+1,team=from===0?0:1
  for(const action of ['header','tip'] as const)for(const delay of [0,10]){
    const g=live(from)
    const finish=action==='header'?{redirect:true}:{shoot:true}
    for(let t=0;t<2*HZ&&!stopped(g);t++){
      press(g,from,t===0?{pass:true}:{},t===delay?finish:{})
      if(t===delay){
        assert.equal(g.pass?.to,to)
        assert.equal(g.pass?.redirect,action==='header')
        assert.equal(g.pass?.tip,action==='tip')
        assert.match(nextHint(g,g.players[from])[1],/GET OPEN/)
        assert.match(nextHint(g,g.players[to])[1],action==='header'?/HEADER/:/TIP/)
      }
    }
    assert.equal(g.ref.review?.shot?.player,to)
    assert.equal(g.ref.review?.shot?.action,action)
    assert.equal(g.ref.score[team],action==='header'?3:1)
    assert.equal(g.ref.stats[from].assists,1)
    assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  }
})

test('a co-op receiver catches manually even if the passer holds shoot and redirect',()=>{
  for(const from of [0,1]){
    const g=live(from,'coop'),to=1-from
    for(let i=0;i<4;i++)stepGame(g)
    press(g,from,{pass:true,shoot:true,redirect:true})
    assert.equal(g.pass?.redirect,false)
    assert.equal(g.pass?.tip,false)
    for(let t=0;t<HZ && g.ball.holder==null;t++)
      press(g,from,{shoot:true,redirect:true,x:1,mod:true},{toss:true})
    assert.equal(g.ball.holder,to)
    assert.deepEqual(g.agents[to].current,{...neutral(),toss:true})
    assert.deepEqual(g.seats!.map(s=>s.player),[0,1])
    assert.equal(g.ref.shot,null)
  }
})

test('an idle receiver catches automatically and cannot finish with the passer’s buttons',()=>{
  const g=live(0)
  press(g,0,{pass:true})
  assert.ok(g.pass)
  for(let i=0;i<HZ && g.pass;i++){
    press(g,0,{toss:true,shoot:true,redirect:true,mod:true})
    assert.deepEqual(g.agents[1].current,neutral())
  }
  assert.equal(g.pass,null)
  assert.equal(g.ball.holder,1)
  assert.equal(g.ref.shot,null)
})

test('the receiving foot follows only its own timed tap, including a CPU takeover',()=>{
  for(const kicker of ['passer','receiver','cpu']){
    const g=live(2)
    press(g,2,{pass:true,mod:true})
    assert.ok(g.pass?.low)
    const target=g.pass.arrive-TIMING.kickLead
    if(kicker==='cpu')setSeatConnected(g,3,false)
    for(let t=0;t<2*HZ&&!stopped(g);t++){
      const tap=g.tick+1===target
      press(g,2,{redirect:tap && kicker==='passer'},{redirect:tap && kicker==='receiver'})
      if(tap)assert.equal(g.pass?.kickAt,kicker==='passer'?undefined:target)
    }
    if(kicker==='passer'){
      assert.deepEqual(g.ref.score,[0,0])
      continue
    }
    assert.equal(g.ref.review?.shot?.part,'foot')
    assert.equal(g.ref.review?.shot?.player,3)
    assert.deepEqual(g.ref.score,[0,3])
  }
})

test('P4 can toss and head for two without moving control to P3',()=>{
  const g=live(3)
  press(g,3,{redirect:true})
  assert.equal(g.ref.lastRelease?.action,'bobble')
  for(let i=0;i<2*HZ && !stopped(g);i++)stepGame(g)
  assert.equal(g.ref.review?.shot?.action,'header')
  assert.equal(g.ref.review?.shot?.player,3)
  assert.equal(g.ref.review?.shot?.assist,null)
  assert.deepEqual(g.ref.score,[0,2])
})

test('losing the passer mid-flight does not shorten the receiver’s assisted kick window',()=>{
  const g=live(2)
  g.ref.config.assisted=true
  press(g,2,{pass:true,mod:true})
  const tap=g.pass!.arrive-TIMING.kickLead-2
  setSeatConnected(g,2,false)
  for(let i=0;i<2*HZ && !stopped(g);i++)press(g,3,{redirect:g.tick+1===tap})
  assert.equal(g.ref.review?.shot?.action,'kick')
  assert.equal(g.ref.review?.shot?.player,3)
  assert.deepEqual(g.ref.score,[0,3])
})

test('disconnected seats ignore held keys and play like a CPU exhibition with the same game plans',()=>{
  const g=createGame({multiplayer:'duos',fixedPlans:true})
  const cpu=createGame({humans:0,fixedPlans:true})
  const held={...neutral(),pass:true,redirect:true,toss:true,x:1}
  for(let i=0;i<4;i++)setSeatConnected(g,i,false)
  for(let i=0;i<12*HZ;i++){
    stepGame(g,[held,held,held,held])
    stepGame(cpu)
  }
  assert.deepEqual(g.players,cpu.players)
  assert.deepEqual(g.ball,cpu.ball)
  assert.deepEqual(g.ref.events,cpu.ref.events)
  assert.equal(g.rng,cpu.rng)
})
