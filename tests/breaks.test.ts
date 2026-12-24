import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { periodScores, teamLeader } from '../src/game/broadcastStats.ts'
import { defaultConfig } from '../src/fixture.ts'
import { log } from '../src/rules/state.ts'

test('the line score leaves a 0:00 correction in the reviewed quarter',()=>{
  const g=createGame(),r=g.ref
  const score=()=>log(r,{kind:'score',player:0,team:0,value:3,text:'3 POINTS'})
  score()
  log(r,{kind:'period',text:'END OF QUARTER'})
  assert.deepEqual(periodScores(g)[0],[3,0,0,0])
  log(r,{kind:'review',team:0,player:0,value:-3,stat:'void',text:'OVERTURNED'})
  assert.deepEqual(periodScores(g)[0],[0,0,0,0])
  r.period=2
  log(r,{kind:'restart',text:'INBOUND'})
  score()
  log(r,{kind:'restart',text:'INBOUND'})
  score()
  assert.deepEqual(periodScores(g),[[0,6,0,0],[0,0,0,0]])
  assert.equal(teamLeader(g,0).line.points,6)
})

test('a CPU double overtime preserves regulation and combines both extra periods',()=>{
  // Regulation ends 5–5, OT1 ends 6–6 and OT2 finishes 8–6.
  const g=createGame({humans:0,seed:2075,config:{...defaultConfig,quarter:5,overtime:5}})
  const r=g.ref,breaks:number[]=[]
  let regulation:number[][]=[]
  for(let i=0;i<16000&&r.winner==null;i++){
    stepGame(g)
    if(r.phase!=='final'&&(r.phase!=='period'||g.stopped!==0))continue
    const rows=periodScores(g)
    assert.deepEqual(rows.map(row=>row.reduce((a,b)=>a+b)),r.score)
    if(r.period===4)regulation=rows
    if(r.period>4){
      assert.deepEqual(rows.map(row=>row.slice(0,4)),regulation)
      assert.ok(rows.every(row=>row.length===5))
    }
    if(r.phase==='period')breaks.push(r.period)
  }
  assert.deepEqual(breaks,[1,2,3,4,5])
  assert.equal(r.phase,'final')
  assert.equal(r.period,6)
})

test('a substitute can win the award and voiding an instant win returns it to the scoring leader',()=>{
  const g=createGame({home:14,away:14,config:{...defaultConfig,mode:'classic'}}),r=g.ref
  const sub=g.players.filter(p=>p.team===1).at(-1)!
  assert.equal(sub.active,false)
  for(const player of [2,3]){
    log(r,{kind:'score',team:1,player,value:3,text:'3 POINTS'})
    log(r,{kind:'score',team:1,player,value:2,text:'2 POINTS'})
  }
  log(r,{kind:'stat',player:3,stat:'blocks',value:2,text:'BLOCKS'})
  assert.equal(teamLeader(g,1).player.id,3)
  assert.equal(teamLeader(g,1).extra,'2 BLK')
  log(r,{kind:'score',player:sub.id,team:1,value:3,text:'INSTANT WIN'})
  log(r,{kind:'stat',player:sub.id,stat:'specials',value:1,text:'SPECIALS'})
  assert.equal(teamLeader(g,1).player,sub)
  log(r,{kind:'review',player:sub.id,team:1,stat:'void',value:-3,text:'OVERTURNED'})
  log(r,{kind:'stat',player:sub.id,stat:'specials',value:-1,text:'SPECIALS'})
  assert.equal(teamLeader(g,1).player.id,3)
  assert.equal(teamLeader(g,0).line.points,0)
})

test('a scoreless team features an active player without claiming a lead or changing the match',()=>{
  const g=createGame(),r=g.ref
  log(r,{kind:'stat',player:0,stat:'attempt',value:2,text:'ATTEMPT'})
  const saved=structuredClone(g)
  const leader=teamLeader(g,0)
  assert.ok(leader.player.active)
  assert.equal(leader.contributed,false)
  assert.equal(leader.extra,'0/1 SHOTS')
  assert.deepEqual(periodScores(g),[[0,0,0,0],[0,0,0,0]])
  assert.deepEqual(g,saved)
})
