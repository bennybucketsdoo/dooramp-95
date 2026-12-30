import assert from 'node:assert/strict'
import { test } from 'node:test'
import { finishWindow, shotWindow, timedRelease } from '../src/game/shooting.ts'
import { P, type Ctx } from '../src/ui/pixel.ts'
import { drawShotMeter, shotMarker, meterPosition } from '../src/ui/shotMeter.ts'
import { COURT } from '../src/preset.ts'
import { createLesson } from '../src/practice/index.ts'
import { stepGame } from '../src/game/step.ts'
import { neutral } from '../src/shared.ts'
import { projectWorld } from '../src/art/projection.ts'
import { frame } from '../src/game/model.ts'

test('farther shots have less margin at the same value, and higher values narrow the green band',()=>{
  let prior=Infinity
  for(const distance of [4,7,11,15,18]){
    const position={x:0,y:COURT.goalY-distance}
    const one=shotWindow(1,position),two=shotWindow(2,position),three=shotWindow(3,position)
    assert.ok(one<prior && one>two && two>three && three<one/2)
    prior=one
    const band=[one,two,three].map(radius=>shotMarker(0,radius))
    const widths=band.map(m=>m.greenBottom-m.greenTop)
    assert.ok(widths[0]>widths[1] && widths[1]>widths[2])
    for(const window of [one,two,three]){
      for(const ratio of [-1.01,-1,-.8,0,.8,1,1.01]){
        const vz=ratio*window,marker=shotMarker(vz,window)
        assert.equal(marker.green,Math.abs(ratio)<=1)
        assert.equal(timedRelease(vz,window).green,marker.marker>=marker.greenTop && marker.marker<=marker.greenBottom)
      }
    }
  }
  assert.ok(shotWindow(1,{x:5,y:0})<shotWindow(1,{x:0,y:0}))
})

test('the arc travels up the side of the shooter, with green centered on the apex',()=>{
  const s=frame(createLesson(2)),p=s.players[0]
  const first=meterPosition(s,0)
  assert.ok(Math.abs(projectWorld(p.p).x-first.x)>30)
  p.p.z+=1
  assert.ok(meterPosition(s,0).y<first.y)
  const [early,peak,late]=[10,0,-10].map(vz=>shotMarker(vz,1.6))
  assert.ok(early.marker>peak.marker && peak.marker>late.marker)
  assert.equal(peak.marker,(early.marker+late.marker)/2)
  assert.equal(peak.marker,(peak.greenTop+peak.greenBottom)/2)
  assert.ok(!early.green && peak.green && !late.green)
})

test('even a long three keeps the blue arc and visible green edges under the yellow marker',()=>{
  const s=frame(createLesson(2)),window=shotWindow(3,{x:0,y:COURT.goalY-18})
  const colors=new Map<string,string>()
  const brush={fillStyle:'',fillRect(x:number,y:number,w:number,h:number){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)colors.set(i+','+j,this.fillStyle)
  }}
  drawShotMeter(brush as Ctx,s,0,3,0,window,false)
  const used=new Set(colors.values())
  for(const color of [P.blue,P.bright,P.cyan,P.mint,P.yellow])assert.ok(used.has(color))
  assert.ok(!used.has(P.red))
  const {y}=meterPosition(s,0),row=y+shotMarker(0,window).marker
  const line=Array.from({length:640},(_,x)=>colors.get(x+','+row))
  assert.ok(line.indexOf(P.mint)<line.indexOf(P.yellow))
  assert.ok(line.lastIndexOf(P.mint)>line.lastIndexOf(P.yellow))
})

test('an assisted early shot retains the window and velocity where the shooter released',()=>{
  const g=createLesson(2),p=g.players[0]
  for(let i=0;i<20;i++)stepGame(g,[{...neutral(),shoot:true},neutral()])
  const vz=p.v.z,window=shotWindow(1,p.p)
  assert.ok(vz>window)
  for(let n=0;n<70&&!g.agents[0].lastMeter;n++)stepGame(g,[neutral(),neutral()])
  const result=g.agents[0].lastMeter
  assert.ok(result)
  assert.equal(result.vz,vz)
  assert.equal(result.window,window)
  assert.equal(result.points,1)
  assert.equal(timedRelease(result.vz,result.window).green,false)
})

test('shot feedback remains inside the playing area even at the edges of the yard',()=>{
  const s=frame(createLesson(2))
  for(const x of [-25,-4,0,4,25])for(const y of [-25,-4,0,4,25]){
    Object.assign(s.players[0].p,{x,y})
    const pos=meterPosition(s,0)
    assert.ok(pos.x>=22 && pos.x<=617 && pos.y>=54 && pos.y+90<=395)
  }
})

test('every finish widens toward the dome, and a three is tighter than either two everywhere',()=>{
  for(const finish of ['shot','rack','spens','header','kick'] as const){
    let prior=0
    for(const y of [-5,-2,0,3,5]){
      const p={x:0,y},window=finishWindow(finish,p)
      assert.ok(window>prior)
      prior=window
      if(finish==='header'||finish==='spens'){
        assert.ok(window<finishWindow('shot',p))
        assert.ok(window>finishWindow('kick',p))
      }
    }
  }
})
