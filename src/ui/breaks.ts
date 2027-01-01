import { appearance, tallHead } from '../art/appearance.ts'
import { shadowVictory, victoryPoses } from '../art/afterPlay.ts'
import { clamp } from '../art/pixels.ts'
import { winterHalftime } from '../art/winterShow.ts'
import { HZ, TIMING } from '../preset.ts'
import { renderScene } from '../art/scene.ts'
import { courts } from '../courts.ts'
import { periodScores, teamLeader } from '../game/broadcastStats.ts'
import { frame, teamHuman } from '../game/model.ts'
import type { Game } from '../game/model.ts'
import { teamLabel } from '../game/roster.ts'
import type { Player, TeamId } from '../shared.ts'
import { badge } from './badges.ts'
import { scoreboard } from './hud.ts'
import { network, portraitStage, skipPrompt } from './opening.ts'
import { P, box, panel, print, shadow, stripe, width } from './pixel.ts'
import type { View } from './view.ts'

export const breakLength=360
export const showLength=3*TIMING.periodSeconds*HZ
export function winterStage(v:View){
  const {game:g,layer}=v
  if(g.setup.court!=='winterdome'||g.ref.period!==2||v.remoteSeat!=null||g.ref.penalty||g.ref.freeThrow||
    g.ref.phase!=='period'||g.practice!=null)return false
  return layer.page==='game' || layer.page==='interval' && (layer.elapsed??0)<showLength
}

export function winterTime(v:View){
  const {game:g,layer}=v
  // The game clock stays frozen. A CPU exhibition cuts to the finale,
  // keeping the usual timed break and replay duration unchanged.
  return layer.page==='interval'?layer.elapsed??0:showLength-TIMING.periodSeconds*HZ+g.stopped
}
export function showWinterStage(v:View){
  const {game:g,ctx:c}=v,elapsed=winterTime(v)
  winterHalftime(c,Math.floor(elapsed))
  network(c,16,12,true)
  stripe(c,193,14,253,26,P.black)
  stripe(c,193,12,253,26,P.night)
  print(c,'WINTERDOME HALFTIME',319,18,1.93,P.yellow,'center',238,true,true)
  skipPrompt(v)
  panel(c,76,408,488,56,P.night)
  for(const side of [0,1] as const){
    const team=g.teams[side],x=82+side*280
    box(c,x,413,196,45,team.color)
    stripe(c,x+48,413,4,45,team.trim,.12)
    badge(c,team,x+25,435,.95)
    print(c,team.short,x+98,425,2.9,team.ink,'center',78,true,true)
    box(c,x+139,413,57,45,P.night)
    shadow(c,g.ref.score[side],x+168,421,3.8,P.white,'center',50,true)
  }
  print(c,'HALF',320,429,1.98,P.ice,'center',68,true)
  box(c,82,460,Math.round(476*clamp(elapsed/showLength)),2,P.yellow)
}
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))

// A human team gets a decision before the next inbound or OT attempt.
// Exhibitions keep their normal timed intermission in the simulation.
export function quarterBreak(g:Game){
  const r=g.ref
  return (teamHuman(g,0)||teamHuman(g,1)) && g.practice==null && r.config.mode==='league' &&
    r.phase==='period' && !r.penalty && !r.freeThrow
}
function breakTitle(period:number){
  return period===1?'END OF 1ST':period===2?'HALFTIME':period===3?'END OF 3RD':
    period===4?'OVERTIME':'OVERTIME '+(period-3)
}

// The four regulation columns never shift between quarters. After a tie,
// squeeze in a fifth column showing the combined overtime points.
function scores(v:View,tick:number){
  const {ctx:c,game:g}=v,r=g.ref,period=r.period
  const title=breakTitle(period)
  const points=periodScores(g)
  const cols=period<=4?[358,404,450,496]:[349,387,425,463,501]
  const current=Math.min(4,period-1)
  const cell=period<=4?44:36
  box(c,24,198,592,159,P.black)
  box(c,25,199,590,155,P.ice)
  box(c,26,201,588,152,P.navy)
  box(c,26,201,588,16,P.steel)
  box(c,26,201,273,37,P.red)
  stripe(c,275,201,32,37,P.red)
  stripe(c,312,201,5,37,P.yellow)
  for(let i=0;i<3;i++)stripe(c,244+12*i,201,8,37,'#ae233d')
  shadow(c,title,42,209,2.95,P.white,'left',199,true,true)
  if(tick<70){
    c.save()
    c.beginPath();c.rect(26,201,217,37);c.clip()
    const gleam=tick*4-28
    c.globalAlpha=.22
    stripe(c,gleam,201,18,37,P.white)
    stripe(c,gleam+23,201,5,37,P.white)
    c.restore()
  }
  for(const [i,x] of cols.entries()){
    if(i===current)box(c,x-cell/2,201,cell,37,P.blue)
    print(c,i===4?'OT':'Q'+(i+1),x,213,1.9,i===current?P.yellow:P.ice,'center',cell-3,true)
  }
  print(c,'TOTAL',566,212,2.05,P.white,'center',76,true,true)
  for(const t of [0,1] as const){
    const y=239+t*57,team=g.teams[t]
    box(c,26,y,588,56,P.night)
    box(c,26,y,298,56,team.color)
    stripe(c,310,y,13,56,team.color,.20)
    stripe(c,26,y,51,56,team.trim,.20)
    badge(c,team,61,y+28,1.33)
    print(c,teamLabel(team),102,y+10,2.45,team.ink,'left',209,true,true)
    print(c,t===Number(!!g.setup.road)?'HOME':'AWAY',103,y+35,1.5,team.ink,'left',72,true)
    for(const [i,x] of cols.entries()){
      if(i===current)box(c,x-cell/2,y,cell,56,P.steel)
      if(i<=current)print(c,points[t][i],x,y+18,2.8,i===current?P.yellow:P.white,'center',cell-4,true)
    }
    box(c,526,y+5,2,45,P.steel)
    const leads=r.score[t]>r.score[1-t]
    shadow(c,r.score[t],568,y+12,4.7,leads?P.yellow:P.white,'center',72,true)
  }
}

