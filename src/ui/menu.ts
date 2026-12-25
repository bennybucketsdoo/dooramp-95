import { teams } from '../fixture.ts'
import { renderScene } from '../art/scene.ts'
import { frame } from '../game/model.ts'
import type { Recording } from '../game/archive.ts'
import { courts } from '../courts.ts'
import { matchup, bios, benIndex, teamLabel } from '../game/roster.ts'
import { HZ, MYSTERY_PLAYER, overall } from '../preset.ts'
import { healthReport } from '../health.ts'
import { rallyIndex } from '../practice/rally.ts'
import { touchLessonButton } from './touchActions.ts'
import { lessonText } from '../practice/index.ts'
import { assistKeys, enabled, preset } from '../game/assists.ts'
import { planName } from '../game/coach.ts'
import { bioSpecialty, specialties } from '../game/specialties.ts'
import { bennyTeam, lineupMembers, plans, starters } from './settings.ts'
import type { Team, TeamId } from '../shared.ts'
import { courtButton, courtPicker, courtTour, news } from './courtPicker.ts'
import { crowdCam } from './crowdCam.ts'
import { hustleGallery } from './hustle.ts'
import { gallery } from './showcase.ts'
import { badge, rosterName } from './badges.ts'
import { footer, mast, titleScreen } from './brand.ts'
import { ratingLabel } from './ratings.ts'
import { actions, buttonName, keyName, mouseName } from './input.ts'
import { P, bevel, box, chevron, clockText, dim, panel, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const difficulties={rookie:'EASY',pro:'NORMAL',allstar:'HARD'}
export const sides=['SOLO','LOCAL VS','CPU VS CPU']
export const modes=['LEAGUE','CLASSIC']
export const actionNames=['MOVE UP','MOVE DOWN','MOVE LEFT','MOVE RIGHT','PUMP / CONTEST','BOBBLE / CATCH','PASS / SWITCH','SHOOT / BLOCK','REDIRECT','MODIFIER','SWITCH ONLY']

/** Large primary button shared by matchup and the shorter screens. */
export function button(v:View,id:number,text:string,x:number,y:number,w:number,h=34) {
  const c=v.ctx, active=v.layer.row===id
  bevel(c,x,y,w,h,active)
  if(active)chevron(c,x+12,y+(h>>1)-1,1,P.navy,5)
  print(c,text,x+(w>>1),y+Math.round((h-14)/2)-1,2,active?P.night:P.white,'center',w-42,true,true)
  area(v,id,x,y,w,h)
}
export function row(v:View,id:number,name:string,value:string,x:number,y:number,w:number,h=30,change=true) {
  const c=v.ctx, active=v.layer.row===id, top=y+Math.round((h-13)/2)-1
  if(active)bevel(c,x,y,w,h,true)
  else {box(c,x,y,w,h-1,id%2?P.navy:'#0e2753');box(c,x,y+h-1,w,1,P.night)}
  const col=active?P.night:P.white
  print(c,name,x+14,top,1.85,col,'left',w*.47,active)
  print(c,value,Math.round(x+w*.76),top,1.85,active?P.night:P.ice,'center',w*.35,true)
  area(v,id,x,y,w,h)
  if(change) {
    for(const dir of [-1,1]){
      const xx=dir===1?x+w-20:x+Math.floor(w*.52)+14
      chevron(c,xx,y+(h>>1)-1,dir,active?P.night:P.edge,5)
      area(v,id,xx-15,y,34,h,dir===1?'right':'left')
    }
  }
}
function teamPanel(v:View,team:Team,idx:TeamId) {
  const c=v.ctx, x=18+idx*311, y=87, w=293, selected=v.layer.row===idx
  const focus=selected?P.yellow:P.ice, mx=x+146, pair=starters(v.prefs,idx)
  panel(c,x,y,w,244,P.navy,selected?P.yellow:P.edge)
  box(c,x+4,y+4,w-9,24,selected?P.yellow:P.steel)
  const human=v.humans>idx, title=(idx===0?'HOME':'AWAY')+'  /  '+(human?'PLAYER '+(idx+1):'CPU')
  print(c,title,x+15,y+10,1.6,selected?P.night:P.white,'left',176,true,true)
  print(c,team.style,x+w-16,y+11,1.4,selected?P.night:P.ice,'right',87,true,true)
  box(c,x+5,y+29,w-11,60,P.night)
  c.save()
  for(let j=0;j<12;j++){
    c.globalAlpha=.055+j*.009
    stripe(c,x+7+j*21,y+29,16,60,team.color,.44)
  }
  c.globalAlpha=.7
  for(const side of [-1,1]){
    for(let j=0;j<3;j++) stripe(c,mx-22+side*74,y+47+j*10,40,5,team.color)
  }
  c.restore()
  badge(c,team,mx,y+58,1.45)
  chevron(c,x+29,y+58,-1,focus,9)
  chevron(c,x+w-30,y+58,1,focus,9)
  box(c,x+5,y+89,w-11,26,team.color)
  box(c,x+9,y+93,51,18,P.night)
  print(c,team.year??team.short,x+34,y+97,1.48,team.year===2025?P.yellow:P.ice,'center',44,true)
  print(c,team.name,x+172,y+95,2,team.ink,'center',214,true,true)
  area(v,idx,x+5,y+4,w-10,236)
  area(v,idx,x+5,y+29,66,60,'left')
  area(v,idx,x+w-71,y+29,66,60,'right')
  area(v,idx,x+5,y+89,w-11,26,'extra')
  print(c,'• STARTERS',x+10,y+121,1.33,P.yellow,'left',91)
  print(c,'OVR',x+178,y+121,1.38,P.mint,'center')
  for(const [i,k] of ['SPD','JMP','SHT'].entries())print(c,k,x+209+i*30,y+121,1.33,P.ice,'center')
  const members=bios(team)
  const compact=members.length>5, step=compact?Math.floor(105/members.length):Math.floor(100/members.length)
  for(const [j,[name,no,spd,jmp,sht]] of members.entries()){
    const yy=y+(compact?137:139)+j*step, active=pair.includes(j)
    const ink=active?P.white:P.ice
    if(active)print(c,'•',x+7,yy-1,1.7,P.yellow)
    print(c,String(no).padStart(2,'0'),x+18,yy,1.45,active?P.yellow:P.muted)
    rosterName(c,team,no,name,x+41,yy,compact?1.39:1.5,120,ink)
    box(c,x+164,yy-2,28,Math.min(15,step),P.night)
    print(c,ratingLabel(name,overall(members[j])),x+178,yy-1,compact?1.45:1.65,P.mint,'center',26,true)
    for(const [i,rating] of [spd,jmp,sht].entries()) {
      const xx=x+209+i*30
      print(c,ratingLabel(name,rating),xx,yy,1.45,ink,'center')
      if(compact||name===MYSTERY_PLAYER)continue
      box(c,xx-12,yy+12,24,2,P.night);box(c,xx-12,yy+12,2.4*rating,2,team.color)
    }
  }
}
function lineupScreen(v:View) {
  const {ctx:c,layer:l}=v, side=l.tab as TeamId,p=teamPrefs(v)
  const team=matchup(p.home,p.away,p.labels,p.rosters,p.captains)[side], members=lineupMembers(p,side), pair=starters(p,side)
  const report=v.seasons.active?healthReport(v.seasons.active.season,selectedTeam(v,side)):[]
  const picked=l.note===''?null:Number(l.note)
  mast(c,'SET STARTERS')
  panel(c,22,84,596,289,P.night)
  box(c,27,89,585,49,team.color)
  badge(c,team,60,113,1.12)
  print(c,teamLabel(team),100,104,2.65,team.ink,'left',333,true,true)
  print(c,(side===Number(!!v.seasons.active?.away)?'HOME':'AWAY')+'  /  '+team.style,594,108,1.54,team.ink,'right',154,true)
  print(c,'#',53,149,1.52,P.ice,'center')
  const missing=report.filter(i=>i.games).length
  print(c,missing?'PLAYER  /  '+missing+' OUT':'PLAYER',84,149,1.52,missing?P.orange:P.ice)
  print(c,'OVR',283,149,1.52,P.mint,'center')
  for(const [i,title] of ['SPD','JMP','SHT','POP','DEF','CTL','STA'].entries()){
    print(c,title,329+i*43,149,1.5,P.ice,'center')
  }
  const spacing=Math.floor(196/members.length), compact=spacing<33
  members.forEach((bio,j)=>{
    const [name,no]=bio
    const y=167+j*spacing, mid=y+Math.floor(spacing/2)-1, sel=l.row===j, active=pair.indexOf(j)
    if(sel)bevel(c,28,y,585,spacing-2,true)
    else box(c,28,y,583,spacing-3,picked===j?P.steel:j%2?'#102956':P.navy)
    const limited=report.some(i=>i.name===name)
    const ink=sel?P.night:limited?P.orange:P.white, shade=sel?P.navy:P.ice
    if(active!==-1)box(c,31,y+3,4,spacing-9,sel?P.night:P.yellow)
    print(c,String(no).padStart(2,'0'),54,mid-7,1.9,sel?P.night:active===-1?P.ice:P.yellow,'center')
    rosterName(c,team,no,name,84,mid-(compact?6:13),compact?1.65:1.95,compact?133:173,ink,true)
    box(c,263,mid-(compact?9:13),40,compact?19:25,P.night)
    print(c,ratingLabel(name,overall(bio)),283,mid-(compact?7:9),compact?1.9:2.4,P.mint,'center',36,true)
    const role=picked===j?'SELECTED':active===-1?'BENCH':'START '+(active+1)
    if(compact){
      const mark=picked===j?'PICK':active===-1?'':'S'+(active+1)
      print(c,mark,251,mid-5,1.3,sel?P.navy:P.yellow,'right',28,true)
    }else print(c,role+'   /   '+ratingLabel(name,specialties[bioSpecialty(bio)][0]),84,mid+4,1.32,sel?P.navy:picked===j?P.mint:active===-1?P.muted:P.yellow,'left',173)
    for(let i=0;i<7;i++){
      const xx=329+i*43, n=bio[2+i] as number
      const stamina=i===6
      print(c,ratingLabel(name,stamina?n+'/3':n),xx,mid-(compact?7:11),compact?1.65:2,
        limited&&!sel&&i>=2?P.white:ink,'center',34,true)
      if(compact||name===MYSTERY_PLAYER)continue
      const steps=stamina?3:10, step=stamina?13:4
      const filled=sel?P.night:n>=steps*.9?P.mint:shade
      for(let k=0;k<steps;k++)box(c,xx-19+step*k,mid+7,step-1,4,k<n?filled:sel?'#d48829':P.steel)
    }
    area(v,j,28,y,585,spacing-2)
  })
  const focus=members[l.row]
  const injury=report.find(i=>i.name===focus?.[0])
  const summary=injury?injury.kind+'  /  LIMITED THIS GAME  /  -1 SPD AND JMP':
    focus?.[0]===MYSTERY_PLAYER?'MICKEY GETS NEW HIDDEN RATINGS EACH GAME.':
    focus?specialties[bioSpecialty(focus)].slice(compact?0:1).join('  /  '):'SPEED   JUMP   SHOT   POP UPS   DEFENSE   CONTROL   STAMINA 1-3'
  const benchSlot=p.benBench[side][selectedTeam(v,side)]
  const benHint=benchSlot==null?'BEN RULE ON   •   CONFIRM TO BENCH MARTINSEN':
    'BEN ON BENCH   •   STARTER '+(benchSlot+1)+' INBOUNDS'
  const instruction=picked===null?(bennyTeam(p)===side && l.row===benIndex(team,members)?benHint:summary):
    'SWAP '+members[picked][0]+' WITH ANOTHER PLAYER'
  print(c,instruction,320,382,1.52,picked===null?P.white:P.mint,'center',591)
  button(v,members.length,'RESET',24,402,146,35)
  button(v,members.length+1,'GAME PLAN',176,402,244,35)
  button(v,members.length+2,'DONE',426,402,190,35)
  footer(v,picked===null?'ENTER  PICK TWO TO SWAP     LINEUPS AUTO-SAVE':'↑ ↓  CHOOSE    ENTER  SWAP    ESC  CANCEL',picked===null)
}

const orders={
  balanced:'Adjust to the score, open space and tired teammates.',
  pressure:'Close down the ball and cut off passing lanes.',
  passing:'Spread wide and look for an open header or tip.',
  attack:'Drive to goal and chase the rebound.',
  alley:'Pop up, pass wide, then cut up front for the return.',
} as const

/** Each play diagram has two teammates, two defenders and the shared goal. */
function diagram(c:Ctx,x:number,y:number,id:number){
  box(c,x,y,95,55,P.night)
  for(let a=0;a<100;a++)box(c,x+47+Math.cos(a*.063)*35,y+29+Math.sin(a*.063)*22,2,1,P.steel)
  box(c,x+35,y+3,25,2,P.white)
  box(c,x+35,y+5,2,4,P.white);box(c,x+58,y+5,2,4,P.white)
  const player=(a:number,b:number,ours:boolean)=>{
    const col=ours?P.yellow:P.cyan
    if(ours){box(c,x+a-4,y+b-2,9,5,col);box(c,x+a-2,y+b-4,5,9,col);box(c,x+a-1,y+b-1,3,3,P.night)}
    else for(let i=-3;i<=3;i++)for(const k of [-1,1])box(c,x+a+i,y+b+i*k,2,2,col)
  }
  const path=(ax:number,ay:number,bx:number,by:number,bright=false)=>{
    const theta=Math.atan2(by-ay,bx-ax), col=bright?P.mint:P.white
    const dot=(i:number,j:number)=>box(c,x+bx-i*Math.cos(theta)+j*Math.sin(theta),y+by-i*Math.sin(theta)-j*Math.cos(theta),2,2,col)
    for(let i=0;i<Math.hypot(bx-ax,by-ay)-4;i++)if(i%6<3)dot(i,0)
    for(let i=0;i<=5;i++){dot(i,i*.8);dot(i,-i*.8)}
  }
  if(id===0){
    player(29,37,true);player(66,25,true);player(32,17,false);player(52,34,false)
    path(34,34,57,24);path(27,34,19,20)
  }else if(id===1){
    player(24,33,true);player(64,40,true);player(37,15,false);player(54,21,false)
    path(26,30,35,21);path(62,36,55,27)
  }else if(id===2){
    player(16,35,true);player(76,27,true);player(45,18,false);player(54,40,false)
    path(21,34,68,27,true);path(73,24,53,9)
  }else if(id===3){
    player(41,40,true);player(71,33,true);player(21,25,false);player(56,18,false)
    path(42,37,46,10,true);path(70,29,64,15)
  }else{
    player(66,43,true);player(19,30,true)
    player(43,24,false);player(54,38,false)
    path(62,42,25,31,true);path(23,27,60,15,true)
    path(67,39,67,19);path(62,13,49,7,true)
  }
}
function plansScreen(v:View){
  const {layer:l,ctx:c}=v, side=l.tab as TeamId,p=teamPrefs(v)
  mast(c,'GAME PLAN')
  const live=v.stack.some(item=>item.page==='game')
  const pair=live?v.game.teams:matchup(p.home,p.away,p.labels)
  const humans=live?v.game.setup.humans:v.seasons.active?1:v.humans
  const cpu=side>=humans
  if(v.seasons.active)tabs(v,['YOUR TEAM    '+teamLabel(pair[0])+
    (live?'    /    CPU  '+pair[1].short+'   '+planName(v.game.tactics[1]):'')])
  else tabs(v,pair.map((team,i)=>(i?'AWAY  ':'HOME  ')+teamLabel(team)))
  const current=p.tactics[side][selectedTeam(v,side)]
  for(const [i,id] of plans.entries()){
    const y=122+60*i,sel=l.row===i,auto=cpu&&id==='balanced'
    const running=auto&&live&&id===current?v.game.tactics[side]:null
    const title=auto?'CPU Coach':planName(id)
    const copy=auto?'Picks a plan and switches as the game changes.':orders[id]
    if(sel)bevel(c,25,y,590,58,true)
    else panel(c,25,y,590,58)
    diagram(c,34,y+1,running?plans.indexOf(running):i)
    print(c,title,146,y+8,2.4,sel?P.night:P.white,'left',310,true,true)
    if(running)print(c,'NOW  '+planName(running),501,y+13,1.7,sel?P.navy:P.mint,'right',202,true)
    if(id===current){
      stripe(c,514,y+9,78,20,sel?P.night:P.mint)
      print(c,'ACTIVE',557,y+14,1.45,sel?P.mint:P.night,'center',73,true)
    }
    print(c,copy,146,y+34,1.54,sel?P.navy:P.ice,'left',451)
    area(v,i,25,y,590,58)
  }
  const seat=side<v.humans?side:0,pass=v.input.label('K',seat)
  const header=v.input.device==='touch'&&!seat?'HEADER':v.input.label('I',seat)
  const shot=v.input.device==='touch'&&!seat?'SHOOT':v.input.label('L',seat)
  print(c,cpu?'CPU COACH CAN SWITCH PLANS    •    OTHER PLANS STAY FIXED':
    plans[l.row]==='alley'?pass+' PASS WIDE   '+pass+' RETURN   '+shot+' SHOT 1   '+header+' SELF HEADER 2':
    'APPLIES TO THE COMPUTER PLAYERS ON THE SELECTED TEAM',320,428,1.43,P.silver,'center',595)
  footer(v,(v.seasons.active?'':'← →  TEAM    ')+'↑ ↓  PLAN    ENTER  APPLY')
}
function matchupScreen(v:View) {
  const c=v.ctx, p=v.prefs
  mast(c,'TEAM SELECT')
  const pair=matchup(p.home,p.away,p.labels)
  teamPanel(v,pair[0],0);teamPanel(v,pair[1],1)
  stripe(c,299,130,38,30,P.red)
  print(c,'VS',322,138,2,P.white,'center',33,true,true)
  row(v,2,'RULES',p.config.mode,19,342,292,32)
  row(v,3,'CPU',difficulties[p.config.difficulty],329,342,292,32)
  row(v,4,'PLAYERS',sides[v.humans===0?2:v.humans-1],19,381,198,39)
  courtButton(v)
  button(v,5,'START GAME',437,381,184,39)
  const touch=v.input.device==='touch'
  const note=v.layer.row<=1?(touch?'TAP TEAM TO SET STARTERS   •   RENAME FOR A NEW NAME':
    (v.input.device==='pad'?'A  SET STARTERS   •   X':'ENTER  SET STARTERS   •   E')+'  RENAME TEAM'):
    v.humans===2?(touch?'P1 TOUCH    •    P2 GAMEPAD OR KEYBOARD':
      v.input.pads.length===0?'P1 WASD   •   P2 ARROWS + NUMPAD':v.input.pads.length===1?'P1 KEYBOARD    P2 GAMEPAD':'P1 GAMEPAD 1    P2 GAMEPAD 2'):
    (p.config.mode==='classic'?'FIRST TO 7   •   WIN BY 2':'4 X '+clockText(p.config.quarter*HZ)+'   •   '+clockText(p.config.overtime*HZ)+' OT')+'     /     SELECT A TEAM TO SET STARTERS'
  print(c,note,320,429,1.35,P.silver,'center',560)
  footer(v,'↑ ↓ FOCUS   ← → CHANGE   ENTER SELECT   '+(v.input.device==='pad'?'Y':'F4')+' PLAN')
}
export function nameScreen(v:View){
  const c=v.ctx
  dim(c);panel(c,82,149,476,176)
  print(c,'TEAM NAME',320,169,2.6,P.white,'center',410,true,true)
  box(c,107,209,426,49,P.black)
  print(c,v.editing+(v.now%1000<560?'_':''),120,224,2.6,P.yellow,'left',398,true)
  print(c,'TYPE UP TO 18 CHARACTERS',320,271,1.4,P.ice,'center')
  print(c,v.input.device==='touch'?'SAVE          CANCEL':'ENTER SAVE     ESC CANCEL',320,294,1.5,P.white,'center')
  area(v,0,101,286,190,30)
  area(v,1,300,286,248,30,'back')
}
export function options(v:View){
  const p=v.prefs,c=p.config
  const toggle=(n:boolean)=>n?'ON':'OFF'
  const future=v.stack.some(l=>l.page==='game')
  const timing=future?'Takes effect at the next game.':'League clock. Classic plays to seven, win by two.'
  const r=v.game.ref
  const canChange=future && !v.lesson && r.phase!=='final' && r.config.mode==='league' && r.period<4 &&
    v.game.teams.some((t,side)=>benIndex(t,v.game.setup.rosters?.[side])>=0)
  const benHelp=canChange?'Changes apply next quarter. Ben Rule is '+toggle(r.config.ben!=null)+' for Q'+r.period+'.':
    future?timing:'Martinsen inbounds for his team each quarter. Confirm to bench him.'
  return [
    ['Quarter length',clockText(c.quarter*HZ),timing],
    ['Overtime',clockText(c.overtime*HZ),timing],
    ['Assistance',preset(c),v.input.device==='touch'?'Tap to edit each assist. Left or right changes them all.':'Enter to edit each assist. Left or right changes them all.'],
    ['Input buffer',Math.round(c.buffer*1000/HZ)+' MS','How long a button press waits for a legal contact.'],
    ['Training cues',toggle(p.training),'Show the forwarding line and hints for your next move.'],
    ['Ben Rule',toggle(p.benny),benHelp],
    ['Court audio',Math.round(p.ambience*100)+'%','Cheering, chants and background sounds on court.'],
    ['Music',Math.round(p.music*100)+'%','Title theme, menu groove and broadcast music.'],
    ['Effects',Math.round(p.effects*100)+'%','Mat, shoes, ball, crowd, towels and whistle.'],
    ['Mute',toggle(p.mute),'M toggles all sound. Your volume levels are saved.'],
    ['Control mapping','CONFIGURE','Bind keys, mouse buttons and gamepad controls.'],
    ['Broadcast',toggle(p.broadcast),'Game intro, live callouts, break reports and Player of the Game.'],
    ['Auto highlights',toggle(p.highlights),'Show slow-motion threes and clutch plays. Skip at any time.'],
    ['Landing marker',toggle(p.landing),'Estimate the first bounce of a loose ball.'],
    ['Shot timing',toggle(p.meter),v.input.hasTouchPanel?'Show the meter and light up Kick or Release on green.':'Show the arc meter and timing for kicks and Spens.'],
    ['Player names',toggle(p.nameplates),'Show names and remaining energy below controlled players.'],
    ['NDL News',toggle(p.ndlNews),'Read the paper after each game, including season simulations.'],
    ['Manual switching',toggle(p.manualSwitch),v.input.device==='touch'?
      'Stay on one player. Tap Switch to control your teammate.':
      'Stay on one player. '+v.input.label('U')+' switches players. '+v.input.label('K')+' passes.'],
    ...(v.input.hasTouchPanel?[['Touch size',p.touchSize.toUpperCase(),'Resize the pad and buttons. The court stays in view.']]:[]),
  ]
}
function optionsScreen(v:View){
  const rows=options(v)
  mast(v.ctx,'OPTIONS')
  panel(v.ctx,48,82,544,342)
  const top=(i:number)=>85+Math.round(336*i/rows.length)
  rows.forEach(([k,val],i)=>row(v,i,k,val,55,top(i),530,top(i+1)-top(i),i!==10))
  print(v.ctx,rows[v.layer.row][2],320,429,1.45,P.white,'center',600)
  footer(v,v.input.device==='touch'?'TAP A SETTING OR USE THE D-PAD':'↑ ↓  CHOOSE     ← →  CHANGE     ENTER  SELECT')
}
const assistHelp={
  shooting:['Shooting','Hold early shots until near the peak and help aim.'],
  bobbling:['Bobbling','Toss before landing and repeat while you hold the button.'],
  catching:['Catching','Reach for a friendly pass, a live ball or a regrab.'],
  pop:['Pop-ups','Time the mat drop and knee pop on a falling ball.'],
  kicking:['Kicking','Give kicks a longer timing window and help aim.'],
  spens:['Spens','Help catch with both legs and aim the leg shot.'],
}
function assistance(v:View){
  const c=v.ctx,config=v.prefs.config,focus=v.layer.row
  mast(c,'ASSISTANCE')
  panel(c,42,89,556,53)
  row(v,0,'All assists',preset(config),49,96,542,39)
  panel(c,42,150,556,226)
  assistKeys.forEach((key,i)=>{
    row(v,i+1,assistHelp[key][0],enabled(config,key)?'ON':'OFF',49,157+i*35,542,35)
  })
  const tip=focus?assistHelp[assistKeys[focus-1]][1]:'Switch every assist on or off. Adjust individual moves below.'
  print(c,tip,320,393,1.65,P.white,'center',582)
  print(c,'BOTH PLAYERS    •    CHANGES SAVE AUTOMATICALLY',320,420,1.35,P.ice,'center',585)
  footer(v,'↑ ↓  CHOOSE     ← →  CHANGE     ENTER  TOGGLE')
}
function remap(v:View){
  const tab=v.layer.tab,c=v.ctx,b=v.prefs.bindings
  mast(c,'CONTROLS')
  tabs(v,['P1 KEYS + MOUSE','P2 KEYS + MOUSE','GAMEPAD'])
  panel(c,58,131,524,301)
  for(let i=0;i<actions.length;i++){
    const capturing=v.binding && v.layer.row===i
    const name=actions[i]==='pass' && v.prefs.manualSwitch?'PASS':actionNames[i]
    const y=135+i*24
    if(capturing || tab===2){
      row(v,i,name,capturing?'PRESS NOW':buttonName(b.pad[i]),65,y,510,24,false)
    }else{
      row(v,i,name,'',65,y,510,24,false)
      const selected=v.layer.row===i
      print(c,keyName(b.keys[tab][i]),366,y+6,1.65,selected?P.night:P.white,'center',108,true)
      const button=b.mouse[tab][i]
      print(c,button<0?'-':'MOUSE '+mouseName(button),497,y+6,1.55,selected?P.navy:button<0?P.muted:P.mint,'center',137,true)
    }
  }
  button(v,actions.length,'RESTORE DEFAULTS',65,400,510,26)
  footer(v,v.binding?(tab===2?'PRESS A GAMEPAD BUTTON':'KEY OR MOUSE BUTTON    DEL  CLEAR MOUSE    ESC  CANCEL'):
    actions[v.layer.row]==='switch' && !v.prefs.manualSwitch?'ENTER  REBIND    TURN ON MANUAL SWITCHING IN OPTIONS':
    'TAB  DEVICE     CLICK OR ENTER  REBIND')
}
export function tabs(v:View,labels:string[]) {
  const c=v.ctx, span=Math.floor(588/labels.length)
  labels.forEach((text,i)=>{
    const x=26+i*span,sel=v.layer.tab===i
    bevel(c,x,85,span-2,33,sel)
    print(c,text,x+(span>>1),95,1.8,sel?P.night:P.white,'center',span-17,true,true)
    area(v,-10-i,x,85,span-2,33,'next')
  })
}
const previews=new WeakMap<Recording,HTMLCanvasElement>()
function thumbnail(reel:Recording) {
  const saved=previews.get(reel)
  if(saved)return saved
  const part=reel.segments.find(p=>p.game.ref.phase==='play')??reel.segments[0]
  const s=frame({...part.game,ref:{...part.game.ref,events:reel.events.slice(0,part.eventCount)}})
  const scene=document.createElement('canvas')
  scene.width=640;scene.height=480
  renderScene(scene.getContext('2d')!,s,{training:false,debug:false,replay:true,showMarkers:false})
  const thumb=document.createElement('canvas')
  thumb.width=162;thumb.height=88
  const c=thumb.getContext('2d')!
  c.drawImage(scene,0,86,640,348,0,0,162,88)
  previews.set(reel,thumb)
  return thumb
}
function booth(v:View) {
  const c=v.ctx,{games,loading,saved}=v.archive
  mast(c,'REPLAY BOOTH')
  for(let i=0;i<3;i++){
    const reel=games[i],y=87+i*108,sel=v.layer.row===i,ink=sel?P.night:P.white
    if(sel)bevel(c,20,y,600,102,true)
    else panel(c,20,y,600,102)
    box(c,26,y+5,166,92,P.black)
    if(reel){
      const s=reel.final
      c.drawImage(thumbnail(reel),28,y+7)
      box(c,28,y+7,i===0?83:28,18,P.night)
      print(c,i===0?'01 NEWEST':'0'+(i+1),34,y+11,1.35,P.yellow,'left',73,true)
      box(c,133,y+77,57,18,P.night)
      print(c,clockText(s.tick),184,y+81,1.45,P.white,'right',46,true)
      s.teams.forEach((team,side)=>{
        const top=y+10+side*30
        badge(c,team,222,top+12,.64)
        print(c,teamLabel(team),245,top+4,2,ink,'left',267,true)
        print(c,s.score[side],565,top+2,2.55,s.winner===side?(sel?P.blue:P.yellow):ink,'right',47,true)
      })
      const mode=reel.year?'FRANCHISE Y'+reel.year:s.mode==='classic'?'CLASSIC':s.exhibition?'EXHIBITION':'LEAGUE'
      const venue=courts[s.court??'mice'].name
      print(c,mode+'   /   '+venue+'   /   FINAL'+(s.period>4?' OT':''),210,y+77,1.44,sel?P.steel:P.ice,'left',375)
      chevron(c,590,y+50,1,sel?P.night:P.edge)
    }else{
      box(c,28,y+7,162,88,P.night)
      for(let j=0;j<10;j++)box(c,28,y+7+j*9,162,1,P.steel)
      print(c,'0'+(i+1),109,y+31,5,P.edge,'center',118,true,true)
      print(c,loading?'LOADING...':'EMPTY SLOT',211,y+20,2.35,sel?ink:P.muted,'left',350,true,true)
      print(c,['Finish a game to save the full replay.','Quick Game, Local Versus or Franchise.',
        'Only the last three games are kept.'][i],211,y+58,1.53,sel?P.steel:P.muted,'left',385)
    }
    area(v,i,20,y,600,102)
  }
  button(v,3,'CROWD CAM',20,411,171,31)
  button(v,4,'DEFENSE & HUSTLE',197,411,225,31)
  button(v,5,'CELEBRATIONS',428,411,192,31)
  footer(v,saved?'↑ ↓  CHOOSE     ENTER  PLAY     LAST 3 GAMES':'REPLAYS KEPT FOR THIS SESSION')
}
function listScreen(v:View) {
    const c=v.ctx,labels=v.lessonNames
    mast(c,'PRACTICE')
    panel(c,54,85,532,297)
    const step=Math.floor(286/labels.length)
    labels.forEach((text,i)=>{
      const y=90+i*step,sel=v.layer.row===i
      if(sel) bevel(c,62,y,516,step,true)
      else box(c,62,y,516,step,i%2?'#122f5e':P.navy)
      const tint=sel?P.night:P.white
      print(c,String(i+1).padStart(2,'0'),86,y+6,2,sel?P.navy:P.ice,'left',40,true,true)
      print(c,text,154,y+6,2,tint,'left',354,true,true)
      if(i===rallyIndex)print(c,'GUIDED',506,y+8,1.5,sel?P.navy:P.mint,'right')
      chevron(c,543,y+14,1,sel?P.night:P.edge,6)
      area(v,i,62,y,516,step)
    })
    const keyLabel=(key:string)=>v.input.device==='touch'?touchLessonButton(v.layer.row,key):v.input.label(key)
    print(c,lessonText(v.lessonGoals[v.layer.row],keyLabel),320,391,1.7,P.white,'center',570)
    print(c,v.layer.row===rallyIndex?'ASSISTED    •    THE CLOCK WAITS FOR EACH BUTTON':'THE DRILL STARTS ON YOUR FIRST INPUT',320,419,1.4,P.ice,'center',572)
    footer(v,'↑ ↓  CHOOSE     ENTER  START')
}
export function drawMenu(v:View,page=v.layer.page){
  if(page==='home')titleScreen(v)
  if(page==='news')news(v)
  if(page==='matchup')matchupScreen(v)
  if(page==='courts')courtPicker(v)
  if(page==='tour')courtTour(v)
  if(page==='lineup')lineupScreen(v)
  if(page==='plans')plansScreen(v)
  if(page==='options')optionsScreen(v)
  if(page==='assists')assistance(v)
  if(page==='remap')remap(v)
  if(page==='lessons')listScreen(v)
  if(page==='chooser')booth(v)
  if(page==='crowd')crowdCam(v)
  if(page==='hustle')hustleGallery(v)
  if(page==='celebrations')gallery(v)
  // Sweep the masthead edge as a menu opens. Keep every control in place
  // and accept input immediately, even on rapid back-to-back changes.
  const t=(v.now-(v.layer.entered??v.now))/320
  if(t>0&&t<1&&['matchup','courts','lineup','plans','options','assists','remap','lessons','chooser','news'].includes(page)
      &&!(page==='news'&&v.layer.tab)){
    const c=v.ctx,x=Math.round(900*(1-(1-t)**2)-256)
    c.save()
    c.globalAlpha=Math.sin(Math.PI*t)*.78
    stripe(c,x,65,175,5,P.blue)
    stripe(c,x+187,65,28,5,P.ice)
    stripe(c,x+221,65,13,5,P.yellow)
    c.restore()
  }
}
export const teamPrefs=(v:View)=>v.seasons?.active?.prefs??v.prefs
export const selectedTeam=(v:View,id:number)=>id===1?teamPrefs(v).away:teamPrefs(v).home
export const teamName=(v:View,id:number)=>v.prefs.labels[id]||teams[id].name
