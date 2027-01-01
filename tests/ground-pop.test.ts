import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSimpleLesson } from '../src/practice/simple.ts'
import { stepGame } from '../src/game/step.ts'
import { windup } from '../src/game/windup.ts'
import { canDrop, plantedPop } from '../src/game/groundPop.ts'
import { createGame, lineUp } from '../src/game/flow.ts'
import { toScreen } from '../src/game/model.ts'
import { beginInbound } from '../src/rules/index.ts'
import { front } from '../src/rules/state.ts'
import { touchActions, touchHint } from '../src/ui/touchActions.ts'
import { neutral } from '../src/shared.ts'

for(const start of ['inbound','bobble','loose'] as const){
  test('ground pop • one tap during '+start+' plants through the return, even with movement held',()=>{
    const g=createSimpleLesson(start==='loose'?5:0),p=g.players[0]
    let tap=false,plant:typeof p.p|undefined,raised=false
    const steps:string[]=[]
    for(let t=0;t<400;t++){
      const input=neutral()
      if(!tap && (start!=='bobble' || g.ref.lastRelease?.action==='bobble' && !p.grounded)){
        input.redirect=tap=true
      }else if(!tap && t===0)input.y=1
      if(plant)input.x=1
      stepGame(g,[input,neutral()])
      assert.equal(g.ref.penalty,null)
      for(const c of g.contacts){
        if(c.player===0 && c.action==='mat'){
          assert.ok(c.after.z<0)
          assert.ok(p.feet.every(f=>f.surface==='mat'))
          plant={...p.p}
          steps.push('drop')
        }
        if(plant && c.kind==='bounce' && c.surface==='mat')steps.push('mat')
        if(c.player!==0)continue
        if(c.action==='pop'){
          assert.equal(c.part,'knee')
          assert.ok(c.before.z<0 && c.after.z>0)
          assert.equal(g.ref.status,'live')
          assert.ok(raised)
          steps.push('knee')
        }
        if(plant && c.action==='catch'){
          assert.ok(p.grounded)
          assert.equal(g.ball.holder,0)
          steps.push('catch')
        }
        if(tap && c.kind==='launch')steps.push('jump')
      }
      if(steps.includes('jump'))break
      if(plant && !steps.includes('catch')){
        assert.ok(p.grounded)
        assert.deepEqual(p.p,plant)
        const pose=windup(g,p)
        if(pose?.kind==='knee'){
          assert.ok(steps.includes('mat'),'keep the knee down through the hand drop')
          if(pose.amount>.8)raised=true
        }
      }
    }
    assert.deepEqual(steps,['drop','mat','knee','catch','jump'])
    assert.ok(!p.grounded && p.v.z>0)
    assert.equal(g.ball.holder,0)
  })
}

test('a deflected drop releases the stance without manufacturing a knee or catch',()=>{
  const g=createSimpleLesson(0),p=g.players[0]
  let bumped=false
  for(let t=0;t<160;t++){
    stepGame(g,[{...neutral(),redirect:t===0},neutral()])
    assert.ok(!g.contacts.some(c=>c.action==='pop'))
    if(!bumped && plantedPop(g,0)){
      g.ball.p.x+=3
      bumped=true
    }else if(bumped){
      assert.ok(!plantedPop(g,0))
      if(!p.grounded)break
    }
  }
  assert.ok(bumped && !p.grounded)
  assert.notEqual(g.ball.holder,0)
})

