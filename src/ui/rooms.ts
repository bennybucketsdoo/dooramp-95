import type { App } from '../app.ts'
import { seatColors } from '../art/seats.ts'
import { courtChoices, courts } from '../courts.ts'
import { teams } from '../fixture.ts'
import { bios, teamLabel } from '../game/roster.ts'
import { canPick, canStart, capacity, overtimes, quarters, type Room, type Settings } from '../online/protocol.ts'
import type { TeamId } from '../shared.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import type { Nav } from './input.ts'
import { button, row } from './menu.ts'
import { formatName, formats } from './multiplayer.ts'
import { P, bevel, box, chevron, dim, panel, print, stripe } from './pixel.ts'
import { coachingNav, coachingOverlay } from './roomCoach.ts'
import { cycle } from './settings.ts'
import { area, type View } from './view.ts'

const descriptions={
  versus:'One friend on each team with a CPU teammate.',
  coop:'Two friends on one team against two CPU players.',
  duos:'Four friends. Each controls one position.',
}
const difficulty={rookie:'EASY',pro:'NORMAL',allstar:'HARD'}
const internet='Internet  •  PeerJS'
const privacy='Trusted friends only. Other players may see your IP address.'
const connecting='Connecting...   Back to cancel'
const codeOnly=(invite:string)=>invite.length===6
const time=(seconds:number)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
const court=(s:Settings)=>s.court==='home'?'Home Court':s.court==='away'?'Away Court':
  s.court==='random'?'Random':courts[s.court].name
export function onlineHome(v:View){
  const {ctx:c,layer:l,online:o}=v
  mast(c,'ONLINE')
  stripe(c,22,88,176,24,P.red)
  print(c,'PRIVATE ROOMS',111,94,1.8,P.white,'center',153,true,true)
  print(c,'ONE PLAYER PER DEVICE',614,94,1.63,P.ice,'right',340)
  formats.forEach((mode,i)=>{
    const x=19+203*i,sel=l.tab===i
    bevel(c,x,125,196,38,sel)
    print(c,formatName[mode],x+98,135,2.25,sel?P.night:P.white,'center',150,true,true)
    if(sel)chevron(c,x+20,144,1,P.night,6)
    area(v,-10-i,x,125,196,38)
  })
  print(c,descriptions[formats[l.tab]],320,177,1.62,P.white,'center',590)
  panel(c,19,205,602,126,P.night)
  const resume=o.rejoinLink
  const rows=['HOST GAME',resume?'REJOIN GAME':'JOIN ROOM','ROOM SERVICE']
  rows.forEach((name,i)=>{
    const x=26+i%2*296,y=212+Math.floor(i/2)*55
    button(v,i,name,x,y,i===2?587:291,49)
  })
  stripe(c,22,347,135,22,P.steel)
  print(c,'ROOM SERVICE',94,352,1.55,P.ice,'center',123,true)
  const direct=o.address==='auto'
  print(c,direct?internet:o.address,614,351,1.7,direct?P.cyan:P.white,'right',435,true)
  const message=o.connecting?connecting:o.error||
    ['Your browser hosts. A friend can take over if you drop.',resume?'Return to your position or enter a different code.':'Enter the six-character code or paste an invite link.',
      direct?'Internet is on. Select to use a custom address.':'Enter AUTO to switch back to Internet.'][l.row]
  print(c,message,320,389,1.65,o.error?P.yellow:P.mint,'center',593,true)
  print(c,direct?privacy:'Friends on the same room service only need the code.',320,418,1.45,P.ice,'center',570)
  footer(v,o.connecting?'ESC  CANCEL':'← → MODE    ↑ ↓ CHOOSE    ENTER SELECT')
}

