import assert from 'node:assert/strict'
import {test} from 'node:test'
import {nextHint,selfHeader} from '../src/game/controls.ts'
import {createGame,lineUp,place,stopped} from '../src/game/flow.ts'
import {featuredKeys} from '../src/game/replay.ts'
import {stepGame} from '../src/game/step.ts'
import {projectBall} from '../src/physics/index.ts'
import {createLesson} from '../src/practice/index.ts'
import {HZ} from '../src/preset.ts'
import {beginInbound,reconcile} from '../src/rules/index.ts'
import {neutral} from '../src/shared.ts'
import type {TeamId} from '../src/shared.ts'
import {Controls,defaultKeys,touchCode} from '../src/ui/input.ts'
import {touchActions,touchHint} from '../src/ui/touchActions.ts'

// Play a real inbound, bobble, mat drop, knee pop and catch on either side.
function live(side:TeamId){
  const g=createGame({humans:2})
  beginInbound(g.ref,side)
  lineUp(g)
  for(let t=1;t<=278;t++){
    const input=t<264?featuredKeys(t,false)[0]:neutral()
    stepGame(g,side?[neutral(),input]:[input,neutral()])
  }
  assert.equal(g.ref.status,'live')
  assert.equal(g.ball.holder,side*2)
  return g
}

test('both seats can toss and head their own live ball for two without a pass or assist',()=>{
  for(const mode of ['keyboard','P2','pad','touch','remapped']){
    const side=mode==='P2'?1:0,g=live(side),id=2*side
    const input=new Controls(structuredClone(defaultKeys))
    if(mode==='pad')input.pads=[{id:'P1',axes:[],buttons:[false,false,true,false,false,true]},{id:'P2',axes:[],buttons:[]}]
    else if(mode==='touch'){
      assert.equal(touchActions(g).toss,'BOBBLE')
      assert.equal(touchActions(g).redirect,'HEADER')
      assert.match(touchHint(g,touchActions(g))[1],/HEAD YOUR OWN TOSS/)
      input.press(touchCode('toss'));input.press(touchCode('redirect'))
    }else{
      if(mode==='remapped'){
        input.bindings.keys[0][5]='KeyU'
        input.bindings.keys[0][8]='KeyO'
      }
      for(const key of side?['Numpad1','Numpad5']:mode==='remapped'?['KeyU','KeyO']:['KeyJ','KeyI'])input.press(key)
    }
    stepGame(g,input.sample(2))
    const toss=g.contacts.find(c=>c.kind==='release')
    assert.ok(toss && toss.action==='bobble' && toss.part==='hands' && toss.player===id)
    assert.ok(toss.after.z>0)
    assert.equal(g.ball.holder,null)
    assert.equal(g.pass,null)
    if(!side)assert.equal(touchActions(g).redirect,'HEADER')
    const flight=structuredClone(g.ball)
    for(let t=1;t<=2*HZ && !stopped(g);t++){
      stepGame(g)
      if(t<=15){
        const predicted=projectBall(flight,t/HZ)
        assert.ok(Math.abs(g.ball.p.z-predicted.z)<1e-6)
        assert.equal(g.ball.holder,null)
        assert.equal(g.ref.shot,null)
      }
      const hit=g.contacts.find(c=>c.action==='header')
      if(hit){
        assert.equal(hit.player,id)
        assert.equal(hit.part,'head')
        assert.ok(hit.feet?.every(f=>f.surface==='air'))
        assert.ok(g.players[id].landTick>toss.tick && hit.before.z<0)
        assert.equal(g.ref.shot?.value,2)
        assert.equal(g.ref.shot?.assist,null)
        assert.ok(!selfHeader(g,g.players[id]))
      }
    }
    assert.equal(g.ref.review?.shot?.action,'header')
    assert.equal(g.ref.score[side],2)
    assert.equal(g.ref.stats[id].made[1],1)
    assert.equal(g.ref.stats[id].assists,0)
    assert.deepEqual(reconcile(g.ref.events),{score:g.ref.score,stats:g.ref.stats})
  }
})

test('pressing redirect after Toss works before launch or during the exposed bobble',()=>{
  for(const delay of [0,1,8,18]){
    const g=createLesson(3),p=g.players[0],launch=p.launchTick
    for(let t=0;t<2*HZ && !stopped(g);t++)
      stepGame(g,[{...neutral(),toss:t===0,redirect:t===delay},neutral()])
    assert.equal(g.ref.review?.shot?.launchTick,launch)
    assert.equal(g.ref.review?.shot?.action,'header')
    assert.deepEqual(g.ref.score,[2,0])
  }
  const g=live(0)
  stepGame(g,[{...neutral(),toss:true},neutral()])
  assert.equal(g.ref.lastRelease?.action,'explosion')
  assert.equal(nextHint(g,g.players[0])[0],'I')
  assert.equal(touchActions(g).redirect,'HEADER')
  for(let t=1;t<=HZ && !stopped(g);t++)
    stepGame(g,[{...neutral(),redirect:t===5},neutral()])
  assert.equal(g.ref.review?.shot?.action,'header')
  assert.deepEqual(g.ref.score,[2,0])
})

test('a defender can take the exposed toss before the self header',()=>{
  const g=live(0),p=g.players[0],d=g.players[2]
  place(d,p.p.x+1.3,p.p.y+.9)
  d.grounded=false
  d.p.z=p.p.z
  stepGame(g,[{...neutral(),toss:true,redirect:true},neutral()])
  assert.ok(selfHeader(g,p))
  stepGame(g,[neutral(),{...neutral(),toss:true}])
  assert.equal(g.ball.holder,d.id)
  assert.equal(g.ref.stats[d.id].steals,1)
  assert.equal(g.ref.shot,null)
  assert.ok(!selfHeader(g,p))
  assert.deepEqual(g.ref.score,[0,0])
})
