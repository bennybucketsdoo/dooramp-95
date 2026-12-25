import type { App } from '../app.ts'
import { appearance } from '../art/appearance.ts'
import { playerAt, teams } from '../fixture.ts'
import { availablePlayers, canPass, captainBio, careerLabel, clubRoster, draftRounds, extraPlayers, originalPick, pickTeam, playerBio, rosterLimit } from '../franchise.ts'
import { rookieRange } from '../rookies.ts'
import type { Franchise } from '../franchise.ts'
import { teamLabel } from '../game/roster.ts'
import { bioSpecialty, specialties, specialty } from '../game/specialties.ts'
import { FREDDIE, HZ, MYSTERY_PLAYER, overall } from '../preset.ts'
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
  if(tab===1)return f.picks.map((name,i)=>name===null?captainBio(pickTeam(f,i),f):playerBio(name,f))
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
  if(key==='view'&&l.tab===1&&f.picks[l.row]){
    app.go('seasonStage',0,0,String(l.row))
    return
  }
  if(key==='extra'){
    if(!l.tab)l.newsPage=l.row
    l.tab=(l.tab+1)%3
    if(l.tab===1&&!f.picks.length)l.tab=2
    l.row=l.tab===1?f.picks.length-1:l.tab===2?0:l.newsPage??0
    return
  }
  browse(l,key,rows(v,l.tab).length)
  if(key==='ok'||key==='start'){
    if(l.tab){l.tab=0;l.row=l.newsPage??0;return}
    app.go('seasonConfirm',1,0,f.phase==='cuts'?'cut':'draft')
  }
}

function browse(l:Layer,key:Nav,count:number){
  if(!count)return
  if(key==='up'||key==='down')l.row=(l.row+count+(key==='up'?-1:1))%count
  if(key==='left'||key==='right'||key==='next'||key==='prev'){
    const pages=Math.ceil(count/pageSize),step=key==='right'||key==='next'?1:-1
    l.row=((Math.floor(l.row/pageSize)+pages+step)%pages)*pageSize
  }
}

export function extrasNav(app:App,key:Nav){
  if(key==='back'||key==='ok'||key==='start'){app.back();return}
  browse(app.v.layer,key,extraPlayers.length)
}

export const draftUniform={...teams[0],name:'Franchise Extras',year:undefined,color:P.blue,trim:P.yellow,ink:P.white}

function playerCard(v:View,bio:Bio,id?:number){
  const c=v.ctx,[name]=bio
  const jersey=id===undefined?draftUniform:teams[id]
  const team={...jersey,draftedNames:[name]}
  const p=playerAt(0,0,0,0,bio)
  panel(c,337,141,287,244,P.night)
  const sky=c.createLinearGradient(0,145,0,251)
  sky.addColorStop(0,P.night);sky.addColorStop(1,team.color)
  c.fillStyle=sky;c.fillRect(341,145,100,108)
  c.imageSmoothingEnabled=false
  portrait??=portraitStage()
  const look=appearance(p,team),hands=look?.bloodiedHands
  // Keep the jersey number in view for shorter players at the same scale.
  const top=look?.build==='small'?44:31
  c.drawImage(portrait(p,team,Math.floor(v.now*HZ/1000),1,false,.18),
    hands?32:36,top,hands?64:56,hands?70:61,341,145,100,108)
  box(c,441,145,3,108,team.trim)
  const split=name.lastIndexOf(' ')
  print(c,p.rookie?'Generated':name.slice(0,Math.max(0,split)),453,153,1.87,P.ice,'left',156,true)
  print(c,p.rookie?name:name.slice(split+1),453,174,2.2,P.white,'left',156,true,true)
  print(c,ratingLabel(name,overall(bio)),453,203,3.8,P.mint,'left',58,true,true)
  print(c,'OVR',516,206,1.45,P.mint)
  print(c,ratingLabel(name,specialties[specialty(p)][0]),516,224,1.64,P.white,'left',97,true)
  const stats=['SPD','JMP','SHT','POP','DEF','CTL','STA']
  box(c,341,254,278,23,P.steel)
  for(const [i,label] of stats.entries()){
    const x=360+i*40
    print(c,label,x,260,1.45,P.ice,'center')
    print(c,ratingLabel(name,bio[2+i] as number),x,285,1.96,i===6?P.yellow:P.white,'center')
  }
  box(c,341,307,278,1,P.steel)
  if(id===undefined){
    print(c,'Jersey',350,320,1.5,P.ice)
    print(c,'#'+bio[1],610,319,1.72,P.white,'right',75,true)
    print(c,'Signature',350,341,1.5,P.ice)
    print(c,bio[9],610,340,1.72,P.white,'right',152,true)
    print(c,'Franchise draft pool',480,363,1.54,P.mint,'center',260,true)
    return
  }
  const s=v.seasons.current!,f=s.franchise!,cut=f.phase==='cuts'
  print(c,'Captain',350,318,1.41,P.yellow)
  print(c,captainBio(s.team,f)[0],610,318,1.52,P.white,'right',187,true)
  print(c,'Roster',350,340,1.41,P.ice)
  print(c,(f.members[s.team].length+1)+' / '+rosterLimit,610,339,1.62,P.white,'right')
  const chosen=f.picks.filter((name,i)=>name&&pickTeam(f,i)===s.team)
  const note=name===FREDDIE?'100 OVR  •  Leaves after Finals':
    f.members[s.team].includes(name)||name===captainBio(s.team,f)[0]?careerLabel(f,name,s.team):
    cut?'Captain protected':name===MYSTERY_PLAYER?'Stats change every game':
    !canPass(f)?'Draft your second starter':chosen.length?'Last pick  '+chosen.at(-1):
    f.year===1?'First pick starts with captain':'Your roster carries over'
  print(c,note,480,362,1.48,P.mint,'center',263,true)
}