function editorPage(v:View){
  const {ctx:c,layer:l,online:o}=v
  const share=l.page==='invite',join=l.page==='join'
  const code=share && codeOnly(v.editing),direct=o.address==='auto'
  const auto=v.editing.trim().toLowerCase()==='auto'
  const resume=join && v.editing!=='' && v.editing===o.rejoinLink
  mast(c,share?'INVITE':resume?'REJOIN GAME':join?'JOIN ROOM':'ROOM SERVICE')
  panel(c,27,111,586,272,P.night)
  const title=code?'YOUR ROOM CODE':share?'ROOM CODE   '+o.room?.code:join?'ROOM CODE OR INVITE LINK':'INTERNET OR CUSTOM SERVICE'
  print(c,title,320,135,2.2,P.yellow,'center',528,true,true)
  const details=code?'Send this code to trusted friends.':share?'Share this link or code with trusted friends.':
    resume?'Confirm to reclaim your spot or paste another invite.':join?'Enter all six characters or paste the whole link.':
    'Type AUTO for Internet or paste a room service address.'
  print(c,details,320,169,1.5,P.silver,'center',532)
  box(c,47,205,546,54,P.steel)
  const context=code?'Choose Online, then Join Room and enter the code.':
    share?'The link opens the game with the code filled in.':
    join?direct?internet:'Room service   '+o.address:
    auto?internet:'Example   http://192.168.1.20:9595'
  print(c,o.error||context,320,276,1.5,o.error?P.yellow:P.ice,'center',548)
  const action=code?'COPY CODE':share?'COPY LINK':resume?'REJOIN GAME':join?'JOIN ROOM':auto?'USE INTERNET':'SAVE ADDRESS'
  button(v,0,o.connecting?'CONNECTING...':action,145,311,350,46)
  const hint=o.connecting?connecting:share && o.host?'Your browser hosts the match. Keep this tab open.':
    (share||join?direct:auto)?privacy:'Everyone must use the same room service for codes to work.'
  print(c,hint,320,409,1.45,P.ice,'center',591)
  footer(v,o.connecting?'ESC  CANCEL':'ENTER SELECT')
}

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
    const i=s.mode==='versus'?(j?-1:t):t*2+j
    const y=193+40*j,member=r.members.find(m=>m.seat===i),you=member?.id===o.id
    const cpu=i<0||i>=capacity(s.mode)
    const status=cpu?'CPU':!member?'OPEN':member.ready?'READY':member.id===r.host?'HOST':'WAIT'
    const ink=cpu?P.muted:seatColors[i]
    box(c,x+6,y,286,37,you?P.steel:P.night)
    stripe(c,x+13,y+6,45,24,ink)
    print(c,cpu?'CPU':'P'+(i+1),x+36,y+12,1.65,P.night,'center',35,true)
    print(c,roster[s.lineups[t][j]][0],x+68,y+12,1.57,P.white,'left',143)
    print(c,status,x+281,y+(member?5:12),1.54,member?.ready?P.mint:you?P.yellow:P.ice,'right',62,true)
    if(member)latency(v,i,x+223,y+20,true)
    if(!cpu&&!member)area(v,8+i,x+6,y,286,37)
  }
}
function roomPage(v:View){
  const {ctx:c,online:o}=v,r=o.room!,s=r.settings
  mast(c,'GAME ROOM')
  stripe(c,20,86,89,29,P.red)
  print(c,'CODE',66,93,2,P.white,'center',75,true,true)
  print(c,r.code,124,89,3.2,P.yellow,'left',160,true)
  print(c,formatName[s.mode]+'   /   '+r.members.length+' OF '+capacity(s.mode),382,96,1.6,P.ice,'center',192,true)
  button(v,4,'INVITE',488,84,134,35)
  sidePanel(v,r,0);sidePanel(v,r,1)
  const rules=s.rules==='league'?time(s.quarter)+' QTR  '+time(s.overtime)+' OT':'TO 7'
  print(c,[court(s),s.rules,rules,difficulty[s.difficulty]+' CPU','BEN '+(s.benny?'ON':'OFF')].join('  •  '),
    320,290,1.51,P.silver,'center',601)
  button(v,3,'MATCH SETTINGS',19,319,195,40)
  button(v,5,'CHANGE POSITION',222,319,196,40)
  button(v,7,'MY SETTINGS',426,319,195,40)
  button(v,0,o.member?.ready?'UNREADY':'READY UP',19,366,293,43)
  button(v,6,o.host?'START GAME':'LEAVE ROOM',327,366,294,43)
  const share=codeOnly(o.link)?'SHARE YOUR ROOM CODE':'SHARE YOUR CODE OR INVITE LINK'
  const hint=canStart(r)?o.host?'ALL READY   •   KEEP THIS TAB OPEN':'ALL READY   •   WAITING FOR HOST':
    r.members.length<capacity(s.mode)?o.host?share:'WAITING FOR PLAYERS':'EVERYONE MUST READY UP'
  print(c,'YOU   P'+(o.member!.seat+1)+(o.host?'   HOST':'')+'     /     '+hint,320,422,1.6,P.mint,'center',597,true)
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
  print(c,help,320,411,1.65,P.yellow,'center',580,true)
  footer(v,'↑ ↓ CHOOSE    ← → CHANGE    ENTER NEXT')
}
function adjustRoom(app:App,d:number){
  const v=app.v,o=v.online,r=o.room!,s=r.settings,index=v.layer.row
  const patch:Partial<Settings>={}
  if(index<firstStarter&&!o.host){app.notify('ONLY THE HOST CAN CHANGE RULES');return}
  switch(index){
    case 0:patch.mode=cycle(formats,s.mode,d);break
    case 1:patch.court=cycle([...courtChoices],s.court,d);break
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
    case 'join':case 'server':case 'invite':editorPage(v);return true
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

export function openEditor(app:App,page:'join'|'server'|'invite',text:string){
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
      if(key==='up'||key==='down')move(3)
      if(ok){
        if(l.row===0)o.create(formats[l.tab])
        if(l.row===1)openEditor(app,'join',o.rejoinLink)
        if(l.row===2)openEditor(app,'server',o.address)
      }
    }
    return true
  }
  if(l.page==='server'||l.page==='join'||l.page==='invite'){
    if(key==='back'){
      if(o.connecting)o.close()
      o.error=''
      app.back()
    }else if(ok&&!o.connecting){
      try{
        if(l.page==='join')o.join(v.editing)
        else if(l.page==='server'){o.setAddress(v.editing);o.error='';app.back()}
        else void copyInvite(app)
      }catch(e){o.error=e instanceof TypeError?'Invalid address':(e as Error).message}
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
async function copyInvite(app:App){
  const text=app.v.editing,code=codeOnly(text)
  const copied=code?'ROOM CODE COPIED':'INVITE LINK COPIED'
  try{
    await navigator.clipboard.writeText(text)
    app.notify(copied)
  }catch{
    const input=document.querySelector<HTMLInputElement>('#room-entry')
    input?.focus();input?.select()
    app.notify(document.execCommand?.('copy')?copied:code?'SELECT THE CODE AND COPY IT':'SELECT THE LINK AND COPY IT')
  }
}
