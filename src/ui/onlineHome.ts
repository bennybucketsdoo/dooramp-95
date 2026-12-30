import { seatColors } from '../art/seats.ts'
import { capacity } from '../online/protocol.ts'
import type { Multiplayer, TeamId } from '../shared.ts'
import { footer, mast } from './brand.ts'
import { button } from './menu.ts'
import { formatName, formats } from './multiplayer.ts'
import { P, bevel, box, chevron, panel, print, stripe, type Ctx } from './pixel.ts'
import { area, type View } from './view.ts'

const privacy='Invite trusted friends only. Players may see your IP address.'
const connecting='Connecting...   Back to cancel'
export const codeOnly=(invite:string)=>invite.length===6

// The diagrams and the lobby use the same numbering, including the CPU
// partners in Versus and the all-CPU away team in Co-op.
export function roomSeat(mode:Multiplayer,team:TeamId,slot:number){
  const i=mode==='versus'?(slot?-1:team):team*2+slot
  return i<capacity(mode)?i:-1
}

export function jersey(c:Ctx,x:number,y:number,i:number){
  const color=i<0?P.muted:seatColors[i]
  // Sleeves, collar and the shaded side seam.
  box(c,x-11,y+2,22,25,color)
  box(c,x-15,y+5,30,8,color)
  box(c,x-13,y+3,26,9,color)
  box(c,x-10,y,20,4,color)
  box(c,x-7,y,14,2,P.night)
  box(c,x-4,y+2,8,2,P.night)
  box(c,x-15,y+11,4,2,P.white)
  box(c,x+11,y+11,4,2,P.white)
  box(c,x-10,y,3,3,P.white)
  box(c,x+7,y,3,3,P.white)
  box(c,x-11,y+24,22,2,P.white)
  box(c,x+8,y+10,3,17,'#07132d40')
  box(c,x-11,y+12,2,15,'#07132d26')
  if(i<0){
    box(c,x-7,y+9,14,10,P.navy)
    box(c,x-1,y+6,2,4,P.navy)
    for(const dx of [-5,2])box(c,x+dx,y+12,3,3,P.cyan)
  }else print(c,i+1,x,y+7,2,P.night,'center',15,true)
  print(c,i<0?'CPU':'P'+(i+1),x,y+35,1.55,color,'center',34,true)
}

function formatCard(v:View,mode:Multiplayer,index:number){
  const {ctx:c,layer:l}=v,x=18+204*index,selected=l.tab===index
  const edge=selected?P.yellow:P.edge
  panel(c,x,115,196,125,P.night,edge)
  box(c,x+3,118,189,32,selected?P.yellow:P.steel)
  if(selected)chevron(c,x+16,133,1,P.night,6)
  print(c,formatName[mode],x+97,126,2.2,selected?P.night:P.white,'center',140,true,true)
  stripe(c,x+80,163,23,32,'#80243d')
  stripe(c,x+82,163,19,32,P.red)
  print(c,'VS',x+97,173,1.8,P.white,'center',25,true,true)
  for(const team of [0,1] as const){
    for(const j of [0,1])jersey(c,x+22+team*115+35*j,160,roomSeat(mode,team,j))
  }
  const line={versus:'Play a friend',coop:'Team up vs CPU',duos:'Four players'}[mode]
  print(c,line,x+97,217,1.55,selected?P.white:P.ice,'center',178)
  if(!v.online.connecting)area(v,-10-index,x,115,196,125)
}

function action(v:View,row:number,title:string,detail:string){
  const {ctx:c,layer:l,online:o}=v,y=253+79*row
  const active=l.row===row,ink=active?P.night:P.white
  bevel(c,18,y,604,71,active)
  stripe(c,24,y+4,67,61,active?'#b85f13':P.navy,.3)
  stripe(c,95,y+4,3,61,active?P.white:P.edge,.3)
  // Plus for a new room, arrow through a doorway to join.
  box(c,48,y+31,29,7,P.white)
  if(row){
    chevron(c,68,y+34,1,P.white,10)
    box(c,79,y+18,5,33,P.white)
    box(c,65,y+18,15,4,P.white)
    box(c,65,y+47,15,4,P.white)
  }else box(c,59,y+20,7,29,P.white)
  print(c,title,125,y+12,3,ink,'left',423,true,true)
  print(c,detail,125,y+44,1.7,active?P.navy:P.ice,'left',444)
  chevron(c,584,y+34,1,ink,10)
  if(!o.connecting)area(v,row,18,y,604,71)
}

export function onlineHome(v:View){
  const {ctx:c,layer:l,online:o}=v,mode=formats[l.tab]
  mast(c,'ONLINE PLAY')
  stripe(c,20,84,146,23,P.red)
  print(c,'HOST MODE',96,89,1.9,P.white,'center',126,true,true)
  print(c,'One player per device',620,90,1.6,P.ice,'right',347)
  formats.forEach((m,i)=>formatCard(v,m,i))
  action(v,0,o.connecting?'CREATING ROOM...':'HOST GAME',
    'Private '+formatName[mode]+' room for '+capacity(mode)+' players')
  const resume=o.rejoinLink
  action(v,1,resume?'REJOIN GAME':'JOIN ROOM',resume?'Take back your spot or enter a new code':'Enter a code or paste an invite link')
  print(c,o.connecting?connecting:o.error||privacy,320,418,1.55,o.error?P.yellow:P.ice,'center',600)
  footer(v,o.connecting?'ESC  CANCEL':'← → MODE    ↑ ↓ CHOOSE    ENTER SELECT')
}

export function editorPage(v:View){
  const {ctx:c,layer:l,online:o}=v,share=l.page==='invite'
  const link=share&&!codeOnly(v.editing),resume=!share&&!!v.editing&&v.editing===o.rejoinLink
  const title=share?'INVITE FRIENDS':resume?'REJOIN GAME':'JOIN ROOM'
  mast(c,title)
  panel(c,27,98,586,294,P.night)
  stripe(c,199,99,232,28,P.red)
  print(c,share?'ROOM CODE':'PRIVATE ROOM',319,106,2,P.white,'center',210,true,true)
  if(link){
    print(c,o.room!.code,320,143,5.5,P.yellow,'center',490,true,false,12)
  }else{
    const label=share?'Send this code to your friends':resume?'Return to your spot':'Enter code or invite link'
    print(c,label,320,151,2.35,P.white,'center',536,true,true)
  }
  // Native text field over this inset, including on phones (see placeEntry).
  box(c,47,198,546,66,o.error?P.orange:P.steel)
  const hint=link?'The link opens the game with your code filled in.':
    share?'Friends enter this code in Online Play, then Join Room.':
    resume?'You can also enter a different code or invite link.':'Use all six characters or paste the whole link.'
  print(c,o.connecting?connecting:o.error||hint,320,280,1.6,o.error?P.yellow:P.ice,'center',552)
  if(link){
    button(v,0,'COPY LINK',47,315,266,54)
    button(v,1,'COPY CODE',326,315,267,54)
  }else button(v,0,share?'COPY CODE':o.connecting?'CONNECTING...':title,111,315,418,54)
  print(c,share&&o.host?'Keep this tab open while you host.':privacy,320,414,1.52,P.ice,'center',597)
  footer(v,o.connecting?'ESC  CANCEL':link?'← → CHOOSE    ENTER COPY':share?'ENTER COPY':'ENTER JOIN')
}
