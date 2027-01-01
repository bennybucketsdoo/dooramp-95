import type { SceneOptions, Snapshot } from '../shared.ts'
import { drawPhysicsDebug } from '../physics/index.ts'
import { crowdState, venueCheer } from '../game/atmosphere.ts'
import type { CrowdState } from '../game/atmosphere.ts'
import { COURT } from '../preset.ts'
import { gatherBall } from './reception.ts'
import { drawPlayer, playerDepth } from './players.ts'
import { paintBackyard, animateBackyard } from './backyards.ts'
import { paintSewer, animateSewer } from './sewer.ts'
import { paintRiver, animateRiver } from './river.ts'
import { paintPatio, patioFence } from './patio.ts'
import { paintMill, animateMill } from './mill.ts'
import { paintChristmas, animateChristmas } from './christmas.ts'
import { paintTitans, animateTitans } from './titans.ts'
import { paintGraveyard, animateGraveyard } from './graveyard.ts'
import { paintAlley, animateAlley } from './alley.ts'
import { paintSharks, animateSharks } from './sharks.ts'
import { paintFarm, animateFarm } from './farm.ts'
import { paintJunkyard, animateJunkyard } from './junkyard.ts'
import { paintSchool, animateSchool, schoolFence } from './school.ts'
import { paintHills, animateHills } from './hills.ts'
import { paintWinterdome, animateWinterdome } from './winterdome.ts'
import { winterCheer, winterScore } from './winterShow.ts'
import type { Court } from '../courts.ts'
import { compressMat, drawDomeFront, drawTowels, paintEquipment } from './equipment.ts'
import { drawBall, drawImpacts, drawSurfaceCues, locate, chevron } from './play.ts'
import { winterField } from './winterCamera.ts'
import { projectWorld, depth, goalDrop, courtProject } from './projection.ts'
import { Pixels } from './pixels.ts'
import { drawCrowd } from './crowd.ts'
import { drawBench } from './bench.ts'
import { afterPlay, reactionFace } from './afterPlay.ts'
import { reactionFor } from './personality.ts'

export {projectWorld}

type Scenery={
  paint:(g:Pixels)=>void
  animate?:(g:Pixels,tick:number,cheer:number,state?:CrowdState)=>void
}
const backyard=(id:'mice'|'cutters'|'bdt'):Scenery=>({
  paint:g=>paintBackyard(g,id),
  animate:(g,tick)=>animateBackyard(g,id,tick),
})
const scenery:Record<Court,Scenery>={
  mice:backyard('mice'),bdt:backyard('bdt'),cutters:backyard('cutters'),
  vatos:{paint:paintPatio},
  sewer:{paint:paintSewer,animate:animateSewer},
  river:{paint:paintRiver,animate:animateRiver},
  mill:{paint:paintMill,animate:animateMill},
  christmas:{paint:paintChristmas,animate:animateChristmas},
  titans:{paint:paintTitans,animate:animateTitans},
  graveyard:{paint:paintGraveyard,animate:animateGraveyard},
  alley:{paint:paintAlley,animate:animateAlley},
  sharks:{paint:paintSharks,animate:animateSharks},
  farm:{paint:paintFarm,animate:animateFarm},
  junkyard:{paint:paintJunkyard,animate:animateJunkyard},
  school:{paint:paintSchool,animate:animateSchool},
  hills:{paint:paintHills,animate:animateHills},
  winterdome:{paint:paintWinterdome,animate(g,tick,cheer,state){
    animateWinterdome(g,tick,cheer,state)
    winterCheer(g,tick,cheer)
  }},
}

// Only construct a background when it is visited. Animated details are
// always drawn on a copy so previewing or scrubbing cannot dirty the plate.
const plates=new Map<Court,Pixels>()
function plate(court:Court) {
  const cached=plates.get(court)
  if(cached)return cached
  const g=new Pixels()
  scenery[court].paint(g)
  if(court!=='winterdome')paintEquipment(g,court)
  plates.set(court,g)
  return g
}

function venue(g:Pixels,court:Court,tick:number,cheer:number,state?:CrowdState) {
  const base=plate(court)
  g.a.set(base.a)
  scenery[court].animate?.(g,tick,cheer,state)
  return base
}

function foregroundFence(g:Pixels,court:Court,tick:number,cheer:number){
  if(court==='vatos')patioFence(g,tick,cheer)
  if(court==='school')schoolFence(g)
}

function idleCourt(g:Pixels,base:Pixels,court:Court,tick:number){
  if(court==='winterdome')winterField(g,base,field=>drawTowels(field,tick,0,court))
  else drawTowels(g,tick,0,court)
}

export function previewPixels(g:Pixels,court:Court,tick:number){
  const base=venue(g,court,tick,0)
  foregroundFence(g,court,tick,0)
  idleCourt(g,base,court,tick)
}

