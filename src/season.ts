import { teams } from './fixture.ts'
import { teamCourt, type Court } from './courts.ts'
import { annualDraft, draftUntilTurn, franchiseClubs, openingDraft, validFranchise } from './franchise.ts'
import type { Franchise } from './franchise.ts'
import { random } from './game/model.ts'
import { matchBio, startingPair } from './game/roster.ts'
import { gameDay } from './gameDay.ts'
import { finishHealth, forfeitTeam, healthReport, limitSkills, validHealth, type Injury } from './health.ts'
import { rollInjury, type MatchInjury } from './injury.ts'
import { FREDDIE, MYSTERY_PLAYER } from './preset.ts'
import type { MatchConfig, Pair } from './shared.ts'
import { validTradeOffer, weeklyTrades } from './trades.ts'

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
  score?:Pair<number>; winner?:number; forfeit?:number
}
export type SeasonSettings=Pick<MatchConfig,'difficulty'|'quarter'|'overtime'>
export interface Season {
  team:number; seed:number; quarter:number; difficulty:MatchConfig['difficulty']
  // Older saves used the global overtime setting when starting a match.
  overtime?:number
  // Each save keeps its original draw. Pre-Midville saves have no count.
  clubCount?:number
  // Unmarked saves use two legs. 'conference' adds seven rematches to the single round robin.
  format?:'conference'|'single'
  franchise?:Franchise
  injuries?:Injury[]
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
export const franchiseGames=franchiseClubs().length-1
export const fixtureCourt=(f:Fixture):Court=>f.stage==='final'?'winterdome':teamCourt(teams[f.home])
export const regularGames=(s:Season)=>s.games.filter(f=>f.stage==='regular'&&involved(f,s.team)).length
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

/** The first 15 weeks cover the whole league once. The final seven
 * reverse the venues of the first seven conference games. */
function conferenceSchedule(groups:NonNullable<Franchise['conferences']>,year:number,rematches:boolean):Fixture[]{
  const [a,b]=groups.map(ids=>ids.slice().sort((x,y)=>x-y)).sort((x,y)=>x.at(-1)!-y.at(-1)!)
  const size=a.length
  const games=[a,b].flatMap(ids=>schedule(ids[0],ids.slice())).filter(f=>rematches || f.round<size)
  for(const game of games)game.round=game.round<size?game.round*2-1:game.round+size

  // Rotate the visitors one slot each week. Each conference hosts four
  // games per crossover week and each club hosts four of its eight.
  for(let offset=0;offset<size;offset++){
    const round=Math.min((offset+1)*2,2*size-1)
    for(let i=0;i<size;i++){
      const x=a[i],y=b[(i+offset)%size]
      const host=(i+2*offset)%4>=2
      games.push({stage:'regular',round,home:host?x:y,away:host?y:x})
    }
  }
  // Switch the host of each once-a-year matchup in successive seasons.
  if(year%2===0)for(const game of games)[game.home,game.away]=[game.away,game.home]
  return games.sort((x,y)=>x.round-y.round)
}

function validOptions({team,seed,quarter,overtime,difficulty,clubCount=originalSize,franchise,format}:Omit<Season,'games'>){
  const ids=franchise?.conferences?franchiseClubs():undefined
  return Number.isInteger(clubCount) && clubCount>=originalSize && clubCount<=teams.length &&
    (format===undefined||(format==='single'||format==='conference')&&!!ids) &&
    (ids?clubCount===ids.length&&ids.includes(team):Number.isInteger(team)&&team>=0&&team<clubCount) &&
    Number.isSafeInteger(seed) &&
    Number.isInteger(quarter) && quarter>=5 && quarter<=600 &&
    (overtime===undefined || Number.isInteger(overtime) && overtime>=5 && overtime<=600) &&
    ['rookie','pro','allstar'].includes(difficulty)
}

export function createSeason(team:number,seed:number,quarter:number,difficulty:Season['difficulty'],clubCount=teams.length,franchise?:Franchise,format:'single'|'conference'|'double'=franchise?.conferences?'single':'double'):Season{
  const s:Season={team,seed,quarter,difficulty,clubCount,games:[]}
  if(franchise)s.franchise=franchise
  if(format!=='double')s.format=format
  if(!validOptions(s))throw new RangeError('Invalid season options')
  s.games=s.format?conferenceSchedule(franchise!.conferences!,franchise!.year,s.format==='conference'):schedule(team,seasonClubs(s))
  return s
}

// Old conference draws share the same first 15 weeks. Shorten only
// unfinished first legs. Never delete played fixtures or reseed a bracket.
export function upgradeSchedule(s:Season){
  if(s.format!=='conference' || !s.games.some(f=>f.round<=franchiseGames && f.stage==='regular' && !f.score))return
  s.games=s.games.filter(f=>f.round<=franchiseGames)
  s.format='single'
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
  const draft=annualDraft(s.franchise,record,table.reverse().map(r=>r.team),seed,
    s.injuries?.filter(i=>i.games==='career'))
  const next=createSeason(s.team,seed,s.quarter,s.difficulty,draft.order.length,draft)
  if(s.overtime!=null)next.overtime=s.overtime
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
  playedInjuries?:MatchInjury[]
  playedForfeit?:number
}

function rotation(s:Season,team:number,seed:number,options:SimOptions){
  const managed=team===s.team
  const {roster,lineup}=gameDay(s,team,managed?options.lineup:undefined)
  const starters=startingPair(teams[team],lineup,
    !!options.benny&&!(managed&&options.benchBen),roster)
  const players=roster.map(bio=>matchBio(bio,seed))
  const limited=healthReport(s,team).filter(i=>!i.games).map(i=>i.name)
  const masked=players.find(b=>b[0]===MYSTERY_PLAYER)
  if(masked&&limited.includes(MYSTERY_PLAYER))limitSkills(masked)
  // Each starter has half the minutes. A tired starter gives the reserves
  // a larger share. Stamina never changes the player's OVR.
  const minutes=starters.map(i=>players.length===2 ? .5 : .5-.05*(4-players[i][8]))
  const reserve=players.length>2?(1-minutes[0]-minutes[1])/(players.length-2):0
  // Simulate hard contacts with a separate club stream. A player's share
  // of the minutes and fatigue both affect their exposure to injury.
  const stream={rng:seed^Math.imul(team+1,0x85ebca6b)}
  let risk=s.franchise?random(stream):Infinity
  let incident:{event:MatchInjury;at:number;forfeit:boolean;attack:number;defense:number}|undefined
  let attack=0,defense=0
  const skills=players.map(([,,speed,jump,shooting,popUps,stop,control])=>({
    attack:2*shooting+popUps+1.25*control,defense:2*stop+jump+speed+.25*control,
  }))
  for(const [i,player] of players.entries()){
    const name=player[0],stamina=player[8]
    // Split the 8.5 OVR weights evenly between creating and stopping shots.
    const share=minutes[starters.indexOf(i)]??reserve
    const weight=share*10/4.25
    attack+=weight*skills[i].attack
    defense+=weight*skills[i].defense
    if(s.franchise&&name!==FREDDIE&&!incident&&!limited.includes(name)){
      risk-=.03*share*(1+(2-stamina)*.16)*Math.sqrt(s.quarter/120)
      if(risk<0){
        const event=rollInjury(stream,name,team)
        // The replacement plays the injured player's remaining minutes.
        // A minor knock reduces only mobility for those same minutes.
        const sub=players.map((_,j)=>j).filter(j=>j!==i&&(!starters.includes(i)||!starters.includes(j)))
          .sort((a,b)=>(skills[b].attack+skills[b].defense)-(skills[a].attack+skills[a].defense))[0]
        const after=event.games?skills[sub]??skills[i]:{attack:skills[i].attack,
          defense:skills[i].defense-Number(player[2]>0)-Number(player[3]>0)}
        incident={event,at:random(stream),forfeit:!!event.games&&players.length===2,
          attack:weight*(after.attack-skills[i].attack),defense:weight*(after.defense-skills[i].defense)}
      }
    }
  }
  return {attack,defense,incident}
}

const awarded=(f:Fixture,loser:number):Pair<number>=>loser===f.home?[0,1]:[1,0]

// A quick sim approximates scoring opportunities rather than running
// hundreds of thousands of physics ticks on the menu thread. Each game
// has its own stream, so playing one game never rerolls the other results.
type Outcome={score:Pair<number>;events:MatchInjury[];forfeit?:number;winner?:number}
function simulation(s:Season,f:Fixture,options:SimOptions):Outcome{
  const events:MatchInjury[]=[]
  const matchSeed=fixtureSeed(s,f)
  const stream={rng:matchSeed}
  const chances=Math.round(s.quarter*(.82+.2*random(stream)))
  const home=rotation(s,f.home,matchSeed,options),away=rotation(s,f.away,matchSeed,options)
  // Cap large mismatches and scale by the spread in scoring opportunities
  // so underdogs still have a chance even with long quarters.
  const rate=(gap:number,venue:number)=>.53+(.43*Math.tanh(gap/19)+venue)/Math.sqrt(chances)
  // Both finalists play at a neutral site regardless of the order on the scoreboard.
  const homeEdge=f.stage==='final'?0:.023
  const rates=()=>[rate(home.attack-away.defense,homeEdge),rate(away.attack-home.defense,-homeEdge)]
  let current=rates()
  const score:Pair<number>=[0,0]
  function opportunity(){
    for(const side of [0,1] as const){
      // The same chances and point values play out after a lineup change.
      const attempt=random(stream),shot=random(stream)
      if(attempt>current[side])continue
      score[side]+=shot<.04?3:shot<.32?2:1
    }
  }
  const incidents=[home,away].filter(club=>club.incident).sort((a,b)=>a.incident!.at-b.incident!.at)
  for(let i=0;i<chances;i++){
    while(incidents.length&&incidents[0].incident!.at<(i+1)/chances){
      const club=incidents.shift()!,hit=club.incident!
      events.push(hit.event)
      if(hit.forfeit)return {score:awarded(f,hit.event.team),events,forfeit:hit.event.team}
      club.attack+=hit.attack
      club.defense+=hit.defense
      current=rates()
    }
    opportunity()
  }
  // Use regulation pace for each extra period. Older saves without a
  // per-slot overtime setting retain their original one-point tiebreak.
  if(s.overtime!=null && score[0]===score[1]){
    const extra=Math.max(1,Math.round(chances*s.overtime/(4*s.quarter)))
    do{
      for(let i=0;i<extra;i++)opportunity()
    }while(score[0]===score[1])
  }else if(score[0]===score[1])score[random(stream)<current[0]/(current[0]+current[1])?0:1]++
  return {score,events}
}

function outcome(s:Season,f:Fixture,options:SimOptions,score?:Pair<number>,winner?:number):Outcome{
  const short=forfeitTeam(s,f)
  if(short!=null)return {score:awarded(f,short),forfeit:short,events:[]}
  if(!score)return simulation(s,f,options)
  const events=options.playedInjuries??[],forfeit=options.playedForfeit
  if(forfeit!=null)return {score:awarded(f,forfeit),events,forfeit}
  return {score:[...score],winner,events}
}

export function simulateFixture(s:Season,f:Fixture,options:SimOptions={}):Pair<number>{
  return outcome(s,f,options).score
}

export function simulateNext(s:Season,lineup:Pair<number>,benny=false,benchBen=false):Season{
  return nextGame(s)?advance(s,undefined,undefined,{lineup,benny,benchBen}):s
}

function validResult(f:Fixture){
  const {score,winner}=f
  if(!Array.isArray(score) || score.length!==2 || winner===undefined || !involved(f,winner))return false
  for(const n of score)if(!Number.isInteger(n)||n<0||n>=100000)return false
  const side=winner===f.home?0:1
  if(f.forfeit!==undefined)return involved(f,f.forfeit)&&f.forfeit!==winner&&score[side]===1&&score[1-side]===0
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
      const result=outcome(out,f,options,f===managed?score:undefined,winner)
      finishHealth(out,f,result.events)
      if(result.forfeit!=null)f.forfeit=result.forfeit
      f.score=result.score
      f.winner=result.winner??winnerOf(f)
      if(!validResult(f))throw new RangeError('Invalid season result')
    }
    if(out.games.every(f=>f.score))postseason(out)
    if(current.stage==='regular' && out.franchise?.conferences){
      const week=out.games.filter(g=>g.stage==='regular'&&g.score&&involved(g,out.team)).length
      weeklyTrades(out,week)
    }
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
  const check=createSeason(s.team,s.seed,s.quarter,s.difficulty,seasonSize(s),s.franchise,s.format??'double')
  let pending:Fixture|undefined
  for(let i=0;i<s.games.length;i++){
    const f=s.games[i], expected=check.games[i]
    if(!expected || !f || f.stage!==expected.stage || f.round!==expected.round ||
      f.home!==expected.home || f.away!==expected.away)return false
    if(f.score===undefined){
      if(f.winner!==undefined||f.forfeit!==undefined)return false
      pending??=f
    }else{
      if(pending || !validResult(f)||f.forfeit!==undefined&&!s.franchise)return false
      check.games[i]=f
      if(i===check.games.length-1)postseason(check)
    }
  }
  if(s.games.length!==check.games.length || s.champion!==check.champion)return false
  if(!validHealth(s)||s.franchise&&!validTradeOffer(s))return false
  if(s.franchise&&s.franchise.phase!=='season')return !s.games.some(f=>f.score)
  if(!pending)return s.champion!==undefined
  const {round,stage}=pending
  return nextGame(s)?.round===round && !s.games.some(f=>f.score && f.round===round && f.stage===stage)
}
