import type { App } from '../app.ts'
import { seatColors } from '../art/seats.ts'
import { planName } from '../game/coach.ts'
import { requiresBenWarning } from '../game/flow.ts'
import { teamLabel } from '../game/roster.ts'
import { subsAllowed, timeoutAllowed } from '../online/coaching.ts'
import { canCoach, capacity } from '../online/protocol.ts'
import type { Player } from '../shared.ts'
import { badge } from './badges.ts'
import type { Nav } from './input.ts'
import { button, diagram, orders } from './menu.ts'
import { P, bevel, box, clockText, dim, panel, periodText, print, stripe } from './pixel.ts'
import { ratingLabel } from './ratings.ts'
import { plans } from './settings.ts'
import { area, type View } from './view.ts'

const side=(v:View)=>v.game.seats![v.remoteSeat!].team
const captain=(v:View)=>canCoach(v.online.room!,v.online.id,v.game)
const breakTime=(v:View)=>v.game.onlineTimeout??v.game.onlineBreak
const endsTimeout=(v:View)=>v.game.ref.timeout===side(v) && captain(v)
const full=(v:View)=>v.online.room!.members.length===capacity(v.online.room!.settings.mode)

function matchStatus(v:View){
  const g=v.game,r=g.ref
  if(r.phase==='final')return 'FINAL'
  if(typeof r.timeout==='number')return g.teams[r.timeout].short+' TIMEOUT'
  if(g.onlineBreak!=null)return r.period===2?'HALFTIME':'END OF '+periodText(r.period)
  if(v.online.countdown>0)return 'STARTING'
  return 'LIVE'
}
function timer(v:View){
  const seconds=breakTime(v),r=v.game.ref
  if(seconds!=null)return seconds+' SEC'
  if(v.online.countdown>0)return v.online.countdown+' SEC'
  return r.config.mode==='classic'?'TO 7':periodText(r.period)+'  '+clockText(r.clock)
}
function timeoutHelp(v:View){
  const g=v.game,r=g.ref,t=side(v)
  if(!r.timeouts[t])return 'NO TIMEOUTS LEFT'
  if(timeoutAllowed(g,t))return 'CALL A 30 SECOND TIMEOUT FOR BOTH TEAMS'
  if(r.phase==='opening')return 'WAIT FOR THE OPENING SHOT AND YOUR INBOUND'
  if(r.penalty)return 'WAIT FOR THE CALL TO BE SETTLED'
  if(r.possession!==t)return 'YOUR TEAM NEEDS POSSESSION AT A STOPPAGE'
  return 'CALL AT A STOPPAGE OR BEFORE YOUR INBOUND'
}

function scoreboard(v:View,y:number){
  const {ctx:c,game:g}=v
  box(c,100,y,440,61,P.night)
  const center=320
  for(const t of [0,1] as const){
    const team=g.teams[t],x=t?407:101
    box(c,x,y+1,132,59,team.color)
    badge(c,team,x+(t?99:33),y+31,1.15)
    print(c,team.short,x+(t?35:97),y+12,2.27,team.ink,'center',59,true,true)
    print(c,t?'AWAY':'HOME',x+(t?35:97),y+36,1.42,team.ink,'center',59)
    print(c,g.ref.score[t],center+(t?46:-46),y+17,3.85,g.ref.winner===t?P.yellow:P.white,'center',72,true)
  }
  box(c,315,y+30,10,3,P.ice)
}

