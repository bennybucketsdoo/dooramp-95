import { COURT, HZ, PRESET, ROSTER, overall } from './preset.ts'
import type { Bio } from './preset.ts'
import { rookieProfile } from './rookies.ts'
import { teamOf, vec } from './shared.ts'
import type { Ball, Feet, Foot, MatchConfig, Player, Snapshot, Team } from './shared.ts'

// Saved lineups, tactics and custom names refer to these stable indices.
export const teams: Team[] = [
  { year:2026, name:'Murray Mice', short:'MUR', logo:'mice', color:'#ffbe32', trim:'#813836', ink:'#172141', style:'pace' },
  { year:2026, name:'Trampoline Titans', short:'TTN', logo:'titans', color:'#316bee', trim:'#8ceafa', ink:'#fff6dd', style:'power' },
  { year:2026, name:'River Kings', short:'RIV', logo:'kings', color:'#1a998f', trim:'#abe5af', ink:'#fff4d7', style:'passing' },
  { year:2026, name:"BDT's", short:'BDT', logo:'bdt', color:'#dd3854', trim:'#481f44', ink:'#fff1d7', style:'pressure' },
  { year:2026, name:'Freaky Fredholers', short:'FFH', logo:'fredholers', color:'#8747d7', trim:'#ccff6a', ink:'#fff6df', style:'aerial' },
  { year:2025, name:'Murray Mice', short:'M25', logo:'mice25', color:'#73334e', trim:'#ffca48', ink:'#fff1c8', style:'pace' },
  { year:2025, name:'Reno Reapers', short:'RNO', logo:'reapers', color:'#acdf40', trim:'#283256', ink:'#101a32', style:'pressure' },
  { year:2025, name:'Jolly Jackracker', short:'JJR', logo:'jackracker', captainNumber:12, color:'#3ed4e4', trim:'#373989', ink:'#111d47', style:'aerial' },
  { year:2025, name:'Bowling Bobblers', short:'BOW', logo:'bobblers', color:'#fa753b', trim:'#552659', ink:'#22132e', style:'passing' },
  { name:'Vatos', short:'VAT', logo:'vatos', color:'#fe6245', trim:'#4f1732', ink:'#180f26', style:'pace' },
  { name:'Centerville Sharks', short:'CSH', logo:'sharks', color:'#075d88', trim:'#58ecf5', ink:'#fff9df', style:'pressure' },
  { name:'Midwood Berry Pickers', short:'MBP', logo:'berries', color:'#a42b70', trim:'#f5a3d8', ink:'#fff6dd', style:'passing' },
  { name:'Green Hollow Grasshoppers', short:'GHG', logo:'hoppers', color:'#91db39', trim:'#124835', ink:'#0d2133', style:'aerial' },
  { name:'KruckBuckles', short:'KRU', logo:'kruck', color:'#523ca4', trim:'#ffb32e', ink:'#fff6df', style:'power' },
  { name:'Scooter Cutters', short:'SCO', logo:'scooters', color:'#ffcf36', trim:'#0c3245', ink:'#111c30', style:'pace' },
  { name:'Midville Stallions', short:'MID', logo:'stallions', color:'#303f96', trim:'#ffac38', ink:'#fff6df', style:'pace' },
  { name:'Sleepy Hills Bobcats', short:'SHB', logo:'bobcats', color:'#14594f', trim:'#f68d40', ink:'#fff4d6', style:'pressure' },
]
export const defaultConfig: MatchConfig = {
  mode:'league', quarter:PRESET.quarter, overtime:PRESET.overtime, ben:null,
  difficulty:'pro', assisted:true, buffer:PRESET.inputBuffer,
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
  const [name,number,speed,jump,shooting,popUps,defense,control,stamina,signature,skin,hair]=
    bio??members[id<4?id%2:Math.floor(id/2)%members.length]
  return { id, team, active:id<4, name,number,ben:false,skin,hair,signature,energy:100,ovr:bio?overall(bio):70,
    ...(bio?.[12]!==undefined?{rookie:rookieProfile(bio)}:{}),
    speed:bio?speed:7, jump:bio?jump:7, shooting:bio?shooting:7, popUps:bio?popUps:7,
    defense:bio?defense:7,control:bio?control:7,stamina:bio?stamina:2,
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
