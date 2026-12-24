import type { App } from '../app.ts'
import { playerAt, teams } from '../fixture.ts'
import { availablePlayers, canPass, captainBio, clubRoster, draftRounds, pickTeam, playerBio, rosterLimit } from '../franchise.ts'
import { teamLabel } from '../game/roster.ts'
import { specialties, specialty } from '../game/specialties.ts'
import { HZ, MYSTERY_PLAYER, overall } from '../preset.ts'
import type { Bio } from '../preset.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import type { Nav } from './input.ts'
import { portraitStage } from './opening.ts'
import { P, bevel, box, chevron, panel, print, stripe } from './pixel.ts'
import { ratingLabel } from './ratings.ts'
import { area } from './view.ts'
import type { Layer, View } from './view.ts'

const pageSize=9
let portrait:ReturnType<typeof portraitStage>|undefined

function rows(v:View,tab:number){
  const s=v.seasons.current!,f=s.franchise!
  if(tab===1)return f.picks.map((name,i)=>name===null?captainBio(pickTeam(f,i)):playerBio(name))
  if(tab===2)return clubRoster(f,s.team)
  return f.phase==='cuts'?clubRoster(f,s.team).slice(1):availablePlayers(f)
}

export function selectedBio(v:View,l:Layer){
  return rows(v,l.tab)[l.row]
}

export function draftNav(app:App,key:Nav){
  const v=app.v,l=v.layer,f=v.seasons.current!.franchise!
  if(key==='back'){
    if(l.tab){l.tab=0;l.row=l.newsPage??0;return}
    app.back()
    return
  }
  if(key==='view'&&!l.tab&&canPass(f)){app.go('seasonConfirm',0,0,'pass');return}
  if(key==='extra'){
    if(!l.tab)l.newsPage=l.row
    l.tab=(l.tab+1)%3
    if(l.tab===1&&!f.picks.length)l.tab=2
    l.row=l.tab===1?f.picks.length-1:l.tab===2?0:l.newsPage??0
    return
  }
  const count=rows(v,l.tab).length
  if(key==='up'||key==='down')l.row=(l.row+count+(key==='up'?-1:1))%count
  if(key==='left'||key==='right'||key==='next'||key==='prev'){
    const pages=Math.ceil(count/pageSize),step=key==='right'||key==='next'?1:-1
    l.row=((Math.floor(l.row/pageSize)+pages+step)%pages)*pageSize
  }
  if(key==='ok'||key==='start'){
    if(l.tab){l.tab=0;l.row=l.newsPage??0;return}
    app.go('seasonConfirm',1,0,f.phase==='cuts'?'cut':'draft')
  }
}

function playerCard(v:View,bio:Bio,id:number){
  const c=v.ctx,[name]=bio,team={...teams[id],draftedNames:[name]}
  const p=playerAt(0,0,0,0,bio)
  panel(c,337,141,287,244,P.night)
  const sky=c.createLinearGradient(0,145,0,251)
  sky.addColorStop(0,P.night);sky.addColorStop(1,team.color)
  c.fillStyle=sky;c.fillRect(341,145,100,108)
  c.imageSmoothingEnabled=false
  portrait??=portraitStage()
  c.drawImage(portrait(p,team,Math.floor(v.now*HZ/1000),1,false,.18),36,31,56,61,341,145,100,108)
  box(c,441,145,3,108,team.trim)
  const [first,...rest]=name.split(' ')
  print(c,first,453,153,1.87,P.ice,'left',156,true)
  print(c,rest.join(' '),453,174,2.2,P.white,'left',156,true,true)
  print(c,ratingLabel(name,overall(bio)),453,203,3.8,P.mint,'left',58,true,true)
  print(c,'OVR',516,206,1.45,P.mint)
  print(c,ratingLabel(name,specialties[specialty(p)][0]),516,224,1.64,P.white,'left',97,true)
  const stats=['SPD','JMP','SHT','POP','DEF','CTL','STA']
  box(c,341,254,278,23,P.steel)
  for(const [i,label] of stats.entries()){
    const x=360+i*40
    print(c,label,x,260,1.45,P.ice,'center')
    print(c,ratingLabel(name,bio[2+i]),x,285,1.96,i===6?P.yellow:P.white,'center')
  }
  box(c,341,307,278,1,P.steel)
  const s=v.seasons.current!,f=s.franchise!,cut=f.phase==='cuts'
  print(c,'Captain',350,318,1.41,P.yellow)
  print(c,captainBio(s.team)[0],610,318,1.52,P.white,'right',187,true)
  print(c,'Roster',350,340,1.41,P.ice)
  print(c,(f.members[s.team].length+1)+' / '+rosterLimit,610,339,1.62,P.white,'right')
  const chosen=f.picks.filter((name,i)=>name&&pickTeam(f,i)===s.team)
  const note=cut?'Captain protected':name===MYSTERY_PLAYER?'Stats change every game':
    !canPass(f)?'Draft your second starter':chosen.length?'Last pick  '+chosen.at(-1):
    f.year===1?'First pick starts with captain':'Your roster carries over'
  print(c,note,480,362,1.48,P.mint,'center',263,true)
}

