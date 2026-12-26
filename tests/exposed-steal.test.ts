import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGame, lineUp, place } from '../src/game/flow.ts'
import { setSeatConnected } from '../src/game/model.ts'
import { featuredKeys } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { bodyPoint } from '../src/physics/index.ts'
import { beginInbound } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'

function exposed(y=2.1,z=2){
  const g=createGame({multiplayer:'duos'})
  beginInbound(g.ref,0,0)
  lineUp(g)
  place(g.players[3],5,2)
  for(let t=1;t<=278;t++)stepGame(g,[t<264?featuredKeys(t,false)[0]:neutral(),neutral(),neutral(),neutral()])
  assert.equal(g.ref.status,'live')
  assert.equal(g.ball.holder,0)
  // Put both players at the top of a bounce, with the ball extended toward +Y.
  for(const [id,depth,height] of [[0,0,2],[2,y,z]]){
    const p=g.players[id]
    place(p,0,depth)
    p.grounded=false
    p.p.z=height
    p.v.z=1
  }
  g.ball.p=bodyPoint(g.players[0],'hands')
  return g
}

const reach={...neutral(),toss:true}

test('a fresh reach takes an exposed live ball before a buffered pass, with one official steal',()=>{
  const g=exposed()
  place(g.players[1],0,4.8)
  stepGame(g,[{...neutral(),pass:true},neutral(),reach,neutral()])
  assert.equal(g.ref.penalty,null)
  assert.equal(g.ref.possession,1)
  assert.equal(g.ref.holder,2)
  assert.equal(g.ball.holder,2)
  assert.deepEqual(g.ball.p,bodyPoint(g.players[2],'hands'))
  assert.equal(g.ref.stats[2].steals,1)
  assert.equal(g.agents[0].passUntil,-1)
  assert.equal(g.pass,null)
  assert.equal(g.contacts.filter(c=>c.kind==='catch' && c.action==='steal').length,1)
  assert.ok(!g.contacts.some(c=>c.kind==='release'))
  stepGame(g)
  assert.equal(g.ref.stats[2].steals,1)
  assert.equal(g.ball.holder,2)
})

test('Pass/Defend takes the exposed ball and holding it does not pass back on the next frame',()=>{
  const g=exposed(),defend={...neutral(),pass:true}
  for(let i=0;i<4;i++)stepGame(g,[neutral(),neutral(),defend,neutral()])
  assert.equal(g.ref.holder,2)
  assert.equal(g.ball.holder,2)
  assert.equal(g.ref.stats[2].steals,1)
  assert.equal(g.pass,null)
})

test('a shielded ball, a high ball and a distant ball stay out of reach',()=>{
  for(const g of [exposed(-1.5),exposed(2,4),exposed(4)]){
    stepGame(g,[neutral(),neutral(),reach,neutral()])
    assert.equal(g.ref.holder,0)
    assert.equal(g.ref.stats[2].steals,0)
    assert.equal(g.agents[2].stealAt,g.tick)
  }
})

test('a missed reach cannot become a held-button strip or bypass the steal cooldown',()=>{
  const g=exposed(4)
  stepGame(g,[neutral(),neutral(),reach,neutral()])
  const at=g.tick
  g.players[2].p.y=2
  for(const input of [reach,neutral(),reach])stepGame(g,[neutral(),neutral(),input,neutral()])
  assert.equal(g.agents[2].stealAt,at)
  assert.equal(g.ball.holder,0)
})

test('shooting and protected possession cannot be stripped',()=>{
  for(const state of ['shoot','opening','half','dead','inbound','rebound','clamp']){
    const g=state==='opening'?createGame({multiplayer:'duos'}):exposed()
    if(state==='half'||state==='dead')g.ref.status=state
    if(state==='inbound')g.ref.inbound=true
    if(state==='rebound')g.ref.openingRebound=true
    if(state==='clamp')g.ref.clamp=0
    stepGame(g,[{...neutral(),shoot:state==='shoot'},neutral(),reach,neutral()])
    assert.equal(g.ref.stats[2].steals,0,state)
    assert.ok(!g.contacts.some(c=>c.action==='steal'),state)
  }
})

test('no automatic strip from proximity or a disconnected player under CPU control',()=>{
  for(const cpu of [false,true]){
    const g=exposed()
    if(cpu){
      setSeatConnected(g,2,false)
      // Even if the CPU requests a reach on this frame, it has no human input.
      g.agents[2].stealAt=g.tick+1
    }
    stepGame(g)
    assert.equal(g.ref.holder,0)
    assert.equal(g.ball.holder,0)
    assert.equal(g.ref.stats[2].steals,0)
  }
})