test('holding E drops a live ball once and leaves it loose until the next press',()=>{
  const g=createSimpleLesson(2),p=g.players[0],r=g.ref
  r.lines[0]=-4
  const actions:string[]=[]
  assert.equal(touchActions(g).redirect,'DROP')
  for(let i=0;i<60;i++){
    stepGame(g,[{...neutral(),redirect:true},neutral()])
    for(const c of g.contacts)if(c.player===0 && c.action)actions.push(c.action)
    assert.ok(!plantedPop(g,0) && !g.agents[0].popping)
    assert.equal(g.ball.holder,null)
    assert.equal(r.holder,null)
    assert.equal(r.status,'dead')
    assert.equal(r.lines[0],-4)
    assert.equal(r.penalty,null)
    if(!i){
      assert.ok(g.ball.v.z<0 && !r.mat)
      assert.equal(touchActions(g).redirect,'POP UP')
      assert.equal(touchHint(g,touchActions(g))[0],'POP UP')
    }
  }
  assert.deepEqual(actions,['drop'])
  assert.ok(r.mat && !p.grounded)
})

for(const remote of [false,true]){
  test((remote?'away player in online duos':'solo player')+' can advance the line with a fresh knee pop',()=>{
    const g=remote?createGame({simpleControls:true,humans:2,multiplayer:'duos'}):createGame({simpleControls:true})
    const id=remote?2:0,p=g.players[id],r=g.ref
    beginInbound(r,p.team,id)
    lineUp(g)
    let start=-1,original:number|null=null
    const steps:string[]=[]
    for(let t=0;t<540;t++){
      const age=t-start
      const input=neutral()
      if(start!==-1 && age<41)Object.assign(input,toScreen({x:0,y:1}))
      input.redirect=t===0 || start!==-1 && (age===41 || age===54)
      stepGame(g,remote?[neutral(),neutral(),input,neutral()]:[input,neutral()])
      assert.equal(r.penalty,null)
      if(start===-1){
        if(r.status==='live' && g.ball.holder===id){
          start=t
          original=r.lines[id]
          assert.equal(original,front(p.feet))
        }
        continue
      }
      for(const c of g.contacts){
        if(c.player===id && c.action==='drop')steps.push('drop')
        if(c.kind==='bounce' && c.surface==='mat')steps.push('mat')
        if(c.player===id && c.action==='pop'){
          assert.equal(c.part,'knee')
          assert.ok(p.grounded && c.before.z<0 && c.after.z>0)
          steps.push('knee')
        }
        if(c.player===id && c.action==='catch')steps.push('catch')
      }
      if(steps.includes('catch'))break
      assert.equal(r.lines[id],original)
    }
    assert.deepEqual(steps,['drop','mat','knee','catch'])
    assert.equal(g.ball.holder,id)
    assert.equal(r.status,'live')
    assert.equal(r.lines[id],front(p.feet))
    assert.ok(original!=null && r.lines[id]!>original+2)
    const earned=r.lines[id]
    for(let t=0;t<94 && !r.shot;t++){
      const input={...neutral(),shoot:t<51}
      stepGame(g,remote?[neutral(),neutral(),input,neutral()]:[input,neutral()])
    }
    assert.equal(r.shot?.player,id)
    assert.equal(r.shot?.line,earned)
    assert.equal(r.shot?.forwarded,false)
  })
}

test('a late second tap works even when the first rebound has already fallen',()=>{
  const g=createSimpleLesson(2)
  for(let t=0;t<450;t++){
    stepGame(g,[{...neutral(),redirect:t===0 || t===140},neutral()])
    assert.equal(g.ref.penalty,null)
    if(g.ball.holder===0 && g.ref.status==='live')break
  }
  assert.ok(g.agents[0].popAt>140)
  assert.equal(g.ball.holder,0)
  assert.equal(g.ref.status,'live')
})

test('a drop cannot interrupt an opening attempt, mandatory bobble or shot',()=>{
  const g=createGame({simpleControls:true})
  assert.equal(canDrop(g,g.players[0]),false)
  const h=createSimpleLesson(2),p=h.players[0]
  h.ref.mustBobble=0
  assert.equal(canDrop(h,p),false)
  h.ref.mustBobble=null
  for(let i=0;i<24;i++){
    stepGame(h,[{...neutral(),redirect:i===11,shoot:true},neutral()])
    assert.equal(canDrop(h,p),false)
    assert.equal(h.ball.holder,0)
    assert.ok(h.agents[0].charge>=0)
  }
})
