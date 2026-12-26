import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSimpleLesson } from '../src/practice/simple.ts'
import { stepGame } from '../src/game/step.ts'
import { windup } from '../src/game/windup.ts'
import { plantedPop } from '../src/game/groundPop.ts'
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

test('holding E on an already live ball does not stop the next bounce',()=>{
  const g=createSimpleLesson(2),p=g.players[0]
  for(let i=0;i<50;i++){
    stepGame(g,[{...neutral(),redirect:true},neutral()])
    assert.ok(!plantedPop(g,0) && !g.agents[0].popping)
    assert.equal(g.ball.holder,0)
    if(!p.grounded)break
  }
  assert.ok(!p.grounded)
})
