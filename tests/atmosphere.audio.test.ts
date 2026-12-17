import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Sound } from '../src/audio/index.ts'
import { renderClub } from '../src/audio/menu.ts'
import { renderCrowd } from '../src/audio/crowd.ts'
import { rate } from '../src/audio/wave.ts'
import { teams } from '../src/fixture.ts'
import { createGame } from '../src/game/flow.ts'
import { frame } from '../src/game/model.ts'
import { HZ } from '../src/preset.ts'
import type { RuleEvent, Snapshot } from '../src/shared.ts'

test('home scoring calls use 15 distinct stereo arrangements under a second',()=>{
  const samples=new Set<number>()
  for(const {logo} of teams){
    const [left,right]=renderClub(logo)
    assert.ok(left.length<rate&&left.length===right.length)
    assert.notEqual(crc32(left),crc32(right))
    for(const channel of [left,right]){
      assert.ok(channel.every(v=>Number.isFinite(v)&&Math.abs(v)<.9))
      assert.ok(channel.some(v=>Math.abs(v)>.15))
    }
    samples.add(crc32(left))
  }
  assert.equal(samples.size,teams.length)
})

test('wordless crowd buffers have clean edges, repeatable samples and room for effects',()=>{
  const samples=new Set<number>()
  for(const cue of ['applause','roar','gasp','chant'] as const){
    const [left,right]=renderCrowd(cue)
    assert.notEqual(crc32(left),crc32(right))
    assert.equal(crc32(left),crc32(renderCrowd(cue)[0]))
    for(const channel of [left,right]){
      assert.ok(channel[0]===0&&channel.at(-1)===0)
      assert.ok(channel.every(v=>Number.isFinite(v)&&Math.abs(v)<.55))
      const rms=Math.sqrt(channel.reduce((sum,v)=>sum+v*v,0)/channel.length)
      assert.ok(rms>.015&&rms<.085)
    }
    samples.add(crc32(left))
  }
  assert.equal(samples.size,4)
})

// Keep the connections so these tests check the bus a source actually feeds.
class Gain {
  output?:Gain
  gain={value:0,setTargetAtTime(n:number){this.value=n},cancelScheduledValues(){}}
  connect(dest:Gain){this.output=dest}
}
class Source {
  buffer!:AudioBuffer
  output!:Gain
  loop=false
  stopped=false
  playbackRate={value:1}
  onended?:()=>void
  connect(dest:Gain){this.output=dest}
  start(){}
  stop(){this.stopped=true;this.onended?.()}
}
function withAudio(run:(sound:Sound,nodes:Source[],buses:Gain[])=>void){
  const nodes:Source[]=[],gains:Gain[]=[]
  class Device {
    state='running'
    currentTime=1
    createGain(){const gain=new Gain();gains.push(gain);return gain}
    createDynamicsCompressor(){return {threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}}}
    createBuffer(_channels:number,length:number){return {duration:length/rate,getChannelData:()=>new Float32Array(length)}}
    createBufferSource(){const source=new Source();nodes.push(source);return source}
    async close(){}
  }
  const prior=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
  Object.defineProperty(globalThis,'AudioContext',{value:Device,configurable:true})
  const sound=new Sound()
  try{sound.unlock();run(sound,nodes,gains)}
  finally{
    sound.destroy()
    if(prior)Object.defineProperty(globalThis,'AudioContext',prior)
    else Reflect.deleteProperty(globalThis,'AudioContext')
  }
}
const game=():Snapshot=>({...frame(createGame()),phase:'play',tick:50,clock:60*HZ,events:[]})
function add(s:Snapshot,event:Omit<RuleEvent,'tick'|'text'>){
  s.events.push({tick:++s.tick,text:'',...event})
}

