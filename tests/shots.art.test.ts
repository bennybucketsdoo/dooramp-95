import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { Pixels } from '../src/art/pixels.ts'
import { renderPixels } from '../src/art/scene.ts'
import { rig } from '../src/art/rig.ts'
import { ballAt, playerAt } from '../src/fixture.ts'
import { frame } from '../src/game/model.ts'
import { featuredGame, featuredKeys, Replay } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { windup } from '../src/game/windup.ts'
import { neutral, vec } from '../src/shared.ts'
import type { Contact, Snapshot } from '../src/shared.ts'

function paint(s:Snapshot){
  const pixels=new Pixels()
  renderPixels(pixels,s,{training:false,debug:false,replay:true,showMarkers:false})
  return crc32(new Uint8Array(pixels.a.buffer))
}

test('a charge tucks the elbow, keeps the grip and sends the wrist along the actual shot arc',()=>{
  const p=playerAt(0,0,0)
  p.pose='shoot';p.grounded=false;p.p.z=1.8;p.poseTicks=34;p.poseAge=11
  const ball=ballAt(0,.85,5.58,p.id)
  const load=(amount:number)=>rig(p,99,ball,undefined,false,{kind:'charge',amount})
  const early=load(0),late=load(1)
  assert.ok(late.hip.z<early.hip.z-.12)
  assert.ok(late.arms[1].elbow.x<early.arms[1].elbow.x-.08)
  assert.ok(late.arms[0].palm.z>late.arms[1].palm.z+.25)
  ball.holder=null
  const shot=(meterVz:number,tick:number)=>rig(p,tick,ball,{tick:100,player:p.id,kind:'release',
    part:'hands',action:'shot',p:ball.p,before:vec(),after:vec(0,22,9),meterVz})
  assert.deepEqual(shot(0,100).arms,shot(10,100).arms)
  const high=shot(0,110).arms[1],flat=shot(10,110).arms[1]
  assert.ok(high.palm.z>flat.palm.z+.65)
  assert.ok(flat.palm.y>high.palm.y+.4)
  assert.ok(high.curl>.85)
  p.poseAge=p.poseTicks
  assert.deepEqual(shot(0,134).arms,shot(10,134).arms)
})

test('both hands rise on a toss, push down on a mat drop and follow the pass angle',()=>{
  const p=playerAt(0,0,0),ball=ballAt(0,1,3.78)
  p.poseAge=11;p.poseTicks=29
  const lift=(action:Contact['action'],vz:number)=>{
    p.pose=action==='pass'?'pass':'bobble'
    return rig(p,110,ball,{tick:100,player:p.id,kind:'release',part:'hands',action,
      p:ball.p,before:vec(),after:vec(0,22,vz)}).arms.map(a=>a.palm.z)
  }
  const toss=lift('bobble',6),down=lift('mat',-7),high=lift('pass',16),low=lift('pass',-10)
  for(const i of [0,1]){
    assert.ok(toss[i]>5 && down[i]<3)
    assert.ok(high[i]>low[i]+1)
  }
})

function rally(){
  const g=featuredGame()
  for(let t=1;t<=272;t++)stepGame(g,featuredKeys(t,false))
  assert.equal(g.ball.holder,0)
  return g
}

test('a pass has three distinct approaches and replays keep the correct one through a bump',()=>{
  for(const kind of ['header','tip','catch']){
    const g=rally(),tape=new Replay()
    let last=0,bumps=0,contact=false
    for(let t=273;t<350;t++){
      stepGame(g,[{...neutral(),pass:t===273,redirect:t>=283&&kind==='header',
        shoot:t>=283&&kind==='tip'},neutral()])
      tape.record(g)
      const current=tape.present(frame(g)),cue=current.windup?.[1]
      if(g.contacts.some(h=>h.player===1&&h.action===kind)){
        assert.ok(last>.8)
        assert.equal(cue,undefined)
        contact=true
        break
      }
      if(!cue)continue
      assert.equal(cue.kind,kind)
      assert.ok(cue.amount>=last)
      last=cue.amount
      if(g.players[1].pose==='bump')bumps++
    }
    assert.ok(contact)
    if(kind==='header')assert.ok(bumps>0)
    const saved=tape.frames.slice().reverse().find(s=>s.windup?.[1]?.kind===kind)
    assert.ok(saved)
    const hash=paint(saved)
    assert.notEqual(hash,paint({...saved,windup:undefined}))
    paint(tape.frames.at(-1)!)
    tape.reset()
    assert.equal(paint(saved),hash)
  }
})

test('only a timed tap takes the receiving leg from backswing through a low pass',()=>{
  for(const tap of [true,false]){
    const g=rally()
    stepGame(g,[{...neutral(),pass:true,mod:true},neutral()])
    const arrive=g.pass!.arrive
    let peak=0,kick=false
    while(g.tick<arrive){
      stepGame(g,[{...neutral(),redirect:tap&&g.tick+1===arrive-7},neutral()])
      const cue=windup(g,g.players[1])
      if(cue?.kind==='kick')peak=Math.max(peak,cue.amount)
      if(g.contacts.some(h=>h.action==='kick'&&h.player===1))kick=true
    }
    assert.equal(kick,tap)
    assert.ok(tap?peak>.85:peak>.45&&peak<.6)
  }
})

test('a rear redirect tracks a closing ball past the predicted arrival without a false header',()=>{
  const g=rally()
  stepGame(g,[{...neutral(),pass:true,redirect:true},neutral()])
  const p=g.players[1],a=g.agents[1]
  g.tick=g.pass!.arrive-12
  a.current.mod=true
  a.want='spens'
  assert.equal(windup(g,p),undefined)
  g.tick+=32
  a.want='rear'
  g.ball.p=vec(p.p.x,p.p.y-1.2,p.p.z+2.52)
  g.ball.v=vec(p.v.x,p.v.y+5,p.v.z)
  assert.equal(windup(g,p)?.kind,'rear')
  g.ball.v.y=p.v.y-5
  assert.equal(windup(g,p),undefined)
})
