import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Sound } from '../src/audio/index.ts'
import { renderEffect } from '../src/audio/effects.ts'
import { renderMenu, renderSting } from '../src/audio/menu.ts'
import { rate } from '../src/audio/wave.ts'
import { vec } from '../src/shared.ts'
import type { Contact } from '../src/shared.ts'

test('synth voices are distinct finite waveforms and the title resolves into stereo music',()=>{
  const presets=['mat','spring','shoe','bounce','hand','kick','head','bar','towel','whistle','crowd','score'] as const
  const signatures=new Set<number>()
  for(const name of presets) {
    const [clip]=renderEffect(name)
    signatures.add(crc32(new Uint8Array(clip.buffer)))
    assert.ok(clip.every(Number.isFinite))
    assert.ok(clip.some(v=>Math.abs(v)>.1))
  }
  assert.equal(signatures.size,presets.length)
  const menu=renderMenu(),title=renderSting()
  assert.equal(menu.length,2)
  assert.notDeepEqual(menu[0].slice(0,2400),menu[1].slice(0,2400))
  assert.ok(menu[0].length>rate*30)
  assert.ok(title[0].length<rate*2)
  for(const channel of [...menu,...title])assert.ok(channel.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
})

// This checks gesture ordering and the two independent gain paths. There
// is no real audio hardware or external dependency in the Node test runner.
class Param {
  value=0
  setValueAtTime(n:number){this.value=n}
  setTargetAtTime(n:number){this.value=n}
  cancelScheduledValues(){}
}
class Source {
  stopped=false
  loop=false
  startTime=-1
  playbackRate=new Param()
  onended?:()=>void
  connect(){}
  start(t=0){ this.startTime=t }
  stop(){this.stopped=true;this.onended?.()}
}
class Output {
  static opened:Output[]=[]
  state='suspended'
  currentTime=0
  destination={}
  gains:Param[]=[]
  nodes:Source[]=[]
  constructor(){Output.opened.push(this)}
  createGain(){
    const gain=new Param()
    this.gains.push(gain)
    return {gain,connect(){}}
  }
  createDynamicsCompressor(){
    return {threshold:new Param(),knee:new Param(),ratio:new Param(),attack:new Param(),release:new Param(),connect(){}}
  }
  createBuffer(_channels:number,len:number){return {getChannelData:()=>new Float32Array(len)}}
  createBufferSource(){const node=new Source();this.nodes.push(node);return node}
  async resume(){this.state='running'}
  async close(){this.state='closed'}
}

test('audio defers until a gesture, skips stale stings, respects each zero slider and clears delayed reactions',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  Object.defineProperty(globalThis,'AudioContext',{value:Output,configurable:true})
  const sound=new Sound()
  try{
    sound.cue('sting')
    sound.menu(true)
    assert.equal(Output.opened.length,0)
    sound.unlock();await Promise.resolve()
    const ctx=Output.opened[0]
    assert.equal(ctx.state,'running')
    assert.equal(ctx.nodes.length,1)
    assert.ok(ctx.nodes[0].loop)
    sound.unlock();sound.menu(true)
    assert.equal(ctx.nodes.length,1)
    sound.set(0,1,false)
    assert.equal(ctx.gains[0].value,0)
    assert.ok(ctx.nodes[0].stopped)
    const strike:Contact={kind:'bounce',surface:'bar',p:vec(0,11,2),tick:5,before:vec(0,6),after:vec(0,-4)}
    sound.play([strike],[])
    assert.equal(ctx.nodes.length,3)
    sound.set(1,0,false)
    assert.ok(ctx.nodes[3].loop)
    assert.equal(ctx.gains[1].value,0)
    sound.cue('whistle')
    assert.equal(ctx.nodes.length,4)
    sound.menu(false)
    sound.set(.4,.8,false)
    sound.play([],[{kind:'score',tick:10,text:'THREE',value:3}])
    assert.ok(ctx.nodes.at(-1)!.startTime>ctx.currentTime)
    sound.set(1,1,true)
    assert.ok(ctx.nodes.every(n=>n.stopped))
    const before=ctx.nodes.length
    sound.cue('score');sound.menu(true);sound.play([strike],[])
    assert.equal(ctx.nodes.length,before)
    sound.destroy();sound.unlock()
    assert.equal(ctx.state,'closed');assert.equal(Output.opened.length,1)
  }finally{
    sound.destroy()
    if(original)Object.defineProperty(globalThis,'AudioContext',original)
    else Reflect.deleteProperty(globalThis,'AudioContext')
  }
})