// Keep the same action ids across changes of captain, so a late click on
// Substitutions can never leave the match when a teammate reconnects.
function menuRows(v:View){
  const o=v.online
  if(v.layer.page==='remoteResult'){
    const members=o.room!.members,count=members.filter(m=>m.rematch).length
    const vote=(o.member?.rematch?'UNDO VOTE':'REMATCH')+'    '+count+' / '+capacity(o.room!.settings.mode)
    return [full(v)?vote:'REMATCH NEEDS A FULL ROOM','BOX SCORE',o.host?'BACK TO ROOM':'WAITING FOR HOST','LEAVE ROOM']
  }
  const r=v.game.ref,coach=captain(v)
  const timeout=timeoutAllowed(v.game,side(v))?'CALL TIMEOUT':r.timeouts[side(v)]?'TIMEOUT   /   WAIT':'NO TIMEOUTS LEFT'
  return [endsTimeout(v)?'END TIMEOUT':breakTime(v)!=null?'VIEW COURT':'RESUME','BOX SCORE',
    coach?(subsAllowed(v.game)?'SUBSTITUTIONS':timeout):'',coach?'GAME PLAN':'','MY SETTINGS','LEAVE MATCH']
}
function menuHelp(v:View){
  const l=v.layer,o=v.online
  if(o.host && o.address==='auto' && l.page==='remoteResult' && l.row===3)
    return 'LEAVING WILL CLOSE THIS ROOM FOR EVERYONE'
  if(l.page==='remoteResult'){
    if(!full(v))return o.host?'RETURN TO THE ROOM TO FILL OPEN SPOTS':'THE HOST CAN REOPEN THE ROOM FOR NEW PLAYERS'
    if(l.row===2)return o.host?'TAKE EVERYONE BACK TO TEAM SELECTION':'ONLY THE HOST CAN REOPEN THE ROOM'
    if(l.row===3)return 'RETURN TO THE ONLINE MENU'
    return 'EVERY PLAYER MUST VOTE TO PLAY AGAIN'
  }
  if(l.row===5 && o.host)return v.game.seats!.some((s,i)=>i!==v.remoteSeat && s.connected)?
    'PLAY PAUSES WHILE ANOTHER PLAYER TAKES OVER HOSTING':'LEAVING WILL CLOSE THIS ROOM'
  if(l.row===5)return 'A CPU WILL TAKE YOUR SPOT IF YOU LEAVE'
  if(l.row===4)return 'CHANGE CONTROLS, SOUND AND DISPLAY ON THIS DEVICE'
  if(l.row===3)return 'CHOOSE A PLAN FOR YOUR TEAM'
  if(l.row===2)return subsAllowed(v.game)?'SWAP AN ACTIVE PLAYER WITH A RESERVE':timeoutHelp(v)
  if(endsTimeout(v))return 'YOU CAN END YOUR TIMEOUT EARLY'
  if(breakTime(v)!=null)return 'PLAY RESUMES WHEN THE TIMER RUNS OUT'
  return 'THE MATCH KEEPS RUNNING WHILE YOU BROWSE'
}
function matchMenu(v:View){
  const {ctx:c,game:g,layer:l}=v,done=l.page==='remoteResult'
  const rows=menuRows(v),t=side(v),seat=v.remoteSeat!
  // Keep the last action above the notification band at y=380.
  const count=rows.filter(Boolean).length,step=count===6?36:46
  const h=178+step*count,y=Math.min((480-h)/2,420-h)
  dim(c,.68);panel(c,87,y,466,h,P.navy)
  stripe(c,102,y+10,127,25,done?P.yellow:breakTime(v)!=null?P.cyan:P.red)
  print(c,matchStatus(v),171,y+16,1.9,done||breakTime(v)!=null?P.night:P.white,'center',114,true,true)
  print(c,timer(v),534,y+15,2.06,P.white,'right',201,true)
  scoreboard(v,y+42)
  if(done){
    print(c,teamLabel(g.teams[g.ref.winner??0])+' WIN',320,y+114,2.06,P.yellow,'center',436,true,true)
  }else{
    const col=seatColors[seat]
    print(c,'P'+(seat+1)+'  '+g.teams[t].short+(captain(v)?' CAPTAIN':''),106,y+115,1.66,col,'left',182,true)
    print(c,'PLAN  /  '+planName(g.tactics[t]),534,y+115,1.66,P.mint,'right',241,true)
  }
  let yy=y+137
  rows.forEach((text,i)=>{
    if(!text)return
    button(v,i,text,104,yy,432,step-4)
    yy+=step
  })
  print(c,menuHelp(v),320,yy+10,1.49,P.ice,'center',434)
}

function teamHeader(v:View,title:string){
  const {ctx:c,game:g}=v,t=side(v),team=g.teams[t]
  dim(c,.7);panel(c,22,16,596,448,P.navy)
  box(c,27,21,585,54,team.color)
  badge(c,team,65,48,1.16)
  print(c,title,103,31,2.44,team.ink,'left',290,true,true)
  print(c,teamLabel(team),103,55,1.45,team.ink,'left',296)
  box(c,407,26,199,44,P.night)
  print(c,matchStatus(v),507,32,1.5,P.ice,'center',183)
  print(c,timer(v),507,49,2.02,P.yellow,'center',183,true)
}
function planMenu(v:View){
  const {ctx:c,game:g,layer:l}=v,t=side(v)
  teamHeader(v,'GAME PLAN')
  for(const [i,id] of plans.entries()){
    const y=83+61*i,sel=l.row===i
    bevel(c,31,y,576,59,sel)
    diagram(c,36,y+2,i)
    print(c,planName(id),145,y+9,2.26,sel?P.night:P.white,'left',314,true,true)
    if(id===g.tactics[t]){
      stripe(c,508,y+8,75,21,sel?P.night:P.mint)
      print(c,'ACTIVE',550,y+13,1.45,sel?P.mint:P.night,'center',67,true)
    }
    print(c,orders[id],145,y+35,1.54,sel?P.navy:P.white,'left',445)
    area(v,i,31,y,576,59)
  }
  button(v,plans.length,'BACK',32,391,575,38)
  print(c,captain(v)?'SELECT A PLAY TO CHANGE THE TEAM PLAN':'YOUR TEAM CAPTAIN IS BACK IN CONTROL',320,438,1.56,P.ice,'center',560)
}

