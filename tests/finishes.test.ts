import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultConfig } from '../src/fixture.ts'
import { assistKeys, enabled, preset, setAll, toggleAssist } from '../src/game/assists.ts'
import { createGame, defaultSetup, place, stopped } from '../src/game/flow.ts'
import { nextHint } from '../src/game/controls.ts'
import { featuredGame, featuredKeys, highlight, Replay } from '../src/game/replay.ts'
import { frame } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import type { Game } from '../src/game/model.ts'
import { createLesson } from '../src/practice/index.ts'
import { reconcile } from '../src/rules/index.ts'
import { neutral, vec } from '../src/shared.ts'
import type { Input, MatchConfig } from '../src/shared.ts'

function step(g:Game,buttons:Partial<Input>={}){
  stepGame(g,[{...neutral(),...buttons},neutral()])
}
function practice(i:number,config:Partial<MatchConfig>={}){
  return createLesson(i,{...defaultSetup,config:{...defaultConfig,...config}})
}

test('Every combination of assists respects the legacy preset, then resets cleanly',()=>{
  for(const assisted of [false,true])for(let mask=0;mask<64;mask++){
    const c={...defaultConfig,assisted}
    assistKeys.forEach((k,i)=>{if(mask&(1<<i))toggleAssist(c,k)})
    assistKeys.forEach((k,i)=>assert.equal(enabled(c,k),assisted!==!!(mask&(1<<i))))
    if(mask!==0 && mask!==63)assert.equal(preset(c),'CUSTOM')
    setAll(c,false)
    assert.equal(preset(c),'MANUAL')
    setAll(c,true)
    assert.equal(preset(c),'ASSISTED')
  }
})

test('Shooting, bobbling and pop assists work independently and direct passes are caught automatically',()=>{
  for(const on of [true,false]){
    const shot=practice(6,{assisted:!on,assists:{shooting:on}})
    step(shot,{shoot:true})
    for(let i=0;i<22;i++)step(shot)
    assert.equal(shot.ball.holder===0,on,'early release was buffered')
    const hold=practice(3,{assisted:!on,assists:{bobbling:on}})
    for(let i=0;i<95&&!stopped(hold)&&hold.agents[0].lastBobble<hold.start;i++)step(hold)
    assert.equal(hold.agents[0].lastBobble>hold.start,on,'automatic toss')
    const feed=practice(3,{assisted:!on,assists:{catching:on}})
    step(feed,{pass:true})
    for(let i=0;i<90 && feed.ref.holder==null;i++)step(feed)
    assert.equal(feed.ref.holder,1,'friendly pass catch')
    const pop=practice(0,{assisted:!on,assists:{pop:on,catching:true}})
    step(pop,{redirect:true})
    for(let i=0;i<205 && !stopped(pop);i++)step(pop)
    assert.equal(pop.ref.status==='live',on,'falling knee pop')
  }
})

test('A ground Spens stays non-live on both seats and never gets a hand catch, pop or free three',()=>{
  for(const side of [0,1] as const)for(const help of [false,true]){
    const g=featuredGame()
    if(side===1){
      const {ref:r}=g
      r.possession=1
      r.hands.fill(false)
      r.hands[2]=true
      r.restartPlayer=r.holder=r.lastTouch=2
      g.ball.holder=2
      place(g.players[0],-3.3,2.55)
      place(g.players[2],-1,-7.72)
      place(g.players[1],2.05,3.72)
      place(g.players[3],3.65,-1.4)
    }
    g.ref.config.assists={spens:help,pop:true,catching:true}
    let mat=-1,caught=-1,released=-1
    const id=side*2
    for(let i=0;i<305 && !stopped(g);i++){
      const p=g.players[id],input=neutral()
      input.mod=input.redirect=caught<0 || p.grounded || p.v.z>.6
      stepGame(g,side?[neutral(),input]:[input,neutral()])
      for(const hit of g.contacts){
        assert.notEqual(hit.action,'pop')
        if(hit.surface==='mat' && hit.kind==='bounce')mat=g.tick
        if(hit.kind==='catch'){
          assert.equal(hit.part,'legs')
          assert.equal(hit.action,'clamp')
          assert.ok(hit.p.z<.7 && mat>0)
          assert.equal(g.ref.clamp,id)
          caught=g.tick
        }
        if(hit.action==='spens'){
          assert.equal(hit.part,'legs')
          assert.ok(caught>mat && g.tick>caught)
          released=g.tick
        }
      }
      assert.notEqual(g.ref.status,'live')
    }
    assert.ok(released>caught && caught>mat && mat>0)
    assert.equal(g.ref.score[side],2)
    assert.equal(g.ref.review?.shot?.action,'spens')
    assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  }
})

test('A resting dead ball can be trapped between the legs with no previous hand touch',()=>{
  const g=practice(8)
  const p=g.players[0]
  place(p,0,0)
  g.ref.status='dead'
  g.ref.mat=false
  g.ref.hands.fill(false)
  g.ref.lastRelease=null
  g.ball.p=vec(0,.36,.31)
  g.ball.v=vec()
  step(g,{mod:true,redirect:true})
  assert.equal(g.ref.clamp,0)
  assert.equal(g.ref.hands[0],false)
  assert.equal(g.ref.status,'dead')
  for(let t=0;t<220&&!stopped(g);t++)step(g,{mod:true,redirect:t<47})
  assert.deepEqual(g.ref.score,[2,0])
  assert.equal(g.ref.status,'dead')
})

