import assert from 'node:assert/strict'
import {test} from 'node:test'
import { Controls, defaultKeys } from '../src/ui/input.ts'
import { TouchHolds, directions, touchSize } from '../src/ui/touch.ts'

// Compare to an idle device sample, including the inverted Y stick.
const neutral=()=>new Controls(defaultKeys).sample(1)[0]

test('the touch rails fit beside a landscape court or below a portrait court',()=>{
  for(const [w,h] of [[320,490],[375,583],[390,844],[768,1024],[568,300],[667,375],[844,390],[1024,768],[1366,1024]]){
    const {stacked,width,height,rail,depth,gap,pad,bar,key}=touchSize(w,h)
    assert.equal(stacked,h>=w)
    assert.ok(Math.abs(width*.75-height)<=.5)
    assert.ok(width+(stacked?0:2*(rail+2*gap))<=w)
    assert.ok(stacked?height+depth+2*gap<=h && rail*2<=w:depth<=h && height<=h)
    assert.ok(pad<=rail && pad+bar+key+gap*2<=depth)
    assert.ok((rail-gap)/2>=44 && (depth-bar-key-gap*3)/2>=44)
  }
  assert.equal(touchSize(844,390).width,520,'the rails use the unused margins')
})

test('the direction pad has a neutral center, diagonal movement and one menu choice per press',()=>{
  assert.deepEqual(directions(.05,.03,false),[])
  assert.deepEqual(directions(-.7,-.13,false),['left'])
  assert.deepEqual(directions(.8,-.7,false),['right','up'])
  assert.deepEqual(directions(-.5,.6,false),['left','down'])
  assert.deepEqual(directions(-.5,.6,true),['down'])
  assert.deepEqual(directions(.8,-.7,true),['right'])
})

test('finger ownership permits movement, charged shots and quick taps independently of both remapped seats',()=>{
  const bindings=structuredClone(defaultKeys)
  bindings.keys.reverse()
  const input=new Controls(bindings),touch=new TouchHolds(input)
  touch.set(1,['up','right'])
  touch.set(2,['shoot'])
  touch.set(3,['shoot'])
  assert.deepEqual(input.sample(2),[{...neutral(),x:1,y:1,shoot:true},neutral()])
  assert.equal(input.device,'touch')
  assert.equal(input.label('L'),'SHOOT')
  assert.equal(input.label('L',1),'L')
  touch.set(2,[])
  touch.set(1,['left'])
  assert.deepEqual(input.sample(2)[0],{...neutral(),x:-1,shoot:true})
  touch.set(3,[])
  touch.set(1,[])
  touch.set(4,['mod']);touch.set(5,['pass'])
  touch.set(4,[]);touch.set(5,[])
  assert.deepEqual(input.sample(2),[{...neutral(),mod:true,pass:true},neutral()])
  assert.deepEqual(input.sample(2),[neutral(),neutral()])
})

test('page changes clear touch holds without cancelling a physical keyboard or reusing a held touch',()=>{
  const input=new Controls(defaultKeys),touch=new TouchHolds(input)
  input.press('KeyA')
  touch.set(1,['redirect']);touch.set(2,['toss'])
  assert.deepEqual(input.sample(1)[0],{...neutral(),x:-1,redirect:true,toss:true})
  touch.clear()
  assert.deepEqual(input.sample(1)[0],{...neutral(),x:-1})
  input.release('KeyA')
  touch.set(3,['pump'])
  input.clear()
  touch.clear()
  assert.deepEqual(input.sample(1)[0],neutral())
  touch.set(4,['pump'])
  assert.deepEqual(input.sample(1)[0],{...neutral(),pump:true})
})
