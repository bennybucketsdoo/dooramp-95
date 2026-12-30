import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { afterPlay, celebrationFace, danceLength, saluteCrossed, scoreSalute, scored, signatureMove, withReactions, victoryPoses, lineupWidth } from '../src/art/afterPlay.ts'
import { teamCelebrations } from '../src/art/teamCelebrations.ts'
import { c, Pixels } from '../src/art/pixels.ts'
import { drawPlayer } from '../src/art/players.ts'
import { jackDelay } from '../src/art/chair.ts'
import { fromScreen, projectWorld } from '../src/art/projection.ts'
import { proportions } from '../src/art/proportions.ts'
import { rig } from '../src/art/rig.ts'
import { renderPixels } from '../src/art/scene.ts'
import { clubRoster, draftPlayer, draftUntilTurn, pickTeam } from '../src/franchise.ts'
import { openingDraftWith } from './draftFixtures.ts'
import { createGame, place } from '../src/game/flow.ts'
import { frame, snapshot } from '../src/game/model.ts'
import { featured } from '../src/game/replay.ts'
import { stepGame } from '../src/game/step.ts'
import { ballAt, teams } from '../src/fixture.ts'
import type { Snapshot, Team } from '../src/shared.ts'
import { showcase, victoryPixels } from '../src/ui/showcase.ts'

function teamGame(logo:Team['logo']){
  return createGame({home:teams.findIndex(t=>t.logo===logo),away:3,benny:false,labels:teams.map(()=> 'CUSTOM')})
}
function score(source:Team['logo']|ReturnType<typeof createGame>,player=1){
  const s=snapshot(typeof source==='string'?teamGame(source):source)
  s.phase='stoppage';s.score=[3,0];s.ball.holder=null
  s.tick=199;s.stopped=99
  s.events=[{tick:100,team:0,player,value:3,kind:'score',text:'GOAL'}]
  return s
}
function image(s:Snapshot){
  const g=new Pixels()
  renderPixels(g,s,{training:false,debug:false,replay:true,showMarkers:false})
  return crc32(new Uint8Array(g.a.buffer))
}

test('each new team routine plays together on court, in the booth and across the victory lineup',()=>{
  const existing=['mice','mice25','vatos','kruck','bobblers']
  const expected=teams.filter(t=>!existing.includes(t.logo)).map(t=>t.logo)
  assert.deepEqual(teamCelebrations.map(([,,logo])=>logo).sort(),expected.sort())
  assert.equal(new Set(teamCelebrations.map(([kind])=>kind)).size,expected.length)
  for(const [kind,title,logo] of teamCelebrations){
    const clip=showcase.find(m=>m.kind===kind)!
    assert.equal(clip.team.logo,logo)
    assert.equal(clip.title,title)
    assert.equal(clip.players.length,2)
    const s=score(logo),team=s.teams[0]
    s.phase='final';s.winner=0
    const actors=afterPlay(s)!
    const a=actors.get(0)!.act!,b=actors.get(1)!.act!
    assert.equal(a.kind,kind)
    assert.equal(b.kind,kind)
    assert.equal(a.t,b.t)
    assert.equal(a.side,-b.side!)
    const roster=s.players.filter(p=>p.team===0)
    const places=victoryPoses(roster,team)
    for(const [i,p] of roster.entries())
      assert.equal(places[i].kind,p.name==='Tyler Herd'?'doublePoint':kind)
    const render=(tick:number)=>{
      const pixels=new Pixels(lineupWidth,151)
      victoryPixels(pixels,roster,team,tick)
      return crc32(new Uint8Array(pixels.a.buffer))
    }
    assert.notEqual(render(0),render(72),title)
    assert.equal(render(72),render(72),title)
  }
})

test('Vatos teammates wave outward after a score and every Vato joins a win',()=>{
  const s=score('vatos')
  const actors=afterPlay(s)!
  const a=actors.get(0)!.act!,b=actors.get(1)!.act!
  assert.equal(a.kind,'vatos')
  assert.equal(b.kind,'vatos')
  assert.equal(a.side,-b.side!)
  const roster=s.players.filter(p=>p.team===0)
  const poses=victoryPoses(roster,s.teams[0])
  assert.equal(poses.length,6)
  assert.ok(poses.every(p=>p.kind==='vatos'))
  assert.equal(scoreSalute(s,100,199),false)
  const saved=structuredClone(s)
  assert.equal(image(s),image(saved))
  assert.deepEqual(s,saved)
})

