import test from 'node:test'
import assert from 'node:assert/strict'
import { openingFixture } from '../src/fixture.ts'
import { HZ, PRESET } from '../src/preset.ts'

test('opening possession is reproducible, two on two with stable substitutes', () => {
  const s=openingFixture()
  assert.deepEqual(s, JSON.parse(JSON.stringify(s)))
  assert.equal(s.clock,HZ*PRESET.quarter)
  assert.equal(s.players[s.ball.holder!].team,s.possession)
  assert.ok(s.players[0].feet.every(f=>f.surface==='mat' && f.y < -5))
  for(const team of [0,1]) {
    assert.equal(s.players.filter(p=>p.team===team && p.active).length,2)
    assert.equal(s.players.filter(p=>p.team===team && !p.active).length,1)
  }
  s.players[0].feet[0].y=6
  assert.deepEqual(openingFixture(),openingFixture())
  assert.notEqual(s.players[0].launch[0].y,6)
})