function stands(g:Pixels,s:Snapshot,court:Court) {
  const state=crowdState(s)
  const cheer=venueCheer(s,state)
  const base=venue(g,court,s.tick,cheer,state)
  if(court==='winterdome')winterScore(g,s)
  drawCrowd(g,s,cheer,state)
  drawBench(g,s,court,state)
  foregroundFence(g,court,s.tick,cheer)
  return base
}

/** No playback clock or mutable pose state: an isolated replay snapshot
 * reconstructs every visible part of the court at its original tick. */
export function renderPixels(g:Pixels,s:Snapshot,options:SceneOptions) {
  if(!options.debug){
    const ball=gatherBall(s)
    if(ball!==s.ball)s={...s,ball}
  }
  const court=s.court??'mice'
  const base=stands(g,s,court)
  if(court==='winterdome')winterField(g,base,(field,mat)=>drawAction(field,mat,court,s,options),s)
  else drawAction(g,base,court,s,options)
}

function drawAction(g:Pixels,base:Pixels,court:Court,s:Snapshot,options:SceneOptions){
  const actors=options.debug?undefined:afterPlay(s)
  const players=s.players.filter(p=>p.active).map(p=>actors?.get(p.id)?.player??p)
  players.sort((a,b)=>depth(a.p.x,a.p.y)-depth(b.p.x,b.p.y)||a.id-b.id)
  for(const p of players)compressMat(g,base,p,s.tick,court)
  const drop=options.debug?undefined:goalDrop(s)
  drawSurfaceCues(g,s,options,players,drop)
  const crossed=s.ball.p.y>COURT.goalY
  if(crossed)drawBall(g,s,drop)
  if(drop)drawDomeFront(g,court)
  let shake=0
  for(const hit of s.contacts)if(hit.surface==='bar'&&s.tick>=hit.tick)shake=Math.max(shake,1-(s.tick-hit.tick)/32)
  drawTowels(g,s.tick,shake,court)
  const layer=playerDepth(g,players)
  const heads=[]
  for(const p of players){
    let bodyHit,collision
    for(let j=s.contacts.length-1;j>=0;j--){
      const hit=s.contacts[j]
      const age=s.tick-hit.tick
      if(age>120||bodyHit&&collision)break
      if(age<0)continue
      if(hit.kind==='collision'){
        if(!collision&&(hit.player===p.id||hit.other===p.id))collision=hit
      }else if(!bodyHit&&age<=60&&hit.player===p.id&&hit.part)bodyHit=hit
    }
    const act=actors?.get(p.id)?.act
    const reaction=act?undefined:reactionFor(s,p)
    const direction=act?p.face:s.renderFacing?.[p.id]??p.face
    const face=reaction&&p.id!==s.ball.holder?reactionFace(direction,reaction,s.tick):direction
    const head=drawPlayer(g,face===p.face?p:{...p,face},s.teams[p.team],s.tick,s.ball,bodyHit,
      !actors&&s.ready&&s.target===p.id,actors?undefined:s.windup?.[p.id],
      {act,reaction,collision:actors?undefined:collision,
        hustle:actors?undefined:s.hustle?.[p.id]},layer)
    if(options.showMarkers)heads.push({p,head})
  }
  for(const {p,head} of heads)chevron(g,s,p,head)
  if(!crossed)drawBall(g,s)
  if(options.showMarkers&&!drop)locate(g,s,players)
  drawImpacts(g,s)
}

const buffers=new WeakMap<CanvasRenderingContext2D,{image:ImageData; pixels:Pixels}>()
function sceneBuffer(ctx:CanvasRenderingContext2D) {
  let buffer=buffers.get(ctx)
  if(!buffer){
    const image=ctx.createImageData(640,480)
    buffer={image,pixels:new Pixels(640,480,new Uint32Array(image.data.buffer))}
    buffers.set(ctx,buffer)
  }
  return buffer
}

// A TV cutaway uses the match's actual scenery and stands, omitting the
// foreground players, ball and HUD so each fan stays visible in close-up.
export function renderStands(ctx:CanvasRenderingContext2D,s:Snapshot) {
  const buffer=sceneBuffer(ctx),court=s.court??'mice'
  const base=stands(buffer.pixels,s,court)
  idleCourt(buffer.pixels,base,court,s.tick)
  ctx.putImageData(buffer.image,0,0)
}

export function renderScene(ctx:CanvasRenderingContext2D,s:Snapshot,options:SceneOptions) {
  const buffer=sceneBuffer(ctx)
  renderPixels(buffer.pixels,s,options)
  ctx.putImageData(buffer.image,0,0)
  if(options.debug)drawPhysicsDebug(ctx,s,p=>courtProject(s,p))
}
