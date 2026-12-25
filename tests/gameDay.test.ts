import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { clubRoster, draftUntilTurn } from '../src/franchise.ts'
import { createGame } from '../src/game/flow.ts'
import { validLineup } from '../src/game/roster.ts'
import { gameDay, preferredStarters, projectStarters } from '../src/gameDay.ts'
import { ROSTER } from '../src/preset.ts'
import { advance, createFranchise, validSeason } from '../src/season.ts'
import { SeasonBook, slotKey } from '../src/seasonSaves.ts'
import type { Pair } from '../src/shared.ts'
import { defaults } from '../src/ui/settings.ts'

test('every playable four-player lineup keeps healthy starters in their own slots',()=>{
  const full=ROSTER.mice.slice(0,4)
  for(let mask=0;mask<16;mask++){
    const roster=full.filter((_,i)=>mask&(1<<i))
    if(roster.length<2)continue
    for(const a of full.keys())for(const b of full.keys()){
      if(a===b)continue
      const preferred:Pair<number>=[a,b]
      const pair=projectStarters(full,roster,preferred)
      assert.ok(validLineup(teams[0],pair,roster))
      for(const [slot,i] of preferred.entries()){
        if(mask&(1<<i))assert.equal(roster[pair[slot]][0],full[i][0])
      }
      assert.deepEqual(preferredStarters(full,roster,preferred,pair),preferred)
      const swapped=preferredStarters(full,roster,preferred,[pair[1],pair[0]])
      assert.ok(validLineup(teams[0],swapped,full))
      assert.deepEqual(projectStarters(full,roster,swapped),[pair[1],pair[0]])
    }
  }
})

function injured(team:number,seed:number,index:number,lineup:Pair<number>,benBenchSlot?:0|1){
  const s=createFranchise(team,seed,30,'pro')
  draftUntilTurn(s.franchise!,-1,seed)
  const full=clubRoster(s.franchise!,team),name=full[index][0]
  const season=advance(s,[1,0],undefined,{playedInjuries:[{team,name,kind:'sprained ankle',games:1}]})
  assert.ok(validSeason(season))
  let data=JSON.stringify({season,lineup,tactic:'balanced',benBenchSlot})
  const disk={getItem:(k:string)=>k===slotKey(0)?data:null,setItem:(_:string,v:string)=>{data=v}}
  const open=()=>{
    const book=new SeasonBook(disk)
    book.prepare({...defaults(),benny:true})
    return book
  }
  return {open,full,season}
}

test('a plan change and reload preserve a missing captain, including when another club has the same captain',()=>{
  const {open,full,season}=injured(7,1,0,[0,1])
  const book=open(),g=createGame(book.setup())
  assert.equal(gameDay(season,1).roster[0][0],full[0][0])
  assert.equal(g.teams[0].captainNumber,undefined)
  assert.ok(!g.players.some(p=>p.team===0&&p.name===full[0][0]))
  assert.deepEqual(g.players.slice(0,2).map(p=>p.name),[full[2][0],full[1][0]])
  book.active!.prefs.tactics[0][7]='alley'
  book.saveTeam()
  const reloaded=open()
  assert.deepEqual(reloaded.setup().lineups![0],[1,0])
  reloaded.record([1,0],0)
  const healed=createGame(open().setup())
  assert.equal(healed.tactics[0],'alley')
  assert.deepEqual(healed.players.slice(0,2).map(p=>p.name),[full[0][0],full[1][0]])
  assert.equal(healed.teams[0].captainNumber,full[0][1])
})

test('explicit lineup edits use full roster names and a confirmed Ben override survives his missed game',()=>{
  const {open,full}=injured(14,5,1,[0,2],1)
  const book=open(),prefs=book.active!.prefs
  assert.equal(full[1][0],'Ben Martinsen')
  assert.equal(createGame(book.setup()).ref.config.ben,null)
  assert.deepEqual(prefs.lineups[0][14],[0,1])
  prefs.lineups[0][14]=[0,2]
  delete prefs.benBench[0][14]
  book.saveTeam()
  const edited=open()
  assert.deepEqual(edited.setup().lineups![0],[0,2])
  edited.record([1,0],0)
  const healed=createGame(open().setup())
  assert.deepEqual(healed.setup.lineups![0],[0,3])
  assert.equal(healed.players[1].name,full[3][0])
  assert.equal(healed.players[healed.ref.config.ben!].active,false)
  assert.equal(healed.setup.benBenchSlot,1)
})
