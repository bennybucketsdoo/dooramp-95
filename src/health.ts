import { captainBio, clubRoster } from './franchise.ts'
import { validDuration, type MatchInjury } from './injury.ts'
import { FREDDIE, MYSTERY_PLAYER, type Bio } from './preset.ts'
import type { Fixture, Season, Stage } from './season.ts'

// Old saves contain only a regular-season week and a one-game knock.
export type Injury=Omit<MatchInjury,'games'> & {
  week:number;stage?:Stage;games?:MatchInjury['games'];remaining?:number
  cleared?:{stage:Stage;round:number;team:number}
}

function belongs(s:Season,team:number,i:Pick<Injury,'name'|'team'>){
  // Each captain is tied to their club. All other names, including rookies,
  // identify a single player whose recovery follows them through a trade.
  return i.team===team&&captainBio(team,s.franchise)[0]===i.name || s.franchise!.members[team].includes(i.name)
}
function remaining(s:Season,i:Injury){
  if(i.remaining!=null)return i.remaining
  return Number(s.games.some(g=>g.stage==='regular'&&g.round===i.week+1&&!g.score))
}
export function healthReport(s:Season,team:number){
  if(!s.franchise)return []
  return (s.injuries??[]).filter(i=>(s.champion==null||i.games==='career')&&remaining(s,i)>0&&belongs(s,team,i))
    .map(i=>({...i,remaining:remaining(s,i)}))
}

// Only completed games use up recovery time. A bye between playoff series,
// a trip to the lineup screen and a replay of the paper cost no games.
export function finishHealth(s:Season,game:Fixture,events:MatchInjury[]){
  if(!s.franchise)return
  const {stage,round}=game
  for(const team of [game.home,game.away]){
    const active=(s.injuries??[]).filter(i=>remaining(s,i)>0&&belongs(s,team,i))
    for(const i of active)if(typeof i.games==='number'&&i.remaining!=null&&--i.remaining===0)i.cleared={team,stage,round}
    const event=events.find(e=>e.team===team)
    if(!event||event.name===FREDDIE||!belongs(s,team,event)||active.some(i=>i.name===event.name)||
      !validDuration(event.kind,event.games))continue
    s.injuries??=[]
    s.injuries.push({...event,week:round,stage,remaining:typeof event.games==='number'?event.games||1:1})
  }
}

export function limitSkills(bio:Bio){
  bio[2]=Math.max(0,bio[2]-1)
  bio[3]=Math.max(0,bio[3]-1)
}

// Rating changes are local to the game-day roster, never the permanent bios.
export function availableRoster(s:Season,team:number){
  const full=clubRoster(s.franchise!,team),report=healthReport(s,team)
  if(!report.length)return full
  return full.filter(b=>{
    const injury=report.find(i=>i.name===b[0])
    if(injury?.games)return false
    if(injury)limitSkills(b)
    return true
  })
}

// If both teams are short, settle by number available, then by home court
// in the league or the higher seed (Game 1 host) in a playoff series.
export function forfeitTeam(s:Season,game:Fixture){
  if(!s.franchise)return
  if(game.score)return game.forfeit
  const count=(team:number)=>s.franchise!.members[team].length+1-healthReport(s,team).filter(i=>i.games).length
  const home=count(game.home),away=count(game.away)
  if(home>=2&&away>=2)return
  if(home!==away)return home<away?game.home:game.away
  const first=game.stage==='regular'?game:s.games.find(g=>g.stage===game.stage&&
    (g.home===game.home||g.away===game.home))!
  return first.away
}

export function validHealth(s:Season){
  if(s.injuries===undefined)return true
  const f=s.franchise
  if(!f||!Array.isArray(s.injuries)||s.injuries.length>s.games.length*2)return false
  const seen=new Set<string>(),active=new Set<string>()
  const played=(team:number,stage:Stage,round:number)=>s.games.findIndex(g=>g.stage===stage&&
    g.round===round&&g.score&&(g.home===team||g.away===team))
  return s.injuries.every(i=>{
    if(!i||i.name===FREDDIE||!f.order.includes(i.team)||typeof i.name!=='string'||!validDuration(i.kind,i.games??0))return false
    const start=played(i.team,i.stage??'regular',i.week)
    const key=start+'-'+i.team
    if(start<0||seen.has(key))return false
    seen.add(key)
    const captain=captainBio(i.team,f)[0]===i.name
    const club=captain?i.team:f.members.findIndex(row=>row.includes(i.name))
    if(club<0)return false
    if(i.games===undefined){
      return !captain&&i.name!==MYSTERY_PLAYER&&i.stage===undefined&&i.remaining===undefined&&i.cleared===undefined
    }
    const left=i.remaining
    if(i.games===null||!i.stage||typeof left!=='number'||!Number.isInteger(left)||left<0)return false
    if(typeof i.games==='string'?left!==1:left>(i.games||1))return false
    if(i.remaining===0){
      const back=i.cleared
      return !!back&&played(back.team,back.stage,back.round)>start
    }
    const id=club+'-'+i.name
    if(i.cleared!==undefined||active.has(id))return false
    active.add(id)
    return true
  })
}
