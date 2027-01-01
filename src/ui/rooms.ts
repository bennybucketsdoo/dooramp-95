import type { App } from '../app.ts'
import { seatColors } from '../art/seats.ts'
import { courtChoices, courts } from '../courts.ts'
import { teams } from '../fixture.ts'
import { bios, teamLabel } from '../game/roster.ts'
import { canPick, canStart, capacity, hostHasTitle, overtimes, quarters, type Room, type Settings } from '../online/protocol.ts'
import type { TeamId } from '../shared.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import type { Nav } from './input.ts'
import { button, row } from './menu.ts'
import { formatName, formats } from './multiplayer.ts'
import { codeOnly, editorPage, onlineHome, roomSeat } from './onlineHome.ts'
import { P, box, chevron, dim, panel, print, stripe } from './pixel.ts'
import { coachingNav, coachingOverlay } from './roomCoach.ts'
import { cycle } from './settings.ts'
import { area, type View } from './view.ts'

const difficulty={rookie:'EASY',pro:'NORMAL',allstar:'HARD'}
const time=(seconds:number)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
const court=(s:Settings)=>s.court==='home'?'Home Court':s.court==='away'?'Away Court':
  s.court==='random'?'Random':courts[s.court].name
function latency(v:View,seat:number,x:number,y:number,unit:boolean){
  const c=v.ctx,ms=v.online.pings[seat]
  const bars=ms==null?0:ms<80?3:ms<160?2:1
  const color=bars===3?P.mint:bars===2?P.yellow:bars===1?P.orange:P.muted
  for(let n=0;n<3;n++)box(c,x+4*n,y+7-3*n,3,4+3*n,n<bars?color:P.steel)
  const label=ms==null?'--':ms>999?'999+':String(ms)
  print(c,label+(unit?' MS':''),x+14,y+1,1.32,color,'left',unit?48:27,true)
}
function pings(v:View){
  const {ctx:c,game:g}=v,seats=g.seats
  if(!seats)return
  const room=v.online.room,host=room?.members.find(m=>m.id===room.host)?.seat
  const w=seats.length*48+26,x=630-w
  panel(c,x,9,w,33,P.night)
  seats.forEach((s,i)=>{
    const left=x+6+i*48,local=i===v.remoteSeat
    if(local)box(c,left-3,12,45,27,P.steel)
    const label=i===host?' HOST':local?' YOU':''
    print(c,'P'+(i+1)+label,left,13,1.22,seatColors[i],'left',40,true)
    if(!s.connected)print(c,'CPU',left,26,1.22,P.muted)
    else latency(v,i,left,24,false)
  })
  print(c,'MS',623,25,1.25,P.ice,'right',17,true)
}
function sidePanel(v:View,r:Room,t:TeamId){
  const {ctx:c,layer:l,online:o}=v,s=r.settings
  const x=17+308*t,team=teams[t?s.away:s.home],picked=l.row===1+t,roster=bios(team)
  const captain=canPick(r,o.id,t)
  panel(c,x,131,299,148,P.navy,picked?P.yellow:P.edge)
  box(c,x+4,135,290,54,team.color)
  badge(c,team,x+46,162,1.1)
  print(c,(t?'AWAY':'HOME')+(captain?'   /   YOUR PICK':''),x+78,143,1.36,team.ink,'left',184,true)
  print(c,teamLabel(team),x+78,163,1.83,team.ink,'left',191,true,true)
  if(captain){
    area(v,1+t,x+4,135,290,54)
    for(const dir of [-1,1]){
      const center=x+(dir<0?16:282)
      chevron(c,center,161,dir,team.ink,6)
      area(v,1+t,center-13,135,28,54,dir<0?'left':'right')
    }
  }
  for(const j of [0,1]){
    const i=roomSeat(s.mode,t,j)
    const y=193+40*j,member=r.members.find(m=>m.seat===i),you=member?.id===o.id
    const cpu=i<0
    const open=!cpu&&!member,focus=open&&l.row===8+i
    const ink=cpu?P.muted:seatColors[i]
    const name=roster[s.lineups[t][j]][0]
    box(c,x+6,y,286,37,focus?P.yellow:you?P.steel:P.night)
    stripe(c,x+11,y+5,45,26,focus?P.navy:ink)
    print(c,cpu?'CPU':'P'+(i+1),x+38,y+12,1.65,focus?P.white:P.night,'center',35,true)
    if(member){
      const role=you?(o.host?'YOU / HOST':'YOU'):member.id===r.host?'HOST':'GUEST'
      print(c,role,x+69,y+4,1.26,ink,'left',140)
      print(c,name,x+69,y+18,1.6,P.white,'left',142)
      print(c,member.ready?'READY':'WAITING',x+282,y+5,1.45,member.ready?P.mint:P.ice,'right',65,true)
      latency(v,i,x+222,y+20,true)
    }else{
      print(c,name,x+69,y+12,1.6,focus?P.night:cpu?P.muted:P.white,'left',cpu?212:150)
      if(open){
        print(c,'OPEN',x+282,y+12,1.55,focus?P.night:P.cyan,'right',60,true)
        area(v,8+i,x+6,y,286,37)
      }
    }
  }
}
function roomPage(v:View){
  const {ctx:c,online:o}=v,r=o.room!,s=r.settings
  const size=capacity(s.mode),ready=r.members.filter(m=>m.ready).length
  mast(c,'GAME LOBBY')
  panel(c,17,80,462,44,P.night)
  stripe(c,21,84,87,35,P.red)
  print(c,'CODE',70,94,2,P.white,'center',75,true,true)
  print(c,r.code,130,90,3.2,P.yellow,'left',157,true,false,3)
  box(c,286,87,2,29,P.steel)
  print(c,formatName[s.mode],303,87,1.8,P.white,'left',145,true,true)
  for(let i=0;i<size;i++){
    const shade=i<ready?P.mint:i<r.members.length?P.edge:P.steel
    box(c,303+i*18,106,15,8,shade)
  }
  print(c,ready+'/'+size+' READY',466,105,1.46,ready===size?P.mint:P.ice,'right',86)
  button(v,4,'INVITE',486,80,137,44)
  sidePanel(v,r,0);sidePanel(v,r,1)
  const rules=s.rules==='league'?time(s.quarter)+' QTR  '+time(s.overtime)+' OT':'TO 7'
  print(c,[court(s),s.rules,rules,difficulty[s.difficulty]+' CPU','BEN '+(s.benny?'ON':'OFF')].join('  •  '),
    320,290,1.51,P.silver,'center',601)
  button(v,3,'MATCH SETTINGS',19,319,195,40)
  button(v,5,'CHANGE POSITION',222,319,196,40)
  button(v,7,'MY SETTINGS',426,319,195,40)
  button(v,0,o.member?.ready?'UNREADY':'READY UP',19,366,293,43)
  const start=canStart(r)
  if(o.host&&!start&&v.layer.row!==6){
    panel(c,327,366,294,43,P.night,P.steel)
    print(c,'START GAME',474,380,2,P.muted,'center',228,true,true)
    area(v,6,327,366,294,43)
  }else button(v,6,o.host?'START GAME':'LEAVE ROOM',327,366,294,43)
  const hint=start?o.host?'All ready  •  Start the game when you want':'All ready  •  Waiting for host':
    r.members.length<size?o.host?'Choose Invite to bring your friends in':'Waiting for players':
    o.member?.ready?'Waiting for everyone to ready up':'Choose Ready Up when your team is set'
  print(c,hint,320,422,1.65,start?P.mint:P.ice,'center',597,true)
  footer(v,'↑ ↓ CHOOSE    ← → TEAM    ENTER SELECT')
  box(c,514,449,126,31,P.black)
  print(c,v.input.device==='touch'?'LEAVE':v.input.device==='pad'?'B LEAVE':'ESC LEAVE',577,459,1.52,P.yellow,'center',111,true)
  area(v,-1,514,448,126,32,'back')
}
const firstStarter=7
function roomSettings(v:View){
  const {ctx:c,online:o,layer:l}=v,r=o.room!,s=r.settings
  mast(c,'MATCH SETTINGS')
  const list=[
    ['FORMAT',formatName[s.mode]],['COURT',court(s)],['RULES',s.rules],
    ['QUARTER',s.rules==='classic'?'N/A':time(s.quarter)],['OVERTIME',s.rules==='classic'?'N/A':time(s.overtime)],
    ['CPU',difficulty[s.difficulty]],['BEN RULE',s.benny?'ON':'OFF'],
  ]
  for(const t of [0,1] as const){
    const team=teams[t?s.away:s.home],roster=bios(team)
    for(const j of [0,1])list.push([team.short+'  /  STARTER '+(j+1),roster[s.lineups[t][j]][0]])
  }
  list.forEach(([name,value],i)=>{
    const allowed=i<firstStarter?o.host && value!=='N/A':canPick(r,o.id,i-firstStarter<2?0:1)
    row(v,i,name,value,23,84+i*28,594,28,allowed)
  })
  const help=l.row>=firstStarter?'TEAM CAPTAINS PICK STARTERS':
    list[l.row][1]==='N/A'?'CLASSIC HAS NO GAME CLOCK':
    o.host?'CHANGES CLEAR EVERYONE’S READY STATUS':'THE HOST SETS MATCH RULES'
  print(c,v.now<v.tipUntil?v.tip:help,320,411,1.65,P.yellow,'center',580,true)
  footer(v,'↑ ↓ CHOOSE    ← → CHANGE    ENTER NEXT')
}
function adjustRoom(app:App,d:number){
  const v=app.v,o=v.online,r=o.room!,s=r.settings,index=v.layer.row
  const patch:Partial<Settings>={}
  if(index<firstStarter&&!o.host){app.notify('ONLY THE HOST CAN CHANGE RULES');return}
  switch(index){
    case 0:patch.mode=cycle(formats,s.mode,d);break
    case 1:{
      const choices=[...courtChoices]
      patch.court=cycle(choices,s.court,d)
      if(patch.court==='winterdome'&&!hostHasTitle(r)){
        app.notify('WINTERDOME  •  WIN THE GRAND FINALS IN FRANCHISE')
        patch.court=cycle(choices,patch.court,d)
      }
      break
    }
    case 2:patch.rules=s.rules==='league'?'classic':'league';break
    case 3:if(s.rules==='classic')return
      patch.quarter=cycle(quarters,s.quarter,d);break
    case 4:if(s.rules==='classic')return
      patch.overtime=cycle(overtimes,s.overtime,d);break
    case 5:patch.difficulty=cycle(['rookie','pro','allstar'] as const,s.difficulty,d);break
    case 6:patch.benny=!s.benny;break
    default:{
      const slot=index-firstStarter,t=slot<2?0:1,j=slot%2
      if(!canPick(r,o.id,t)){app.notify('TEAM CAPTAIN PICKS STARTERS');return}
      const team=teams[t?s.away:s.home],options=bios(team).map((_,i)=>i)
      patch.lineups=structuredClone(s.lineups)
      const pair=patch.lineups[t],into=cycle(options,pair[j],d)
      if(pair[1-j]===into)pair[1-j]=pair[j]
      pair[j]=into
    }
  }
  o.send({type:'settings',patch})
}

