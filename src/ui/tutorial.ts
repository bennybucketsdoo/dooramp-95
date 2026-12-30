import { projectWorld, renderScene } from '../art/scene.ts'
import { SX, SY } from '../art/projection.ts'
import { frame, type Game } from '../game/model.ts'
import { coach, feedback, type Cue } from '../practice/coach.ts'
import { movementRadius, movementTarget, practiceText, simpleLessons } from '../practice/simple.ts'
import { course, pageSize } from '../practice/tutorial.ts'
import { practiceSettings } from './settings.ts'
import { footer, mast } from './brand.ts'
import { playerCues } from './onCourt.ts'
import { bevel, box, chevron, panel, print, P, type Ctx } from './pixel.ts'
import { area, type View } from './view.ts'

function label(v:View,g:Game,text:string){
  const {kind}=simpleLessons[g.practice!]
  return practiceText(text,key=>{
    if(v.input.device==='touch'){
      if(key==='Q')return kind==='spens'?'SPENS 2':'HEADER 2'
      if(key==='L')return kind==='kick'?'KICK 3':kind==='alley'?'RACK':'SHOOT'
      if(key==='K' && (kind==='steal'||kind==='block'))return kind.toUpperCase()
    }
    const binding=v.input.label(key)
    return binding==='LMB'?'LEFT CLICK':binding==='RMB'?'RIGHT CLICK':binding
  })
}

function instruction(v:View,g:Game,cue:Cue){
  if(cue.action==='release' && v.input.device==='touch')return 'LIFT YOUR THUMB NOW'
  if(cue.action==='move'){
    const direction=cue.direction??'RIGHT'
    const key=direction==='LEFT'?'A':direction==='UP'?'W':direction==='DOWN'?'S':'D'
    const control=v.input.device==='pad'?'STICK '+direction:v.input.label(key)
    return cue.direction?'HOLD '+control+' TO REACH THE RING':'MOVE WITH '+control+' TO START'
  }
  return label(v,g,cue.instruction)
}

export function targetRing(c:Ctx,g:Game){
  if(simpleLessons[g.practice!].kind!=='move')return
  const target=movementTarget(g),p=g.players[0].p
  const {x,y}=projectWorld({...target,z:0})
  const hit=Math.hypot(p.x-target.x,p.y-target.y)<=movementRadius
  const color=hit?P.mint:P.yellow
  // A broken far edge keeps the player's feet visible at touchdown.
  for(const weight of [6,3]){
    for(let n=0;n<96;n++){
      if(n>48 && (hit || n%8>4))continue
      const t=n*Math.PI/48
      box(c,x+Math.cos(t)*SX*movementRadius-weight/2,y+Math.sin(t)*SY*movementRadius-weight/2,
        weight,weight,weight===6?P.black:color)
    }
  }
  const from=projectWorld({...p,z:0})
  for(let dx=50;dx<x-from.x-16;dx+=18)chevron(c,x-dx,y,1,color,5)
}

let preview:Ctx|undefined
function demonstration(v:View){
  if(!preview){
    const screen=document.createElement('canvas')
    screen.width=640;screen.height=480
    preview=screen.getContext('2d')!
    preview.imageSmoothingEnabled=false
  }
  const demo=v.tutorial.preview(v.layer.row,v.now,()=>practiceSettings(v.prefs)),g=demo.game
  const c=v.ctx,s=demo.tape.present(frame(g)),cue=coach(g)
  renderScene(preview,s,{training:true,debug:false,replay:false,showMarkers:true})
  targetRing(preview,g)
  playerCues(preview,s,g,false,true)
  panel(c,257,114,369,219,P.black)
  c.drawImage(preview.canvas,5,45,630,367,261,118,360,210)
  box(c,268,125,67,20,P.night)
  chevron(c,275,135,1,P.mint,5)
  print(c,'DEMO',286,130,1.55,P.white)
  const success=demo.result.result==='success'
  const title=success?feedback(g,demo.result).title:instruction(v,g,cue)
  box(c,261,301,360,27,P.night)
  print(c,title,441,308,1.85,success||cue.action==='release'?P.mint:P.yellow,'center',343,true)
  area(v,-1,257,114,369,219,'view')
}

