import type { App } from '../app.ts'
import { appearance } from '../art/appearance.ts'
import { playerAt, teams } from '../fixture.ts'
import { teamLabel } from '../game/roster.ts'
import { bioSpecialty, specialties } from '../game/specialties.ts'
import { healthReport } from '../health.ts'
import { FREDDIE, HZ, MYSTERY_PLAYER, overall } from '../preset.ts'
import { seasonClubs } from '../season.ts'
import type { Pair } from '../shared.ts'
import { tradeAssets, tradeOpen, tradeReview } from '../trades.ts'
import type { TradeAsset } from '../trades.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import type { Nav } from './input.ts'
import { button } from './menu.ts'
import { portraitStage } from './opening.ts'
import { P, bevel, box, chevron, dim, panel, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { ratingLabel } from './ratings.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

// Only the completed trade changes a save. Keep both sets of terms here so
// declining a counteroffer returns to the user's original selections.
type Offer=Pair<TradeAsset[]>
export interface TradeScreen {
  phase:'select'|'incoming'|'confirm'|'counter'|'accepted'|'declined'
  other:number
  lists:Offer
  selected:Offer
  counter?:Offer
  cursor:Pair<number>
  reviewFrom?:0|1
  message:string
}

const pageSize=7
const column=100,reviewRow=2*column,firstArrow=reviewRow+1
const ready=(t:TradeScreen)=>t.selected.every(side=>side.length>0)

export function openTrades(app:App,preferredClub?:number){
  const s=app.v.seasons.current!
  if(!tradeOpen(s)){app.notify('TRADES CLOSED FOR PLAYOFFS');return}
  const ids=seasonClubs(s).filter(id=>id!==s.team)
  const pending=s.franchise?.offer
  const offer=preferredClub==null||preferredClub===pending?.other?pending:undefined
  const other=offer?.other??ids.find(id=>id===preferredClub)??ids[0]
  app.go('seasonTrade')
  app.v.layer.trade={phase:'select',other,lists:[tradeAssets(s,s.team),tradeAssets(s,other)],
    selected:[[],[]],cursor:[0,0],message:''}
  if(offer){
    const t=app.v.layer.trade
    t.phase='incoming'
    t.selected=[t.lists[0].filter(a=>offer.give.includes(a.key)),t.lists[1].filter(a=>offer.receive.includes(a.key))]
    t.message='Reply before your next game. Back keeps this offer open.'
    app.v.layer.row=1
  }
}

function submit(app:App,t:TradeScreen){
  const {layer,seasons}=app.v,s=seasons.current!
  const [give,receive]=(t.counter??t.selected).map(side=>side.map(a=>a.key))
  const result=tradeReview(s,t.other,give,receive)
  if(result.accepted){
    seasons.trade(t.other,give,receive)
    t.phase='accepted'
    t.message=seasons.saved?'Trade saved. Both teams have been updated.':'Storage unavailable. Trade applies to this session only.'
  }else{
    t.message=result.message
    if(result.counter&&t.phase==='confirm'){
      const {give,receive}=result.counter
      t.counter=[give.map(key=>t.lists[0].find(a=>a.key===key)!),
        receive.map(key=>t.lists[1].find(a=>a.key===key)!)]
      t.phase='counter'
    }else t.phase='declined'
  }
  layer.row=0
}

export function tradeNav(app:App,key:Nav){
  const {layer:l,seasons}=app.v,t=l.trade!,s=seasons.current!
  const ok=key==='ok'||key==='start',vertical=key==='up'||key==='down',side=key==='left'||key==='right'
  if(t.phase==='incoming'){
    if(key==='back'){app.back();return}
    if(vertical||side){l.row=(l.row+(key==='up'||key==='left'?2:1))%3;return}
    if(!ok)return
    if(l.row===0){seasons.declineOffer();app.back();app.notify('OFFER DECLINED');return}
    if(l.row===2){submit(app,t);return}
    t.phase='select'
    t.message=''
    l.row=0
    return
  }
  if(t.phase!=='select'){
    const result=t.phase==='accepted'||t.phase==='declined'
    if(!result&&(vertical||side)){l.row=1-l.row;return}
    if(!ok&&key!=='back')return
    if(t.phase==='accepted'){app.back();return}
    if(ok&&!result&&l.row===1){submit(app,t);return}
    t.phase='select'
    t.counter=undefined
    l.row=column+t.cursor[1]
    return
  }
  if(key==='back'){app.back();return}
  if(key==='prev'||key==='next'||key==='extra'){
    const ids=seasonClubs(s).filter(id=>id!==s.team)
    t.other=ids[(ids.indexOf(t.other)+ids.length+(key==='prev'?-1:1))%ids.length]
    t.lists[1]=tradeAssets(s,t.other)
    t.selected[1]=[]
    t.cursor[1]=0
    l.row=column
    return
  }
  if(key==='view'||(ok&&l.row===reviewRow)){
    if(!ready(t)){app.notify('PICK AT LEAST ONE ITEM ON EACH SIDE');return}
    t.phase='confirm'
    l.row=0
    return
  }
  // The mouse sets layer.row on hover. Remember a separate cursor in each
  // column so a page change on one side keeps the other comparison visible.
  if(l.row>=firstArrow&&ok){
    const arrow=l.row-firstArrow,which=Math.floor(arrow/2)
    const pages=Math.ceil(t.lists[which].length/pageSize)
    if(pages<2)return
    const page=Math.floor(t.cursor[which]/pageSize)
    t.cursor[which]=((page+pages+(arrow%2?1:-1))%pages)*pageSize
    l.row=which*column+t.cursor[which]
    return
  }
  if(l.row===reviewRow||l.row>=firstArrow){
    if(!side&&!vertical)return
    if(l.row===reviewRow&&vertical){
      // Complete the wrap in the same column after crossing Review.
      const which=t.reviewFrom??0
      t.cursor[which]=key==='down'?0:Math.max(0,t.lists[which].length-1)
      l.row=which*column+t.cursor[which]
      return
    }
    l.row=key==='left'||key==='down'?t.cursor[0]:column+t.cursor[1]
    return
  }
  const which=l.row>=column?1:0,list=t.lists[which],i=l.row%column
  if(list[i])t.cursor[which]=i
  if(side){l.row=(1-which)*column+t.cursor[1-which];return}
  if(vertical&&list.length){
    const next=i+(key==='up'?-1:1)
    if(ready(t)&&(next<0||next>=list.length)){t.reviewFrom=which;l.row=reviewRow;return}
    t.cursor[which]=(next+list.length)%list.length
    l.row=which*column+t.cursor[which]
  }else if(ok&&list[i]){
    const chosen=t.selected[which],index=chosen.indexOf(list[i])
    if(index!==-1)chosen.splice(index,1)
    else if(chosen.length<2)chosen.push(list[i])
    else app.notify('TWO PER SIDE  •  REMOVE A SELECTION FIRST')
  }
}

type Status=ReturnType<typeof healthReport>[number]
const availability=(injury:Status)=>injury.games==='season'?'Out / Yr':injury.games==='career'?'Retired':
  injury.games?'Out '+injury.remaining+'G':'Limited'
const expiry=(item:TradeAsset)=>item.key===FREDDIE?'One season':'Retiring'

function details(c:Ctx,x:number,item:TradeAsset,compare?:TradeAsset,injury?:Status){
  const b=item.bio
  box(c,x,323,296,68,P.night)
  box(c,x,323,296,21,P.steel)
  print(c,item.label,x+8,328,1.5,P.white,'left',injury||item.expiring?144:192,true)
  const role=b?ratingLabel(b[0],specialties[bioSpecialty(b)][0]):'Pick'
  const note=item.expiring?ratingLabel(item.key,overall(b!))+' OVR • '+expiry(item):role
  print(c,injury?.kind??note,x+288,328,1.4,injury?P.orange:item.expiring?P.yellow:P.ice,'right',injury||item.expiring?128:84)
  if(!b){
    print(c,'Future draft pick',x+8,349,1.65,P.white)
    print(c,'Estimated value',x+8,368,1.53,P.ice)
    print(c,Math.round(item.value),x+267,358,2.7,P.mint,'center',48,true,true)
    return
  }
  const rival=compare?.bio
  for(const [i,label] of ['SPD','JMP','SHT','POP','DEF','CTL','STA'].entries()){
    const cx=x+22+i*42,n=b[2+i] as number
    const higher=rival&&rival[0]!==MYSTERY_PLAYER&&n>(rival[i+2] as number)
    print(c,label,cx,349,1.4,P.ice,'center')
    print(c,ratingLabel(b[0],n),cx,367,2,higher&&b[0]!==MYSTERY_PLAYER?P.mint:P.white,'center',34,true)
  }
}

function roster(v:View,t:TradeScreen,side:0|1,club:number){
  const c=v.ctx,x=14+side*308,team=teams[club],list=t.lists[side],chosen=t.selected[side]
  const active=v.layer.row,device=v.input.device
  panel(c,x,81,304,315,P.navy)
  box(c,x+4,85,296,36,team.color)
  const inset=side?41:0
  badge(c,team,x+26+inset,103,.86)
  const name=teamLabel(team),w=244-2*inset
  if(side&&name.length>17){
    const split=name.indexOf(' ',Math.floor(name.length/3))
    print(c,name.slice(0,split),x+91,88,1.5,team.ink,'left',w,true)
    print(c,name.slice(split+1),x+91,103,1.8,team.ink,'left',w,true,true)
  }else print(c,name,x+50+inset,96,2,team.ink,'left',w,true,true)
  if(side)for(const dir of [-1,1]){
    const bx=x+(dir===-1?3:261)
    bevel(c,bx,84,40,38)
    chevron(c,bx+20,device==='touch'?103:96,dir,P.yellow,6)
    if(device!=='touch')print(c,device==='pad'?(dir<0?'LB':'RB'):(dir<0?'Q':'E'),bx+20,105,1.4,P.white,'center')
    area(v,-1,bx,84,40,38,dir<0?'prev':'extra')
  }
  const pages=Math.ceil(list.length/pageSize),page=Math.floor(t.cursor[side]/pageSize)
  box(c,x+4,123,296,29,P.steel)
  print(c,(side?'Get':'Give')+'  '+chosen.length+'/2',x+12,131,1.67,P.white,'left',106,true)
  print(c,'Value',x+272,132,1.45,P.ice,'center')
  if(pages>1){
    print(c,(page+1)+'/'+pages,x+174,132,1.54,P.white,'center',46)
    for(const dir of [-1,1]){
      const bx=x+(dir===-1?112:199),id=firstArrow+2*side+(dir>0?1:0)
      bevel(c,bx,123,37,29,active===id)
      chevron(c,bx+18,137,dir,active===id?P.night:P.yellow,5)
      area(v,id,bx,123,37,29)
    }
  }
  if(!list.length){
    print(c,'No eligible players or picks',x+152,220,1.54,P.muted,'center')
    print(c,'Captains stay with their clubs',x+152,242,1.45,P.ice,'center')
    return
  }
  const start=page*pageSize,shown=list.slice(start,start+pageSize)
  const step=Math.min(48,Math.floor(168/shown.length))
  const report=healthReport(v.seasons.current!,club)
  shown.forEach((item,j)=>{
    const id=side*column+start+j,y=153+j*step,mid=y+Math.floor(step/2)
    const focus=active===id,picked=chosen.includes(item),b=item.bio
    if(focus)bevel(c,x+4,y,296,step,true)
    else box(c,x+4,y,296,step-1,picked?'#125450':j%2?P.navy:P.night)
    const ink=focus?P.night:picked?P.mint:P.white
    const edge=focus?P.navy:picked?P.mint:P.ice
    box(c,x+12,mid-6,12,12,edge)
    box(c,x+14,mid-4,8,8,focus?P.yellow:P.night)
    if(picked){
      for(let k=0;k<3;k++)box(c,x+14+k,mid-1+k,2,2,ink)
      for(let k=0;k<6;k++)box(c,x+16+k,mid+1-k,2,2,ink)
    }
    const two=step>=36
    const injury=report.find(i=>i.name===item.key)
    print(c,item.label,x+32,mid-(two?13:6),1.75,ink,'left',injury||item.expiring?142:201,true)
    if(injury)print(c,availability(injury),x+242,mid-5,1.38,focus?P.night:P.orange,'right',61,true)
    else if(item.expiring)print(c,expiry(item),x+242,mid-5,1.38,focus?P.night:P.yellow,'right',61,true)
    if(two)print(c,b?ratingLabel(b[0],specialties[bioSpecialty(b)][0]):'Draft pick',x+32,mid+3,1.38,edge)
    box(c,x+249,mid-10,45,20,P.night)
    print(c,b?ratingLabel(b[0],Math.round(item.value)):Math.round(item.value),x+271,mid-7,1.9,b?P.mint:P.yellow,'center',39,true)
    area(v,id,x+4,y,296,step)
  })
  const item=list[t.cursor[side]]
  details(c,x+4,item,t.lists[1-side][t.cursor[1-side]],report.find(i=>i.name===item.key))
}

let portrait:ReturnType<typeof portraitStage>|undefined
function offerItem(v:View,x:number,y:number,id:number,item:TradeAsset,changed:boolean,injury?:Status){
  const c=v.ctx,team=teams[id],bio=item.bio
  box(c,x,y,241,64,changed?'#124f5a':P.night)
  box(c,x,y,61,64,team.color)
  box(c,x+61,y,3,64,changed?P.mint:team.trim)
  if(bio){
    const p=playerAt(0,0,0,0,bio),kit={...team,draftedNames:[p.name]}
    portrait??=portraitStage()
    c.imageSmoothingEnabled=false
    c.drawImage(portrait(p,kit,Math.floor(v.now*HZ/1000),1,false,.18),
      34,appearance(p,kit)?.build==='small'?43:30,60,65,x,y,61,64)
    const last=p.name.lastIndexOf(' ')
    print(c,p.rookie?'#'+p.number:p.name.slice(0,last),x+73,y+6,1.5,P.ice,'left',158)
    print(c,p.rookie?p.name:p.name.slice(last+1),x+73,y+22,1.92,P.white,'left',158,true,true)
    print(c,ratingLabel(p.name,p.ovr)+' OVR',x+73,y+44,1.65,P.mint,'left',79,true)
    const role=ratingLabel(p.name,specialties[bioSpecialty(bio)][0])
    print(c,item.expiring?expiry(item):injury?availability(injury):role,x+233,y+45,1.39,item.expiring?P.yellow:injury?P.orange:P.ice,'right',81)
  }else{
    badge(c,team,x+30,y+31,1.05)
    print(c,'Draft pick',x+73,y+6,1.5,P.ice)
    print(c,item.label,x+73,y+23,1.86,P.white,'left',158,true,true)
    print(c,'Est. value  '+Math.round(item.value),x+73,y+45,1.52,P.yellow,'left',158)
  }
}

function dialog(v:View,t:TradeScreen){
  const c=v.ctx,own=v.seasons.current!.team
  const success=t.phase==='accepted',rejected=t.phase==='declined',counter=t.phase==='counter'
  const incoming=t.phase==='incoming'
  const title=success?'Trade completed':rejected?'Offer declined':incoming?'Offer from '+teamLabel(teams[t.other]):counter?'Counteroffer':'Send this offer?'
  const color=success?P.mint:rejected?P.orange:counter?P.cyan:P.yellow
  v.targets=[]
  dim(c,.8)
  panel(c,54,84,532,352,P.navy,color)
  box(c,59,89,521,38,P.steel)
  print(c,title,320,98,2.55,color,'center',475,true,true)
  const terms=t.counter??t.selected
  for(const side of [0,1] as const){
    const x=69+261*side,id=side?t.other:own
    print(c,side?(success?'You got':'You get'):(success?'You gave':'You give'),x+120,136,1.83,color,'center',230,true)
    print(c,teamLabel(teams[id]),x+120,155,1.49,P.ice,'center',230)
    const report=healthReport(v.seasons.current!,success?(side?own:t.other):id)
    terms[side].forEach((item,i)=>offerItem(v,x,175+67*i+(terms[side].length===1?32:0),id,item,
      counter&&!t.selected[side].includes(item),report.find(i=>i.name===item.key)))
  }
  const note=t.phase==='confirm'?'Accepted trades take effect immediately.':t.message
  print(c,note,320,counter?319:331,1.65,P.white,'center',491)
  if(counter)print(c,'New terms highlighted   •   Accept to complete',320,342,1.55,P.mint,'center',488)
  if(success||rejected)button(v,0,success?'Done':'Edit offer',161,371,318,48)
  else if(incoming){
    button(v,0,'Decline',70,371,151,48)
    button(v,1,'Counter',227,371,179,48)
    button(v,2,'Accept',412,371,158,48)
  }
  else{
    button(v,0,counter?'Decline':'Cancel',70,371,242,48)
    button(v,1,counter?'Accept trade':'Send offer',328,371,242,48)
  }
  footer(v,success||rejected?'ENTER  CONTINUE':'← →  CHOOSE    ENTER  CONFIRM')
}

export function drawTrades(v:View){
  const {ctx:c,layer:l}=v,t=l.trade!,season=v.seasons.current!
  mast(c,'Trades')
  stripe(c,252,11,114,25,P.blue)
  print(c,'Year '+season.franchise!.year,313,17,1.94,P.white,'center',104,true,true)
  print(c,'Captains locked',313,44,1.46,P.ice,'center')
  if(t.phase==='select'&&l.row<reviewRow){
    const which=l.row>=column?1:0,i=l.row%column
    // A pointer can still be over the old club's rows before the next frame.
    if(t.lists[which][i])t.cursor[which]=i
  }
  roster(v,t,0,season.team)
  roster(v,t,1,t.other)
  panel(c,14,398,417,43,P.night)
  t.selected.forEach((list,i)=>{
    print(c,i?'Get':'Give',23,405+i*17,1.46,i?P.mint:P.yellow)
    print(c,list.length?list.map(a=>a.label).join(' + '):'Choose a player or pick',
      72,405+i*17,1.47,list.length?P.white:P.muted,'left',349)
  })
  if(ready(t))button(v,reviewRow,'Review trade',434,398,192,43)
  else{
    panel(c,434,398,192,43,P.navy,P.steel)
    print(c,'Review trade',530,412,1.92,P.muted,'center',169,true,true)
  }
  if(t.phase!=='select'){dialog(v,t);return}
  const device=v.input.device
  footer(v,device==='touch'?'Tap to select or remove up to two per team':
    '↑ ↓ MOVE  ← → SIDE  '+(device==='pad'?'LB/RB':'Q/E')+' CLUB  ENTER PICK  '+(device==='pad'?'Y':'R')+' REVIEW')
}
