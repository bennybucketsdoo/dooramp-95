import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game/flow.ts'
import { featured, featuredGame, featuredKeys } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { neutral } from '../src/shared.ts'
import { reconcile } from '../src/rules/index.ts'
import { HZ } from '../src/preset.ts'

test('tapped opening shot wins possession without points, both feet land behind',()=>{
  const g=createGame()
  for(let t=0;t<180;t++) stepGame(g,[{...neutral(),shoot:t<38},neutral()])
  assert.deepEqual(g.ref.score,[0,0])
  assert.equal(g.ref.events.at(-1)?.text,'WON POSSESSION')
  assert.ok(g.players[0].feet.every(f=>f.surface==='ground' && f.y<-7))
})
for(const bar of [false,true]){
  test('keyboard rally • bobble, mat, knee, pass, header and '+(bar?'bar rebound':'three'),()=>{
    const {game:g,frames}=featured(bar)
    const facts=frames.flatMap(f=>f.contacts.filter(c=>c.tick===f.tick))
    const touches=facts.filter(c=>['release','touch','catch','goal','bounce'].includes(c.kind))
    const sequence=touches.map(c=>c.action??c.surface)
    assert.deepEqual(sequence.slice(0,9),['bobble','catch','mat','mat','pop','catch','pass','header',bar?'bar':'goal'])
    assert.equal(touches[4].part,'knee')
    assert.ok(touches[4].before.z<0 && touches[4].after.z>0)
    assert.ok(touches[8].after.y<0 || !bar,'a clipped bar must return the ball')
    assert.equal(g.ref.score[0],bar?0:3)
    assert.deepEqual(g.ref.stats,reconcile(g.ref.events).stats)
    if(!bar) {
      assert.equal(g.ref.stats[0].assists,1)
      assert.equal(g.ref.stats[1].made[2],1)
    }
  })
}
test('one recorded possession is identical at 30, 60 and 144 Hz',()=>{
  function run(rate:number){
    const g=featuredGame()
    for(let f=1;f<=rate*4;f++) while(g.tick<Math.floor(f*HZ/rate)) stepGame(g,featuredKeys(g.tick+1,false))
    return [g.ref,g.players,g.ball]
  }
  assert.deepEqual(run(30),run(60))
  assert.deepEqual(run(144),run(60))
})
