import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { createGame } from '../src/game/flow.ts'
import { bios } from '../src/game/roster.ts'
import { MYSTERY_PLAYER } from '../src/preset.ts'
import { choices } from '../src/ui/overlay.ts'
import { ratingLabel } from '../src/ui/ratings.ts'
import type { View } from '../src/ui/view.ts'

test('Mickey’s skill, stamina, specialty and overall labels stay hidden even at the extremes',()=>{
  for(const value of [0,1,10,'1/3','3/3','Shooter',100]){
    assert.equal(ratingLabel(MYSTERY_PLAYER,value),'???')
    assert.equal(ratingLabel('John Spuns',value),value)
  }
})

test('the free throw chooser conceals Mickey’s live OVR without hiding his teammate’s',()=>{
  const home=teams.findIndex(t=>t.logo==='kruck')
  const index=bios(teams[home]).findIndex(b=>b[0]===MYSTERY_PLAYER)
  const game=createGame({home,away:0,lineups:[[index,0],[0,1]]})
  game.ref.possession=0
  const v={game,layer:{page:'throws'},tape:{available:()=>[]}} as unknown as View
  const [mickey,partner]=game.players
  for(const rating of [12,99]){
    mickey.ovr=rating
    const rows=choices(v)
    assert.equal(rows[0][1],'#'+mickey.number+'  Mickey Houston   ??? OVR')
    assert.ok(rows[1][1].endsWith('   '+partner.ovr+' OVR'))
  }
})
