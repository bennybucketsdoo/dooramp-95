import assert from 'node:assert/strict'
import {test} from 'node:test'
import {paintChristmas} from '../src/art/christmas.ts'
import {Pixels} from '../src/art/pixels.ts'
import {drawBall} from '../src/art/play.ts'
import {fromScreen,projectWorld,SZ} from '../src/art/projection.ts'
import {ballAt,openingFixture} from '../src/fixture.ts'
import {stepBall} from '../src/physics/index.ts'
import {courtWalls,sweepWalls} from '../src/physics/walls.ts'
import {COURT} from '../src/preset.ts'
import {vec} from '../src/shared.ts'

const walls=courtWalls.christmas
const floor=(x:number)=>x<123?138+(x-92)*38.56/31:211-.28*x
const lip=(x:number)=>x<105?32-(x-92)*17/13:x<123?15+(x-105)*55.56/18:floor(x)-106

test('the cocoa stall has continuous timber down to the sill, with a warm side window',()=>{
  const g=new Pixels()
  paintChristmas(g)
  let timber=0,glass=0
  for(let x=96;x<119;x++)for(let h=13;h<90;h++){
    const color=g.a[Math.round(floor(x)-h)*g.w+x],r=color&255,b=color>>16&255
    if(r>b)timber++
    if(r>220 && (color>>8&255)>150 && b<125)glass++
  }
  assert.ok(timber>1000 && glass>160)
})

test('Christmas wall panels follow the foot, gable and counter across both changes of direction',()=>{
  assert.ok(Math.abs(projectWorld(walls[0].a).x-92)<.1)
  assert.ok(Math.abs(projectWorld(walls.at(-1)!.b).x-290)<.1)
  for(const [i,w] of walls.entries()){
    if(i){
      assert.deepEqual(w.a,walls[i-1].b)
      assert.deepEqual(w.topA,walls[i-1].topB)
    }
    for(let j=0;j<=20;j++){
      const t=j/20,x=w.a.x+t*(w.b.x-w.a.x),y=w.a.y+t*(w.b.y-w.a.y)
      const height=w.topA.z+t*(w.topB.z-w.topA.z)
      const bottom=projectWorld(vec(x,y)),top=projectWorld(vec(x,y,height))
      assert.ok(Math.abs(bottom.y-floor(bottom.x))<.1)
      assert.ok(Math.abs(top.y-lip(top.x))<.1)
    }
  }
})

test('the cocoa stall rebounds low rolls and high shots, and clears balls above its actual roofline',()=>{
  for(const w of walls){
    const x=(w.a.x+w.b.x)/2,y=(w.a.y+w.b.y)/2,h=(w.topA.z+w.topB.z)/2
    for(const z of [COURT.ball,3,h-.12]){
      const ball=ballAt(x+w.nx*.7,y+w.ny*.7,z)
      ball.v=vec(-w.nx*144,-w.ny*144)
      const hits=stepBall(ball,[],1,{court:'christmas'}).filter(c=>c.surface==='wall')
      assert.equal(hits.length,1)
      assert.ok(ball.v.x*w.nx+ball.v.y*w.ny>0)
    }
    const path=(d:number)=>vec(x+w.nx*d,y+w.ny*d,h+.7)
    assert.equal(sweepWalls('christmas',path(.6),path(-.1),0),null)
  }
})

test('a ball behind the end wall disappears below the sloped eave and remains visible above it',()=>{
  const s=openingFixture()
  s.court='christmas'
  for(const x of [95,105,113,118])for(const offset of [-5,5]){
    const g=new Pixels(),base=floor(x)-6,at=fromScreen(x,base),row=Math.round(lip(x))+offset
    s.ball=ballAt(at.x,at.y,(base-row)/SZ)
    drawBall(g,s)
    assert.equal(!!g.a[row*g.w+x],offset<0)
  }
})