export function drawDraft(v:View,l=v.layer){
  const c=v.ctx,s=v.seasons.current!,f=s.franchise!,team=teams[s.team],cut=f.phase==='cuts'
  const round=Math.floor(f.picks.length/f.order.length)+1
  mast(c,cut?'Roster cuts':'NDL Draft')
  stripe(c,215,20,111,30,P.blue)
  print(c,'Year '+f.year,275,28,2,P.white,'center',95,true,true)
  panel(c,16,82,608,52,P.night)
  box(c,20,86,316,43,team.color)
  box(c,20,86,58,43,P.navy)
  badge(c,team,49,107,.94)
  print(c,teamLabel(team),88,93,1.88,team.ink,'left',238,true,true)
  print(c,cut?'Choose your cuts':'On the clock',88,113,1.36,team.ink,'left',227,true)
  const status=cut?'Cut '+(f.members[s.team].length+1-rosterLimit)+' to reach '+rosterLimit:
    'Round '+round+' / '+draftRounds(f.year)+'   •   Pick '+(f.picks.length+1)
  print(c,status,478,92,1.85,P.yellow,'center',270,true,true)
  const info=!v.seasons.saved?'Session only':cut?'Released players leave the league':
    f.year===1?'Captain OVR   •   Snake draft':'Worst record first   •   Snake'
  print(c,info,478,114,1.36,P.ice,'center',270)
  const list=rows(v,l.tab),page=Math.floor(l.row/pageSize),start=page*pageSize
  const title=l.tab===1?'Draft results':l.tab===2?'Your roster':cut?'Eligible cuts':'Available'
  panel(c,16,141,314,297,P.night)
  box(c,20,145,306,24,P.steel)
  print(c,title+'  '+list.length,28,151,1.55,P.white,'left',174,true,true)
  print(c,l.tab===1?'Club':'Role',242,152,1.43,P.ice,'center')
  print(c,'OVR',303,152,1.43,P.mint,'center')
  for(let i=start;i<Math.min(start+pageSize,list.length);i++){
    const bio=list[i],name=bio[0],y=171+(i-start)*25,selected=i===l.row,passed=l.tab===1&&f.picks[i]===null
    const ink=selected?P.night:P.white
    if(selected)bevel(c,20,y,306,25,true)
    else box(c,20,y,306,24,i%2?P.navy:'#102956')
    print(c,String(i+1),45,y+7,1.42,selected?P.navy:P.muted,'right',23)
    print(c,passed?'Passed':name,51,y+6,1.56,ink,'left',149,true)
    const role=l.tab===1?teams[pickTeam(f,i)].short:l.tab===2&&!i?'Captain':
      ratingLabel(name,specialties[specialty({name})][0])
    print(c,role,242,y+7,1.39,selected?P.navy:P.ice,'center',63)
    print(c,passed?'-':ratingLabel(name,overall(bio)),303,y+6,1.73,selected?P.night:P.mint,'center',36,true)
    area(v,i,20,y,306,25,'courts')
  }
  bevel(c,20,399,145,35)
  chevron(c,35,416,-1,P.yellow,5);chevron(c,149,416,1,P.yellow,5)
  print(c,(page+1)+' / '+Math.ceil(list.length/pageSize),92,411,1.53,P.white,'center')
  area(v,-1,20,399,72,35,'left');area(v,-1,92,399,73,35,'right')
  bevel(c,168,399,158,35)
  const toggle=l.tab===2?'Back to list':l.tab===1||!f.picks.length?'Your roster':'Draft results'
  print(c,toggle,247,411,1.54,P.ice,'center',147,true)
  area(v,-1,168,399,158,35,'extra')
  if(l.tab===1&&f.picks[l.row]===null){
    const club=teams[pickTeam(f,l.row)]
    panel(c,337,141,287,244,P.night)
    badge(c,club,480,216,1.85)
    print(c,teamLabel(club),480,285,2,P.white,'center',265,true)
    print(c,'Passed on pick '+(l.row+1),480,321,1.8,P.yellow,'center')
  }else playerCard(v,list[l.row],l.tab===1?pickTeam(f,l.row):s.team)
  const pass=!l.tab&&canPass(f)
  const w=pass?188:287
  bevel(c,337,391,w,47,true)
  print(c,l.tab?'Back to list':cut?'Release player':'Draft player',337+w/2,406,2.15,P.night,'center',w-18,true,true)
  area(v,-1,337,391,w,47)
  if(pass){
    bevel(c,529,391,95,47)
    const label=v.input.device==='touch'?'Pass':v.input.device==='pad'?'Y Pass':'R Pass'
    print(c,label,576,407,1.79,P.white,'center',79,true)
    area(v,-1,529,391,95,47,'view')
  }
  const more=v.input.device==='pad'?'X':'E'
  footer(v,v.input.device==='touch'?'Tap a player to see ratings':'↑ ↓ PLAYER   ← → PAGE   '+more+' LISTS   ENTER SELECT')
}
