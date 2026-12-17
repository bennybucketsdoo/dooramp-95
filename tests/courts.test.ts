import assert from 'node:assert/strict'
import {test} from 'node:test'
import {crc32} from 'node:zlib'
import {courtIds, previewCourt, selectCourt, teamCourt} from '../src/courts.ts'
import {teams, openingFixture} from '../src/fixture.ts'
import {Replay, featuredGame, featuredKeys} from '../src/game/replay.ts'
import {stepGame} from '../src/game/step.ts'
import {Pixels} from '../src/art/pixels.ts'
import {previewPixels,renderPixels} from '../src/art/scene.ts'
import {defaults} from '../src/ui/settings.ts'

const options={training:false,replay:false,debug:false,showMarkers:true}
const hash=(g:Pixels)=>crc32(new Uint8Array(g.a.buffer))

test('home and away follow club identity across renames and both Mice rosters',()=>{
  assert.equal(defaults().court,'home')
  for(const team of teams){
    const home={...team,name:'Renamed club'}
    const expected=team.logo==='mice25'||team.logo==='mice'?'mice':
      team.logo==='bdt'?'bdt':team.logo==='fredholers'?'sewer':team.logo==='scooters'?'cutters':'original'
    assert.equal(teamCourt(home),expected)
    assert.equal(previewCourt('home',home,teams[3]),expected)
    assert.equal(previewCourt('away',teams[3],home),expected)
    assert.equal(selectCourt('cutters',home,teams[3]),'cutters')
  }
})

test('random waits for match start and gives every venue exactly one slot',()=>{
  assert.equal(previewCourt('random',teams[0],teams[1]),'random')
  let rolls=0
  for(const [i,id] of courtIds.entries()){
    const roll=()=>{rolls++;return i/courtIds.length}
    assert.equal(selectCourt('random',teams[0],teams[1],roll),id)
    assert.equal(selectCourt(id,teams[0],teams[1],roll),id)
  }
  assert.equal(rolls,courtIds.length)
})

test('all five animated previews redraw exactly with and without the brick rebound wall',()=>{
  const g=new Pixels(), seen=new Set<number>()
  for(const court of courtIds)for(const bricks of [false,true]){
    previewPixels(g,court,bricks,17)
    const still=hash(g)
    assert.ok(g.a.every(n=>n>>>24===255))
    seen.add(still)
    previewPixels(g,court,bricks,65)
    assert.notEqual(hash(g),still,court+' preview animation')
    previewPixels(g,court,!bricks,22)
    previewPixels(g,court,bricks,17)
    assert.equal(hash(g),still)
  }
  assert.equal(seen.size,2*courtIds.length)
})

test('the same timed rally and recorded three play identically at every court',()=>{
  const g=new Pixels()
  const games=courtIds.map(court=>{
    const game=featuredGame(), tape=new Replay()
    game.setup.court=court
    for(let t=1;t<=500 && game.ref.phase!=='stoppage';t++){
      stepGame(game,featuredKeys(t,false))
      tape.record(game)
    }
    assert.deepEqual(game.ref.score,[3,0])
    assert.ok(tape.last.length>0 && tape.last.every(frame=>frame.court===court))
    const s=tape.last.at(-1)!
    renderPixels(g,s,options)
    const result=hash(g)
    renderPixels(g,openingFixture(),{...options,bricks:true})
    renderPixels(g,s,{...options,replay:true})
    assert.equal(hash(g),result)
    return {ball:game.ball,events:game.ref.events,stats:game.ref.stats,rng:game.rng}
  })
  for(const game of games)assert.deepEqual(game,games[0])
})

test('sewer gators react to threes only and return to their idle animation',()=>{
  const g=new Pixels(), s=openingFixture()
  s.court='sewer'
  const water=(age:number,value:number)=>{
    s.tick=300
    s.events=[{kind:'score',tick:300-age,value,text:'Goal'}]
    renderPixels(g,s,options)
    return Array.from({length:40},(_,j)=>
      crc32(new Uint8Array(g.a.buffer,(640*(150+j))*4,104*4)))
  }
  assert.deepEqual(water(36,1),water(36,2))
  assert.notDeepEqual(water(36,2),water(36,3))
  assert.deepEqual(water(180,3),water(180,1))
})
