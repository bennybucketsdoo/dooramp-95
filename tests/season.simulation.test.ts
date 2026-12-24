import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { clubRoster, draftUntilTurn } from '../src/franchise.ts'
import { benIndex } from '../src/game/roster.ts'
import { ROSTER } from '../src/preset.ts'
import type { Bio } from '../src/preset.ts'
import { advance, createFranchise, createSeason, nextGame, simulateFixture, simulateNext } from '../src/season.ts'

test('every manager sees the CPU result for identical lineups, including Ben Rule on either side',()=>{
  for(let seed=0;seed<16;seed++){
    const s=createFranchise(0,seed,120,'pro')
    draftUntilTurn(s.franchise!,-1,seed)
    for(const benny of [false,true]){
      const cpu=advance(s,undefined,undefined,{benny})
      for(const id of s.franchise!.order){
        s.team=id
        assert.deepEqual(simulateNext(s,[0,1],benny).games,cpu.games)
        const ben=benIndex(teams[id],clubRoster(s.franchise!,id))
        if(benny&&ben>1){
          assert.deepEqual(simulateNext(s,[0,ben]).games,cpu.games)
          assert.deepEqual(simulateNext(s,[0,1],true,true).games,advance(s).games)
        }
      }
    }
  }
})

test('equal lineups split wins, stronger lineups win more often and upsets remain possible',()=>{
  const s=createSeason(0,1,120,'pro',16),game=nextGame(s)!
  const home=teams[game.home].logo,away=teams[game.away].logo
  const originals=[ROSTER[home],ROSTER[away]]
  // Synthetic rosters give every player the same six skills and stamina.
  const roster=(n:number)=>ROSTER.mice.slice(0,4).map(([name,num,,,,,,,,signature,skin,hair]):Bio=>
    [name,num,n,n,n,n,n,n,2,signature,skin,hair])
  const n=8192
  function winRate(gap:number){
    const strong=roster(8),weak=roster(8-gap/10)
    let wins=0,hostWins=0
    for(let i=1;i<=n;i++){
      s.seed=Math.imul(i,0x43638439)>>>0
      const host=i%2===0
      s.team=host?game.home:game.away
      ROSTER[home]=host?strong:weak
      ROSTER[away]=host?weak:strong
      const [a,b]=simulateFixture(s,game,{lineup:[0,1]})
      assert.notEqual(a,b)
      if(a>b)hostWins++
      if(host===(a>b))wins++
    }
    return {managed:wins/n,home:hostWins/n}
  }
  try{
    const equal=winRate(0),strong=winRate(10),heavy=winRate(40)
    assert.ok(equal.managed>.48&&equal.managed<.52)
    assert.ok(equal.home>.50&&equal.home<.55)
    assert.ok(strong.managed>.60&&strong.managed<.75)
    assert.ok(heavy.managed>strong.managed&&heavy.managed<.90)
  }finally{
    ROSTER[home]=originals[0]
    ROSTER[away]=originals[1]
  }
})
