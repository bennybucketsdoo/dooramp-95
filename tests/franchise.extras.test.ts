import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extraProfiles } from '../src/extras.ts'
import { ROSTER } from '../src/preset.ts'
import type { Bio } from '../src/preset.ts'

test('extras join fresh draft pools, keep their profiles after a reload and leave Quick Game untouched',async()=>{
  // Seed the isolated test process before the game builds its draft board.
  const bio:Bio=['Test Recruit',12,7,8,9,6,7,8,3,'glide','#ecaa81','#332126']
  const profile={bio,specialty:'shooter',look:{cut:'curly'}} as const
  const roster=structuredClone(ROSTER)
  extraProfiles.set(bio[0],profile)
  for(const existing of [ROSTER.mice[0],ROSTER.mice[1]]){
    extraProfiles.set(existing[0],{...profile,bio:[...existing]})
  }
  const {annualDraft,availablePlayers,clubRoster,draftPlayer,draftUntilTurn,
    extraPlayers,pickTeam,validFranchise}=await import('../src/franchise.ts')
  const {legacyDraft,openingDraftWith}=await import('./draftFixtures.ts')
  const {appearance}=await import('../src/art/appearance.ts')
  const {specialty}=await import('../src/game/specialties.ts')
  const {createGame}=await import('../src/game/flow.ts')

  const f=openingDraftWith(bio[0]),team=pickTeam(f)
  assert.ok(extraPlayers.includes(bio))
  assert.ok(!extraPlayers.some(b=>b[0]===ROSTER.mice[0][0]||b[0]===ROSTER.mice[1][0]))
  assert.equal(f.pool.filter(name=>name===bio[0]).length,1)
  const prior=legacyDraft()
  prior.pool=prior.pool.filter(name=>name!==bio[0])
  assert.ok(validFranchise(prior,team,f.order.length))
  assert.throws(()=>draftPlayer(prior,bio[0]))
  draftUntilTurn(prior,-1,17)
  const year={year:1,champion:team,rank:1,wins:25,losses:5}
  assert.ok(annualDraft(prior,year,f.order).pool.includes(bio[0]))

  draftPlayer(f,bio[0])
  assert.ok(!availablePlayers(f).includes(bio))
  assert.throws(()=>draftPlayer(f,bio[0]))
  draftUntilTurn(f,-1,17)
  const saved=JSON.parse(JSON.stringify(f))
  assert.ok(validFranchise(saved,team,f.order.length))
  assert.ok(!annualDraft(saved,year,f.order).pool.includes(bio[0]))
  const away=f.order[1]
  const game=createGame({home:team,away,rosters:[clubRoster(saved,team),clubRoster(saved,away)]})
  const player=game.players[1]
  assert.equal(player.name,bio[0])
  assert.notEqual(player.number,game.players[0].number)
  assert.equal(specialty(player),profile.specialty)
  assert.deepEqual(appearance(player,game.teams[0]),{...profile.look,skin:bio[10],hair:bio[11]})
  assert.deepEqual(ROSTER,roster)
})
