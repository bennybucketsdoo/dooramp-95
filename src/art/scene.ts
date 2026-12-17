import type { SceneOptions, Snapshot } from '../shared.ts'
import { drawPhysicsDebug } from '../physics/index.ts'
import { COURT } from '../preset.ts'
import { drawPlayer } from './players.ts'
import { paintBackyard, animateBackyard } from './backyards.ts'
import { paintSewer, animateSewer } from './sewer.ts'
import type { Court } from '../courts.ts'
import { paintYard } from './yard.ts'
import { compressMat, drawTowels, paintEquipment } from './equipment.ts'
import { drawBall, drawImpacts, drawSurfaceCues, locate, chevron } from './play.ts'
import { projectWorld, depth } from './projection.ts'
import { Pixels } from './pixels.ts'
import { drawCrowd } from './crowd.ts'

export {projectWorld}

// Only construct a background when it is visited. Animated details are
// always drawn on a copy so previewing or scrubbing cannot dirty the plate.
const plates=new Map<string,Pixels>()
function plate(court:Court,bricks:boolean) {
  const key=court+(bricks?'-wall':'')
  const cached=plates.get(key)
  if(cached)return cached
  const g=new Pixels()
  if(court==='original')paintYard(g)
  else if(court==='sewer')paintSewer(g,bricks)
  else paintBackyard(g,court)
  paintEquipment(g,bricks,court)
  plates.set(key,g)
  return g
}

function venue(g:Pixels,court:Court,bricks:boolean,tick:number,cheer:number) {
  const base=plate(court,bricks)
  g.a.set(base.a)
  if(court==='sewer')animateSewer(g,tick,cheer,bricks)
  else if(court!=='original')animateBackyard(g,court,tick)
  return base
}

export function previewPixels(g:Pixels,court:Court,bricks:boolean,tick:number){
  venue(g,court,bricks,tick,0)
  drawTowels(g,tick,0,court)
}

function gatorCheer(s:Snapshot){
  for(let i=s.events.length-1;i>=0;i--){
    const e=s.events[i],age=s.tick-e.tick
    if(age>166)break
    if(age>=0 && e.kind==='score' && e.value===3)
      return Math.min(1,age/16,(166-age)/40)
  }
  return 0
}

/** No playback clock or mutable pose state: an isolated replay snapshot
 * reconstructs every visible part of the court at its original tick. */
export function renderPixels(g:Pixels,s:Snapshot,options:SceneOptions) {
  const court=s.court??'original'
  const base=venue(g,court,!!options.bricks,s.tick,court==='sewer'?gatorCheer(s):0)
  drawCrowd(g,s,!!options.bricks)
  const players=s.players.filter(p=>p.active)
  players.sort((a,b)=>depth(a.p.x,a.p.y)-depth(b.p.x,b.p.y)||a.id-b.id)
  for(const p of players)compressMat(g,base,p,s.tick)
  drawSurfaceCues(g,s,options,players)
  const crossed=s.ball.p.y>COURT.goalY
  if(crossed)drawBall(g,s)
  let shake=0
  for(const hit of s.contacts)if(hit.surface==='bar'&&s.tick>=hit.tick)shake=Math.max(shake,1-(s.tick-hit.tick)/32)
  drawTowels(g,s.tick,shake,court)
  for(const p of players){
    let bodyHit
    for(let j=s.contacts.length-1;j>=0;j--){
      const hit=s.contacts[j]
      if(hit.tick<s.tick-48)break
      if(hit.player===p.id&&hit.part){bodyHit=hit;break}
    }
    const head=drawPlayer(g,p,s.teams[p.team],s.tick,s.ball,bodyHit,s.ready&&s.target===p.id)
    if(options.showMarkers)chevron(g,s,p,head)
  }
  if(!crossed)drawBall(g,s)
  if(options.showMarkers)locate(g,s,players)
  drawImpacts(g,s)
}

const buffers=new WeakMap<CanvasRenderingContext2D,{image:ImageData; pixels:Pixels}>()
export function renderScene(ctx:CanvasRenderingContext2D,s:Snapshot,options:SceneOptions) {
  let buffer=buffers.get(ctx)
  if(!buffer){
    const image=ctx.createImageData(640,480)
    buffer={image,pixels:new Pixels(640,480,new Uint32Array(image.data.buffer))}
    buffers.set(ctx,buffer)
  }
  renderPixels(buffer.pixels,s,options)
  ctx.putImageData(buffer.image,0,0)
  if(options.debug)drawPhysicsDebug(ctx,s,projectWorld)
}