function number(row:number){return String(row+1).padStart(2,'0')}
export function lessonMenu(v:View){
  const c=v.ctx,{completed,assist}=v.tutorial,row=v.layer.row
  const pad=v.input.device==='pad',touch=v.input.device==='touch'
  const first=Math.floor(row/pageSize)*pageSize
  const current=simpleLessons[course[row]],finished=completed.size===course.length
  mast(c,'PRACTICE')
  print(c,finished?'COURSE COMPLETE':'TUTORIAL',19,86,2,finished?P.mint:P.white,'left',186,true,true)
  for(const [i,index] of course.entries()){
    const done=completed.has(simpleLessons[index].kind)
    box(c,213+18*i,86,15,14,P.black)
    box(c,214+18*i,87,13,11,done?P.mint:row===i?P.yellow:P.steel)
  }
  print(c,completed.size+' / '+course.length+' DONE',619,87,1.8,P.ice,'right',148)
  panel(c,14,114,234,325,P.night)
  for(let i=first;i<Math.min(first+pageSize,course.length);i++){
    const d=simpleLessons[course[i]],held=i===row,done=completed.has(d.kind),y=119+(i-first)*40
    if(held)bevel(c,19,y,223,39,true)
    else box(c,19,y,223,38,i%2?P.navy:'#123363')
    print(c,number(i),28,y+13,1.75,held?P.navy:done?P.mint:P.ice)
    print(c,d.name,59,y+12,1.95,held?P.night:P.white,'left',154,true)
    if(done){
      for(let k=0;k<12;k++)box(c,218+k,y+21-Math.abs(4-k),3,4,held?P.navy:P.mint)
    }else if(held)chevron(c,222,y+19,1,P.night,6)
    area(v,i,19,y,223,40)
  }
  bevel(c,19,400,44,34)
  bevel(c,198,400,44,34)
  chevron(c,44,416,-1,P.yellow,6)
  chevron(c,216,416,1,P.yellow,6)
  print(c,'PAGE '+(first?2:1)+' / 2',130,411,1.65,P.ice,'center')
  area(v,-1,18,399,48,37,'prev')
  area(v,-1,194,399,50,37,'next')
  demonstration(v)
  const words=current.goal.split(' ')
  let line='',y=343
  for(const word of words){
    if(line && line.length+word.length>=37){
      print(c,line,264,y,1.64,P.white,'left',355)
      line='';y+=19
    }
    line+=(line?' ':'')+word
  }
  print(c,line,264,y,1.64,P.white,'left',355)
  const helpKey=touch?'':pad?'X  ':'E  '
  bevel(c,257,392,191,47)
  print(c,helpKey+'TIMING HELP',352,401,1.55,P.white,'center',171)
  print(c,assist?'PAUSE ON GREEN':'REAL TIME',352,419,1.5,assist?P.mint:P.ice,'center',172)
  area(v,-1,257,392,191,47,'extra')
  bevel(c,453,392,173,47,true)
  print(c,completed.has(current.kind)?'PRACTICE AGAIN':'START LESSON',539,408,2,P.night,'center',151,true,true)
  area(v,-1,453,392,173,47)
  footer(v,touch?'TAP A LESSON TO PLAY    TAP DEMO TO RESTART':
    '↑ ↓ SELECT   ← → PAGE   ENTER PLAY   '+(pad?'Y':'R')+' RESTART DEMO')
}

export function lessonBanner(v:View){
  const c=v.ctx,g=v.game,state=v.lesson!,row=course.indexOf(g.practice!)
  const touch=v.input.device==='touch',pad=v.input.device==='pad'
  const win=state.result==='success',done=state.result!=='playing',last=row===course.length-1
  const accent=done?win?P.mint:P.orange:state.green?P.mint:P.yellow
  const cue=coach(g)
  const tip=done?feedback(g,state):null
  const correcting=(state.correctionUntil??0)>v.now
  const title=tip?label(v,g,tip.title):instruction(v,g,cue)
  const steering=pad?'THE LEFT STICK':touch?'THE D-PAD':['W','A','S','D'].map(key=>v.input.label(key)).join(' ')
  const detail=state.green?'THE METER IS PAUSED IN GREEN. LET GO TO SHOOT.':
    correcting?'TRY THE CONTROL SHOWN ABOVE. THE PLAY WILL WAIT FOR YOU.':
    !done && cue.direction?'STEER WITH '+steering+'. YOU BOUNCE AUTOMATICALLY.':
    label(v,g,tip?.detail??cue.detail)
  const top=done?353:389
  box(c,0,top,640,480-top,P.night)
  box(c,0,top,640,3,accent)
  print(c,number(row)+' / '+course.length+'   '+state.name,16,top+11,1.6,P.ice,'left',277)
  const status=done?win?'LESSON COMPLETE':'TRY AGAIN':state.green?'GREEN • PAUSED':'STEP '+cue.step+' / '+cue.total
  print(c,status,621,top+11,1.6,accent,'right',202)
  print(c,title,16,top+33,2.65,accent,'left',601,true,true)
  print(c,detail,17,top+63,1.8,P.white,'left',606)
  if(!done){
    if(!touch)print(c,pad?'START MENU':'G RETRY   ESC MENU',359,top+12,1.3,P.muted,'center',154)
    return
  }
  const actions:{key:'ok'|'prev'|'extra';text:string}[]=[
    {key:'extra',text:(touch?'':pad?'VIEW  ':'TAB  ')+'LESSONS'},
    ...(win?[{key:'prev' as const,text:(touch?'':pad?'X  ':'G  ')+'RETRY'}]:[]),
    {key:'ok',text:(touch?'':pad?'A  ':'ENTER  ')+(win?last?'FINISH':'NEXT':'RETRY')},
  ]
  const w=Math.floor(612/actions.length)
  actions.forEach(({key,text},i)=>{
    const primary=key==='ok',x=15+i*w
    bevel(c,x,top+86,w-5,36,primary)
    print(c,text,x+w/2-3,top+97,1.75,primary?P.night:P.white,'center',w-20,true)
    area(v,-1,x,top+85,w,39,key)
  })
}
