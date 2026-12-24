import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appearance } from '../src/art/appearance.ts'
import { teams } from '../src/fixture.ts'
import { command, createGame, queueBenRule } from '../src/game/flow.ts'
import { snapshot } from '../src/game/model.ts'
import { benIndex, bennySide, matchBio, startingPair, validLineup } from '../src/game/roster.ts'
import { specialty } from '../src/game/specialties.ts'
import { MYSTERY_PLAYER, overall, ROSTER } from '../src/preset.ts'
import type { Bio } from '../src/preset.ts'
import { finishAttempt } from '../src/rules/index.ts'
import type { Pair } from '../src/shared.ts'

// The Mice draft Jack from the Kings. Martinsen joins the Titans alongside Ben Hoag.
function squads():Pair<Bio[]>{
  return structuredClone([
    [ROSTER.mice[0],ROSTER.kings[2],ROSTER.titans[1],ROSTER.jackracker[2]],
    [ROSTER.titans[0],ROSTER.titans[2],ROSTER.kruck[3],ROSTER.mice[1]],
  ])
}

test('a franchise game uses its drafted starters, bench and captains without changing Quick Game',()=>{
  const rosters=squads()
  rosters[0][1][1]=66
  const g=createGame({rosters,seed:75,humans:2})
  assert.deepEqual(g.players.slice(0,4).map(p=>p.name),['Adam Swartzfager','Jack Baker','Finn Anderegg','Ben Hoag'])
  assert.deepEqual(g.teams.map(team=>team.captainNumber),[5,12])
  assert.deepEqual([g.players[1].number,g.players[1].ovr,specialty(g.players[1])],[66,69,'anchor'])
  assert.equal(appearance(g.players[1],g.teams[0])?.cut,'long')
  assert.equal(appearance(g.players[1],teams[0]),undefined)
  assert.equal(appearance({name:'Ben Martinsen'},g.teams[0]),undefined)
  const replay=snapshot(g)
  finishAttempt(g.ref)
  assert.ok(command(g,{kind:'next'}))
  assert.ok(command(g,{kind:'timeout',team:g.ref.possession}))
  assert.ok(command(g,{kind:'sub',out:1,into:6}))
  assert.equal(g.players[6].name,'Cooper Armijo')
  assert.equal(appearance(g.players[6],g.teams[0])?.build,'extraHeavy')
  assert.equal(replay.players[1].active,true)
  assert.equal(appearance(replay.players[1],replay.teams[0])?.cut,'long')
  assert.deepEqual(g.setup.rosters,rosters)
  const quick=createGame()
  assert.equal(quick.players[1].name,'Ben Martinsen')
  assert.equal(quick.teams[0].captainNumber,undefined)
  assert.equal(ROSTER.kings[2][1],4)
})

test('lineup validation uses the actual franchise bench, including later picks',()=>{
  const rosters=squads()
  assert.ok(!validLineup(teams[0],[0,4],rosters[0]))
  rosters[1].push(ROSTER.berries[6])
  assert.ok(validLineup(teams[1],[4,0],rosters[1]))
  const g=createGame({rosters,seed:97,lineups:[[0,4],[4,0]]})
  assert.deepEqual(g.players.slice(0,4).map(p=>p.name),['Adam Swartzfager','Jack Baker','Tyler Thueson','Finn Anderegg'])
  assert.equal(g.teams[1].captainNumber,g.players[3].number)
  assert.deepEqual(g.ref.sides,g.players.map(p=>p.team))
  assert.throws(()=>createGame({rosters:[[ROSTER.mice[0]],rosters[1]]}),RangeError)
})

test('Ben Rule follows drafted Martinsen on either side, including a confirmed bench slot and a midgame change',()=>{
  for(const side of [0,1] as const){
    const rosters=squads()
    if(side===0)rosters.reverse()
    const options={home:1-side,away:side,rosters,seed:73,humans:2 as const}
    const g=createGame({...options,benny:true})
    assert.equal(bennySide(g.teams,true,rosters),side)
    assert.equal(benIndex(g.teams[side],rosters[side]),3)
    assert.deepEqual(startingPair(g.teams[side],undefined,true,rosters[side]),[0,3])
    assert.equal(g.players[g.ball.holder!].name,'Ben Martinsen')
    assert.equal(g.ref.possession,side)
    const benched=createGame({...options,benny:true,benBenchSlot:1})
    assert.equal(benched.players[benched.ball.holder!].name,'Ben Hoag')
    assert.equal(benched.players[benched.ref.config.ben!].active,false)
    const toggled=createGame(options)
    assert.ok(queueBenRule(toggled,true))
    assert.equal(toggled.ref.config.ben,null)
    toggled.ref.phase='period'
    assert.ok(command(toggled,{kind:'next'}))
    assert.equal(toggled.players[toggled.ball.holder!].name,'Ben Martinsen')
    assert.equal(toggled.ref.period,2)
    rosters[side].pop()
    const noBen=createGame({...options,benny:true})
    assert.equal(noBen.ref.phase,'opening')
    assert.equal(queueBenRule(noBen,true),false)
  }
})

test('a drafted Mickey keeps his mask and fixture-specific roll away from the KruckBuckles',t=>{
  const rosters=squads()
  const draw=t.mock.method(Math,'random',()=>.75)
  const g=createGame({rosters})
  const mickey=g.players.find(p=>p.name===MYSTERY_PLAYER)!
  assert.equal(draw.mock.callCount(),1)
  assert.equal(appearance(mickey,g.teams[mickey.team])?.mask,true)
  assert.equal(mickey.ovr,overall(matchBio(ROSTER.kruck[3],g.setup.seed)))
  assert.deepEqual(createGame(g.setup).players[mickey.id],mickey)
  rosters[1][2]=ROSTER.sharks[1]
  rosters[0][0]=ROSTER.kruck[0]
  createGame({home:teams.findIndex(team=>team.logo==='kruck'),rosters})
  assert.equal(draw.mock.callCount(),1)
})
