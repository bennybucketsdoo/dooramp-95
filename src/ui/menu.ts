import { teams } from '../fixture.ts'
import { projectWorld, renderScene } from '../art/scene.ts'
import { featured, nearest } from '../game/replay.ts'
import { closeCall } from '../game/closecall.ts'
import { matchup, bios } from '../game/roster.ts'
import { HZ } from '../preset.ts'
import { bennyTeam, starters } from './settings.ts'
import type { Team, TeamId } from '../shared.ts'
import { badge } from './badges.ts'
import { footer, mast, titleScreen } from './brand.ts'
import { buttonName, keyName } from './input.ts'
import { P, bevel, box, chevron, clockText, dim, panel, print, stripe } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const challenges={rookie:'EASY',pro:'NORMAL',allstar:'HARD'}
export const sides=['SOLO','LOCAL VS','CPU VS CPU']
export const modes=['LEAGUE','CLASSIC']
export const actionNames=['MOVE UP','MOVE DOWN','MOVE LEFT','MOVE RIGHT','PUMP / CONTEST','BOBBLE / CATCH','PASS / SWITCH','SHOOT / BLOCK','REDIRECT','MODIFIER']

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
  print(c,team.name,mx-1,y+95,2,team.ink,'center',270,true,true)
  area(v,idx,x+5,y+4,w-10,236)
  area(v,idx,x+5,y+29,66,60,'left')
  area(v,idx,x+w-71,y+29,66,60,'right')
  area(v,idx,x+5,y+89,w-11,26,'extra')
  print(c,'• STARTERS',x+10,y+121,1.33,P.yellow,'left',91)
  print(c,'LINEUP',x+115,y+121,1.33,P.ice,'left',66)
  for(const [i,k] of ['SPD','JMP','SKL'].entries())print(c,k,x+196+i*36,y+121,1.33,P.ice,'center')
  const members=bios(team)
  for(const [j,[name,no,spd,jmp,skl]] of members.entries()){
    const yy=y+139+j*(members.length===5?20:25), active=pair.includes(j)
    const ink=active?P.white:P.ice
    if(active)print(c,'•',x+9,yy-1,1.7,P.yellow)
    print(c,String(no).padStart(2,'0'),x+21,yy,1.45,active?P.yellow:P.muted)
    print(c,name,x+44,yy,1.5,ink,'left',136)
    for(const [i,rating] of [spd,jmp,skl].entries()) {
      const xx=x+196+i*36
      print(c,rating,xx,yy,1.45,ink,'center')
      box(c,xx-14,yy+12,28,2,P.night);box(c,xx-14,yy+12,2.8*rating,2,team.color)
    }
  }
}
function lineupScreen(v:View) {
  const {ctx:c,prefs:p,layer:l}=v, side=l.tab as TeamId
  const team=matchup(p.home,p.away,p.labels)[side], members=bios(team), pair=starters(p,side)
  const picked=l.note===''?null:Number(l.note)
  mast(c,'SET STARTERS')
  panel(c,22,84,596,289,P.night)
  box(c,27,89,585,49,team.color)
  badge(c,team,60,113,1.12)
  print(c,team.name,100,104,2.65,team.ink,'left',333,true,true)
  print(c,(side?'AWAY':'HOME')+'  /  '+team.style,594,108,1.54,team.ink,'right',154,true)
  print(c,'#',53,149,1.52,P.ice,'center')
  print(c,'PLAYER',84,149,1.52,P.ice)
  for(const [i,title] of ['LINEUP','SPEED','JUMP','SKILL'].entries()){
    print(c,title,[343,430,501,572][i],149,1.5,P.ice,'center')
  }
  const spacing=members.length===5?39:49
  members.forEach(([name,no,spd,jmp,skl],j)=>{
    const y=167+j*spacing, mid=y+Math.floor(spacing/2)-1, sel=l.row===j, active=pair.indexOf(j)
    if(sel)bevel(c,28,y,585,spacing-2,true)
    else box(c,28,y,583,spacing-3,picked===j?P.steel:j%2?'#102956':P.navy)
    const ink=sel?P.night:P.white, shade=sel?P.navy:P.ice
    if(active!==-1)box(c,31,y+3,4,spacing-9,sel?P.night:P.yellow)
    print(c,String(no).padStart(2,'0'),54,mid-7,1.9,sel?P.night:active===-1?P.ice:P.yellow,'center')
    print(c,name,84,mid-7,2,ink,'left',202,true)
    const role=picked===j?'SELECTED':active===-1?'BENCH':'START '+(active+1)
    print(c,role,343,mid-5,1.6,sel?P.night:picked===j?P.mint:active===-1?P.muted:P.yellow,'center',84)
    for(const [i,n] of [spd,jmp,skl].entries()){
      const xx=430+i*71
      print(c,n,xx,mid-11,2,ink,'center',42,true)
      for(let k=0;k<10;k++) box(c,xx-24+5*k,mid+7,4,4,k<n?(sel?P.night:shade):sel?'#d48829':P.steel)
    }
    area(v,j,28,y,585,spacing-2)
  })
  const instruction=picked===null?(bennyTeam(p)===side?'BEN MARTINSEN STARTS   •   BENNY BUCKETS ON':'SWAP A STARTER WITH ANY TEAMMATE'):
    'SWAP '+members[picked][0]+' WITH ANOTHER PLAYER'
  print(c,instruction,320,382,1.58,picked===null?P.white:P.mint,'center',591)
  button(v,members.length,'RESET LINEUP',24,402,280,35)
  button(v,members.length+1,'DONE',312,402,305,35)
  footer(v,picked===null?'↑ ↓  CHOOSE    ENTER  SELECT    AUTO-SAVE ON':'↑ ↓  CHOOSE    ENTER  SWAP    ESC  CANCEL',picked===null)
}
function matchupScreen(v:View) {
  const c=v.ctx, p=v.prefs
  mast(c,'TEAM SELECT')
  const pair=matchup(p.home,p.away,p.labels)
  teamPanel(v,pair[0],0);teamPanel(v,pair[1],1)
  stripe(c,299,130,38,30,P.red)
  print(c,'VS',322,138,2,P.white,'center',33,true,true)
  row(v,2,'RULES',p.config.mode,19,342,292,32)
  row(v,3,'CPU',challenges[p.config.difficulty],329,342,292,32)
  row(v,4,'PLAYERS',sides[v.humans===0?2:v.humans-1],19,381,292,39)
  button(v,5,'START GAME',329,381,292,39)
  const note=v.layer.row<=1?(v.input.device==='pad'?'A  SET STARTERS   •   X':'ENTER  SET STARTERS   •   E')+'  RENAME TEAM':
    v.humans===2?(v.input.pads.length===0?'P1 WASD   •   P2 ARROWS + NUMPAD':v.input.pads.length===1?'P1 KEYBOARD    P2 GAMEPAD':'P1 GAMEPAD 1    P2 GAMEPAD 2'):
    (p.config.mode==='classic'?'FIRST TO 7   •   WIN BY 2':'4 X '+clockText(p.config.quarter*HZ)+'   •   '+clockText(p.config.overtime*HZ)+' OT')+'     /     SELECT A TEAM TO SET STARTERS'
  print(c,note,320,429,1.35,P.silver,'center',560)
  footer(v,'UP/DOWN  FOCUS     ← →  CHANGE     ENTER  SELECT')
}
export function nameScreen(v:View){
  const c=v.ctx
  dim(c);panel(c,82,149,476,176)
  print(c,'TEAM NAME',320,169,2.6,P.white,'center',410,true,true)
  box(c,107,209,426,49,P.black)
  print(c,v.editing+(v.now%1000<560?'_':''),120,224,2.6,P.yellow,'left',398,true)
  print(c,'TYPE UP TO 18 CHARACTERS',320,271,1.4,P.ice,'center')
  print(c,'ENTER SAVE     ESC CANCEL',320,294,1.5,P.white,'center')
  area(v,0,101,286,190,30)
  area(v,1,300,286,248,30,'back')
}
export function options(v:View){
  const p=v.prefs,c=p.config
  const toggle=(n:boolean)=>n?'ON':'OFF'
  const future=v.stack.some(l=>l.page==='game')
  const timing=future?'Takes effect at the next game.':'League clock. Classic plays to seven, win by two.'
  return [
    ['Quarter length',clockText(c.quarter*HZ),timing],
    ['Overtime',clockText(c.overtime*HZ),timing],
    ['Assistance',c.assisted?'ASSISTED':'MANUAL','Assisted timing helps toss and catch. All rules stay active.'],
    ['Input buffer',Math.round(c.buffer*1000/HZ)+' MS','How long a button press waits for a legal contact.'],
    ['Training cues',toggle(p.training),'Show the forwarding line, release meter and next move.'],
    ['Benny Buckets',toggle(p.benny),future?timing:'Ben Martinsen inbounds every regulation quarter for the Mice.'],
    ['Left wall',c.bricks?'BRICK':'FENCE',future?timing:'The brick wall at the BDT court returns a live ball.'],
    ['Music',Math.round(p.music*100)+'%','Title sting and menu groove.'],
    ['Effects',Math.round(p.effects*100)+'%','Mat, shoes, ball, crowd, towels and whistle.'],
    ['Mute',toggle(p.mute),'M toggles all sound. Music and effect levels are saved.'],
    ['Control mapping','CONFIGURE','Customize both keyboards and gamepad buttons.'],
  ]
}
function optionsScreen(v:View){
  const rows=options(v)
  mast(v.ctx,'OPTIONS')
  panel(v.ctx,48,86,544,334)
  rows.forEach(([k,val],i)=>row(v,i,k,val,55,93+i*29,530,29,i!==10))
  print(v.ctx,rows[v.layer.row][2],320,427,1.45,P.white,'center',600)
  footer(v,'↑ ↓  CHOOSE     ← →  CHANGE     ENTER  SELECT')
}
function remap(v:View){
  const tab=v.layer.tab,c=v.ctx,b=v.prefs.bindings
  mast(c,'CONTROLS')
  tabs(v,['KEYBOARD 1','KEYBOARD 2','GAMEPAD'])
  panel(c,58,131,524,301)
  for(let i=0;i<10;i++){
    const capturing=v.binding && v.layer.row===i
    row(v,i,actionNames[i],capturing?'PRESS NOW':tab===2?buttonName(b.pad[i]):keyName(b.keys[tab][i]),65,138+i*26,510,26,false)
  }
  button(v,10,'RESTORE DEFAULTS',65,399,510,26)
  footer(v,v.binding?'PRESS A NEW KEY OR BUTTON':'TAB  DEVICE     ENTER  REBIND')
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
const previews:HTMLCanvasElement[]=[]
function thumbnail(index:number) {
  if(previews[index])return previews[index]
  const {game,frames}=index===2?closeCall():featured(index===1)
  const t=index===2?game.ref.review!.tick:index===1?
    frames.find(s=>s.contacts.some(f=>f.surface==='bar'))!.tick+4:
    frames.find(s=>s.contacts.some(f=>f.action==='header'))!.tick+1
  const s=frames[nearest(frames,t)]
  const scene=document.createElement('canvas')
  scene.width=640;scene.height=480
  renderScene(scene.getContext('2d')!,s,{training:index===2,debug:false,replay:true,showMarkers:false})
  const thumb=document.createElement('canvas')
  thumb.width=162;thumb.height=88
  const p=projectWorld(index===2?s.players[0].p:s.ball.p)
  const c=thumb.getContext('2d')!
  c.imageSmoothingEnabled=false
  const y=[33,45,97][index]
  c.drawImage(scene,Math.round(p.x-122),Math.round(p.y-y),243,132,0,0,162,88)
  return previews[index]=thumb
}
function booth(v:View) {
  const c=v.ctx
  mast(c,'REPLAY BOOTH')
  const clips=[
    ['CLEAN HEADER','Pass to Martinsen. No hands, three points.','P1   /   PASS + REDIRECT'],
    ['BAR REBOUND','Same pass. A little left aim finds the bar.','P1   /   AIM LEFT ON CONTACT'],
    ['CHALLENGE THE CALL','Was Swartzfager over the line at takeoff?','INTERACTIVE   /   YOU MAKE THE CALL'],
  ]
  clips.forEach(([name,caption,info],i)=>{
    const y=87+i*108,sel=v.layer.row===i,ink=sel?P.night:P.white
    if(sel)bevel(c,20,y,600,102,true)
    else panel(c,20,y,600,102)
    box(c,26,y+5,166,92,P.black)
    c.drawImage(thumbnail(i),28,y+7)
    print(c,name,210,y+15,2.4,ink,'left',363,true,true)
    print(c,caption,211,y+46,1.5,ink,'left',387)
    print(c,info,211,y+75,1.37,sel?P.steel:P.ice,'left',375)
    chevron(c,591,y+23,1,sel?P.night:P.edge)
    area(v,i,20,y,600,102)
  })
  print(c,v.input.device==='pad'?'← →  STEP   ↑ ↓  SPEED   A  PAUSE   X  ZOOM':'← →  STEP   ↑ ↓  SPEED   SPACE  PAUSE   Z  ZOOM',
    320,419,1.45,P.ice,'center',580)
  footer(v,'↑ ↓  CHOOSE     ENTER  PLAY')
}
function listScreen(v:View) {
    const c=v.ctx,labels=v.lessonNames
    mast(c,'PRACTICE')
    panel(c,54,87,532,293)
    labels.forEach((text,i)=>{
      const y=92+i*35.5,sel=v.layer.row===i
      if(sel) bevel(c,62,y,516,34,true)
      else box(c,62,y,516,34,i%2?'#122f5e':P.navy)
      const tint=sel?P.night:P.white
      print(c,'0'+(i+1),86,y+9,2,sel?P.navy:P.ice,'left',40,true,true)
      print(c,text,154,y+9,2,tint,'left',354,true,true)
      if(i===7)print(c,'GUIDED',506,y+11,1.5,sel?P.navy:P.mint,'right')
      chevron(c,543,y+16,1,sel?P.night:P.edge,6)
      area(v,i,62,y,516,35)
    })
    print(c,v.lessonGoals[v.layer.row],320,391,1.7,P.white,'center',570)
    print(c,v.layer.row===7?'ASSISTED    •    THE CLOCK WAITS FOR EACH BUTTON':'THE DRILL STARTS ON YOUR FIRST INPUT',320,419,1.4,P.ice,'center',572)
    footer(v,'↑ ↓  CHOOSE     ENTER  START')
}
export function drawMenu(v:View,page=v.layer.page){
  if(page==='home')titleScreen(v)
  if(page==='matchup')matchupScreen(v)
  if(page==='lineup')lineupScreen(v)
  if(page==='options')optionsScreen(v)
  if(page==='remap')remap(v)
  if(page==='lessons')listScreen(v)
  if(page==='chooser')booth(v)
}
export const selectedTeam=(v:View,id:number)=>id===1?v.prefs.away:v.prefs.home
export const teamName=(v:View,id:number)=>v.prefs.labels[id]||teams[id].name