test('a Kruckbuckles win shows a single still silhouette even against Jack or with Mickey on the bench',()=>{
  const kruck=teams.findIndex(t=>t.logo==='kruck')
  const kings=teams.findIndex(t=>t.logo==='kings')
  const render=(g:ReturnType<typeof createGame>,tick:number)=>{
    const winner=g.ref.winner!
    const pixels=new Pixels(lineupWidth,151)
    victoryPixels(pixels,g.players.filter(p=>p.team===winner),g.teams[winner],tick)
    return pixels.a
  }
  for(const side of [0,1] as const){
    const g=createGame({home:side?kings:kruck,away:side?kruck:kings,humans:side?0:1,
      lineups:[[0,1],[3,1]],labels:teams.map(()=>'RENAMED')})
    g.ref.phase='final';g.ref.winner=side
    assert.equal(jackDelay(g),0)
    assert.equal(g.players.find(p=>p.name==='Mickey Houston')!.active,!!side)
    const before=structuredClone(g)
    const frame=render(g,0),ink=c('030413')
    assert.deepEqual(render(g,105),frame)
    assert.deepEqual(render(g,420),frame)
    assert.deepEqual(g,before)
    // Only the middle of the strip contains a player, with no visible face or jersey.
    const center=lineupWidth/2
    for(let y=41;y<86;y++)assert.equal(frame[y*lineupWidth+center],ink)
    assert.ok(frame.every((pixel,i)=>pixel!==ink||Math.abs(i%lineupWidth-center)<40))
    g.ref.winner=side?0:1
    assert.notDeepEqual(render(g,0),render(g,105))
  }
})

test('Kruckbuckles can celebrate ordinary goals but the final replay ends on the whistle',()=>{
  const s=score('kruck')
  assert.ok(afterPlay(s)?.get(1)?.act)
  s.phase='final';s.winner=0
  assert.ok([...afterPlay(s)!.values()].every(p=>!p.act))
  s.stopped=0
  assert.equal(withReactions([s]).length,1)
})

test('Frank keeps FNPHTW after a substitution with three synchronized accents on either Mice team',()=>{
  for(const logo of ['mice','mice25'] as const){
    const s=score(logo)
    const roster=s.players.filter(p=>p.team===0)
    const frank=roster.find(p=>p.name==='Frank Patrone')!
    assert.equal(scoreSalute(s,100,199),false)
    s.players[0].active=false
    frank.active=true
    s.events[0].player=frank.id
    assert.equal(afterPlay(s)!.get(frank.id)?.act?.kind,'fnphtw')
    assert.notEqual(afterPlay(s)!.get(1)?.act?.kind,'fnphtw')
    assert.deepEqual(victoryPoses(roster,s.teams[0]).flatMap(({kind},i)=>kind==='fnphtw'?[roster[i].name]:[]),['Frank Patrone'])
    const ticks=Array.from({length:200},(_,i)=>100+i).filter(t=>scoreSalute(s,t-1,t))
    assert.deepEqual(ticks,[184,209,233])
    assert.equal(scoreSalute(s,184,184),false)
    assert.equal(saluteCrossed(62,58),false)
    s.tick=184
    const flash=image(s)
    s.tick=193
    assert.notEqual(image(s),flash)
    s.tick=184
    assert.equal(image(s),flash)
    s.events[0].player=1
    assert.equal(scoreSalute(s,183,184),false)
    assert.equal(scoreSalute(s,192,193),true)
    s.events.push({...s.events[0],stat:'void'})
    assert.equal(scoreSalute(s,192,193),false)
    assert.equal(afterPlay(s)!.get(frank.id)?.act,undefined)
  }
})

test('Tyler Herd points both hands at the camera after a goal with a teammate in high-five range',()=>{
  const s=score('scooters'),team=s.teams[0]
  const roster=s.players.filter(p=>p.team===0)
  const tyler=roster.find(p=>p.name==='Tyler Herd')!
  const preview=showcase.find(move=>move.kind==='doublePoint')!
  assert.deepEqual(preview.players.map(p=>p.name),[tyler.name])
  assert.equal(preview.team.logo,team.logo)
  assert.equal(signatureMove(tyler,team,.5),'doublePoint')
  assert.equal(victoryPoses(roster,team)[roster.indexOf(tyler)].kind,'doublePoint')
  s.players[0].active=false
  tyler.active=true
  s.events[0].player=tyler.id
  place(tyler,0,0)
  place(s.players[1],2,0)
  const actors=afterPlay(s)!,{player,act}=actors.get(tyler.id)!
  assert.equal(act?.kind,'doublePoint')
  assert.notEqual(actors.get(1)?.act?.kind,'five')
  const pose=rig(player,s.tick,s.ball,undefined,false,undefined,{act},proportions.heavy)
  assert.equal(pose.octant,0)
  for(const arm of pose.arms){
    assert.ok(arm.pointing>.9)
    assert.ok(arm.palm.y>arm.shoulder.y+.7)
  }
})

