import { teams } from '../fixture.ts'
import { FREDDIE } from '../preset.ts'
import { conferenceStandings, regularGames, stageNames, winnerOf } from '../season.ts'
import type { Fixture, Season } from '../season.ts'

export interface Brief {tag:string; title:string; text:string; teaser?:string}
const short=(id:number)=>teams[id].short
function asset(key:string){
  if(!key.startsWith('@'))return key
  const [year,round,id]=key.slice(1).split(':')
  return short(Number(id))+' Y'+year+' R'+round
}

// Use the original prognosis in the issue announcing an injury. The
// recovery notice belongs to the club where the player finished rehab.
function injuryNews(s:Season,{round,stage}:Fixture){
  const local:Brief[]=[],other:Brief[]=[]
  for(const i of s.injuries??[]){
    const length=i.games===1?'1 game':i.games+' games'
    if(i.week===round&&(i.stage??'regular')===stage){
      const list=i.team===s.team?local:other
      const title=i.games==='career'?' to retire':i.games==='season'?' out for season':
        i.games?' out '+length:' limited'
      const text=i.games==='career'?'A '+i.kind+' has ended his NDL career.':
        i.games==='season'?'A '+i.kind+' rules him out for the rest of the season.':
        i.games?'A '+i.kind+' is expected to keep him out for '+length+'.':
        'A '+i.kind+' costs one point of Speed and Jump next game.'
      list.push({tag:'Injury • '+short(i.team),title:i.name+title,text,
        teaser:i.kind.toUpperCase()+(i.games?'':'  •  ONE GAME')})
    }
    const legacy=i.games===undefined&&!i.cleared&&stage==='regular'&&round===i.week+1
    if(legacy||i.cleared?.stage===stage&&i.cleared.round===round){
      const team=i.cleared?.team??s.franchise!.members.findIndex(row=>row.includes(i.name))
      const list=team===s.team?local:other
      list.push({tag:'Return • '+short(team),title:i.name+' cleared',
        teaser:'Recovered from a '+i.kind,
        text:i.games?'Back after missing '+length+' with a '+i.kind+'.':
          'Back at full speed after one game with a '+i.kind+'.'})
    }
  }
  return {local,other}
}

/** Only report a completed round. Unaccepted offers belong in the private
 * inbox, and later playoff results must not leak into a regular issue. */
