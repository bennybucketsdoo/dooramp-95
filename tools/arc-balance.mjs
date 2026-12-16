// Run with Node from the project root. Each club plays once at home and once away.
import {createGame, defaultSetup} from '../src/game/flow.ts'
import {stepGame} from '../src/game/step.ts'
import {teams} from '../src/fixture.ts'
import {reconcile} from '../src/rules/index.ts'
import assert from 'node:assert/strict'
const stats={games:0,header3:0,headerMakes:0,hand:0,handMakes:0,handsContested:0,points:0}
const offset=3
for(const home of teams.keys()){
  const away=(home+offset)%teams.length
  const g=createGame({home,away,humans:0,seed:1500+home*11+offset,config:{...defaultSetup.config,quarter:120}})
  const r=g.ref, contested=new Set()
  for(;r.phase!=='final' && g.tick<210000;){
    const prior=r.shot, count=r.events.length
    stepGame(g)
    const s=r.shot
    if(s?.tick===g.tick && !s.free){
      if(s.action==='header' && s.value===3)stats.header3++
      if(s.action==='shot')stats.hand++
    }
    if(prior?.action==='shot' && !prior.free && g.contacts.some(c=>c.kind==='touch' && c.action==='block'))contested.add(prior.tick)
    for(let i=count;i<r.events.length;i++){
      const e=r.events[i]
      if(e.kind!=='score')continue
      stats.points+=e.value
      const shot=r.review?.shot
      if(shot?.free)continue
      if(shot?.action==='header' && e.value===3)stats.headerMakes++
      if(shot?.action==='shot')stats.handMakes++
    }
  }
  assert.equal(r.phase,'final')
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  stats.handsContested+=contested.size
  stats.games++
}
console.log(stats)
