import { renderStands } from '../art/scene.ts'
import { clamp } from '../art/pixels.ts'
import { courts } from '../courts.ts'
import type { Court } from '../courts.ts'
import { teams } from '../fixture.ts'
import { createGame } from '../game/flow.ts'
import { snapshot } from '../game/model.ts'
import { HZ } from '../preset.ts'
import type { RuleEvent, Snapshot } from '../shared.ts'
import { badge } from './badges.ts'
import { footer } from './brand.ts'
import { network } from './opening.ts'
import { P, box, chevron, panel, print, stripe } from './pixel.ts'
import { area } from './view.ts'
import type { Layer, View } from './view.ts'

// Centre and width of each fixed 4:3 shot in the game's 640 x 480 frame.
export const cameras=[
  ['mice','Mouse Ears',71,192,180],
  ['river','Tube Wave',124,130,248],
  ['titans','Mountain Doo Toast',573,242,188],
  ['sewer','Gator Chomp',113,148,248],
  ['alley','Boulder Roll',561,266,224],
  ['christmas','Holiday Lights',192,75,288],
  ['bdt','Overhead Clap',188,140,192],
  ['cutters','Towel Wave',188,137,204],
  ['vatos','Fence Rattle',548,260,232],
  ['mill','Sawdust Shower',88,106,200],
  ['graveyard','Ghost Section',164,126,236],
  ['sharks','Feeding Frenzy',174,85,308],
  ['farm','Tractor Salute',79,178,244],
  ['junkyard','Scrap Yard Sparks',162,94,212],
  ['school','Recess Rally',132,127,264],
  ['hills','Bobcat Paws',224,117,216],
  ['winterdome','Finals Fever',170,99,323],
] as const satisfies ReadonlyArray<readonly [Court,string,number,number,number]>
export const moments=['Home Three','Away Three','Big Block','No Score','Close Finish'] as const
const loop=288
const setups=new Map<Court,Snapshot>()

// The booth stages a short journal on a separate roster. It never advances
// the user's game or appends anything to a saved replay.
export function crowdFrame({row,tab,elapsed=0}:Layer):Snapshot {
  const [court]=cameras[row]
  let base=setups.get(court)
  if(!base){
    const home=Math.max(0,teams.findIndex(t=>t.logo===courts[court].club))
    const away=teams.findIndex(t=>t.logo===(court==='sharks'||court==='titans'?'mice':'sharks'))
    base=snapshot(createGame({court,home,away,humans:0}))
    setups.set(court,base)
  }
  const tick=Math.floor(elapsed)%loop,at=36,age=tick-at
  const events:RuleEvent[]=[]
  const play=moments[tab]
  const side=play==='Away Three'?1:0
  const made=play==='Home Three'||play==='Away Three'
  if(made&&age>=0)
    events.push({kind:'score',team:side,value:3,text:'3 POINTS',tick:at})
  if(age>=0){
    if(play==='No Score')events.push({kind:'call',rule:'2.3',team:1,restart:0,text:'FORWARDING • NO SCORE',tick:at})
    if(play==='Big Block')events.push({kind:'stat',team:0,stat:'blocks',value:1,tick:at,text:'BLOCKS'})
  }
  const score:Snapshot['score']=[42,42]
  if(made&&age>=0)score[side]+=3
  // Time-lapse the last seconds to make the rise in tension audible in one loop.
  const clock=play==='Close Finish'?16*HZ-tick*6:32*HZ
  const last=events.at(-1)
  const stopped=last&&last.kind!=='stat'
  return {...base,tick,events,period:4,clock,score,
    phase:stopped?'stoppage':'play',stopped:stopped?tick-last.tick:0}
}

export function crowdCrop(row:number,tab:number){
  const [court,,cx,cy,width]=cameras[row]
  // For defensive plays and tight finishes show both benches. At El Patio
  // the seats sit closer together just behind the rail.
  const wide=tab>1,patio=court==='vatos'
  const w=wide?400:width,h=w*.75
  const x=Math.round(clamp((wide?550:cx)-w/2,0,640-w))
  const y=Math.round(clamp((wide?patio?300:315:cy)-h/2,0,480-h))
  return {x,y,w,h}
}

export function crowdCam(v:View) {
  const {row,tab,paused}=v.layer,c=v.ctx
  const s=crowdFrame(v.layer),[court,title]=cameras[row]
  const home=s.teams[0]
  renderStands(c,s)
  const {x,y,w,h}=crowdCrop(row,tab)
  c.imageSmoothingEnabled=false
  c.drawImage(c.canvas,x,y,w,h,0,0,640,480)
  network(c,14,15)
  stripe(c,116,17,154,27,P.black)
  stripe(c,116,15,154,26,P.red)
  print(c,'CROWD CAM',197,20,2.35,P.white,'center',139,true,true)
  panel(c,518,13,107,31,P.night)
  print(c,String(row+1).padStart(2,'0')+' / '+cameras.length,571,21,2,P.white,'center',92,true,true)
  for(const side of [-1,1]){
    const a=320+side*286
    stripe(c,a-20,193,30,43,P.night,.26)
    chevron(c,a-4*side,214,side,P.yellow,9)
    area(v,-2,a-32,150,64,142,side===1?'right':'left')
  }
  panel(c,14,367,612,73,P.night)
  box(c,16,369,608,3,P.steel)
  box(c,16,369,Math.round(608*s.tick/loop),3,P.yellow)
  badge(c,home,53,404,1.13)
  const caption=[title,'Home Reaction','Block Party','Call Reversed','On Their Feet']
  print(c,caption[tab],95,381,2.65,P.yellow,'left',304,true,true)
  print(c,courts[court].name,95,412,1.85,P.white,'left',300,true)
  stripe(c,401,381,202,24,P.blue)
  print(c,moments[tab]==='Close Finish'?'Q4   '+Math.ceil(s.clock/HZ)+' SEC':moments[tab],507,386,1.8,P.white,'center',175,true)
  print(c,paused?'PAUSED':home.name,606,413,1.55,P.ice,'right',205,true)
  area(v,-2,398,375,219,60,'down')
  area(v,-2,67,47,506,319)
  footer(v,'← → COURT    ↑ ↓ PLAY    ENTER '+(paused?'RESUME':'PAUSE'))
}