export function roomScreen(v:View){
  switch(v.layer.page){
    case 'online':onlineHome(v);return true
    case 'room':roomPage(v);return true
    case 'roomSettings':roomSettings(v);return true
    case 'join':case 'invite':editorPage(v);return true
  }
  return false
}
export function networkOverlay(v:View){
  const {ctx:c,online:o,game:g}=v
  if(o.migrating && !o.reconnecting){
    dim(c,.56)
    panel(c,120,153,400,158,P.night)
    const seat=o.room!.members.find(m=>m.id===o.room!.host)!.seat
    print(c,'HOST CHANGE   /   PAUSED',320,170,2.15,P.yellow,'center',369,true,true)
    print(c,o.host?'YOU ARE THE NEW HOST':'P'+(seat+1)+' IS THE NEW HOST',320,201,1.92,seatColors[seat],'center',340,true)
    print(c,o.countdown?'RESUMING IN '+o.countdown:'SYNCING MATCH...',320,248,2.67,P.white,'center',336,true)
    return
  }
  if(v.layer.page==='game' && !o.reconnecting)pings(v)
  if(!o.reconnecting && coachingOverlay(v))return
  if(o.reconnecting||o.countdown>0){
    dim(c,.38)
    panel(c,137,158,366,127,P.night)
    print(c,'P'+(v.remoteSeat!+1)+'   /   '+g.players[g.seats![v.remoteSeat!].player].name,320,178,2.05,seatColors[v.remoteSeat!],'center',326,true)
    print(c,o.reconnecting?'RECONNECTING...':String(o.countdown),320,o.reconnecting?225:211,o.reconnecting?2.45:7,P.white,'center',327,true,true)
  }
}

