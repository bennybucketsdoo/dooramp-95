import { teams } from './fixture.ts'
import { annualDraft, clubRoster, draftUntilTurn, franchiseClubs, openingDraft, validFranchise } from './franchise.ts'
import type { Franchise } from './franchise.ts'
import { random } from './game/model.ts'
import { matchBio, startingPair } from './game/roster.ts'
import { ROSTER } from './preset.ts'
import type { MatchConfig, Pair } from './shared.ts'

export type Stage='regular'|'quarter'|'semi'|'final'
type PlayoffStage=Exclude<Stage,'regular'>
export const playoffSize=8
export const qualifiersPerConference=playoffSize/2
const stagesByName={regular:'Round',quarter:'Quarterfinal',semi:'Semifinal',final:'Finals'}
const conferenceStages={...stagesByName,quarter:'Conf semis',semi:'Conf finals'}
export const stageNames=(s:Season)=>s.franchise?.conferences?conferenceStages:stagesByName
export interface Fixture {
  stage:Stage; round:number; home:number; away:number
  // Scores are always in home, away order. Rule 4.5 lets the trailing side win.
  score?:Pair<number>; winner?:number
}
export interface Season {
  team:number; seed:number; quarter:number; difficulty:MatchConfig['difficulty']
  // Each save keeps its original draw. Pre-Midville saves have no count.
  clubCount?:number
  franchise?:Franchise
  games:Fixture[]; champion?:number
}
export interface Standing {
  team:number; wins:number; losses:number; pf:number; pa:number
}

// Saved IDs refer to the full game roster. New leagues skip the 2025 Mice,
// while older slots with consecutive IDs keep their original schedule.
const originalSize=15
export const seasonSize=(s:Season)=>s.clubCount??originalSize
export const clubs=(count=teams.length)=>Array.from({length:count},(_,i)=>i)
export const seasonClubs=(s:Season)=>s.franchise?.conferences?franchiseClubs():clubs(seasonSize(s))
export const conferenceIndex=(s:Season,team:number)=>s.franchise?.conferences?.findIndex(ids=>ids.includes(team))??-1
export function conferenceStandings(s:Season,team:number,rows=standings(s)){
  const group=s.franchise?.conferences?.[conferenceIndex(s,team)]
  return group?rows.filter(r=>group.includes(r.team)):rows
}
const involved=(f:Fixture,team:number)=>f.home===team || f.away===team
export const nextGame=(s:Season)=>s.franchise&&s.franchise.phase!=='season'?undefined:s.games.find(f=>!f.score && involved(f,s.team))
export function winnerOf(f:Fixture){
  if(f.winner!==undefined)return f.winner
  if(!f.score || f.score[0]===f.score[1])return undefined
  return f.score[0]>f.score[1]?f.home:f.away
}

