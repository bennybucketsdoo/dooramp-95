import { COURT, HZ, PRESET, ROSTER } from './preset.ts'
import type { Bio } from './preset.ts'
import { teamOf, vec } from './shared.ts'
import type { Ball, Feet, Foot, MatchConfig, Player, Snapshot, Team } from './shared.ts'

export const teams: Team[] = [
  { name:'Murray Mice', short:'MUR', logo:'mice', color:'#ffbe32', trim:'#813836', ink:'#172141', style:'pace' },
  { name:'Trampoline Titans', short:'TTN', logo:'titans', color:'#316bee', trim:'#8ceafa', ink:'#fff6dd', style:'power' },
  { name:'River Kings', short:'RIV', logo:'kings', color:'#1a998f', trim:'#abe5af', ink:'#fff4d7', style:'passing' },
  { name:"BDT's", short:'BDT', logo:'bdt', color:'#dd3854', trim:'#481f44', ink:'#fff1d7', style:'pressure' },
  { name:'Freaky Fredholers', short:'FFH', logo:'fredholers', color:'#8747d7', trim:'#ccff6a', ink:'#fff6df', style:'aerial' },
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
export function playerAt(id:number,x:number,y:number,team=teamOf(id),bio?:Bio): Player {
  const feet=stillFeet(x,y)
  // Isolated physics fixtures use average abilities. Matches always supply an actual bio.
  const members=ROSTER[teams[team].logo]
  const [name,number,speed,jump,shooting,passing,defense,control,stamina,signature,skin,hair]=
    bio??members[id<4?id%2:Math.floor(id/2)%members.length]
  return { id, team, active:id<4, name,number,ben:false,skin,hair,signature,energy:100,
    speed:bio?speed:7, jump:bio?jump:7, shooting:bio?shooting:7, passing:bio?passing:7,
    defense:bio?defense:7,control:bio?control:7,stamina:bio?stamina:7,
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