const locked=(v:View,p:Player)=>v.game.ref.shooter===p.id || v.game.ref.freeThrow?.player===p.id
function subChoices(v:View){
  const {game:g,layer:l}=v,t=side(v),r=g.ref
  const out=l.note===''?undefined:g.players[Number(l.note)]
  const warning=!!out && !l.confirmBen && requiresBenWarning(g,out.id)
  const choices=out?g.players.filter(p=>p.team===t && !r.active.includes(p.id) && !r.injured?.includes(p.id)):
    r.active.map(id=>g.players[id]).filter(p=>p.team===t)
  return {out,warning,choices}
}
function subMenu(v:View){
  const {ctx:c,game:g,layer:l}=v,{out,warning,choices}=subChoices(v)
  teamHeader(v,'SUBSTITUTIONS')
  if(warning){
    stripe(c,254,136,122,32,P.yellow)
    print(c,'BEN RULE',320,144,2.2,P.night,'center',108,true,true)
    print(c,'BENCH BEN MARTINSEN?',320,196,3.05,P.white,'center',526,true,true)
    print(c,'HIS REPLACEMENT TAKES THE INBOUND.',320,241,1.89,P.ice,'center',506)
    button(v,0,'KEEP BEN',66,303,249,48)
    button(v,1,'BENCH BEN',325,303,249,48)
    return
  }
  print(c,out?'IN FOR   #'+out.number+'  '+out.name:'WHO COMES OUT?',320,93,2.03,P.yellow,'center',550,true,true)
  const cols=[67,326,384,440,495,563]
  for(const [j,title] of ['NO','OVR','SHT','POP','DEF','ENERGY'].entries())
    print(c,title,cols[j],124,1.45,P.ice,'center')
  print(c,out?'BENCH':'ON COURT',104,124,1.45,P.ice)
  // The largest teams have six reserves. Keep every choice on the same page.
  const step=!out?76:choices.length>4?40:57
  choices.forEach((p,i)=>{
    const y=143+i*step,selected=l.row===i,color=selected?P.night:P.white,top=y+(step>40?step/2-19:12)
    bevel(c,33,y,573,step-2,selected)
    print(c,p.number,67,top,2,color,'center',43,true)
    print(c,p.name,104,top,1.88,color,'left',187,true)
    const values=[p.ovr,p.shooting,p.popUps,p.defense]
    for(const [j,n] of values.entries())
      print(c,ratingLabel(p.name,n),cols[j+1],top,1.91,!selected && !j?P.mint:color,'center',40,true)
    print(c,Math.round(p.energy)+'%',563,top,1.83,selected?P.night:p.energy<45?P.yellow:P.mint,'center',57)
    if(step>40){
      const seat=g.seats!.findIndex(s=>s.player===p.id)
      const control=seat<0?'CPU':'P'+(seat+1)+(seat===v.remoteSeat?'   YOU':g.seats![seat].connected?'':'   CPU COVER')
      const role=out?'RESERVE':locked(v,p)?'SHOOTER LOCKED':control
      const stats=[p.speed,p.jump,p.control,p.stamina].map((n,j)=>['SPD','JMP','CTL','STA'][j]+' '+ratingLabel(p.name,n))
      print(c,role,104,top+23,1.49,selected?P.navy:seatColors[seat]??P.ice,'left',170,true)
      print(c,stats.join('   '),585,top+23,1.49,selected?P.navy:P.ice,'right',282)
    }
    area(v,i,33,y,573,step-2)
  })
  const focus=choices[l.row]
  button(v,choices.length,out?'CANCEL SWAP':'BACK',33,148+step*choices.length,573,39)
  const hint=!captain(v)?'YOUR TEAM CAPTAIN IS BACK IN CONTROL':
    !subsAllowed(g)?'SUBSTITUTIONS HAVE CLOSED':!choices.length?'NO RESERVES AVAILABLE':
    !out && focus && locked(v,focus)?'THE ASSIGNED SHOOTER MUST STAY ON':
    !out && focus && requiresBenWarning(g,focus.id)?'BEN RULE   /   CONFIRM TO BENCH MARTINSEN':
    'CONTROL STAYS WITH THE SAME COURT POSITION'
  print(c,hint,320,438,1.56,P.ice,'center',560)
}
export function coachingOverlay(v:View){
  switch(v.layer.page){
    case 'remotePause':case 'remoteResult':matchMenu(v);return true
    case 'remotePlans':planMenu(v);return true
    case 'remoteSubs':subMenu(v);return true
  }
  if(breakTime(v)==null)return false
  const key=v.input.device==='touch'?'MENU':v.input.device==='pad'?'START MENU':'ESC MENU'
  panel(v.ctx,119,58,402,34,P.night)
  print(v.ctx,matchStatus(v)+'    '+timer(v)+'    /    '+key,320,69,1.67,P.yellow,'center',380,true)
  return true
}