function playerList(v:View,l:Layer,list:Bio[],title:string,f?:Franchise){
  const c=v.ctx,page=Math.floor(l.row/pageSize),start=page*pageSize
  panel(c,16,141,314,297,P.night)
  box(c,20,145,306,24,P.steel)
  print(c,title+'  '+list.length,28,151,1.55,P.white,'left',174,true,true)
  print(c,l.tab===1?'Club':'Role',242,152,1.43,P.ice,'center')
  print(c,'OVR',303,152,1.43,P.mint,'center')
  for(let i=start;i<Math.min(start+pageSize,list.length);i++){
    const bio=list[i],name=bio[0],y=171+(i-start)*25,selected=i===l.row,passed=l.tab===1&&f?.picks[i]===null
    const ink=selected?P.night:P.white
    if(selected)bevel(c,20,y,306,25,true)
    else box(c,20,y,306,24,i%2?P.navy:'#102956')
    print(c,String(i+1),45,y+7,1.42,selected?P.navy:P.muted,'right',23)
    print(c,passed?'Passed':name,51,y+6,1.56,ink,'left',149,true)
    const role=l.tab===1&&f?teams[pickTeam(f,i)].short:l.tab===2&&!i?'Captain':
      ratingLabel(name,specialties[bioSpecialty(bio)][0])
    print(c,role,242,y+7,1.39,selected?P.navy:P.ice,'center',63)
    print(c,passed?'-':ratingLabel(name,overall(bio)),303,y+6,1.73,selected?P.night:P.mint,'center',36,true)
    area(v,i,20,y,306,25,'courts')
  }
  if(!f){
    const pages=Math.ceil(list.length/pageSize)
    if(pages>1){
      for(const dir of [-1,1]){
        const x=dir<0?20:253
        bevel(c,x,399,73,35)
        chevron(c,x+36,416,dir,P.yellow,6)
        area(v,-1,x,399,73,35,dir<0?'left':'right')
      }
    }
    print(c,'Page '+(page+1)+' / '+pages,173,411,1.6,P.ice,'center',150,true)
    return
  }
  bevel(c,20,399,145,35)
  chevron(c,35,416,-1,P.yellow,5);chevron(c,149,416,1,P.yellow,5)
  print(c,(page+1)+' / '+Math.ceil(list.length/pageSize),92,411,1.53,P.white,'center')
  area(v,-1,20,399,72,35,'left');area(v,-1,92,399,73,35,'right')
}