let portrait:ReturnType<typeof portraitStage>|undefined
function leader(v:View,t:TeamId,tick:number){
  const {ctx:c,game:g}=v,x=26+295*t,team=g.teams[t]
  const {player,line,extra,contributed}=teamLeader(g,t)
  const role=contributed?line.points?'TOP SCORER':'STANDOUT':'ON COURT'
  box(c,x,357,293,81,P.night)
  box(c,x,357,76,81,P.steel)
  stripe(c,x,357,54,81,team.color,.25)
  stripe(c,x+58,357,4,81,team.trim,.25)
  portrait??=portraitStage(true)
  const image=portrait(player,team,tick,t?-1:1,false)
  c.drawImage(image,46,tallHead(appearance(player,team))?30:35,36,40,x+2,357,72,80)
  print(c,team.short+'  /  '+role,x+88,366,1.5,P.ice,'left',190,true)
  print(c,'#'+player.number+' '+player.name,x+87,386,2.05,P.white,'left',194,true,true)
  print(c,line.points+' PTS    '+extra,x+88,412,1.77,P.yellow,'left',188,true)
}

export function breakShow(v:View,elapsed:number){
  const {ctx:c,game:g}=v,tick=Math.floor(elapsed)
  const choosing=v.layer.page==='interval'
  // Move the camera independently of the clock or whistle. Keep the
  // frozen players and court animation on their original match timeline.
  const s=frame(g)
  renderScene(c,s,{training:false,debug:false,replay:true,showMarkers:false})
  if(!v.prefs.broadcast){
    scoreboard(c,s,'BREAK')
    panel(c,24,354,592,45,P.night)
    shadow(c,breakTitle(g.ref.period),320,366,2.7,P.yellow,'center',565,true,true)
    return
  }
  c.imageSmoothingEnabled=false
  const drift=ease(tick/breakLength)
  c.drawImage(c.canvas,Math.round(21+95*drift),18,500,375,0,0,640,480)
  network(c,16,15,true)
  const venue=courts[g.setup.court??'mice']
  const w=width(venue.name,1.8)+28
  stripe(c,190,17,w,27,P.black)
  stripe(c,190,15,w,26,P.night)
  print(c,venue.name,208,22,1.8,P.white,'left',w-24,true,true)
  if(!choosing)skipPrompt(v)
  c.save()
  c.translate(0,choosing?-43:Math.round(16*(1-ease(tick/31))))
  scores(v,tick)
  box(c,24,355,592,86,P.black)
  leader(v,0,tick)
  leader(v,1,tick)
  if(!choosing){
    box(c,26,437,588,2,P.steel)
    box(c,26,437,Math.round(588*clamp(elapsed/breakLength)),2,P.yellow)
  }
  c.restore()
}

/** A gold marker ties the name on the award ribbon to the correct jersey,
 * including when that athlete was on the bench at the final whistle. */
export function playerOfGame(v:View,roster:Player[]){
  const c=v.ctx
  const {player,line,extra}=teamLeader(v.game,roster[0].team)
  const team=v.game.teams[player.team]
  if(!shadowVictory(team)){
    const x=26+victoryPoses(roster,team)[roster.indexOf(player)].x
    const tick=v.layer.elapsed??0
    const span=Math.round(9+11*ease(tick/35))
    box(c,x-span,240,span*2+1,3,P.yellow)
    for(let i=0;i<6;i++)box(c,x-i,234+i,1+2*i,1,P.yellow)
  }
  box(c,26,245,588,30,P.steel)
  box(c,26,245,167,30,P.yellow)
  stripe(c,179,245,20,30,P.yellow)
  print(c,'PLAYER OF THE GAME',35,254,1.55,P.night,'left',161,true,true)
  print(c,'#'+player.number+' '+player.name,218,253,1.95,P.white,'left',215,true)
  print(c,line.points+' PTS   '+extra,601,254,1.74,P.yellow,'right',154,true)
}