test('home stings and cheers play once across a highlight, then stop together on a score reversal',()=>{
  withAudio((sound,nodes,[music,fx,ambience])=>{
    const s=game()
    sound.court('river')
    sound.atmosphere(s)
    add(s,{kind:'score',team:0,value:3})
    s.score=[3,0]
    sound.play([],s.events)
    for(let i=0;i<80;i++)sound.atmosphere({...s})
    const [river,splash,chime,cheer,call]=nodes
    assert.equal(nodes.length,5)
    assert.equal(chime.output.output,fx)
    assert.equal(cheer.output.output,ambience)
    assert.equal(call.output,music)
    add(s,{kind:'review',team:0,value:-3,stat:'void',restart:1})
    s.score=[0,0]
    sound.atmosphere(s)
    assert.ok(splash.stopped&&chime.stopped&&cheer.stopped&&call.stopped)
    const gasp=nodes.at(-1)!
    assert.ok(!river.stopped&&!gasp.stopped)
    assert.ok(gasp.buffer.duration<1)
    sound.atmosphere()
    assert.ok(gasp.stopped)
    sound.atmosphere(s)
    assert.equal(nodes.length,6)
    add(s,{kind:'score',team:1,value:3})
    sound.atmosphere(s)
    const visitor=nodes.at(-1)!
    assert.equal(nodes.length,7)
    assert.equal(cheer.buffer,visitor.buffer)
    assert.ok(visitor.output.gain.value<cheer.output.gain.value)
  })
})

test('defensive stops, calls, stale events, win and a looping Crowd Cam reuse only their intended clips',()=>{
  withAudio((sound,nodes)=>{
    const s=game()
    add(s,{kind:'stat',team:0,value:1,stat:'blocks'})
    sound.atmosphere(s)
    const block=nodes[0]
    add(s,{kind:'stat',team:0,value:1,stat:'steals'})
    sound.atmosphere(s)
    assert.ok(block.stopped)
    assert.equal(nodes[1].buffer,block.buffer)
    assert.notEqual(nodes[1].playbackRate.value,block.playbackRate.value)
    add(s,{kind:'call',rule:'9.1',team:1})
    sound.atmosphere(s)
    assert.ok(nodes[1].stopped&&nodes[2].buffer.duration<1)
    add(s,{kind:'score',value:2,team:0})
    s.tick+=HZ
    sound.atmosphere(s)
    assert.equal(nodes.length,3)
    s.winner=0;s.phase='final'
    add(s,{kind:'final',team:0})
    sound.atmosphere(s)
    sound.atmosphere(s)
    assert.equal(nodes.length,4)
    assert.equal(nodes[3].buffer,block.buffer)
    sound.atmosphere({...s,phase:'play',tick:51})
    assert.equal(nodes.length,5)
    assert.ok(nodes[3].stopped)
    sound.atmosphere({...s,phase:'play',tick:51,court:'sewer'})
    assert.equal(nodes.length,6)
    sound.destroy()
    assert.ok(nodes.every(n=>n.stopped))
  })
})

test('late pressure swells on one loop, cuts on pause and follows ambience independently of scoring music',()=>{
  withAudio((sound,nodes,[music,,ambience])=>{
    const s=game()
    sound.set(0,0,false)
    s.period=4;s.clock=14*HZ
    sound.atmosphere(s)
    const loop=nodes[0],initial=loop.output.gain.value
    assert.ok(loop.loop&&initial>0)
    assert.equal(loop.output.output,ambience)
    for(let i=0;i<12*HZ;i++){s.tick++;s.clock--;sound.atmosphere(s)}
    assert.ok(loop.output.gain.value>initial)
    assert.equal(nodes.length,1)
    sound.atmosphere()
    assert.ok(loop.stopped)
    sound.atmosphere(s)
    assert.ok(nodes[1].loop)
    s.score=[0,7]
    sound.atmosphere(s)
    assert.ok(nodes[1].stopped)
    add(s,{kind:'score',team:0,value:1})
    sound.atmosphere(s)
    assert.equal(nodes.length,3)
    sound.court(undefined,0)
    assert.ok(nodes[2].stopped)
    sound.set(1,0,false)
    add(s,{kind:'score',team:0,value:1})
    sound.atmosphere(s)
    assert.equal(nodes.length,4)
    assert.equal(nodes[3].output,music)
    sound.set(1,1,true)
    assert.ok(nodes[3].stopped)
    add(s,{kind:'score',team:0,value:1})
    sound.atmosphere(s)
    sound.set(1,1,false)
    sound.atmosphere(s)
    assert.equal(nodes.length,4)
    add(s,{kind:'score',team:0,value:1})
    sound.atmosphere(s)
    sound.menu(true)
    assert.ok(nodes[4].stopped)
  })
})
