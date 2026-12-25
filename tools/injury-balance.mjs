// Run with node tools/injury-balance.mjs [number of Year 1 leagues].
// Uses the shipped quick sim, including automatic CPU trades and recovery.
import assert from 'node:assert/strict'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { clubRoster, draftUntilTurn, franchiseClubs } from '../src/franchise.ts'
import { createFranchise, nextGame, simulateNext } from '../src/season.ts'

const clubs=franchiseClubs()
function sample(first,step,leagues){
  const totals={}
  const add=(key,n=1)=>{totals[key]=(totals[key]??0)+n}
  for(let index=first;index<leagues;index+=step){
    // Spread out neighboring seeds before passing them to the game RNG.
    const seed=(Math.imul(index+1,0x6d2b79f5)^0x51f36a27)>>>0
    let s=createFranchise(clubs[index%clubs.length],seed,120,'pro')
    const f=s.franchise
    draftUntilTurn(f,-1,seed)
    const players=new Map()
    const key=(team,name)=>clubRoster(f,team)[0][0]===name?team+'/'+name:name
    for(const team of clubs){
      const roster=clubRoster(f,team)
      assert.equal(roster.length,4)
      for(const [i,[name]] of roster.entries()){
        const id=key(team,name)
        assert.ok(!players.has(id))
        players.set(id,{role:i<2?'starter':'bench',regular:new Set(),full:new Set()})
      }
    }
    while(nextGame(s))s=simulateNext(s,[0,1])
    assert.ok(s.champion!=null)
    add('leagues')
    add('games',s.games.length)
    assert.equal(s.games.filter(g=>g.stage==='regular'&&g.score).length,176)
    for(const injury of s.injuries??[]){
      const {name,team,games,kind,stage}=injury
      const player=players.get(key(team,name))
      assert.ok(player)
      const severity=typeof games==='string'?games:games===0?'minor':'moderate'
      for(const span of stage==='regular'?['regular','full']:['full']){
        add(span+'/incidents/'+severity)
        player[span].add('any').add(severity).add(kind)
        if(severity==='moderate')player[span].add('miss '+games)
      }
    }
    // Count each player at most once per category, even if traded or hurt twice.
    for(const player of players.values())for(const span of ['regular','full']){
      for(const group of ['all',player.role]){
        const prefix=span+'/'+group+'/'
        add(prefix+'players')
        for(const label of player[span])add(prefix+label)
      }
    }
  }
  return totals
}

if(!isMainThread){
  parentPort.postMessage(sample(...workerData))
}else{
  const leagues=Number(process.argv[2]??1000)
  assert.ok(Number.isSafeInteger(leagues)&&leagues>0)
  const jobs=Math.min(leagues,8,Math.max(1,availableParallelism()-2))
  const totals={}
  await Promise.all(Array.from({length:jobs},(_,id)=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:[id,jobs,leagues]})
    worker.once('error',reject)
    worker.once('message',part=>{
      for(const [k,v] of Object.entries(part))totals[k]=(totals[k]??0)+v
      resolve()
    })
  })))
  assert.equal(totals.leagues,leagues)
  assert.equal(totals['regular/all/players'],64*leagues)
  console.log(JSON.stringify(Object.fromEntries(Object.entries(totals).sort()),null,2))
}