test('Timed low kick uses foot contact, hand history, timing help and actual launch aim',()=>{
  for(const help of [true,false])for(const delay of [-32,-12,-3,0,20]){
    const g=practice(7,{assisted:!help,assists:{kicking:help}})
    step(g,{mod:true,pass:true})
    const target=g.pass!.arrive-7+delay
    for(let i=0;i<150 && !stopped(g);i++)step(g,{redirect:g.tick+1===target})
    const clean=delay===0 || (help && delay===-3)
    assert.equal(g.ref.score[0],clean?3:0)
    if(clean){
      assert.equal(g.ref.review?.shot?.part,'foot')
      assert.equal(g.ref.hands[1],false)
      assert.equal(g.ref.stats[0].assists,1)
    }
  }
})

test('A clean return kick earns three after an earlier hand pass in the same possession',()=>{
  const g=featuredGame(),tape=new Replay()
  for(let t=1;t<=272;t++)stepGame(g,featuredKeys(t,false))
  step(g,{pass:true})
  for(let i=0;i<90 && g.ball.holder!==1;i++)step(g)
  assert.equal(g.ball.holder,1)
  assert.ok(g.ref.hands[0] && g.ref.hands[1])
  step(g,{pass:true,mod:true})
  assert.equal(g.pass?.to,0)
  assert.equal(g.pass?.low,true)
  const ready=frame(g).ready
  const target=g.pass!.arrive-7
  tape.record(g)
  for(let i=0;i<150 && !stopped(g);i++){
    step(g,{redirect:g.tick+1===target})
    tape.record(g)
  }
  assert.equal(g.ref.review?.shot?.action,'kick')
  assert.equal(g.ref.review?.shot?.part,'foot')
  assert.deepEqual(g.ref.score,[3,0])
  assert.equal(ready,true)
  assert.deepEqual(g.ref.stats[0].attempts,[0,0,1])
  assert.deepEqual(g.ref.stats[0].made,[0,0,1])
  assert.equal(g.ref.stats[1].assists,1)
  assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  const clip=highlight(g,tape)
  assert.equal(clip?.value,3)
  assert.equal(clip?.title,'KICK')
  assert.equal(clip?.assist,1)
})

test('The low pass can be kicked in full play against the standard defense',()=>{
  const g=createGame()
  for(let i=0;i<186;i++)step(g,{shoot:i===0})
  step(g,{pass:true})
  for(let i=1;i<=272;i++)stepGame(g,featuredKeys(i,false))
  // Let the higher jump finish and lead the receiver just before takeoff.
  for(let i=0;i<40 && g.players[1].compress!==6;i++)step(g)
  assert.equal(g.ball.holder,0)
  step(g,{mod:true,pass:true})
  assert.ok(g.pass?.low)
  for(let i=0;i<160&&!stopped(g);i++)step(g,{redirect:g.pass?.arrive===g.tick+8})
  assert.equal(g.ref.review?.shot?.action,'kick')
  assert.deepEqual(g.ref.score,[3,0])
})

test('A tap or hold with the ball sets up a real self-header in play and on free throws',()=>{
  for(const lesson of [3,6])for(const help of [false,true])for(const hold of [false,true]){
    const g=practice(lesson,{assists:{kicking:help}})
    let toss=0,header=0
    for(let tick=0;tick<240&&!stopped(g);tick++){
      step(g,{redirect:tick===0||hold})
      if(lesson===6&&tick===0)assert.deepEqual(nextHint(g,g.players[0]),['QUEUED','SELF HEADER'])
      for(const c of g.contacts)if(c.player===0){
        if(c.action==='bobble'&&c.part==='hands'&&c.after.z>0)toss=c.tick
        if(c.action==='header'&&c.part==='head')header=c.tick
        assert.notEqual(c.action,'kick')
      }
    }
    assert.ok(toss>0&&header>toss)
    assert.equal(g.ref.stats[0].attempts[1],1)
    assert.equal(g.ref.score[0],2)
    assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  }
})

test('a late redirect cannot kick your own bobble before its first bounce',()=>{
  const g=practice(3,{assists:{catching:false}})
  let passedFoot=false,bounced=false
  for(let tick=0;tick<180&&!bounced;tick++){
    const low=g.ball.holder==null && g.ball.p.z-g.players[0].p.z<2
    step(g,{toss:tick===0,redirect:low})
    if(low&&g.ball.p.z<g.players[0].p.z)passedFoot=true
    for(const c of g.contacts){
      if(c.kind==='bounce')bounced=true
      if(!bounced)assert.notEqual(c.action,'kick')
    }
  }
  assert.ok(passedFoot&&bounced)
})

test('Holding a three-point free throw through landing cannot fire a shot',()=>{
  const g=practice(6)
  for(let t=0;t<180&&!stopped(g);t++)step(g,{mod:true,redirect:true})
  assert.equal(g.ref.stats[0].attempts[2],0)
  assert.deepEqual(g.ref.score,[0,0])
})
