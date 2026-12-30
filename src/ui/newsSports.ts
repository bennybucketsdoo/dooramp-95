import { renderScene } from '../art/scene.ts'
import { defaultSetup } from '../game/flow.ts'
import { frame } from '../game/model.ts'
import { Replay } from '../game/replay.ts'
import { stepGame } from '../game/step.ts'
import { createSimpleLesson, demoInput, simpleLessons, type Drill } from '../practice/simple.ts'
import { neutral } from '../shared.ts'
import { playerCues } from './onCourt.ts'
import type { Ctx } from './pixel.ts'

// Capture the same moves as the tutorial, framed for the small news panels.
// Drill, team, elapsed physics ticks, camera center, width, featured player IDs.
type Shot = readonly [Drill['kind'],number,number,number,number,number,readonly number[]]
const shots={
  bounce:['move',2,58,260,230,240,[0]],
  catch:['pass',0,22,313,251,224,[1]],
  switch:['defense',0,43,248,230,400,[0,1,2,3]],
  pop:['pop',3,161,181,299,224,[0]],
  live:['pop',3,175,186,299,208,[0]],
  defense:['block',0,7,249,233,224,[0,2]],
  meter:['one',0,40,221,241,192,[0]],
  free:['free',7,77,159,277,272,[0]],
  hand:['one',6,52,251,227,240,[0]],
  rack:['solo',3,46,329,169,256,[0]],
  alley:['alley',0,39,315,197,240,[1]],
  header:['header',0,50,338,172,240,[0]],
  spens:['spens',7,53,232,241,224,[0]],
  kick:['kick',2,99,246,278,208,[0]],
  combo:['combo',0,269,265,271,288,[0,1]],
  dome:['move',0,0,480,125,320,[]],
} as const satisfies Record<string,Shot>
export type SportPicture=keyof typeof shots

export function sportsPicture(c:Ctx,kind:SportPicture){
  const [drill,home,ticks,x,y,w,ids]:Shot=shots[kind]
  const game=createSimpleLesson(simpleLessons.findIndex(d=>d.kind===drill),{...defaultSetup,home,court:'mice'})
  const tape=new Replay()
  tape.animate(game)
  for(let n=0;n<ticks;n++){
    stepGame(game,[demoInput(game),neutral()])
    tape.animate(game)
  }
  const shot=tape.present(frame(game))
  for(const p of shot.players)p.active=ids.includes(p.id)
  const screen=document.createElement('canvas')
  screen.width=640;screen.height=480
  const ctx=screen.getContext('2d',{alpha:false})!
  renderScene(ctx,shot,{training:kind==='free',replay:false,debug:false,showMarkers:kind==='switch'})
  if(kind==='meter')playerCues(ctx,shot,game,false,true)
  const h=w*9/16
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(screen,x-w/2,Math.round(y-h/2),w,h,0,0,160,90)
  c.restore()
}
