// node tools/matchups.mjs [rounds=10] [workers=4]
// Each round runs every ordered pairing, including the mirror matches.
// Rotate courts independently of rosters so venues also see visiting clubs.
import assert from 'node:assert/strict'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { teams } from '../src/fixture.ts'
import { courtIds } from '../src/courts.ts'
import { simulate } from './cpu-sim.mjs'

const n=teams.length
if(isMainThread){
  const rounds=Number(process.argv[2]??10)
  const workers=Number(process.argv[3]??Math.min(4,availableParallelism()))
  assert.ok(Number.isInteger(rounds)&&rounds>0)
  assert.ok(Number.isInteger(workers)&&workers>0&&workers<=availableParallelism())
  const jobs=n*n*rounds
  const total={games:0,finished:0,ticks:0,league:0,classic:0,overtimes:0,
    longGame:0,blocks:0,wallBounces:0,byCourt:{},shots:{},errors:[]}
  const count=(map,key,amount)=>map[key]=(map[key]??0)+amount
  await Promise.all(Array.from({length:workers},(_,id)=>new Promise((resolve,reject)=>{
    const runner=new Worker(new URL(import.meta.url),{workerData:{id,workers,jobs}})
    runner.on('message',({config,result:r})=>{
      total.games++
      if(r.phase==='final')total.finished++
      total[r.mode]++
      if(r.period>4)total.overtimes++
      total.longGame=Math.max(total.longGame,r.ticks)
      total.ticks+=r.ticks
      total.blocks+=r.blocks[0]+r.blocks[1]
      total.wallBounces+=r.counts.wall??0
      count(total.byCourt,config.court,1)
      for(const [k,v] of Object.entries(r.shots))count(total.shots,k,v)
      if(r.errors.length)total.errors.push({config,errors:r.errors})
      if(total.games%(n*n)===0)console.error(total.games+'/'+jobs+' games, '+total.errors.length+' flagged')
    })
    runner.once('error',reject)
    runner.once('exit',code=>code?reject(Error('Worker exit '+code)):resolve())
  })))
  console.log(JSON.stringify(total))
  if(total.finished!==jobs||total.errors.length)process.exitCode=1
}else{
  const {id,workers,jobs}=workerData
  for(let i=id;i<jobs;i+=workers){
    const home=i%n,away=Math.floor(i/n)%n,round=Math.floor(i/(n*n))
    const config={home,away,court:courtIds[(home+away+round*2)%courtIds.length],
      difficulty:['rookie','pro','allstar'][(home+2*away+round)%3],
      seed:60000+i,benny:i%4===0,mode:round%2?'classic':'league',quarter:8,overtime:6}
    parentPort.postMessage({config,result:simulate(config)})
  }
}
