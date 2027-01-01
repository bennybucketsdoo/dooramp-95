import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Sound } from '../src/audio/index.ts'
import { renderEffect } from '../src/audio/effects.ts'
import { renderBroadcast, renderMenu, renderSting } from '../src/audio/menu.ts'
import { isVenue,renderVenue } from '../src/audio/venues.ts'
import type { Court } from '../src/courts.ts'
import { rate } from '../src/audio/wave.ts'
import { vec } from '../src/shared.ts'
import type { Contact } from '../src/shared.ts'

test('synth voices are distinct finite waveforms and the title resolves into stereo music',()=>{
  const presets=['mat','spring','shoe','bounce','hand','kick','head','bar','towel','whistle','crowd','score','spark','paper'] as const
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

const newCourts=['titans','graveyard','alley','sharks','farm','junkyard'] as const satisfies readonly Court[]
test('court loops and reactions have quiet seams, stereo width and distinct repeatable samples',()=>{
  const ids=new Set<number>()
  const venues=['river','mill','christmas','vatos','winterdome',...newCourts] as const
  for(const name of venues)for(const point of [false,true]){
    assert.ok(isVenue(name))
    const channels=renderVenue(name,point)
    assert.equal(channels.length,2)
    assert.notEqual(crc32(channels[0]),crc32(channels[1]))
    for(const channel of channels){
      assert.equal(channel.length,rate*(point?1:8))
      assert.ok(channel[0]===0&&channel.at(-1)===0)
      assert.ok(channel.every(n=>Number.isFinite(n)&&Math.abs(n)<(point?.4:.15)))
      const rms=Math.sqrt(channel.reduce((sum,n)=>sum+n*n,0)/channel.length)
      assert.ok(point?rms>.02&&rms<.065:rms>.006&&rms<.03)
    }
    ids.add(crc32(channels[0]))
    assert.equal(crc32(renderVenue(name,point)[0]),crc32(channels[0]))
  }
  assert.equal(ids.size,venues.length*2)
})

// This checks gesture ordering and the independent gain paths. There
// is no real audio hardware or external dependency in the Node test runner.
class Param {
  value=0
  setValueAtTime(n:number){this.value=n}
  setTargetAtTime(n:number){this.value=n}
  cancelScheduledValues(){}
}
class Source {
  buffer?:AudioBuffer
  bus?:{gain:Param}
  stopped=false
  loop=false
  startTime=-1
  playbackRate=new Param()
  onended?:()=>void
  connect(bus:{gain:Param}){this.bus=bus}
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

test('court loop and score reactions follow the ambience slider alone and stop on pauses and court changes',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  Object.defineProperty(globalThis,'AudioContext',{value:Output,configurable:true})
  const sound=new Sound()
  const before=Output.opened.length
  try{
    sound.set(0,0,false)
    sound.court('river')
    assert.equal(Output.opened.length,before)
    sound.unlock();await Promise.resolve()
    const ctx=Output.opened[before]
    assert.deepEqual(ctx.gains.map(g=>g.value),[0,0,.6])
    const loop=ctx.nodes[0]
    assert.ok(loop.loop)
    assert.equal(loop.bus?.gain,ctx.gains[2])
    for(let i=0;i<90;i++)sound.court('river')
    sound.court('river',.24)
    assert.equal(ctx.nodes.length,1)
    assert.equal(ctx.gains[2].value,.24)
    sound.play([],[{kind:'score',tick:5,text:'TWO',value:2}])
    const point=ctx.nodes[1]
    assert.equal(point.loop,false)
    assert.equal(point.bus?.gain,ctx.gains[2])
    assert.notEqual(point.buffer,loop.buffer)
    sound.court(undefined)
    assert.ok(loop.stopped&&point.stopped)
    sound.court('river')
    assert.equal(ctx.nodes[2].buffer,loop.buffer)
    sound.cue('score')
    assert.equal(ctx.nodes[3].buffer,point.buffer)
    sound.court('mill')
    assert.ok(ctx.nodes[2].stopped&&ctx.nodes[3].stopped)
    assert.ok(ctx.nodes[4].loop)
    sound.court('mill',0)
    assert.ok(ctx.nodes[4].stopped)
    sound.cue('score')
    assert.equal(ctx.nodes.length,5)
    sound.court('christmas')
    sound.set(.8,.8,true)
    assert.ok(ctx.nodes[5].stopped)
    assert.equal(ctx.gains[2].value,0)
    sound.court('vatos')
    assert.equal(ctx.nodes.length,6)
    sound.set(0,0,false)
    assert.ok(ctx.nodes[6].loop)
    sound.court('mice')
    assert.ok(ctx.nodes[6].stopped)
    sound.court('sewer')
    assert.equal(ctx.nodes.length,7)
    for(const name of newCourts){
      const previous:number=ctx.nodes.length
      sound.court(name)
      sound.play([],[{kind:'score',tick:6,text:'GOAL',value:1}])
      assert.equal(ctx.nodes.length,previous+2)
      assert.equal(ctx.nodes[previous].loop,true)
      assert.equal(ctx.nodes[previous+1].loop,false)
      assert.ok(ctx.nodes.slice(0,previous).every(n=>n.stopped))
    }
    sound.court('vatos')
    sound.cue('score')
    sound.destroy()
    assert.equal(ctx.nodes.length,9+newCourts.length*2)
    assert.ok(ctx.nodes.every(n=>n.stopped))
    assert.equal(ctx.state,'closed')
  }finally{
    sound.destroy()
    if(original)Object.defineProperty(globalThis,'AudioContext',original)
    else Reflect.deleteProperty(globalThis,'AudioContext')
  }
})

test('broadcast themes are distinct, finite stereo cues that fit the graphics',()=>{
  const ids=new Set<number>()
  for(const [cue,seconds] of [['pregame',5],['replay',.42],['interval',3.5],['victory',3.3],['drumline',10.5]] as const){
    const [left,right]=renderBroadcast(cue)
    assert.ok(left.length>0&&left.length<=rate*seconds)
    if(cue==='drumline')assert.equal(left.length,rate*seconds)
    assert.equal(left.length,right.length)
    for(const channel of [left,right]){
      assert.ok(channel.every(n=>Number.isFinite(n)&&Math.abs(n)<1))
      assert.ok(channel.some(n=>Math.abs(n)>.1))
    }
    assert.notEqual(crc32(left),crc32(right))
    ids.add(crc32(left))
  }
  assert.equal(ids.size,5)
})

test('broadcast music follows the music slider, stops on a skip and plays once per segment',async()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  Object.defineProperty(globalThis,'AudioContext',{value:Output,configurable:true})
  const sound=new Sound()
  try{
    sound.set(.5,0,false)
    sound.unlock();await Promise.resolve()
    const ctx=Output.opened.at(-1)!
    for(let i=0;i<20;i++)sound.broadcast('pregame',i/120)
    assert.equal(ctx.nodes.length,1)
    assert.equal(ctx.nodes[0].bus?.gain,ctx.gains[0])
    assert.equal(ctx.nodes[0].loop,false)
    sound.broadcast()
    assert.ok(ctx.nodes[0].stopped)
    sound.broadcast('interval')
    sound.set(0,.7,false)
    assert.ok(ctx.nodes[1].stopped)
    sound.broadcast('replay')
    assert.equal(ctx.nodes.length,2)
    sound.set(.5,.7,false)
    sound.broadcast('victory')
    ctx.nodes[2].onended?.()
    sound.broadcast('victory')
    assert.equal(ctx.nodes.length,3)
    sound.broadcast('replay')
    sound.set(.5,.7,true)
    assert.ok(ctx.nodes[3].stopped)
    sound.broadcast('interval')
    assert.equal(ctx.nodes.length,4)
  }finally{
    sound.destroy()
    if(original)Object.defineProperty(globalThis,'AudioContext',original)
    else Reflect.deleteProperty(globalThis,'AudioContext')
  }
})
