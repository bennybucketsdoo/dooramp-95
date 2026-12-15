import { COURT, HZ, PRESET } from './preset.ts'
import { teamOf, vec } from './shared.ts'
import type { Ball, Feet, Foot, MatchConfig, Player, Snapshot, Team } from './shared.ts'

export const teams: Team[] = [
  { name:'Murray Mice', short:'MUR', logo:'mice', color:'#ffbe32', trim:'#813836', ink:'#172141', style:'pace' },
  { name:'Trampoline Titans', short:'TTN', logo:'titans', color:'#316bee', trim:'#8ceafa', ink:'#fff6dd', style:'power' },
  { name:'River Kings', short:'RIV', logo:'kings', color:'#1a998f', trim:'#abe5af', ink:'#fff4d7', style:'passing' },
  { name:"BDT’s", short:'BDT', logo:'bdt', color:'#dd3854', trim:'#481f44', ink:'#fff1d7', style:'pressure' },
]
export const defaultConfig: MatchConfig = {
  mode:'league', quarter:PRESET.quarter, overtime:PRESET.overtime, ben:null,
  difficulty:'pro', assisted:true, buffer:PRESET.inputBuffer, bricks:PRESET.bricks,
}
export function stillFeet(x:number,y:number): Feet {
  const foot = (x:number): Foot => {
    const r=Math.hypot(x,y)
    return {x,y,z:0,surface:r<=COURT.black?'mat':r<=COURT.springs?'springs':r<=COURT.ring?'ring':'ground'}
  }
  return [foot(x-.35),foot(x+.35)]
}
export function playerAt(id:number,x:number,y:number): Player {
  const feet=stillFeet(x,y)
  return { id, team:teamOf(id), active:id<4, name:['Ellis','Boone','Grant','Tate','Miles','Diaz'][id],
    number:[5,24,12,33,7,14][id], ben:false, skin:['#a66140','#f1b07f','#c07956','#714336','#d69362','#f4bd83'][id],
    hair:id===1?'#7b472c':'#251e26', speed:7, jump:7, skill:7,
    p:vec(x,y), v:vec(), face:{x:0,y:1}, feet, launch:structuredClone(feet),
    grounded:true, compress:0,pump:0,stolen:false,launchTick:-120,landTick:0,
    pose:'idle',poseAge:0,poseTicks:0 }
}
export function ballAt(x:number,y:number,z:number,holder:number|null=null): Ball {
  return {p:vec(x,y,z),v:vec(),holder,ignore:null,ignoreUntil:0,crossing:false,spin:0}
}
export function openingFixture(): Snapshot {
  const players=[playerAt(0,0,-5.6),playerAt(1,-8,1),playerAt(2,8,1),playerAt(3,8,-2),playerAt(4,-10,-3),playerAt(5,10,-3)]
  players[0].pose='hold'
  return { tick:0, players, teams:[{...teams[0]},{...teams[1]}], ball:ballAt(0,-4.75,3.78,0),
    controlled:[0,null],target:1,phase:'opening',status:'half',possession:0,score:[0,0],
    clock:HZ*PRESET.quarter,period:1,lines:players.map(()=>null),events:[],contacts:[] }
}