export function openEditor(app:App,page:'join'|'invite',text:string){
  app.v.editing=text
  app.v.online.error=''
  app.go(page)
}
export function roomNav(app:App,key:Nav){
  const v=app.v,{online:o,layer:l}=v,r=o?.room
  const ok=key==='ok'||key==='start',side=key==='left'||key==='right'
  const d=key==='up'||key==='left'||key==='prev'?-1:1
  const move=(n:number)=>{l.row=(l.row+d+n)%n}
  if(l.page==='online'){
    if(key==='back'){o.close();app.back()}
    else if(!o.connecting){
      if(side||key==='next'||key==='prev')l.tab=(l.tab+d+formats.length)%formats.length
      if(key==='up'||key==='down')move(2)
      if(ok){
        if(l.row===0)o.create(formats[l.tab])
        if(l.row===1)openEditor(app,'join',o.rejoinLink)
      }
    }
    return true
  }
  if(l.page==='join'||l.page==='invite'){
    if(key==='back'){
      if(o.connecting)o.close()
      o.error=''
      app.back()
    }else if(l.page==='invite'&&!codeOnly(v.editing)&&(side||key==='up'||key==='down'||key==='prev'||key==='next')){
      move(2)
    }else if(ok&&!o.connecting){
      try{
        if(l.page==='join')o.join(v.editing)
        else void copyInvite(app,l.row===1?r!.code:v.editing)
      }catch(e){o.error=e instanceof TypeError?'Enter a valid room code or invite link':(e as Error).message}
    }
    return true
  }
  if(!r)return false
  if(l.page==='roomSettings'){
    if(key==='back')app.back()
    else if(side||ok)adjustRoom(app,d)
    else if(['up','down','next','prev'].includes(key))move(firstStarter+4)
    return true
  }
  if(l.page==='room'){
    if(key==='back'){app.leaveRoom();return true}
    if(key==='down'||key==='up'||key==='next'||key==='prev')move(8)
    if(ok||side){
      if(l.row===0&&ok)o.send({type:'ready',ready:!o.member?.ready})
      else if(l.row===1||l.row===2){
        const t=l.row===1?0:1
        if(!canPick(r,o.id,t)){app.notify('THE CAPTAIN PICKS THIS TEAM');return true}
        const field=t?'away':'home'
        o.send({type:'settings',patch:{[field]:cycle(teams.map((_,i)=>i),r.settings[field],d)}})
      }else if(l.row===3)app.go('roomSettings')
      else if(l.row===4)openEditor(app,'invite',o.link)
      else if(l.row===7)app.go('options')
      else if(l.row===5 || l.row>=8){
        const size=capacity(r.settings.mode),current=o.member!.seat
        const free=Array.from({length:size},(_,i)=>(current+d*(i+1)+size)%size).find(i=>!r.members.some(m=>m.seat===i))
        const seat=l.row>=8?l.row-8:free
        l.row=5
        if(seat==null)app.notify('ALL POSITIONS ARE TAKEN')
        else o.send({type:'seat',seat})
      }else if(l.row===6&&ok){
        if(!o.host)app.leaveRoom()
        else if(!canStart(r))app.notify('EVERY PLAYER MUST BE READY')
        else o.send({type:'start'})
      }
    }
    return true
  }
  return coachingNav(app,key)
}
async function copyInvite(app:App,text:string){
  const code=codeOnly(text)
  const copied=code?'ROOM CODE COPIED':'INVITE LINK COPIED'
  try{
    await navigator.clipboard.writeText(text)
    app.notify(copied)
  }catch{
    const input=document.querySelector<HTMLInputElement>('#room-entry')
    const start=input?.value.lastIndexOf(text)??-1
    if(!input||start<0)return
    input.focus()
    input.setSelectionRange(start,start+text.length)
    app.notify(document.execCommand?.('copy')?copied:code?'COPY THE SELECTED CODE':'COPY THE SELECTED LINK')
  }
}
