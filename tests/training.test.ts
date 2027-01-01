import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { startView } from '../src/app.ts'
import { courtPoint, courtProject, courtScale, fromScreen, shotPoint } from '../src/art/projection.ts'
import { createGame } from '../src/game/flow.ts'
import { flash, frame } from '../src/game/model.ts'
import { drawReplay } from '../src/ui/display.ts'
import { playHud } from '../src/ui/hud.ts'
import { namePositions } from '../src/ui/onCourt.ts'
import { meterPosition, shotMarker } from '../src/ui/shotMeter.ts'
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

test('Winterdome keeps full-size names and shot feedback anchored to the player',()=>{
  const s=frame(createGame()),place=(x:number,y:number)=>({...fromScreen(x,y),z:0})
  for(const p of s.players)p.p=p.id===0?place(172,225):place(270+p.id*60,245)
  s.ball.p=place(142,216)
  const [normal]=namePositions(s,405)
  s.court='winterdome'
  const [tag]=namePositions(s,405),feet=courtProject(s,s.players[0].p)
  assert.equal(tag.w,normal.w)
  assert.equal(tag.h,normal.h)
  assert.ok(Math.abs(tag.x+tag.w/2-feet.x)<=.5)
  assert.equal(tag.y,Math.round(feet.y+20*courtScale(s)+1))
  const meter=meterPosition(s,0),apex=shotMarker(0,1).marker
  assert.ok(meter.x>feet.x+30 && meter.x<feet.x+40)
  assert.ok(Math.abs(meter.y+apex-(feet.y-55*courtScale(s)))<=.5)
})

test('replay zoom crops the same playing area with the higher Winterdome camera',()=>{
  let crop:number[]=[]
  const canvas={getContext:()=>({
    createImageData:()=>({data:new Uint8ClampedArray(640*480*4)}),
    putImageData:()=>{},fillRect:()=>{},
    drawImage:(_:unknown,...args:number[])=>{crop=args},
  })} as unknown as HTMLCanvasElement
  const v=startView(canvas,{} as HTMLImageElement),s=frame(v.game)
  s.court='winterdome'
  s.ball.p={x:0,y:0,z:2}
  v.clip={frames:[s],name:'INSTANT REPLAY',tick:s.tick,speed:1,paused:true,
    repeat:false,zoom:true,classic:false}
  drawReplay(v)
  const [x,y,w,h]=crop,ball=courtPoint(s,shotPoint(s.ball))
  assert.equal(w,Math.round(400*courtScale(s)))
  assert.equal(h,Math.round(300*courtScale(s)))
  assert.ok(Math.abs(x+w/2-ball.x)<=1)
  assert.ok(Math.abs(y+h*.45-ball.y)<=1)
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
    repeat:false,zoom:false,classic:false}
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