test('the double point follows Tyler through the draft and respects the KruckBuckles shadow win',()=>{
  for(const logo of ['mice','kruck']){
    const home=teams.findIndex(t=>t.logo===logo),away=3
    const draft=openingDraftWith('Tyler Herd')
    while(pickTeam(draft)!==home)draftPlayer(draft,null)
    draftPlayer(draft,'Tyler Herd')
    draftUntilTurn(draft,-1,1995)
    const s=score(createGame({home,away,seed:1995,benny:false,rosters:[clubRoster(draft,home),clubRoster(draft,away)]}))
    assert.equal(s.players[1].name,'Tyler Herd')
    assert.equal(afterPlay(s)!.get(1)?.act?.kind,'doublePoint')
    s.phase='final';s.winner=0
    assert.equal(afterPlay(s)!.get(1)?.act?.kind,logo==='kruck'?undefined:'doublePoint')
  }
})

test('McCullough pours after his own goal on either side of the mat and the replay leaves the game intact',()=>{
  const draft=openingDraftWith('Daniel McCullough'),home=pickTeam(draft),away=draft.order[1]
  draftPlayer(draft,'Daniel McCullough')
  draftUntilTurn(draft,-1,1995)
  const s=score(createGame({home,away,benny:false,rosters:[clubRoster(draft,home),clubRoster(draft,away)]}))
  const daniel=s.players[1]
  assert.equal(daniel.name,'Daniel McCullough')
  assert.equal(victoryPoses([daniel],s.teams[0])[0].kind,'babyOil')
  for(const side of [-1,1]){
    place(daniel,side*5,side*3)
    place(s.players[0],side*4,side*2)
    const saved=structuredClone(s)
    const {player,act}=afterPlay(s)!.get(1)!
    assert.equal(act?.kind,'babyOil')
    assert.equal(act?.side,side)
    assert.ok(Math.hypot(player.p.x,player.p.y)<5)
    const mid=image(s)
    assert.notEqual(image({...s,tick:s.tick+30}),mid)
    assert.equal(image(s),mid)
    assert.deepEqual(s,saved)
  }
  s.events[0].player=0
  assert.notEqual(afterPlay(s)!.get(1)?.act?.kind,'babyOil')
})

test('the Baby Oil preview has a visible bottle, a falling stream and a splash that clears',()=>{
  const {players:[p],team}=showcase.find(m=>m.kind==='babyOil')!
  assert.equal(p.name,'Daniel McCullough')
  const at=fromScreen(75,110)
  for(const side of [-1,1]){
    const player={...p,p:{...at,z:0},face:celebrationFace('babyOil',side)}
    const frame=(t:number)=>{
      const pixels=new Pixels(150,140)
      drawPlayer(pixels,player,team,Math.round(t*danceLength),ballAt(0,0,0),undefined,false,undefined,{act:{kind:'babyOil',side,t}})
      return pixels.a
    }
    for(const t of [.15,.25,.4,.5,.6,.7,.82])assert.ok(frame(t).includes(c('ff89a8')),'pink label at '+t)
    const mat=frame(.64).slice(114*150)
    assert.ok(mat.includes(c('ffe899'))&&mat.includes(c('4079af')))
    assert.ok(!frame(.35).slice(114*150).includes(c('4079af')))
    assert.ok(!frame(1).includes(c('ff89a8'))&&!frame(1).includes(c('4079af')))
  }
})

test('both Bens own the jump without the inbound option, including a renamed team',()=>{
  for(const logo of ['mice','mice25'] as const){
    const s=score(logo),ben=s.players[1],team=s.teams[0]
    assert.equal(ben.ben,false)
    assert.equal(ben.name,'Ben Martinsen')
    const actions=afterPlay(s)!
    assert.equal(actions.get(1)?.act?.kind,'doublePump')
    assert.equal(actions.get(0)?.act?.kind,'ears')
    assert.equal(actions.get(2)?.act,undefined)
    assert.equal(signatureMove(ben,team,.92),'ears')
    assert.equal(signatureMove(ben,team,.4),'doublePump')
    assert.equal(signatureMove(ben,team,.92,false,true),'doublePump')
  }
})