function selectSub(app:App,back:boolean){
  const v=app.v,l=v.layer,{out,warning,choices}=subChoices(v)
  if(back || (warning?l.row===0:l.row===choices.length)){
    if(out){l.note='';l.row=0;l.confirmBen=false}
    else app.back()
    return
  }
  if(!captain(v)||!subsAllowed(v.game)){app.back();app.notify('SUBSTITUTIONS HAVE CLOSED');return}
  if(warning){l.confirmBen=true;l.row=0;return}
  const p=choices[l.row]
  if(!p)return
  if(!out){
    if(locked(v,p)){app.notify('THE SHOOTER MUST STAY ON');return}
    if(v.game.players.every(q=>q.team!==p.team || q.active)){app.notify('NO RESERVES AVAILABLE');return}
    l.note=String(p.id);l.row=0;return
  }
  v.online.send({type:'coach',action:{kind:'sub',out:out.id,into:p.id,confirmBen:l.confirmBen}})
  app.back()
}
function selectPause(app:App){
  const v=app.v,{online:o,layer:l,game:g}=v,t=side(v)
  if(l.row===0){
    if(endsTimeout(v))o.send({type:'coach',action:{kind:'resume'}})
    else app.back()
  }else if(l.row===1)app.go('stats')
  else if(l.row===4)app.go('options')
  else if(l.row===5)app.leaveRoom()
  else if(!captain(v))app.notify('ONLY YOUR CAPTAIN CAN COACH')
  else if(o.room?.phase!=='playing')app.notify('WAIT FOR THE COUNTDOWN')
  else if(l.row===3)app.go('remotePlans',plans.indexOf(g.tactics[t]))
  else if(subsAllowed(g))app.go('remoteSubs')
  else if(timeoutAllowed(g,t))o.send({type:'coach',action:{kind:'timeout'}})
  else app.notify(timeoutHelp(v))
}
function selectResult(app:App){
  const {online:o,layer:l}=app.v
  if(l.row===0){
    if(full(app.v))o.send({type:'rematch',yes:!o.member?.rematch})
    else app.notify('THE HOST CAN REOPEN THE ROOM')
  }else if(l.row===1)app.go('stats')
  else if(l.row===2){
    if(o.host)o.send({type:'reopen'})
    else app.notify('WAITING FOR THE HOST')
  }else app.leaveRoom()
}
export function coachingNav(app:App,key:Nav){
  const v=app.v,{layer:l,online:o}=v
  if(!['remotePause','remoteResult','remotePlans','remoteSubs'].includes(l.page))return false
  if(o.reconnecting)return true
  if(key==='ok'||key==='start'||key==='back'){
    if(l.page==='remoteSubs')selectSub(app,key==='back')
    else if(key==='back')l.page==='remoteResult'?app.leaveRoom():app.back()
    else if(l.page==='remoteResult')selectResult(app)
    else if(l.page==='remotePause')selectPause(app)
    else{
      if(plans[l.row] && captain(v))o.send({type:'coach',action:{kind:'plan',tactic:plans[l.row]}})
      app.back()
    }
  }else if(['up','left','prev','down','right','next'].includes(key)){
    const d=key==='up'||key==='left'||key==='prev'?-1:1
    if(l.page==='remoteSubs'){
      const {warning,choices}=subChoices(v)
      const n=warning?2:choices.length+1
      l.row=(l.row+d+n)%n
    }else if(l.page==='remotePlans')l.row=(l.row+d+plans.length+1)%(plans.length+1)
    else{
      const rows=menuRows(v)
      do{l.row=(l.row+d+rows.length)%rows.length}while(!rows[l.row])
    }
  }
  return true
}