function schedule(team:number,wheel:number[]):Fixture[]{
  // Rotate the other clubs around a fixed slot. An empty slot gives each
  // club one bye per leg. Keep the managed team in the opening round.
  if(wheel.length%2){
    if(wheel.at(-1)===team)wheel.unshift(wheel.pop()!)
    wheel.unshift(-1)
  }else wheel.unshift(wheel.pop()!)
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

function validOptions({team,seed,quarter,difficulty,clubCount=originalSize,franchise}:Omit<Season,'games'>){
  const ids=franchise?.conferences?franchiseClubs():undefined
  return Number.isInteger(clubCount) && clubCount>=originalSize && clubCount<=teams.length &&
    (ids?clubCount===ids.length&&ids.includes(team):Number.isInteger(team)&&team>=0&&team<clubCount) &&
    Number.isSafeInteger(seed) &&
    Number.isInteger(quarter) && quarter>=5 && quarter<=600 &&
    ['rookie','pro','allstar'].includes(difficulty)
}

export function createSeason(team:number,seed:number,quarter:number,difficulty:Season['difficulty'],clubCount=teams.length,franchise?:Franchise):Season{
  const s:Season={team,seed,quarter,difficulty,clubCount,games:[]}
  if(franchise)s.franchise=franchise
  if(!validOptions(s))throw new RangeError('Invalid season options')
  s.games=schedule(team,seasonClubs(s))
  return s
}

export function createFranchise(team:number,seed:number,quarter:number,difficulty:Season['difficulty']):Season{
  const draft=openingDraft(seed)
  const s=createSeason(team,seed,quarter,difficulty,draft.order.length,draft)
  draftUntilTurn(draft,team,seed)
  return s
}

export function nextYear(s:Season):Season{
  if(!s.franchise||s.champion==null)throw Error('The championship is still open')
  const table=standings(s),rank=table.findIndex(row=>row.team===s.team)
  const {wins,losses}=table[rank]
  const qualified=s.games.some(f=>f.stage==='quarter'&&involved(f,s.team))
  const record={year:s.franchise.year,champion:s.champion,rank:rank+1,wins,losses,qualified}
  const seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
  const draft=annualDraft(s.franchise,record,table.reverse().map(r=>r.team),seed)
  const next=createSeason(s.team,seed,s.quarter,s.difficulty,draft.order.length,draft)
  draftUntilTurn(draft,s.team,seed)
  return next
}

export function standings(s:Season):Standing[]{
  const table=new Map(seasonClubs(s).map(team=>[team,{team,wins:0,losses:0,pf:0,pa:0}]))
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
  const seeds=standings(s).map(row=>row.team)
  const groups=s.franchise?.conferences
  let draw:Pair<number>[]=groups?groups.flatMap((ids):Pair<number>[]=>{
    const [one,two,three,four]=seeds.filter(team=>ids.includes(team))
    return [[one,four],[two,three]]
  }):[[seeds[0],seeds[7]],[seeds[3],seeds[4]],[seeds[1],seeds[6]],[seeds[2],seeds[5]]]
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

interface SimOptions {
  lineup?:Pair<number>
  benny?:boolean
  benchBen?:boolean
}

function rotation(s:Season,team:number,seed:number,options:SimOptions){
  const roster=s.franchise?clubRoster(s.franchise,team):ROSTER[teams[team].logo]
  const managed=team===s.team
  const starters=startingPair(teams[team],managed?options.lineup:undefined,
    !!options.benny&&!(managed&&options.benchBen),roster)
  const players=roster.map(bio=>matchBio(bio,seed))
  // Each starter has half the minutes. A tired starter gives the reserves
  // a larger share. Stamina never changes the player's OVR.
  const minutes=starters.map(i=>players.length===2 ? .5 : .5-.05*(4-players[i][8]))
  const reserve=players.length>2?(1-minutes[0]-minutes[1])/(players.length-2):0
  let attack=0,defense=0
  for(const [i,[,,speed,jump,shooting,popUps,stop,control]] of players.entries()){
    // Split the 8.5 OVR weights evenly between creating and stopping shots.
    const weight=(minutes[starters.indexOf(i)]??reserve)*10/4.25
    attack+=weight*(2*shooting+popUps+1.25*control)
    defense+=weight*(2*stop+jump+speed+.25*control)
  }
  return {attack,defense}
}

// A quick sim approximates scoring opportunities rather than running
// hundreds of thousands of physics ticks on the menu thread. Each game
// has its own stream, so playing one game never rerolls the other results.
export function simulateFixture(s:Season,f:Fixture,options:SimOptions={}):Pair<number>{
  const matchSeed=fixtureSeed(s,f)
  const stream={rng:matchSeed}
  const chances=Math.round(s.quarter*(.82+.2*random(stream)))
  const home=rotation(s,f.home,matchSeed,options),away=rotation(s,f.away,matchSeed,options)
  // Cap large mismatches and scale by the spread in scoring opportunities
  // so underdogs still have a chance even with long quarters.
  const rate=(gap:number,venue:number)=>.53+(.43*Math.tanh(gap/19)+venue)/Math.sqrt(chances)
  const rates=[rate(home.attack-away.defense,.023),rate(away.attack-home.defense,-.023)]
  const score:Pair<number>=[0,0]
  for(let i=0;i<chances;i++){
    for(const side of [0,1] as const){
      // The same chances and point values play out after a lineup change.
      const attempt=random(stream),shot=random(stream)
      if(attempt>rates[side])continue
      score[side]+=shot<.04?3:shot<.32?2:1
    }
  }
  if(score[0]===score[1])score[random(stream)<rates[0]/(rates[0]+rates[1])?0:1]++
  return score
}

export function simulateNext(s:Season,lineup:Pair<number>,benny=false,benchBen=false):Season{
  return nextGame(s)?advance(s,undefined,undefined,{lineup,benny,benchBen}):s
}

function validResult(f:Fixture){
  const {score,winner}=f
  if(!Array.isArray(score) || score.length!==2 || winner===undefined || !involved(f,winner))return false
  for(const n of score)if(!Number.isInteger(n)||n<0||n>=100000)return false
  const side=winner===f.home?0:1
  return score[side]>score[1-side] || score[side]>=3
}

/** Finish one scheduled game, simming its round, any byes and CPU-only series. */
export function advance(s:Season,score?:Pair<number>,winner?:number,options:SimOptions={}):Season{
  if(s.franchise&&s.franchise.phase!=='season')throw new RangeError('Finish the draft first')
  if(s.champion!==undefined)return s
  const out=structuredClone(s)
  const managed=nextGame(out)
  if(!managed || (winner!==undefined && !score))throw new RangeError('No result for this game')
  let current=managed
  for(;;){
    for(const f of out.games){
      if(f.score || f.round!==current.round || f.stage!==current.stage)continue
      f.score=f===managed&&score?[...score]:simulateFixture(out,f,options)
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
  if(s.franchise!==undefined&&!validFranchise(s.franchise,s.team,seasonSize(s)))return false
  const check=createSeason(s.team,s.seed,s.quarter,s.difficulty,seasonSize(s),s.franchise)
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
  if(s.franchise&&s.franchise.phase!=='season')return !s.games.some(f=>f.score)
  if(!pending)return s.champion!==undefined
  const {round,stage}=pending
  return nextGame(s)?.round===round && !s.games.some(f=>f.score && f.round===round && f.stage===stage)
}
