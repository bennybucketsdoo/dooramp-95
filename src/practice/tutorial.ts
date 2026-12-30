import type { Input } from '../shared.ts'
import { neutral } from '../shared.ts'
import { HZ } from '../preset.ts'
import { defaultSetup } from '../game/flow.ts'
import type { Game, Setup } from '../game/model.ts'
import { Replay } from '../game/replay.ts'
import { stepGame } from '../game/step.ts'
import { coach } from './coach.ts'
import { createSimpleLesson, demoInput, inspectSimpleLesson, simpleLessons } from './simple.ts'

// Save stable drill names. The order on the course can change independently
// of practice IDs used by replays, scenarios and tests.
export const course=['move','pop','pass','one','header','spens','kick','defense','steal','block','free','alley','solo','combo']
  .map(kind=>simpleLessons.findIndex(drill=>drill.kind===kind))
export const pageSize=7
const saveKey='dooramp95.practice.v1'

export class Tutorial {
  assist=true
  completed=new Set<string>()
  demo?:Demo
  constructor(){
    try{
      const state=JSON.parse(localStorage.getItem(saveKey)??'{}')
      this.assist=state.assist!==false
      if(Array.isArray(state.completed))
        for(const {kind} of simpleLessons)if(state.completed.includes(kind))this.completed.add(kind)
    }catch{ /* A private browser can still track progress for this session. */ }
  }
  get resumeRow(){
    return Math.max(0,course.findIndex(i=>!this.completed.has(simpleLessons[i].kind)))
  }
  save(){
    try{localStorage.setItem(saveKey,JSON.stringify({completed:[...this.completed],assist:this.assist}))}catch{}
  }
  mark(index:number){
    this.completed.add(simpleLessons[index].kind)
    this.save()
  }
  toggle(){
    this.assist=!this.assist
    this.save()
  }
  preview(row:number,now:number,settings:()=>Setup=()=>defaultSetup){
    if(!this.demo || this.demo.row!==row)this.demo=new Demo(row,now,settings())
    this.demo.advance(now)
    return this.demo
  }
}

export interface Guidance {
  waiting:boolean
  green?:boolean
  correctionUntil?:number
}

// Advance only when the first action is understood. During the combination
// drill, help also gives the learner time to find each new button.
export function ready(g:Game,state:Guidance,input:Input,assist:boolean,now:number){
  const cue=coach(g)
  const drill=simpleLessons[g.practice!]
  state.green=assist && cue.action==='release' && (drill.points===2?input.mod:input.shoot)
  if(state.green)return false
  if(state.waiting || assist && drill.kind==='combo' && g.agents[1].charge<0){
    const active=cue.action==='move'?input.x||input.y:
      cue.action==='two'?input.mod:cue.action==='pass'?input.pass:
      cue.action==='redirect'?input.redirect:cue.action==='shoot'?input.shoot:true
    if(!active){
      if(Object.values(input).some(Boolean))state.correctionUntil=now+1500
      return false
    }
    state.correctionUntil=undefined
    state.waiting=false
  }
  return true
}

// Preview games have their own clock, actors and animation history. They
// never record a replay, advance the user's match or mark lessons complete.
class Demo {
  row:number
  game:Game
  tape=new Replay()
  result:ReturnType<typeof inspectSimpleLesson>
  private last:number
  private delay:number
  private ticks=0
  private showedGreen=false
  private setup:Setup
  constructor(row:number,now:number,setup:Setup){
    this.setup=setup
    this.row=row
    this.last=now
    this.delay=now+950
    this.game=createSimpleLesson(course[row],setup)
    this.result=inspectSimpleLesson(this.game)
    this.tape.animate(this.game)
  }
  advance(now:number){
    const dt=Math.max(0,Math.min(100,now-Math.max(this.last,this.delay)))
    this.last=now
    if(!dt)return
    if(this.result.result!=='playing'){
      this.game=createSimpleLesson(course[this.row],this.setup)
      this.result=inspectSimpleLesson(this.game)
      this.tape.reset()
      this.tape.animate(this.game)
      this.showedGreen=false
      this.delay=now+950
      this.ticks=0
      return
    }
    const g=this.game
    this.ticks+=dt*HZ*.00065
    while(this.ticks>=1){
      if(!this.showedGreen && coach(g).action==='release'){
        this.showedGreen=true
        this.delay=now+600
        break
      }
      stepGame(g,[demoInput(g),neutral()])
      this.tape.animate(g)
      this.ticks--
      this.result=inspectSimpleLesson(g)
      if(this.result.result!=='playing'){
        this.delay=now+1300
        break
      }
    }
  }
}
