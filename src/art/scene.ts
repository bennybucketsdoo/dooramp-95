import type { SceneOptions, Snapshot } from '../shared.ts'
import { drawPhysicsDebug } from '../physics/index.ts'
import { COURT } from '../preset.ts'
import { drawPlayer } from './players.ts'
import { paintYard } from './yard.ts'
import { compressMat, drawTowels, paintEquipment } from './equipment.ts'
import { drawBall, drawImpacts, drawSurfaceCues, locate, chevron } from './play.ts'
import { projectWorld, depth } from './projection.ts'
import { Pixels } from './pixels.ts'
import { drawCrowd } from './crowd.ts'

export {projectWorld}

const plates=new Map<boolean,Pixels>()
function plate(bricks:boolean) {
  const cached=plates.get(bricks)
  if(cached)return cached
  const g=new Pixels()
  paintYard(g);paintEquipment(g,bricks)
  plates.set(bricks,g)
  return g
}

/** No playback clock or mutable pose state: an isolated replay snapshot
 * reconstructs every visible part of the court at its original tick. */
export function renderPixels(g:Pixels,s:Snapshot,options:SceneOptions) {
  const base=plate(!!options.bricks)
  g.a.set(base.a)
  drawCrowd(g,s,!!options.bricks)
  const players=s.players.filter(p=>p.active)
  players.sort((a,b)=>depth(a.p.x,a.p.y)-depth(b.p.x,b.p.y)||a.id-b.id)
  for(const p of players)compressMat(g,base,p,s.tick)
  drawSurfaceCues(g,s,options,players)
  const crossed=s.ball.p.y>COURT.goalY
  if(crossed)drawBall(g,s)
  let shake=0
  for(const hit of s.contacts)if(hit.surface==='bar'&&s.tick>=hit.tick)shake=Math.max(shake,1-(s.tick-hit.tick)/32)
  drawTowels(g,s.tick,shake)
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
