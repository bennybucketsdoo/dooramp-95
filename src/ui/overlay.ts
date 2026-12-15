import { canChallenge } from '../rules/index.ts'
import { restartTeam, stopped } from '../game/flow.ts'
import { nearest } from '../game/replay.ts'
import { other, teamOf } from '../shared.ts'
import type { LineScore, TeamId } from '../shared.ts'
import { renderScene } from '../art/scene.ts'
import { footer, mast } from './brand.ts'
import { P, box, clockText, dim, panel, periodText, print, shadow, stripe } from './pixel.ts'
import { badge } from './badges.ts'
import { button, tabs } from './menu.ts'
import type { View } from './view.ts'

export type Item=[action:string,label:string]
export function reviewTeam(v:View):TeamId {
  const r=v.game.ref
  if(v.game.setup.humans<2) return 0
  return r.review?.shot?other(r.review.shot.team):other(r.possession)
}
export function choices(v:View):Item[]{
  const g=v.game,r=g.ref, page=v.layer.page
  const rows:Item[]=[]
  const replay=v.tape.available().length>2
  const review=!!r.review && r.phase!=='play'
  if(page==='quit') return [['back','KEEP PLAYING'],['home','END GAME']]
  if(page==='result'){
    rows.push(['stats','BOX SCORE'])
    if(replay) rows.push(['replay','INSTANT REPLAY'])
    if(review) rows.push(['review','REVIEW LAST CALL'])
    return [...rows,['rematch','REMATCH'],['home','MAIN MENU']]
  }
  if(page==='review'){
    const t=reviewTeam(v)
    if(canChallenge(r,t) && t<g.setup.humans && v.layer.note!=='done') {
      rows.push(['normal','CHALLENGE'],['computer','COMPUTER'])
    }
    rows.push(['back','RETURN'])
    return rows
  }
  if(page==='sub' || page==='throws'){
    const side=page==='sub' ? v.layer.tab as TeamId : r.freeThrow?.team??r.possession
    const active=g.players.filter(p=>p.team===side && p.active)
    for(const p of active){
      if(page==='throws' && r.freeThrow?.player!=null && p.id!==r.freeThrow.player)continue
      rows.push(['slot'+p.id,'#'+p.number+'  '+p.name])
    }
    if(page==='throws')rows.push(['subs','SUBSTITUTIONS'])
    else rows.push(['back',r.timeout===null?'RETURN':'END TIMEOUT'])
    return rows
  }
  rows.push(['back','RESUME'])
  if(v.lesson){
    rows.push(['retry','RESTART DRILL'],['lessons','PRACTICE MENU'])
    if(replay) rows.push(['replay','REPLAY DRILL'])
    return [...rows,['guide','CONTROLS'],['options','OPTIONS'],['home','MAIN MENU']]
  }
  if(replay) rows.push(['replay','INSTANT REPLAY'])
  if(review) rows.push(['review','REVIEW CALL'])
  rows.push(['stats','BOX SCORE'])
  if(r.penalty && restartTeam(g)<g.setup.humans) rows.push(['accept','ACCEPT CALL'],['decline','PLAY ON'])
  else if(r.freeThrow && r.freeThrow.team<g.setup.humans)rows.push(['throws','FREE THROW'])
  else if(r.phase==='freeThrow' && !g.attempting) rows.push(['subs','SUBSTITUTIONS'])
  else if(r.possession<g.setup.humans && r.timeouts[r.possession] && ['inbound','period','stoppage'].includes(r.phase)) rows.push(['timeout','TEAM TIMEOUT'])
  if(!stopped(g) && r.phase==='play') rows.push(['injury','INJURY TIMEOUT'])
  rows.push(['guide','CONTROLS'],['options','OPTIONS'],['rematch','REMATCH'],['quit','END GAME'])
  return rows
}
export function pauseMenu(v:View) {
  const c=v.ctx,l=v.layer,g=v.game,r=g.ref,items=choices(v)
  const sub=l.page==='sub',ft=l.page==='throws',quit=l.page==='quit'
  const band=sub?107:ft?95:75
  const spacing=items.length>=10?31:35
  const h=items.length*spacing+band+26
  const y=Math.round((480-h)/2)
  dim(c,.63)
  panel(c,148,y,344,h)
  box(c,152,y+4,335,37,P.steel)
  const heading=quit?'LEAVE GAME?':ft?'SELECT SHOOTER':sub?(r.timeout==='injury'?'INJURY STOP':'SUBSTITUTION'):v.lesson?'PRACTICE':'TIME OUT'
  print(c,heading,319,y+13,2.6,P.yellow,'center',309,true,true)
  const team=l.tab as TeamId
  if(sub){
    const reserve=g.players.find(p=>!p.active && p.team===team)!
    print(c,'<  '+g.teams[team].name+'  >',320,y+53,2,P.white,'center',307,true)
    print(c,'SWAP FOR #'+reserve.number+' '+reserve.name,320,y+81,1.6,P.ice,'center',308)
  } else if(ft){
    print(c,g.teams[r.possession].name,320,y+51,2,P.white,'center',300,true)
    print(c,r.freeThrow?.player==null?'TEAM CHOICE':'PERSONAL FOUL',320,y+74,1.5,P.ice,'center',300)
  } else if(quit) print(c,'UNFINISHED MATCH WILL END',320,y+51,1.5,P.white,'center',290)
  else {
    const mid=r.config.mode==='classic'?'CLASSIC':periodText(r.period)+'  '+clockText(r.clock)
    print(c,g.teams[0].short+' '+r.score[0]+'    '+mid+'    '+g.teams[1].short+' '+r.score[1],320,y+52,1.6,P.ice,'center',308,true)
  }
  items.forEach(([,text],i)=>button(v,i,text,164,y+band+i*spacing,312,spacing-3))
  if(sub) {
    const extra=r.timeout==='injury'?'F2 FALSE INJURY':'ENTER TO SWAP'
    print(c,'← → TEAM    '+extra,320,y+h-21,1.42,P.ice,'center',307)
  }else print(c,'ESC  BACK',320,y+h-21,1.45,P.ice,'center')
}
export function result(v:View){
  const g=v.game,r=g.ref,c=v.ctx,winning=r.winner??0,team=g.teams[winning]
  dim(c,.8)
  panel(c,78,34,484,403)
  stripe(c,98,44,433,39,team.color)
  print(c,team.name,318,54,2.8,team.ink,'center',403,true,true)
  badge(c,team,176,142,2.4)
  const special=r.stats.some(row=>row.specials>0)
  shadow(c,special?'INSTANT WIN':'VICTORY',372,109,3.6,P.yellow,'center',258,true,true)
  print(c,r.score[winning]+' - '+r.score[other(winning)],378,148,4,P.white,'center',247,true)
  const mvp=g.players.filter(p=>p.team===winning).sort((a,b)=>r.stats[b.id].points-r.stats[a.id].points)[0]
  const stats=r.stats[mvp.id]
  print(c,'#'+mvp.number+' '+mvp.name+'    '+stats.points+' PTS    '+stats.assists+' AST    '+stats.steals+' STL',
    320,200,1.6,P.ice,'center',426)
  choices(v).forEach(([,label],i)=>button(v,i,label,138,231+i*37,364,34))
}
const totals=(rows:LineScore[])=>{
  const t=structuredClone(rows[0])
  for(const row of rows.slice(1)){
    for(const k of ['points','assists','rebounds','blocks','steals','turnovers','fouls','specials'] as const)t[k]+=row[k]
    for(let i=0;i<3;i++){t.made[i]+=row.made[i];t.attempts[i]+=row.attempts[i]}
  }
  return t
}
export function stats(v:View) {
  const g=v.game,r=g.ref,c=v.ctx,t=v.layer.tab as TeamId,team=g.teams[t]
  mast(c,'BOX SCORE')
  tabs(v,g.teams.map((tm,i)=>tm.name+'   '+r.score[i]))
  panel(c,16,132,608,200,P.night)
  box(c,21,137,597,32,team.color)
  const labels=['PTS','1PT','2PT','3PT','AST','REB','BLK','STL','TO','PF','SW']
  const columns=[148,205,268,331,382,419,456,492,528,563,598]
  print(c,'PLAYER',30,148,1.55,team.ink,'left',97,true)
  labels.forEach((word,i)=>print(c,word,columns[i],148,1.4,team.ink,'center',29,true))
  const group=g.players.filter(p=>p.team===t)
  const rows=group.map(p=>r.stats[p.id])
  rows.push(totals(rows))
  rows.forEach((row,i)=>{
    const y=172+38*i,p=group[i]
    if(i%2)box(c,21,y-1,596,37,i===3?P.steel:P.navy)
    const col=i===3?P.yellow:P.white
    print(c,p?'#'+p.number+' '+p.name:'TOTALS',30,y+11,1.6,col,'left',99,i===3)
    const shots=row.made.map((n,i)=>n+'/'+row.attempts[i])
    const data=[row.points,...shots,row.assists,row.rebounds,row.blocks,row.steals,row.turnovers,row.fouls,row.specials]
    data.forEach((val,i)=>print(c,val,columns[i],y+11,1.67,i===0?P.yellow:col,'center',i>=1&&i<=3?55:31,i===0))
  })
  print(c,'1 / 2 / 3 PT    MADE / ATTEMPTED        SW    SPECIAL WINS',320,344,1.35,P.ice,'center',586)
  panel(c,16,369,608,60)
  print(c,'TIMEOUTS  '+r.timeouts[t]+' / 1',35,380,1.5,P.white)
  print(c,'WRONG CHALLENGES  '+r.wrong[t]+' / 2',596,380,1.5,P.white,'right')
  print(c,'TEAM TECHS + NPS AGAINST  '+r.teamInfractions[t],35,401,1.45,P.ice)
  print(c,r.config.mode==='classic'?'FIRST TO 7':periodText(r.period)+'  '+clockText(r.clock),596,401,1.5,P.yellow,'right')
  footer(v,'← →  TEAM      ENTER  RETURN')
}
export function review(v:View) {
  const c=v.ctx,g=v.game,r=g.ref,a=r.review
  if(!a)return
  const history=v.tape.last.length?v.tape.last:v.tape.frames
  const frame=history[nearest(history,a.tick)]
  if(frame) renderScene(c,frame,{training:true,debug:false,replay:true,showMarkers:true,bricks:r.config.bricks})
  const t=reviewTeam(v),shot=a.shot
  panel(c,12,10,616,63,P.night)
  print(c,'REVIEW  /  '+a.rule,25,21,1.6,P.ice,'left',193,true)
  print(c,a.result==='overturned'?'OVERTURNED':a.result==='upheld'?'CALL STANDS':a.text,608,18,2.2,P.yellow,'right',370,true,true)
  const line=shot?.line, front=shot?.launch?Math.max(...shot.launch.map(f=>f.y)):null
  const details=line!=null && front!=null?'LINE '+line.toFixed(3)+' FT    TAKEOFF '+front.toFixed(3)+' FT':
    (shot?g.players[shot.player].name+'  /  '+shot.part+'  /  '+shot.value+' PT   •   ':'')+a.text
  print(c,details,25,46,1.6,P.white,'left',582)
  panel(c,12,382,616,87,P.night)
  const why=a.result==='overturned'?'TAKEOFF AHEAD OF LINE   •   NO SCORE':
    r.wrong[t]>=2?'NO CHALLENGES LEFT':g.teams[t].short+'   '+(2-r.wrong[t])+' LEFT    FAILED COMPUTER REVIEW ENDS ALL'
  print(c,why,320,395,1.55,P.ice,'center',590)
  const rows=choices(v),w=Math.floor(593/rows.length)
  rows.forEach(([,label],i)=>button(v,i,label,24+i*w,418,w-3,37))
}
