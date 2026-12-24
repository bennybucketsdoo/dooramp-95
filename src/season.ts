import { teams } from './fixture.ts'
import { matchBio } from './game/roster.ts'
import { overall, ROSTER } from './preset.ts'
import type { MatchConfig, Pair } from './shared.ts'

export type Stage='regular'|'quarter'|'semi'|'final'
type PlayoffStage=Exclude<Stage,'regular'>
export const playoffSize=8
export interface Fixture {
  stage:Stage; round:number; home:number; away:number
  // Scores are always in home, away order. Rule 4.5 lets the trailing side win.
  score?:Pair<number>; winner?:number
}
export interface Season {
  team:number; seed:number; quarter:number; difficulty:MatchConfig['difficulty']
  // Each save keeps its original draw. Pre-Midville saves have no count.
  clubCount?:number
  games:Fixture[]; champion?:number
}
export interface Standing {
  team:number; wins:number; losses:number; pf:number; pa:number
}

// Keep the same global team IDs used by the game, including both Mice rosters.
const originalSize=15
export const seasonSize=(s:Season)=>s.clubCount??originalSize
export const clubs=(count=teams.length)=>Array.from({length:count},(_,i)=>i)
const involved=(f:Fixture,team:number)=>f.home===team || f.away===team
export const nextGame=(s:Season)=>s.games.find(f=>!f.score && involved(f,s.team))
export function winnerOf(f:Fixture){
  if(f.winner!==undefined)return f.winner
  if(!f.score || f.score[0]===f.score[1])return undefined
  return f.score[0]>f.score[1]?f.home:f.away
}

function schedule(team:number,count:number):Fixture[]{
  // Rotate the other clubs around a fixed slot. An empty slot gives each
  // club one bye per leg. Keep the managed team in the opening round.
  const wheel=clubs(count)
  if(wheel.length%2){
    if(wheel.at(-1)===team)wheel.unshift(wheel.pop()!)
    wheel.unshift(-1)
  }else wheel.unshift(wheel.pop()!) // Midville takes the former bye slot.
  const leg:Fixture[]=[], rounds=wheel.length-1
  for(let round=1;round<=rounds;round++){
    for(let i=0;i<wheel.length/2;i++){
      const a=wheel[i], b=wheel[rounds-i]
      if(a===-1 || b===-1)continue
      const swap=i===0?round%2===0:i%2===1
      leg.push({stage:'regular',round,home:swap?b:a,away:swap?a:b})
    }
    wheel.splice(1,0,wheel.pop()!)
  }
  return leg.concat(leg.map(f=>({...f,round:f.round+rounds,home:f.away,away:f.home})))
}

function validOptions({team,seed,quarter,difficulty,clubCount=originalSize}:Omit<Season,'games'>){
  return Number.isInteger(clubCount) && clubCount>=originalSize && clubCount<=teams.length &&
    Number.isInteger(team) && team>=0 && team<clubCount && Number.isSafeInteger(seed) &&
    Number.isInteger(quarter) && quarter>=5 && quarter<=600 &&
    ['rookie','pro','allstar'].includes(difficulty)
}

export function createSeason(team:number,seed:number,quarter:number,difficulty:Season['difficulty'],clubCount=teams.length):Season{
  if(!validOptions({team,seed,quarter,difficulty,clubCount}))throw new RangeError('Invalid season options')
  return {team,seed,quarter,difficulty,clubCount,games:schedule(team,clubCount)}
}

export function standings(s:Season):Standing[]{
  const table=new Map(clubs(seasonSize(s)).map(team=>[team,{team,wins:0,losses:0,pf:0,pa:0}]))
  for(const f of s.games){
    if(f.stage!=='regular'||!f.score)continue
    const home=table.get(f.home)!,away=table.get(f.away)!
    home.pf+=f.score[0];home.pa+=f.score[1]
    away.pf+=f.score[1];away.pa+=f.score[0]
    if(winnerOf(f)===f.home){home.wins++;away.losses++}
    else{away.wins++;home.losses++}
  }
  return [...table.values()].sort((a,b)=>b.wins-a.wins || a.losses-b.losses ||
    (b.pf-b.pa)-(a.pf-a.pa) || b.pf-a.pf || a.team-b.team)
}

const stages:PlayoffStage[]=['quarter','semi','final']
function seriesWinner(s:Season,stage:PlayoffStage,pair:Pair<number>){
  const needed=stage==='final'?3:2
  return pair.find(team=>s.games.filter(f=>f.stage===stage && winnerOf(f)===team).length===needed)
}

/** Always preserve the two halves of the draw. The higher remaining seed
 * in each pairing hosts the opener, even after a lower seed advances. */
export function seriesPairings(s:Season,stage:PlayoffStage):Pair<number>[]{
  if(s.games.some(f=>f.stage==='regular' && !f.score))return []
  const seeds=standings(s).slice(0,playoffSize).map(row=>row.team)
  let draw:Pair<number>[]=[[seeds[0],seeds[7]],[seeds[3],seeds[4]],[seeds[1],seeds[6]],[seeds[2],seeds[5]]]
  for(const from of stages){
    if(stage===from)return draw
    const next:Pair<number>[]=[]
    for(let i=0;i<draw.length;i+=2){
      const a=seriesWinner(s,from,draw[i]),b=seriesWinner(s,from,draw[i+1])
      if(a===undefined || b===undefined)return []
      next.push(seeds.indexOf(a)<seeds.indexOf(b)?[a,b]:[b,a])
    }
    draw=next
  }
  return []
}

