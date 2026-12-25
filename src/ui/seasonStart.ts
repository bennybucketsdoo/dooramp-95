import { courts, teamCourt } from '../courts.ts'
import { playerAt, teams } from '../fixture.ts'
import { captainBio, draftRounds, franchiseClubs, openingOrder, originalPick } from '../franchise.ts'
import { teamLabel } from '../game/roster.ts'
import { specialties, specialty } from '../game/specialties.ts'
import { HZ } from '../preset.ts'
import { conferenceIndex, franchiseGames, nextGame, qualifiersPerConference, stageNames, standings } from '../season.ts'
import type { Season } from '../season.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import { portraitStage } from './opening.ts'
import { P, bevel, box, chevron, clockText, panel, print, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const cpu={rookie:'Easy',pro:'Normal',allstar:'Hard'}

// Numbered save disks also identify the slots when no team has been picked.
function disk(c:Ctx,x:number,y:number,slot:number,active:boolean){
  const shell=active?P.yellow:P.edge
  box(c,x,y,52,54,P.black)
  box(c,x+2,y+2,48,49,shell)
  box(c,x+4,y+4,44,47,active?P.orange:P.steel)
  box(c,x+10,y+2,31,17,P.silver)
  box(c,x+31,y+4,7,13,P.night)
  box(c,x+8,y+24,36,27,P.night)
  box(c,x+10,y+26,32,4,active?P.red:P.bright)
  print(c,'0'+(slot+1),26+x,34+y,1.95,active?P.yellow:P.white,'center',26,true)
}

function stageLabel(s:Season){
  const f=s.franchise
  if(f?.phase==='draft')return 'Draft  •  Round '+(1+Math.floor(f.picks.length/f.order.length))+' of '+draftRounds(f.year)
  if(f?.phase==='cuts')return 'Roster cuts'
  if(s.champion!=null)return s.team===s.champion?'NDL champions':'Season complete'
  const game=nextGame(s)
  if(!game)return 'Regular season'
  const home=game.home===s.team
  const label=stageNames(s)[game.stage]
  return label+' '+game.round+(home?'  vs  ':'  @  ')+teams[home?game.away:game.home].short
}

export function drawSeasonSlots(v:View,slots:(Season|null)[],saved:boolean){
  const {ctx:c,layer:l,input:{device}}=v
  mast(c,'Franchise Mode')
  panel(c,16,79,608,50,P.night)
  const ids=franchiseClubs(),spacing=592/ids.length
  ids.forEach((id,i)=>{
    const team=teams[id],x=Math.round(24+(i+.5)*spacing)
    badge(c,team,x,101,Math.min(.8,(spacing-2)/48))
    box(c,x-15,120,30,3,team.color)
  })
  print(c,'Save slots',20,136,1.8,P.white,'left',136,true,true)
  print(c,saved?'Picks, trades and games auto-save':'Storage unavailable • Session only',617,137,1.6,
    saved?P.mint:P.yellow,'right',433)
  slots.forEach((s,i)=>{
    const y=157+i*79,active=l.row===i
    panel(c,16,y,608,75,active?P.steel:P.navy,active?P.yellow:P.edge)
    box(c,20,y+4,70,66,P.night)
    disk(c,29,y+10,i,active)
    area(v,i,16,y,608,75)
    if(s){
      const team=teams[s.team],f=s.franchise
      const record=!f||f.phase==='season'?standings(s).find(t=>t.team===s.team):undefined
      const status=[f?'Year '+f.year:'Season']
      if(f?.conferences)status.push('Conf '+(conferenceIndex(s,s.team)===0?'A':'B'))
      if(record)status.push(record.wins+'-'+record.losses)
      status.push(cpu[s.difficulty])
      badge(c,team,125,y+37,1.19)
      print(c,teamLabel(team),161,y+10,2.05,P.white,'left',235,true,true)
      print(c,status.join(' • '),161,y+32,1.5,P.ice,'left',238)
      print(c,stageLabel(s),161,y+51,1.55,s.team===s.champion?P.yellow:P.mint,'left',238)
      bevel(c,411,y+12,118,51,active)
      print(c,s.champion!=null&&!s.franchise?'View':'Resume',469,y+30,1.95,active?P.night:P.white,'center',92,true,true)
      bevel(c,535,y+12,76,51)
      print(c,'New',573,y+31,1.66,P.ice,'center',64,true)
      area(v,i,532,y+5,86,65,'extra')
    }else{
      print(c,'Empty slot',110,y+29,2.15,active?P.white:P.ice,'left',234,true,true)
      bevel(c,411,y+12,200,51,active)
      if(active)chevron(c,424,y+37,1,P.night,5)
      print(c,'New Franchise',511,y+30,2,active?P.night:P.white,'center',162,true,true)
    }
  })
  const extras=l.row===slots.length
  bevel(c,16,395,608,44,extras)
  print(c,'Extras',38,409,2.15,extras?P.night:P.white,'left',142,true,true)
  print(c,'Browse extra players',579,411,1.58,extras?P.navy:P.ice,'right')
  chevron(c,598,416,1,extras?P.navy:P.yellow,6)
  area(v,slots.length,16,395,608,44)
  const replace=slots[l.row]?(device==='pad'?'     X  REPLACE':'     E  REPLACE'):''
  footer(v,device==='touch'?'Tap a slot or Extras':'↑ ↓  MOVE    ENTER  SELECT'+replace)
}

let captain:ReturnType<typeof playerAt>
let captainTeam=-1
const picks:number[]=[]
let stage:ReturnType<typeof portraitStage>|undefined

function teamCard(v:View,index:number){
  const {ctx:c}=v,team=teams[index]
  if(captainTeam!==index){
    captain=playerAt(0,0,0,0,captainBio(index))
    captainTeam=index
    // Follow the same order as the draft, including back-to-back picks.
    const order=openingOrder()
    picks.length=0
    for(let i=0;i<order.length*draftRounds(1);i++)
      if(originalPick(order,i)===index)picks.push(i+1)
  }
  panel(c,16,84,311,353,P.night)
  box(c,20,88,302,53,team.color)
  // Keep single-color patches legible on a banner in their own team color.
  box(c,20,88,57,53,P.night)
  box(c,77,88,3,53,team.trim)
  badge(c,team,49,114,1.12)
  print(c,teamLabel(team),88,96,2.05,team.ink,'left',224,true,true)
  print(c,courts[teamCourt(team)].name,88,119,1.5,team.ink,'left',224)

  // Only the captain is signed before the first draft.
  stage??=portraitStage()
  const tick=Math.floor(v.now*HZ/1000)
  c.save()
  c.beginPath();c.rect(20,141,126,140);c.clip()
  const sky=c.createLinearGradient(0,141,0,281)
  sky.addColorStop(0,P.night);sky.addColorStop(1,team.color)
  c.fillStyle=sky;c.fillRect(20,141,126,140)
  c.globalAlpha=.13
  for(let x=-35;x<146;x+=35)stripe(c,x,141,14,140,P.white)
  c.globalAlpha=1
  c.imageSmoothingEnabled=false
  c.drawImage(stage(captain,team,tick,1,false,.16),36,31,56,62,20,141,126,140)
  c.restore()
  box(c,144,141,3,140,team.trim)
  stripe(c,156,151,89,20,P.yellow)
  print(c,'Captain',204,155,1.7,P.night,'center',80,true,true)
  print(c,'#'+captain.number,309,154,2,P.ice,'right',55,true)
  const [first,...last]=captain.name.split(' ')
  print(c,first,157,182,2.06,P.ice,'left',153,true)
  print(c,last.join(' '),157,203,2.36,P.white,'left',154,true,true)
  box(c,157,228,153,1,P.steel)
  print(c,captain.ovr,157,239,4.15,P.mint,'left',54,true,true)
  print(c,'OVR',223,238,1.55,P.mint)
  print(c,specialties[specialty(captain)][0],223,256,1.65,P.white,'left',91,true)

  box(c,20,281,302,23,P.steel)
  box(c,20,305,302,44,P.navy)
  const skills=[captain.speed,captain.jump,captain.shooting,captain.popUps,captain.defense,captain.control,captain.stamina]
  for(const [i,label] of ['SPD','JMP','SHT','POP','DEF','CTL','STA'].entries()){
    const x=42+i*43,n=skills[i],total=i===6?3:10,step=i===6?10:3
    print(c,label,x,287,1.55,P.ice,'center')
    print(c,n,x,311,2.2,P.white,'center',38,true)
    for(let j=0;j<total;j++)box(c,x-15+j*step,334,step-1,6,j<n?P.mint:P.steel)
  }
  print(c,'Year 1 draft',29,361,1.65,P.yellow,'left',136,true,true)
  print(c,picks.length+' open spots',310,361,1.5,P.ice,'right',136)
  for(const [i,pick] of picks.entries()){
    const x=20+101*i
    box(c,x,383,99,49,P.navy)
    box(c,x,383,99,2,team.color)
    print(c,'Round '+(i+1),x+49,392,1.45,P.ice,'center')
    print(c,'Pick #'+pick,x+49,409,1.75,P.white,'center',90,true)
  }
}

export function drawSeasonSetup(v:View,team:number,quarter:number,difficulty:Season['difficulty']){
  const {ctx:c,layer:l}=v
  mast(c,'New Franchise')
  teamCard(v,team)
  const ids=franchiseClubs(),count=ids.length
  const settings=[['Your team   '+(ids.indexOf(team)+1)+' / '+count,teamLabel(teams[team])],
    ['Quarter length',clockText(quarter*HZ)],['CPU difficulty',cpu[difficulty]]]
  settings.forEach(([title,value],i)=>{
    const active=l.row===i,y=84+70*i
    bevel(c,337,y,287,64,active)
    print(c,title,479,y+11,1.53,active?P.navy:P.ice,'center')
    print(c,value,479,y+33,2.1,active?P.night:P.white,'center',218,true,true)
    for(const dir of [-1,1]){
      chevron(c,480+dir*120,y+32,dir,active?P.night:P.yellow,7)
      area(v,i,dir<0?337:480,y,dir<0?143:144,64,dir<0?'left':'right')
    }
  })
  panel(c,337,295,287,80,P.night)
  print(c,count+' teams   •   '+franchiseGames+' games',480,306,1.8,P.white,'center')
  print(c,'2 random conferences of '+count/2,480,329,1.56,P.ice,'center')
  print(c,'Top '+qualifiersPerConference+' in each make playoffs',480,351,1.6,P.mint,'center')
  const active=l.row===3
  bevel(c,337,383,287,54,active)
  if(active)chevron(c,357,409,1,P.night,6)
  print(c,'Start Draft',478,401,2.3,active?P.night:P.white,'center',222,true,true)
  area(v,3,337,383,287,54)
  footer(v,v.input.device==='touch'?'Tap arrows to change settings':'↑ ↓  MOVE    ← →  CHANGE    ENTER  SELECT')
}
