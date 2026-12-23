import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { createGame } from '../src/game/flow.ts'
import { chairBounce, chairCast, chairLength, chairRelease, drawChairToss, jackDelay } from '../src/art/chair.ts'
import { Pixels } from '../src/art/pixels.ts'
import { showcase } from '../src/ui/showcase.ts'

test('Jack Baker only throws the chair after a loss, from the floor or bench on either roster',()=>{
  for(const team of [2,7])for(const side of [0,1] as const){
    const game=createGame({home:side?0:team,away:side?team:0,labels:Array(15).fill('RENAMED')})
    const r=game.ref
    assert.equal(jackDelay(game),0)
    r.phase='final'
    assert.equal(jackDelay(game),0)
    r.winner=side
    assert.equal(jackDelay(game),0)
    // The rule awarding an instant win takes precedence over points.
    r.score[side]=8
    r.winner=side?0:1
    assert.equal(jackDelay(game),chairLength)
    const {jack,target}=chairCast(game)!
    assert.equal(jack.name,'Jack Baker')
    assert.equal(jack.team,side)
    assert.equal(jack.active,team===7)
    assert.equal(target.team,r.winner)
    assert.ok(target.active)
    r.phase='stoppage'
    assert.equal(jackDelay(game),0)
  }
})

test('the mirror matchup keeps Jack on the losing side and picks a different opponent',()=>{
  const game=createGame({home:7,away:7})
  game.ref.phase='final'
  game.ref.winner=0
  const {jack,target}=chairCast(game)!
  assert.equal(jack.team,1)
  assert.equal(target.team,0)
  assert.notEqual(target.name,jack.name)
  const ordinary=createGame()
  ordinary.ref.phase='final'
  ordinary.ref.winner=0
  assert.equal(jackDelay(ordinary),0)
})

test('the chair arcs over the ducking player, springs off the mat and can be replayed without changing the match',()=>{
  const game=createGame({home:2,away:0})
  game.ref.phase='final'
  game.ref.winner=1
  const before=structuredClone(game)
  const {jack,target}=chairCast(game)!
  const preview=showcase.find(m=>m.kind==='chairToss')!
  assert.equal(preview.players[0].name,jack.name)
  const shot=(tick:number)=>{
    const pixels=new Pixels()
    const pose=drawChairToss(pixels,jack,game.teams[0],target,game.teams[1],tick)
    return {...pose,hash:crc32(new Uint8Array(pixels.a.buffer))}
  }
  const load=shot(25),raised=shot(64),release=shot(chairRelease),flight=shot(110)
  const dodge=shot(124),contact=shot(chairBounce),spring=shot(chairBounce+22)
  assert.ok(raised.y<load.y-50 && raised.x<release.x)
  assert.ok(flight.x>release.x && flight.y<release.y && flight.angle>release.angle)
  assert.ok(Math.abs(dodge.x-318)<8 && dodge.y<210)
  assert.ok(contact.x>dodge.x && contact.y>dodge.y+60)
  assert.ok(spring.x>contact.x && spring.y<contact.y-50)
  assert.equal(new Set([load,raised,release,flight,dodge,contact,spring].map(p=>p.hash)).size,7)
  assert.deepEqual(shot(124),dodge)
  assert.deepEqual(game,before)
})
