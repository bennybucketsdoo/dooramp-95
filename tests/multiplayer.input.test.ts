import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {TestContext} from 'node:test'
import {neutral} from '../src/shared.ts'
import {actions, Controls, defaultKeys, mouseCode, touchCode} from '../src/ui/input.ts'

function pad(index:number,button=-1,x=0,id='same controller model'){
  return {index,id,connected:true,axes:[x,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:i===button,value:0}))}
}

function setup(t:TestContext){
  const input=new Controls(structuredClone(defaultKeys))
  const old=Object.getOwnPropertyDescriptor(navigator,'getGamepads')
  t.after(()=>{
    if(old)Object.defineProperty(navigator,'getGamepads',old)
    else Reflect.deleteProperty(navigator,'getGamepads')
  })
  const poll=(...pads:(ReturnType<typeof pad>|null)[])=>{
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads})
    const pressed:number[]=[]
    input.poll((_,id)=>pressed.push(id),()=>{})
    return pressed
  }
  return {input,poll}
}

test('one device produces one input, ignoring former guest keys and retaining short touch taps',()=>{
  const input=new Controls(structuredClone(defaultKeys))
  for(const key of ['ArrowRight','Numpad1','Numpad2','Numpad3','Numpad4','Numpad5'])input.press(key)
  assert.deepEqual(input.sample(),neutral())
  input.press('KeyA')
  input.press(mouseCode(0))
  input.press(touchCode('pass'))
  input.release(touchCode('pass'))
  assert.deepEqual(input.sample(),{...neutral(),x:-1,shoot:true,pass:true})
  assert.deepEqual(input.sample(),{...neutral(),x:-1,shoot:true})
})

test('the first controller keeps control when another joins at a lower index',t=>{
  const {input,poll}=setup(t)
  input.bindings.pad[actions.indexOf('shoot')]=7
  poll(null,pad(1))
  assert.deepEqual(poll(pad(0,0,1),pad(1,7,-1)),[7,-1])
  assert.deepEqual(input.sample(),{...neutral(),x:-1,shoot:true})
  assert.equal(input.label('L'),'RT')
  assert.equal(input.label('TWO'),'A')
  assert.equal(input.label('K'),'B')
  poll(pad(0,0,1),pad(1))
  assert.deepEqual(input.sample(),neutral())
})

test('held gamepad confirmation cannot shoot after a skip and touch still works',t=>{
  const {input,poll}=setup(t)
  poll(pad(0,0))
  input.clear(true)
  poll(pad(0,0))
  assert.deepEqual(input.sample(),neutral())
  input.press(touchCode('pass'))
  input.release(touchCode('pass'))
  assert.deepEqual(input.sample(),{...neutral(),pass:true})
  poll(pad(0))
  poll(pad(0,0))
  assert.deepEqual(input.sample(),{...neutral(),mod:true})
})

test('controller replacement waits for neutral to avoid accidental movement and shooting',t=>{
  const {input,poll}=setup(t)
  poll(pad(0),pad(1,3,1))
  assert.deepEqual(poll(null,pad(1,3,1)),[])
  assert.deepEqual(input.sample(),neutral())
  poll(null,pad(1,-1,1))
  assert.deepEqual(input.sample(),neutral())
  poll(null,pad(1))
  assert.deepEqual(poll(null,pad(1,1)),[1])
  assert.deepEqual(input.sample(),{...neutral(),pass:true})
})

test('mouse, gamepad and touch prompts follow the selected bindings regardless of room position',()=>{
  const input=new Controls(structuredClone(defaultKeys))
  assert.equal(input.label('L'),'LMB')
  assert.equal(input.label('K'),'RMB')
  assert.equal(input.label('TWO'),'Q')
  assert.equal(input.label('Q'),'Q')
  input.bindings.keys[actions.indexOf('two')]='KeyH'
  assert.equal(input.label('TWO'),'H')
  assert.equal(input.label('Q',true),'A')
  assert.equal(input.label('Q',false,true),'SHOOT 2')
  assert.equal(input.label('K',false,true),'PASS')
})