export function leagueNews(s:Season,fixture:Fixture){
  if(!s.franchise||!fixture.score)return
  const week=fixture.round,stage=fixture.stage,regular=stage==='regular'
  const games=s.games.filter(g=>g.stage===stage&&g.round===week&&g.score)
  const health=injuryNews(s,fixture),briefs=health.local
  if(regular&&week===1&&s.franchise.careers){
    const f=s.franchise,club=short(f.order[0])
    briefs.push({tag:'Offseason',title:club+' landed '+FREDDIE,
      text:'Last place earned '+club+' one season with the 100 OVR star.'})
    const retired=f.retirements?.filter(r=>r.year===f.year-1)??[]
    for(const r of retired.filter(r=>r.team===s.team)){
      briefs.push({tag:'Retirement',title:r.name+' retired',text:'Last played for '+teams[r.team].name+' in Year '+r.year+'.'})
    }
    const rest=retired.filter(r=>r.team!==s.team)
    if(rest.length)briefs.push({tag:'Retirement',title:rest.length===1?rest[0].name+' retired':rest.length+' retirements around the NDL',
      text:rest.slice(0,3).map(r=>r.name+' ('+short(r.team)+')').join(', ')+(rest.length>3?' and more.':'.')})
  }
  if(regular&&s.franchise.conferences)for(const t of s.franchise.trades??[]){
    // Our deals happen between games. The rest of the league deals at
    // the end of its round, just before the paper goes to print.
    if(t.week!==(t.from==null?week-1:week))continue
    const first=short(t.from??s.team),second=short(t.other)
    const teaser=second+' get '+t.give.map(asset).join(' + ')
    briefs.push({tag:'Trade',title:first+' get '+t.receive.map(asset).join(' + '),
      teaser,text:teaser+' in return.'})
  }
  briefs.push(...health.other)
  for(const g of games)if(g.forfeit!=null){
    const notice={tag:'Forfeit',title:short(winnerOf(g)!)+' awarded a 1–0 win',
      text:short(g.forfeit)+' had fewer than two players available.'}
    if(g===fixture)briefs.unshift(notice)
    else briefs.push(notice)
  }
  // Preserve the original sidebar on quiet legacy and playoff rounds.
  if(!briefs.length&&(!regular||!s.franchise.conferences))return
  const scores=games.map(g=>({away:short(g.away),home:short(g.home),score:g.score!,homeWon:winnerOf(g)===g.home,
    forfeit:g.forfeit!=null}))
  const label=regular?'Week '+week:stageNames(s)[stage]+' • Game '+week
  if(!regular){
    const team=winnerOf(fixture)!,opponent=team===fixture.home?fixture.away:fixture.home
    const series=s.games.filter(g=>g.stage===stage&&g.round<=week&&g.score&&(g.home===team||g.away===team))
    const wins=series.filter(g=>winnerOf(g)===team).length,losses=series.length-wins
    const status=wins===(stage==='final'?3:2)?'win':wins===losses?'tie':wins>losses?'lead':'trail'
    briefs.push({tag:stageNames(s)[stage],title:short(team)+' '+status+' the series '+wins+'–'+losses,
      text:short(team)+(fixture.forfeit!=null?' won by forfeit':' beat '+short(opponent))+' in Game '+week+'.'})
    return {week,label,regular,briefs,scores}
  }
  const other=games.filter(g=>g!==fixture&&g.forfeit==null)
  const margin=(g:Fixture)=>Math.abs(g.score![0]-g.score![1])
  const closest=week%2===0
  const feature=other.find(g=>winnerOf(g)===g.home?g.score![0]<=g.score![1]:g.score![1]<=g.score![0])??
    other.sort((a,b)=>closest?margin(a)-margin(b):margin(b)-margin(a))[0]
  if(feature){
    const win=winnerOf(feature)!,home=win===feature.home,lose=home?feature.away:feature.home
    const a=feature.score![home?0:1],b=feature.score![home?1:0]
    const results=s.games.filter(g=>g.stage==='regular'&&g.round<=week&&(g.home===win||g.away===win))
    let streak=0
    while(streak<results.length&&winnerOf(results[results.length-1-streak])===win)streak++
    const tag=a<=b?'Instant win':streak>=3?'Hot streak':!b?'Shutout':a-b===1?'Close call':
      !closest&&a-b>=margin(fixture)?'Biggest win':'Elsewhere'
    const line=a<=b?'A rear redirect gave '+short(win)+' the game.':streak>=3?short(win)+' have won '+streak+' in a row.':
      !b?short(lose)+' went home without a point.':a-b===1?'One point separated the two sides.':
      short(win)+(home?' defended home court':' won on the road')+' by '+(a-b)+'.'
    briefs.push({tag,title:short(win)+' beat '+short(lose)+' '+a+'–'+b,text:line})
  }
  if(!s.franchise.conferences)return {week,label,regular,briefs,scores}
  const final=week===regularGames(s)
  const leaders=s.franchise.conferences.map(group=>conferenceStandings(s,group[0])[0])
  const leader=(i:number)=>short(leaders[i].team)+' ('+leaders[i].wins+'–'+leaders[i].losses+')'
  briefs.push({tag:final?'Playoff seeds':'Standings',title:final?'Top seeds decided':'Conference leaders',
    text:leader(0)+' lead A. '+leader(1)+' lead B.'})
  return {week,label,regular,briefs,scores}
}