// Schedule one round at a time to avoid phantom games after a series win.
function postseason(s:Season){
  for(const stage of stages){
    for(const pair of seriesPairings(s,stage)){
      const winner=seriesWinner(s,stage,pair)
      if(winner!==undefined){
        if(stage==='final')s.champion=winner
        continue
      }
      const [high,low]=pair
      const round=1+s.games.filter(f=>f.stage===stage && involved(f,high)).length
      const higherHosts=stage==='final'?round<=2||round===5:round!==2
      s.games.push({stage,round,home:higherHosts?high:low,away:higherHosts?low:high})
    }
    if(s.games.some(f=>!f.score))return
  }
}

export function fixtureSeed(s:Season,f:Fixture){
  return (s.seed+Math.imul(s.games.indexOf(f)+1,2654435761))>>>0
}

function strength(team:number,seed:number,lineup?:Pair<number>){
  const ratings=ROSTER[teams[team].logo].map(bio=>overall(matchBio(bio,seed)))
  if(!lineup)ratings.sort((a,b)=>b-a)
  const [first,second]=lineup??[0,1]
  const starts=ratings[first]+ratings[second]
  const bench=ratings.reduce((sum,value)=>sum+value,0)-starts
  return .4*starts+.2*bench/(ratings.length-2)
}

// A quick sim approximates scoring opportunities rather than running
// hundreds of thousands of physics ticks on the menu thread. Each game
// has its own stream, so playing one game never rerolls the other results.
function simulate(s:Season,f:Fixture,lineup?:Pair<number>):Pair<number>{
  let seed=s.seed ^ Math.imul(1+s.games.indexOf(f),0x9e3779b1)
  const draw=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const chances=Math.round(s.quarter*(.82+.2*draw()))
  // Scale with the spread in scoring chances so long quarters don't turn
  // even a small difference between rosters into a near-certain win.
  const matchSeed=fixtureSeed(s,f)
  const home=strength(f.home,matchSeed,f.home===s.team?lineup:undefined)
  const away=strength(f.away,matchSeed,f.away===s.team?lineup:undefined)
  const edge=(.06+(home-away)*.018)/Math.sqrt(chances)
  const score:Pair<number>=[0,0]
  for(let i=0;i<chances;i++){
    for(const side of [0,1] as const){
      if(draw()>.53+(side===0?edge:-edge))continue
      const shot=draw()
      score[side]+=shot<.04?3:shot<.32?2:1
    }
  }
  if(score[0]===score[1])score[draw()<.5+edge?0:1]++
  return score
}

export function simulateNext(s:Season,lineup:Pair<number>):Season{
  const game=nextGame(s)
  return game?advance(s,simulate(s,game,lineup)):s
}

function validResult(f:Fixture){
  const {score,winner}=f
  if(!Array.isArray(score) || score.length!==2 || winner===undefined || !involved(f,winner))return false
  for(const n of score)if(!Number.isInteger(n)||n<0||n>=100000)return false
  const side=winner===f.home?0:1
  return score[side]>score[1-side] || score[side]>=3
}

/** Finish one scheduled game, simming its round, any byes and CPU-only series. */
export function advance(s:Season,score?:Pair<number>,winner?:number):Season{
  if(s.champion!==undefined)return s
  const out=structuredClone(s)
  const managed=nextGame(out)
  if(!managed || (winner!==undefined && !score))throw new RangeError('No result for this game')
  let current=managed
  for(;;){
    for(const f of out.games){
      if(f.score || f.round!==current.round || f.stage!==current.stage)continue
      f.score=f===managed&&score?[...score]:simulate(out,f)
      f.winner=f===managed&&winner!==undefined?winner:winnerOf(f)
      if(!validResult(f))throw new RangeError('Invalid season result')
    }
    if(out.games.every(f=>f.score))postseason(out)
    const pending=out.games.find(f=>!f.score)
    if(!pending || nextGame(out)?.round===pending.round)return out
    current=pending
  }
}

/** Check the entire schedule, including legally seeded playoff matchups,
 * before accepting a saved season. Never regenerate already played scores. */
export function validSeason(value:unknown):value is Season{
  if(!value || typeof value!=='object')return false
  const s=value as Season
  if(!validOptions(s) || !Array.isArray(s.games))return false
  const check=createSeason(s.team,s.seed,s.quarter,s.difficulty,seasonSize(s))
  let pending:Fixture|undefined
  for(let i=0;i<s.games.length;i++){
    const f=s.games[i], expected=check.games[i]
    if(!expected || !f || f.stage!==expected.stage || f.round!==expected.round ||
      f.home!==expected.home || f.away!==expected.away)return false
    if(f.score===undefined){
      if(f.winner!==undefined)return false
      pending??=f
    }else{
      if(pending || !validResult(f))return false
      check.games[i]=f
      if(i===check.games.length-1)postseason(check)
    }
  }
  if(s.games.length!==check.games.length || s.champion!==check.champion)return false
  if(!pending)return s.champion!==undefined
  const {round,stage}=pending
  return nextGame(s)?.round===round && !s.games.some(f=>f.score && f.round===round && f.stage===stage)
}
