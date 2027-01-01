import assert from 'node:assert/strict'
import {test} from 'node:test'
import { createGame, lineUp } from '../src/game/flow.ts'
import { beginInbound, callPenalty } from '../src/rules/index.ts'
import { touchActions, touchHint, actionSlots } from '../src/ui/touchActions.ts'
import { Controls, defaultKeys } from '../src/ui/input.ts'
import { touchSizes } from '../src/ui/settings.ts'
import { TouchHolds, directions, touchSize } from '../src/ui/touch.ts'

// Compare to an idle device sample, including the inverted Y stick.
const neutral=()=>new Controls(defaultKeys).sample()

test('the touch rails fit beside a landscape court or below a portrait court',()=>{
  for(const size of touchSizes)for(const [w,h] of [[320,490],[375,583],[390,844],[768,1024],[568,300],[667,375],[844,390],[1024,768],[1366,1024]]){
    const {stacked,width,height,rail,depth,gap,pad,bar,key}=touchSize(w,h,size)
    assert.equal(stacked,h>=w)
    assert.ok(Math.abs(width*.75-height)<=.5)
    assert.ok(width+(stacked?0:2*(rail+2*gap))<=w)
    assert.ok(stacked?height+depth+2*gap<=h && rail*2<=w:depth<=h && height<=h)
    assert.ok(pad<=rail && pad+bar+key+gap*2<=depth)
    assert.ok((rail-gap)/2>=44 && (depth-bar-key-gap*3)/2>=44)
  }
  assert.equal(touchSize(844,390).width,520,'the rails use the unused margins')
})

test('larger touch sizes give more room to the directional pad and action buttons',()=>{
  for(const [w,h] of [[320,490],[390,844],[568,300],[844,390],[1024,768]]){
    const [small,medium,large]=touchSizes.map(size=>touchSize(w,h,size))
    assert.ok(small.rail<medium.rail && medium.rail<large.rail)
    assert.ok(small.pad<medium.pad && medium.pad<large.pad)
    assert.deepEqual(medium,touchSize(w,h))
  }
})

test('the direction pad has a neutral center, diagonal movement and one menu choice per press',()=>{
  assert.deepEqual(directions(.05,.03,false),[])
  assert.deepEqual(directions(-.7,-.13,false),['left'])
  assert.deepEqual(directions(.8,-.7,false),['right','up'])
  assert.deepEqual(directions(-.5,.6,false),['left','down'])
  assert.deepEqual(directions(-.5,.6,true),['down'])
  assert.deepEqual(directions(.8,-.7,true),['right'])
})

test('finger ownership permits movement, charged shots and quick taps independently of remapped keys',()=>{
  const bindings=structuredClone(defaultKeys)
  bindings.keys.reverse()
  const input=new Controls(bindings),touch=new TouchHolds(input)
  touch.set(1,['up','right'])
  touch.set(2,['shoot'])
  touch.set(3,['shoot'])
  assert.deepEqual(input.sample(),{...neutral(),x:1,y:1,shoot:true})
  assert.equal(input.device,'touch')
  assert.equal(input.label('L'),'SHOOT')
  assert.equal(input.label('L',false,false),'LMB')
  touch.set(2,[])
  touch.set(1,['left'])
  assert.deepEqual(input.sample(),{...neutral(),x:-1,shoot:true})
  touch.set(3,[])
  touch.set(1,[])
  touch.set(4,['two'])
  touch.set(4,[])
  assert.deepEqual(input.sample(),{...neutral(),mod:true})
  assert.deepEqual(input.sample(),neutral())
})

test('page changes clear touch holds without cancelling a physical keyboard or reusing a held touch',()=>{
  const input=new Controls(defaultKeys),touch=new TouchHolds(input)
  input.press('KeyA')
  touch.set(1,['redirect']);touch.set(2,['shoot'])
  assert.deepEqual(input.sample(),{...neutral(),x:-1,redirect:true,shoot:true})
  touch.clear()
  assert.deepEqual(input.sample(),{...neutral(),x:-1})
  input.release('KeyA')
  touch.set(3,['pass'])
  input.clear()
  touch.clear()
  assert.deepEqual(input.sample(),neutral())
  touch.set(4,['pass'])
  assert.deepEqual(input.sample(),{...neutral(),pass:true})
})

test('the four action buttons cover both sides of the court without a modifier',()=>{
  assert.deepEqual([...actionSlots].sort(),['pass','redirect','shoot','two'])
  const g=createGame({simpleControls:true})
  beginInbound(g.ref,0,0)
  lineUp(g)
  assert.equal(touchActions(g).redirect,'POP UP')
  assert.equal(touchActions(g).shoot,'KICK 3')
  assert.equal(touchActions(g).two,'SPENS 2')
  assert.equal(touchActions(g).pass,'PASS')
  g.ref.phase='play'
  g.ref.status='live'
  g.ref.inbound=false
  g.players[0].p.y=0
  g.players[0].p.x=0
  assert.equal(touchActions(g).shoot,'SHOOT')
  assert.equal(touchActions(g).two,'HEADER 2')
  assert.equal(touchActions(g).redirect,'DROP')
  const a=g.agents[0]
  a.charge=g.tick
  assert.equal(touchActions(g).shoot,'RELEASE')
  assert.match(touchHint(g,touchActions(g))[1],/GREEN/)
  a.setupReady=false
  assert.equal(touchActions(g).shoot,'HOLD')
})

test('the pass button becomes steal or block on defense without a switch action',()=>{
  const g=createGame({simpleControls:true})
  beginInbound(g.ref,1,2)
  lineUp(g)
  const input=new Controls(defaultKeys),touch=new TouchHolds(input)
  touch.set(1,['pass'])
  assert.deepEqual(input.sample(g),{...neutral(),pass:true})
  assert.equal(touchActions(g).pass,'STEAL')
  assert.equal('switch' in touchActions(g),false)
  assert.deepEqual(touchHint(g,touchActions(g)),['STEAL','REACH FOR THE OPEN BALL'])
  assert.equal(touchActions(g).shoot,'-')
  g.agents[2].charge=g.tick
  assert.equal(touchActions(g).pass,'BLOCK')
  assert.deepEqual(touchHint(g,touchActions(g)),['BLOCK','MEET THE SHOT'])
})

test('a whistle uses Pass and Pop Up for decisions, with no toss button on court',()=>{
  const g=createGame(),input=new Controls(defaultKeys)
  beginInbound(g.ref,0,0)
  lineUp(g)
  input.press('KeyE')
  assert.deepEqual(input.sample(g),{...neutral(),redirect:true})
  input.release('KeyE')
  callPenalty(g.ref,{kind:'foul',player:2,victim:0})
  assert.equal(touchActions(g).pass,'ACCEPT')
  assert.equal(touchActions(g).redirect,'PLAY ON')
  const touch=new TouchHolds(input)
  touch.set(1,['redirect'])
  assert.deepEqual(input.sample(g),{...neutral(),toss:true})
  assert.ok(Object.values(touchActions(createGame({humans:0}))).every(v=>v==='-'))
})
