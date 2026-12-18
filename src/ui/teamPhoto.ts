import { playerAt, teams } from '../fixture.ts'
import { bios } from '../game/roster.ts'
import { HZ } from '../preset.ts'
import { footer } from './brand.ts'
import { portraitStage } from './opening.ts'
import { P, bevel, box, chevron, panel, print, stripe } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const mice=teams.find(team=>team.logo==='mice')!
const players=bios(mice).map((bio,i)=>playerAt(i,0,0,0,bio))
const angles=['FRONT','FRONT RIGHT','RIGHT','BACK RIGHT','BACK','BACK LEFT','LEFT','FRONT LEFT']
let stage:ReturnType<typeof portraitStage>|undefined

/** Draw the same animated sprites used in the broadcast, with an independent
 * viewing angle. No picks, teams, or match settings change in this screen. */
export function teamPhoto(v:View){
  const {ctx:c}=v,angle=v.layer.portraitAngle??0
  const tick=Math.floor(v.now*HZ/1000)
  stage??=portraitStage(true)
  const sky=c.createLinearGradient(0,133,0,330)
  sky.addColorStop(0,'#102349')
  sky.addColorStop(1,'#427acd')
  for(const [i,p] of players.entries()){
    const x=16+122*i
    panel(c,x,130,120,258,P.navy)
    c.save()
    c.beginPath();c.rect(x+3,133,113,196);c.clip()
    c.fillStyle=sky;c.fillRect(x+3,133,113,196)
    c.globalAlpha=.11
    for(let dx=-80;dx<112;dx+=64){
      stripe(c,x+dx,133,29,196,P.ice)
      stripe(c,x+dx+32,133,2,196,P.ice)
    }
    c.globalAlpha=1
    const image=stage(p,mice,tick,1,false,angle*Math.PI/4)
    c.drawImage(image,53,30,22,40,x+5,133,110,200)
    c.restore()
    box(c,x+3,329,113,3,mice.color)
    const [first,last]=p.name.split(' ')
    stripe(c,x+4,336,32,19,mice.trim)
    print(c,p.number,x+23,340,1.65,P.yellow,'center',25,true,true)
    print(c,first,x+48,340,1.62,P.ice,'left',61,true,true)
    print(c,last,x+59,362,1.85,P.white,'center',104,true,true)
  }

  panel(c,15,393,610,44,P.night)
  print(c,'VIEW',32,410,1.54,P.ice)
  print(c,angles[angle],214,407,2.05,P.yellow,'center',155,true,true)
  for(const side of [-1,1]){
    const x=214+side*111
    bevel(c,x-22,399,44,32)
    chevron(c,x-2*side,414,side,P.yellow,6)
    area(v,-2,x-27,394,54,42,side<0?'left':'right')
  }
  bevel(c,392,399,225,32)
  print(c,'DOME CAM',498,407,2,P.white,'center',175,true,true)
  chevron(c,594,414,1,P.yellow,6)
  area(v,-2,392,395,227,40)
  footer(v,'↑ ↓ NOTES     ← → ROTATE     ENTER DOME CAM')
}