test('the Double Pump keeps the hands together and the shoes under the bent knees',()=>{
  const s=score('mice')
  for(const t of [.36,.5,.65]){
    s.tick=123+Math.round(152*t)
    const {player,act}=afterPlay(s)!.get(1)!
    const pose=rig(player,s.tick,s.ball,undefined,false,undefined,{act})
    const palms=pose.arms.map(a=>pose.project(a.palm))
    assert.ok(Math.abs(palms[0].x-palms[1].x)<5)
    for(const leg of pose.legs){
      const knee=pose.project(leg.knee),foot=pose.project(leg.toe)
      assert.ok(Math.abs(foot.x)<26&&Math.abs(knee.x-foot.x)<7)
      assert.ok(foot.y>knee.y+22&&foot.y>palms[0].y+21)
    }
  }
})

test('players around the league can copy Ben, while the Bobblers roll together on wins',()=>{
  let imitators=0,players=0
  for(const team of teams){
    const g=teamGame(team.logo)
    for(const p of g.players.filter(p=>p.team===0&&p.name!=='Ben Martinsen')){
      const samples=Array.from({length:100},(_,i)=>signatureMove(p,team,i/100))
      const count=samples.filter(m=>m==='doublePump').length
      if(count>0)imitators++
      players++
      assert.ok(count<40)
      if(team.logo==='bobblers')assert.equal(signatureMove(p,team,.999,true,true),'boulder')
    }
  }
  assert.ok(imitators>players*.75)
  const s=score('bobblers')
  s.phase='final';s.winner=0
  const actions=afterPlay(s)!
  assert.deepEqual(actions.get(0)?.act,actions.get(1)?.act)
  assert.equal(actions.get(1)?.act?.kind,'boulder')
})

test('the victory line fits every full team in either roster order',()=>{
  for(const team of teams){
    const players=teamGame(team.logo).players.filter(p=>p.team===0)
    for(const roster of [players,players.slice().reverse()]){
      const poses=victoryPoses(roster,team)
      assert.equal(poses.length,roster.length)
      for(const [i,{kind,x}] of poses.entries()){
        assert.ok(x>15&&x<lineupWidth-15)
        if(i)assert.ok(x-poses[i-1].x>48)
        if(team.logo==='bobblers')assert.equal(kind,'boulder')
        if(roster[i].name==='Ben Martinsen')assert.equal(kind,'doublePump')
      }
    }
  }
})

test('a nearby teammate meets the high five at the same projected pixel and a distant one stays put',()=>{
  const s=score('titans')
  for(const p of s.players.slice(0,2)){
    const at=fromScreen(232+49*p.id,300+p.id*21)
    place(p,at.x,at.y)
  }
  const source=structuredClone(s),actors=afterPlay(s)!
  const palms=[0,1].map(id=>{
    const {player,act}=actors.get(id)!
    assert.equal(act?.kind,'five')
    const pose=rig(player,s.tick,s.ball,undefined,false,undefined,{act})
    const palm=pose.project(pose.arms[id].palm),origin=projectWorld(player.p)
    return {x:origin.x+palm.x,y:origin.y+palm.y}
  })
  assert.ok(Math.hypot(palms[0].x-palms[1].x,palms[0].y-palms[1].y)<.1)
  assert.deepEqual(s,source)
  place(s.players[0],-9,-3)
  assert.notEqual(afterPlay(s)!.get(0)?.act?.kind,'five')
})

test('a reviewed away score, new inbound and ordinary whistle never start a celebration',()=>{
  const s=score('mice')
  s.events.push({tick:170,kind:'review',team:0,player:1,stat:'void',value:-3,text:'OVERTURNED'})
  s.score=[0,0]
  assert.equal(scored(s),undefined)
  assert.ok([...afterPlay(s)!.values()].every(p=>!p.act))
  assert.equal(withReactions([s]).length,1)
  s.events.pop();s.phase='inbound'
  assert.equal(afterPlay(s),undefined)
  s.phase='stoppage';s.events=[]
  assert.ok([...afterPlay(s)!.values()].every(p=>!p.act))
})

test('manual replay and a live header celebration match without changing the ruling or the game',()=>{
  const {game,frames}=featured()
  const decision=frames.at(-1)!,tick=game.tick
  assert.equal(scored(decision)?.value,3)
  assert.equal(afterPlay(decision),undefined)
  const frozen=structuredClone(game)
  const viewer=withReactions(frames)
  const jump=viewer.find(s=>s.tick===tick+78)!
  assert.ok(jump)
  const hash=image(jump)
  assert.notEqual(image(viewer.at(-1)!),hash)
  assert.equal(image(jump),hash)
  assert.equal(frames.at(-1)!.tick,tick)
  assert.deepEqual(game,frozen)
  for(let i=0;i<78;i++)stepGame(game)
  assert.equal(game.ref.clock,decision.clock)
  assert.deepEqual(game.ref.score,decision.score)
  assert.equal(image(frame(game)),hash)
})
