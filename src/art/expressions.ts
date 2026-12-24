import type { Look } from './appearance.ts'
import type { HeadPose, Paint } from './hair.ts'
import { c, colors, tint } from './pixels.ts'

type Mood='rest'|'focus'|'grit'|'shock'|'frown'|'winded'|'smile'|'cheer'|'wince'|'appeal'|'doubt'
const [ink,lip,teeth,tongue]=colors('211727 6a3139 fff4cb ed876f')

// The ball can still go in after a deflection. Only use a disappointed
// expression once the reaction system has established the outcome.
function mood({player:p,expression}:HeadPose,tick:number):Mood{
  const act=expression?.act,r=expression?.reaction
  if(act&&act.t>.04&&act.t<.98){
    if(act.kind==='chairToss')return act.t<.52?'grit':'frown'
    if(act.kind==='duck')return act.t<.28?'smile':act.t<.48?'shock':act.t<.7?'wince':'doubt'
    if(act.kind==='cool')return 'smile'
    if(act.kind==='boulder'&&act.t<.6)return 'grit'
    return act.t>.25&&act.t<.71?'cheer':'smile'
  }
  if(r){
    const age=tick-r.tick
    if(age>=0){
      if(r.kind==='tired')return Math.sin(age*.085+p.number)>-.25?'winded':'grit'
      if(age<(r.stopped?120:86)){
        // Two beats with the palms out, then a raised eyebrow. A miss
        // instead gets a tight-eyed wince before the face falls.
        if(r.kind==='call')return age<20?'shock':age<41||age>=53&&age<76?'appeal':'doubt'
        if(r.kind==='blocked')return age<17?'shock':age<45?'grit':'frown'
        return age<23?'shock':age<54?'wince':'frown'
      }
    }
  }
  const hit=expression?.collision
  if(hit&&tick>=hit.tick&&tick-hit.tick<17)return 'grit'
  switch(p.pose){
    case 'celebrate':case 'cheer':return p.poseAge<36?'cheer':'smile'
    case 'miss':case 'whiff':return p.poseAge<22?'shock':'frown'
    case 'dive':case 'stumble':case 'bump':case 'header':case 'kick':case 'spens':return 'grit'
    case 'block':case 'shoot':case 'catch':case 'steal':case 'pass':case 'knee':return 'focus'
  }
  if(p.compress&&(p.impactSpeed??0)>8)return 'grit'
  if((expression?.hustle?.amount??0)>.18||Math.hypot(p.v.x,p.v.y)>5)return 'focus'
  return 'rest'
}

// Human and wolf faces use the same replay timing for reactions and blinks.
export function expressionState(actor:HeadPose,tick:number){
  const p=actor.player,feel=mood(actor,tick)
  const seed=p.number*71+p.id*109
  const phase=(tick+seed)%(328+seed%141)
  const doublePoint=actor.expression?.act?.kind==='doublePoint'&&feel==='cheer'
  const shut=feel==='grit'||feel==='wince'||(phase<13&&!doublePoint&&feel!=='focus'&&feel!=='shock'&&feel!=='appeal')
  return {feel,shut,doublePoint}
}

