import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { startView } from '../src/app.ts'
import { createGame } from '../src/game/flow.ts'
import { flash, frame } from '../src/game/model.ts'
import { drawReplay } from '../src/ui/display.ts'
import { playHud } from '../src/ui/hud.ts'
import type { Ctx } from '../src/ui/pixel.ts'

test('an alert leaves the single-player action cue intact and stays clear of the meter',()=>{
  const g=createGame()
  g.ref.phase='play'
  function paint(training=true){
    const prompt:number[][]=[],notice:number[][]=[]
    const c={fillRect(x:number,y:number,w:number,h:number){
      if(y>=433)prompt.push([x,y,w,h])
      else if(y>=407)notice.push([x,y,w,h])
    }} as Ctx
    playHud(c,frame(g),g,training)
    return {prompt,notice}
  }
  const normal=paint()
  assert.ok(normal.prompt.length>0)
  assert.equal(paint(false).prompt.length,0)
  for(const text of ['BOUNCE STOLEN','MISSED PASS','OFF THE BAR','EARLY KICK']){
    flash(g,text)
    const {prompt,notice}=paint()
    assert.deepEqual(prompt,normal.prompt)
    assert.ok(notice.length>0 && notice.every(([x,,w])=>x+w<=199))
    g.tick=g.noteUntil
    assert.deepEqual(paint(),normal)
  }
})

test('manual replay follows the training option and the recorded forwarding line',()=>{
  let hash=0
  const canvas={getContext:()=>({
    createImageData:()=>({data:new Uint8ClampedArray(640*480*4)}),
    putImageData:(image:ImageData)=>{hash=crc32(new Uint8Array(image.data.buffer))},
    fillRect:()=>{},
  })} as unknown as HTMLCanvasElement
  const v=startView(canvas,{} as HTMLImageElement)
  const s=frame(v.game)
  s.phase='play'
  const id=s.controlled[0]!
  v.clip={frames:[s],name:'INSTANT REPLAY',tick:s.tick,speed:1,paused:true,
    repeat:false,zoom:false,challenge:false,classic:false}
  const render=(training:boolean,line:number|null)=>{
    s.lines[id]=line
    v.prefs.training=training
    drawReplay(v)
    return hash
  }
  const hidden=render(false,null),visible=render(true,1)
  assert.notEqual(visible,hidden)
  assert.equal(render(false,1),hidden)
  assert.equal(render(true,null),hidden)
  assert.equal(render(true,1),visible)
})
