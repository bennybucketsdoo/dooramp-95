import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courtIds } from '../src/courts.ts'
import { courtWalls, sweepWalls } from '../src/physics/walls.ts'
import { stepBall } from '../src/physics/index.ts'
import { COURT as C, PHYSICS as T } from '../src/preset.ts'
import { ballAt, openingFixture, stillFeet } from '../src/fixture.ts'
import { featuredGame, Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { officiate } from '../src/rules/index.ts'
import { vec } from '../src/shared.ts'
import { drawBall, landingSpot } from '../src/art/play.ts'
import { Pixels } from '../src/art/pixels.ts'
import { projectWorld } from '../src/art/projection.ts'

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,`${a} should be near ${b}`)
const fence=courtWalls.bdt[0]
const {nx,ny}=fence
function shot(distance:number,height:number,speed:number){
  const b=ballAt((fence.a.x+fence.b.x)*.5+nx*distance,(fence.a.y+fence.b.y)*.5+ny*distance,height)
  b.v=vec(-nx*speed,-ny*speed)
  return b
}

test('both faces of each visible wall rebound below the top and clear the ring and goal',()=>{
  for(const court of courtIds){
    for(const {a,b,height,length,nx,ny} of courtWalls[court]){
      for(const y of [0,C.domeY]){
        const along=Math.min(length,Math.max(0,a.x*ny+(y-a.y)*nx))
        const distance=Math.hypot(a.x-ny*along,a.y-y+nx*along)
        assert.ok(distance>C.ball+(y?C.domeRadius+C.bar:C.ring),court)
      }
      for(const sign of [-1,1]){
        const flight=(d:number)=>vec((a.x+b.x)/2+sign*nx*d,(a.y+b.y)/2+sign*ny*d,height/2)
        const hit=sweepWalls(court,flight(C.ball+.05),flight(C.ball-.05),0)
        assert.ok(hit,court)
        near(hit.fraction,.5)
        near(hit.normal.x,sign*nx)
        near(hit.normal.y,sign*ny)
      }
    }
  }
})

test('the entire projected dome is clear of wall runs, including their top edges',()=>{
  for(const court of courtIds){
    for(const panel of courtWalls[court]){
      for(const [a,b] of [[panel.a,panel.b],[panel.topA,panel.topB]]){
        for(let i=0;i<=80;i++){
          const f=i/80
          const {x,y}=projectWorld(vec(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z))
          assert.ok(x<380||y>190,court+' wall crosses the dome at '+x+', '+y)
        }
      }
    }
  }
})

test('a fast shot cannot tunnel through a fence, and the same path is open on the riverbank',()=>{
  const b=shot(2,2,660),free=structuredClone(b)
  const hits=stepBall(b,[],1,{court:'bdt'}).filter(e=>e.surface==='wall')
  assert.equal(hits.length,1)
  near(hits[0].sub!,(2-C.ball)/5.5)
  near(b.v.x*nx+b.v.y*ny,660*T.wallRestitution)
  assert.ok(!stepBall(free,[],1,{court:'river'}).some(h=>h.surface==='wall'))
  near(free.v.x*nx+free.v.y*ny,-660)
})

test('a ball can skim the fence lip, clear the fence, or pass a finite wall end',()=>{
  const high=shot(.55,fence.height+C.ball+.01,150)
  assert.equal(stepBall(high,[],1,{court:'cutters'}).length,0)
  const skim=shot(.55,fence.height+.20,150)
  assert.ok(stepBall(skim,[],1,{court:'cutters'}).some(h=>h.surface==='wall'&&h.after.z>0))
  const at=(along:number,d:number)=>vec(fence.a.x-along*ny+nx*d,fence.a.y+along*nx+ny*d,1)
  assert.equal(sweepWalls('bdt',at(-.5,1),at(-.5,-1),0),null)
  assert.ok(sweepWalls('bdt',at(-.1,1),at(-.1,-1),0))
})

test('a rolling ball hits the foot of a wall once and travels back out',()=>{
  const b=shot(C.ball+.02,C.ball,10)
  let hits=0
  for(let tick=1;tick<=24;tick++){
    hits+=stepBall(b,[],tick,{court:'bdt'}).filter(h=>h.surface==='wall').length
    assert.ok(b.p.z>=C.ball && Number.isFinite(b.p.z))
  }
  assert.equal(hits,1)
  assert.ok(b.v.x*nx+b.v.y*ny>0)
})

test('an actual match records a playable wall bounce, cancels stale pass timing and returns to the mat',()=>{
  const g=featuredGame(),tape=new Replay()
  g.setup.court='bdt'
  Object.assign(g.ref,{phase:'play',holder:null,inbound:false,status:'live',out:true})
  g.ball=shot(.4,3,32)
  g.pass={from:0,to:1,tick:0,arrive:60,redirect:false,low:true,aim:{x:0,y:0}}
  stepGame(g)
  tape.record(g)
  assert.equal(g.pass,null)
  assert.equal(g.ref.phase,'play')
  assert.equal(g.ref.status,'live')
  assert.equal(g.ref.groundTick,null)
  assert.ok(tape.frames[0].contacts.some(c=>c.surface==='wall'))
  assert.deepEqual(tape.frames[0].ball.v,g.ball.v)
  for(let i=0;i<33&&!g.contacts.some(c=>c.kind==='return');i++)stepGame(g)
  assert.ok(g.contacts.some(c=>c.kind==='return'))
  assert.equal(g.ref.out,false)
  assert.equal(g.ref.phase,'play')
})

test('a bank preserves an existing shot and never substitutes for a live-ball pop',()=>{
  const r=featuredGame().ref
  Object.assign(r,{phase:'play',holder:null,inbound:false,status:'live'})
  const contact={tick:1,p:vec(0,0,2),before:vec(0,0,-4),after:vec(-30,5,5)}
  officiate(r,{...contact,kind:'touch',player:1,part:'foot',action:'kick',launch:stillFeet(0,0)})
  const shot=r.shot
  assert.equal(shot?.value,3)
  const wall={...contact,tick:2,kind:'bounce',surface:'wall'} as const
  officiate(r,wall)
  assert.equal(r.shot,shot)
  assert.equal(r.status,'live')
  assert.equal(r.groundTick,null)
  r.status='dead';r.shot=null;r.kicker=1
  officiate(r,{...wall,tick:3})
  assert.equal(r.status,'dead')
})

test('a cleared fence hides only the part of the ball behind the boards',()=>{
  const s=openingFixture()
  s.court='cutters'
  function center(distance:number,z:number){
    const g=new Pixels()
    s.ball=shot(distance,z,0)
    drawBall(g,s)
    const at=projectWorld(s.ball.p)
    return g.a[Math.round(at.y)*g.w+Math.round(at.x)]
  }
  assert.ok(center(.4,1))
  assert.ok(center(-.4,6))
  assert.equal(center(-.4,1),0)
})

test('the landing hint does not point through aquarium glass',()=>{
  const s=openingFixture()
  s.phase='play'
  const glass=courtWalls.sharks[1]
  const x=(glass.a.x+glass.b.x)*.5,y=(glass.a.y+glass.b.y)*.5
  s.ball=ballAt(x+glass.nx,y+glass.ny,2)
  s.ball.v=vec(-glass.nx*6,-glass.ny*6)
  assert.ok(landingSpot({...s,court:'river'}))
  assert.equal(landingSpot({...s,court:'sharks'}),undefined)
})