// All drawing happens in the original twelve-pixel face, before mirroring.
// Glasses are painted last so a blink never erases a player's frames.
export function expressionPixels(put:Paint,actor:HeadPose,look:Look,dir:number,tick:number){
  if(dir>=3)return false
  const {feel,shut,doublePoint}=expressionState(actor,tick)
  const smile=feel==='rest'?look.smile:undefined
  const angled=feel==='rest'&&look.brows==='angled'
  if(feel==='rest'&&!shut&&!smile&&!angled)return false
  const skin=c(look.skin),brow=tint(skin,ink,.69)
  const alert=feel==='shock'||feel==='cheer'||feel==='appeal'
  if(!look.glasses){
    const eyes=dir===0?[3,7]:dir===1?[6,10]:[8]
    for(const x of eyes){
      const sign=x<7?-1:1
      if(feel==='wince'){
        put(x+sign,6,brow,6);put(x,7,ink,6);put(x-sign,7,ink,6);put(x+sign,8,brow,6)
        continue
      }else if(shut||feel==='winded'){
        put(x-1,7,brow,6);put(x,7,ink,6);put(x+1,7,brow,6)
      }else if(alert){
        put(x-sign,7,teeth,6);put(x,7,ink,6)
        if(feel==='shock')put(x,8,ink,6)
      }
      if(feel==='rest'){
        if(angled){
          put(x+sign,5,brow,6)
          put(x,6,ink,6)
          put(x-sign,6,brow,6)
        }else if(smile){
          const arch=smile==='wide'||smile==='grin'?5:6
          const shade=smile==='slight'?tint(skin,brow,.62):brow
          put(x,arch,shade,6)
          put(x+sign,arch,shade,6)
          if(smile==='easy'&&!(dir===1&&x===10))put(x-sign,arch,shade,6)
        }
        continue
      }
      const raised=feel==='doubt'&&(sign<0||dir===2)
      const y=alert||raised?5:6
      put(x,y,brow,6)
      put(x+sign,y-Number(feel==='focus'||feel==='grit'||feel==='doubt'&&!raised),brow,6)
      if(dir!==1||x!==10)put(x-sign,y-Number(feel==='frown'),brow,6)
    }
  }
  if(feel==='rest'&&!smile)return shut
  const center=[5,8,9][dir]
  const y=look.beard==='full'||look.beard==='moustache'||look.beard==='horseshoe'||(look.beard==='salt'&&look.smile)?11:10
  const radius=dir===0?2:1,edge=dir===0?1:0
  const line=(row:number,left:number,right:number,color:number)=>{
    // Teeth sit above the ink, even when the depth buffer rounds up.
    for(let x=left;x<=right;x++)put(center+x,y+row,color,color===teeth?7:6)
  }
  if(smile==='grin'&&dir===0){
    line(-1,-3,-3,lip)
    line(-1,4,4,lip)
    line(0,-2,3,teeth)
    line(1,-1,2,lip)
  }else if(smile==='tongue'){
    line(0,-radius,radius+edge,ink)
    line(1,1-radius,radius+edge-1,ink)
    line(2,1-radius,radius+edge-1,tint(tongue,teeth,.28))
    line(3,0,edge,tongue)
  }else if(smile==='slight'){
    const shade=look.beard==='full'?ink:tint(skin,lip,.72)
    line(-1,-radius,-radius,shade)
    line(-1,radius+edge,radius+edge,shade)
    line(0,1-radius,radius+edge-1,shade)
  }else if(smile==='wide'&&look.beard==='horseshoe'&&dir===0){
    // Leave both ends of the moustache visible around the open smile.
    line(0,-1,2,teeth)
    line(1,-1,2,ink)
    line(2,0,1,tongue)
  }else if(smile==='easy'||smile==='wide'){
    const wide=smile==='wide'&&dir===0&&look.beard!=='stubble'?1:0
    line(0,-radius-wide,radius+edge+wide,lip)
    line(0,1-radius-wide,radius+edge+wide-1,teeth)
    line(1,1-radius-wide,radius+edge+wide-1,lip)
    if(wide)line(1,-1,2,teeth)
  }else if(doublePoint&&dir===0){
    line(-1,-3,4,ink)
    line(-1,-2,3,teeth)
    line(0,-2,3,ink)
    line(1,-2,3,ink)
    line(2,-1,2,tongue)
  }else if(feel==='smile'||feel==='cheer'){
    line(0,-radius,radius+edge,ink)
    line(0,1-radius,radius+edge-1,teeth)
    line(1,1-radius,radius+edge-1,ink)
    if(feel==='cheer'){
      line(1,-radius,radius+edge,ink)
      line(2,0,edge,tongue)
    }
  }else if(feel==='appeal'){
    line(0,-radius,radius+edge,ink)
    line(0,1-radius,radius+edge-1,teeth)
    line(1,-radius,radius+edge,ink)
    line(2,1-radius,radius+edge-1,lip)
  }else if(feel==='doubt'||feel==='wince'){
    line(0,1-radius,radius+edge,ink)
    line(1,-radius,1-radius,ink)
    if(feel==='wince')line(1,2-radius,edge+1,teeth)
  }else if(feel==='shock'||feel==='winded'){
    line(0,0,edge,ink)
    line(1,-1,1,ink)
    if(feel==='shock')line(2,0,edge,lip)
  }else{
    line(0,-radius,radius+edge,feel==='frown'?lip:ink)
    if(feel==='frown'){
      line(1,-radius,-radius,lip);line(1,radius+edge,radius+edge,lip)
    }else if(feel==='grit')line(0,1-radius,radius+edge-1,teeth)
  }
  return shut
}
