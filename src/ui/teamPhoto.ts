import { playerAt, teams } from '../fixture.ts'
import { personality } from '../art/personality.ts'
import { bios } from '../game/roster.ts'
import { HZ } from '../preset.ts'
import { footer } from './brand.ts'
import { portraitStage } from './opening.ts'
import { P, bevel, box, chevron, panel, print, stripe } from './pixel.ts'
import { photoClubs } from './updates.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

export const photoTeams=photoClubs.map(logo=>teams.find(t=>t.logo===logo)!)
const angles=['FRONT','FRONT RIGHT','RIGHT','BACK RIGHT','BACK','BACK LEFT','LEFT','FRONT LEFT']
let standing:ReturnType<typeof portraitStage>|undefined
let portraits:ReturnType<typeof portraitStage>|undefined
let lastTeam=-1
let players:ReturnType<typeof playerAt>[]=[]

/** Keep all teammates on the same floor, including the eight Cutters.
 * The close-up tracks each head independently while the team turns. */
export function teamPhoto(v:View,index:number){
  const {ctx:c,layer:{portraitAngle:angle=0,closeUp=false}}=v
  const team=photoTeams[index],tick=Math.floor(v.now*HZ/1000)
  if(lastTeam!==index){
    players=bios(team).map((bio,i)=>playerAt(i,0,0,0,bio))
    lastTeam=index
  }
  const stage=closeUp?(portraits??=portraitStage(true)):(standing??=portraitStage())
  const width=600/players.length
  const crowded=players.length>5
  const floor=crowded?337:348
  const scale=Math.min(2,width/59)
  // Leave room for the bill of a cap when the player turns to profile.
  const zoom=Math.min(5,width/24)
  panel(c,15,117,610,288,P.navy)
  c.save()
  c.beginPath();c.rect(18,120,603,244);c.clip()
  const sky=c.createLinearGradient(0,120,0,362)
  sky.addColorStop(0,'#11284e')
  sky.addColorStop(1,'#447abe')
  c.fillStyle=sky;c.fillRect(18,120,603,244)
  c.globalAlpha=.18
  box(c,18,120,603,244,team.color)
  c.globalAlpha=.09
  for(let x=-90;x<621;x+=86){
    stripe(c,x,120,38,244,P.ice)
    stripe(c,x+42,120,3,244,P.ice)
  }
  c.globalAlpha=1
  if(!closeUp){
    box(c,18,floor-32,603,396-floor,P.navy)
    box(c,18,floor-32,603,2,P.edge)
    for(let i=0;i<players.length;i++){
      c.fillStyle=P.night
      c.beginPath();c.ellipse(20+(i+.5)*width,floor,23.5*scale,5.5*scale,0,0,2*Math.PI);c.fill()
    }
  }
  for(const [i,p] of players.entries()){
    const x=20+width*i,middle=x+width/2
    // The widest idle stance reaches into the next slot in profile.
    // Borrow the folded-arms lineup pose for those players in tight rows.
    const fold=players.length>=5&&personality(p)==='competitor'
    const image=stage(p,team,tick,1,fold,angle*Math.PI/4)
    if(closeUp){
      const half=width/(2*zoom)
      c.drawImage(image,64-half,50-(crowded?115:125)/zoom,half*2,245/zoom,x,120,width,245)
      if(i>0)box(c,x-1,120,2,244,P.night)
    }else{
      // Leave room for outstretched arms at the two ends of the lineup.
      const center=players.length===4?320+(i-1.5)*142:middle
      c.drawImage(image,18,28,92,122,center-46*scale,floor-114*scale,92*scale,122*scale)
    }
  }
  c.restore()
  for(const [i,p] of players.entries()){
    const x=20+width*i
    const [first,last]=p.name.split(' ')
    box(c,x,363,width-2,3,team.color)
    if(crowded){
      // Keep the full column available for long names like Creighton.
      const center=x+width/2-1
      stripe(c,center-22,130,36,24,P.night)
      stripe(c,center-20,132,32,20,team.color)
      print(c,p.number,center-1,135,2,team.ink,'center',27,true,true)
      print(c,first,center,370,1.55,P.ice,'center',width-9)
      print(c,last,center,386,1.75,P.white,'center',width-9)
    }else{
      stripe(c,x+1,368,29,15,team.color)
      print(c,p.number,x+18,370,1.55,team.ink,'center',23,true,true)
      print(c,first,x+40,370,1.55,P.ice,'left',width-44,true,true)
      print(c,last,x+5,386,1.85,P.white,'left',width-12,true,true)
    }
    if(i>0)box(c,x-2,366,1,34,P.steel)
  }
  area(v,-2,15,117,610,288)

  panel(c,15,407,610,36,P.night)
  print(c,'VIEW',32,420,1.54,P.ice)
  print(c,angles[angle],214,417,2.05,P.yellow,'center',155,true,true)
  for(const side of [-1,1]){
    const x=214+side*111
    bevel(c,x-22,411,44,28)
    chevron(c,x-2*side,424,side,P.yellow,6)
    area(v,-2,x-27,407,54,36,side<0?'left':'right')
  }
  bevel(c,392,411,225,28)
  print(c,closeUp?'FULL BODY':'CLOSE-UP',504,417,2,P.white,'center',175,true,true)
  area(v,-2,392,407,227,36)
  footer(v,'↑ ↓ TEAMS / NOTES    ← → ROTATE    ENTER ZOOM')
}