export function drawExtras(v:View){
  const {ctx:c,layer:l}=v,count=extraPlayers.length
  mast(c,'Extras')
  panel(c,16,82,608,52,P.night)
  stripe(c,24,87,214,40,P.blue)
  stripe(c,240,87,7,40,P.yellow)
  print(c,'Extra players',137,99,2.23,P.white,'center',197,true,true)
  print(c,'Franchise Mode   •   NDL Draft',601,101,1.73,P.ice,'right',332,true)
  if(count){
    playerList(v,l,extraPlayers,'Players')
    playerCard(v,extraPlayers[l.row])
  }else{
    panel(c,16,141,608,244,P.night)
    // A stack of unissued NDL cards, with no invented roster entries.
    for(const [i,color] of [P.red,P.blue,P.yellow].entries()){
      const x=258+23*i,y=182-9*i
      panel(c,x,y,80,90,P.steel,color)
      box(c,x+6,y+7,66,51,P.navy)
      stripe(c,x+10,y+7,16,51,P.blue)
      stripe(c,x+29,y+7,4,51,P.bright)
      box(c,x+6,y+62,66,20,color)
      print(c,'NDL',x+39,y+66,1.75,P.night,'center',56,true,true)
      if(i===2)print(c,'?',x+39,y+14,5.3,P.white,'center',56,true,true)
    }
    print(c,'No extra players yet',320,294,2.38,P.yellow,'center',552,true,true)
    print(c,'New players will appear here and join the next draft.',320,330,1.63,P.white,'center',555)
    print(c,'Drafts already in progress keep their player pool.',320,353,1.48,P.ice,'center',555)
  }
  const x=count?337:16,w=count?287:608
  bevel(c,x,391,w,47,true)
  print(c,'Back to save slots',x+w/2,406,2,P.night,'center',w-22,true,true)
  area(v,-1,x,391,w,47,'back')
  const guide=count?'↑ ↓ PLAYER   '+(count>pageSize?'← → PAGE   ':''):''
  footer(v,v.input.device==='touch'?(count?'Tap a player to see ratings':'Tap to return'):guide+'ENTER  RETURN')
}

export function drawDraft(v:View,l=v.layer){
  const c=v.ctx,s=v.seasons.current!,f=s.franchise!,team=teams[s.team],cut=f.phase==='cuts'
  const round=Math.floor(f.picks.length/f.order.length)+1
  mast(c,cut?'Roster cuts':'NDL Draft')
  stripe(c,193,20,86,30,P.blue)
  print(c,'Year '+f.year,240,28,1.82,P.white,'center',76,true,true)
  bevel(c,291,14,105,42)
  const trade=v.input.device==='touch'?'Trade':v.input.device==='pad'?'LB Trade':'T Trade'
  print(c,trade,344,29,1.72,P.yellow,'center',90,true,true)
  area(v,-1,291,14,105,42,'trade')
  panel(c,16,82,608,52,P.night)
  box(c,20,86,316,43,team.color)
  box(c,20,86,58,43,P.navy)
  badge(c,team,49,107,.94)
  print(c,teamLabel(team),88,93,1.88,team.ink,'left',238,true,true)
  const retired=f.retirements?.filter(r=>r.team===s.team&&r.year===f.year-1)
  const message=retired?.length===1?retired[0].name+' retired':retired?.length?retired.length+' players retired':
    f.members[s.team].includes(FREDDIE)?'Freddie Johnson  •  One season':'On the clock'
  print(c,cut?'Choose your cuts':message,88,113,1.36,team.ink,'left',227,true)
  const status=cut?'Cut '+(f.members[s.team].length+1-rosterLimit)+' to reach '+rosterLimit:
    'Round '+round+' / '+draftRounds(f.year)+'   •   Pick '+(f.picks.length+1)
  print(c,status,478,92,1.85,P.yellow,'center',270,true,true)
  const via=originalPick(f.order,f.picks.length)
  const info=!v.seasons.saved?'Session only':cut?'Released players leave the league':
    via!==s.team?'Pick from '+teamLabel(teams[via]):
    f.development?'New rookies   •   '+rookieRange(f.year).join('-')+' OVR':'Snake draft'
  print(c,info,478,114,1.36,P.ice,'center',270)
  const list=rows(v,l.tab)
  const title=l.tab===1?'Draft results':l.tab===2?'Your roster':cut?'Eligible cuts':'Available'
  playerList(v,l,list,title,f)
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
  const action=!l.tab&&canPass(f)?'Pass':l.tab===1&&f.picks[l.row]?'Stage':''
  const w=action?188:287
  bevel(c,337,391,w,47,true)
  print(c,l.tab?'Back to list':cut?'Release player':'Draft player',337+w/2,406,2.15,P.night,'center',w-18,true,true)
  area(v,-1,337,391,w,47)
  if(action){
    bevel(c,529,391,95,47)
    const label=(v.input.device==='touch'?'':v.input.device==='pad'?'Y ':'R ')+action
    print(c,label,576,407,1.79,P.white,'center',79,true)
    area(v,-1,529,391,95,47,'view')
  }
  const more=v.input.device==='pad'?'X':'E'
  footer(v,v.input.device==='touch'?'Tap a player to see ratings':'↑ ↓ PLAYER   ← → PAGE   '+more+' LISTS   ENTER SELECT')
}
