import { HZ } from '../preset.ts'
import type { Input, Pair, RuleEvent, Snapshot } from '../shared.ts'
import { snapshot, type Game } from './model.ts'
import { Replay } from './replay.ts'
import { stepGame } from './step.ts'

// Keep the real teams, players, CPU state and random streams. A seek runs at
// most ten seconds of simulation, regardless of the length of the match.
type Change=[tick:number,x:number,y:number,buttons:number,x2:number,y2:number,buttons2:number]
type Segment={game:Game; motion:Replay['motion']; eventCount:number; changes:Change[]}
export type Recording={segments:Segment[]; events:RuleEvent[]; final:Snapshot; year?:number}

const buttons=(i:Input)=> +i.pump | +i.toss<<1 | +i.pass<<2 | +i.shoot<<3 | +i.redirect<<4 | +i.mod<<5 | +i.switch<<6
const input=(x:number,y:number,b:number):Input=>({x,y,pump:!!(b&1),toss:!!(b&2),pass:!!(b&4),
  shoot:!!(b&8),redirect:!!(b&16),mod:!!(b&32),switch:!!(b&64)})

export class GameRecorder {
  private segments:Segment[]=[]
  // Start a new segment when a menu or an explicit restart has changed the
  // world outside stepGame, including substitutions and midgame settings.
  changed=false
  before(g:Game,inputs:Pair<Input>,tape:Replay){
    let segment=this.segments.at(-1)
    if(!segment || this.changed || g.tick-segment.game.tick>=10*HZ){
      // The referee journal only grows. Store it once with the final result.
      segment=structuredClone({game:{...g,ref:{...g.ref,events:[]}},motion:tape.motion,
        eventCount:g.ref.events.length,changes:[]})
      this.segments.push(segment)
      this.changed=false
    }
    const [a,b]=inputs,[oldA,oldB]=g.inputs
    if(a.x!==oldA.x || a.y!==oldA.y || buttons(a)!==buttons(oldA) ||
       b.x!==oldB.x || b.y!==oldB.y || buttons(b)!==buttons(oldB))
      segment.changes.push([g.tick,a.x,a.y,buttons(a),b.x,b.y,buttons(b)])
  }
  finish(g:Game,tape:Replay,year?:number):Recording|undefined{
    if(g.practice!=null || g.ref.phase!=='final' || !g.tick || !this.segments.length)return
    return {segments:this.segments,events:g.ref.events.slice(),final:tape.present(snapshot(g)),year}
  }
}

export class GamePlayback {
  private recording:Recording
  private segment?:Segment
  private game!:Game
  private tape=new Replay()
  private index=0
  constructor(recording:Recording){this.recording=recording}
  at(time:number):Snapshot{
    const tick=Math.max(0,Math.round(time)),{segments,events,final}=this.recording
    if(tick>=final.tick)return final
    let n=segments.length-1
    while(n>0 && segments[n].game.tick>tick)n--
    const segment=segments[n]
    if(this.segment!==segment || this.game.tick>tick){
      this.segment=segment
      this.game=structuredClone(segment.game)
      this.game.ref.events=events.slice(0,segment.eventCount)
      this.tape.motion=structuredClone(segment.motion)
      this.index=0
    }
    const g=this.game
    while(g.tick<tick && g.ref.phase!=='final' && g.ref.timeout===null){
      const change=segment.changes[this.index]
      let keys=g.inputs
      if(change?.[0]===g.tick){
        const [,x,y,b,x2,y2,b2]=change
        keys=[input(x,y,b),input(x2,y2,b2)]
        this.index++
      }
      stepGame(g,keys)
      this.tape.animate(g)
    }
    return this.tape.present(snapshot(g))
  }
}

const limit=3
// Use a separate IndexedDB store so lengthy games and analog input tracks
// never compete with Franchise slots for the localStorage allowance.
function openArchive(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const open=indexedDB.open('dooramp95.replays.v1',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('games',{autoIncrement:true})
    open.onsuccess=()=>resolve(open.result)
    open.onerror=open.onblocked=()=>reject()
  })
}
function load(db:IDBDatabase){
  return new Promise<Recording[]>((resolve,reject)=>{
    const request=db.transaction('games').objectStore('games').getAll()
    request.onsuccess=()=>resolve(request.result.reverse().filter(r=>
      r?.final?.phase==='final' && r.segments?.[0]?.game?.tick===0 && Array.isArray(r.events)))
    request.onerror=()=>reject()
  })
}
function append(db:IDBDatabase,recording:Recording){
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('games','readwrite'),games=tx.objectStore('games')
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject()
    // Insert and evict atomically. A failed write leaves all old games intact.
    games.add(recording)
    const request=games.openKeyCursor(null,'prev')
    let count=0
    request.onsuccess=()=>{
      const cursor=request.result
      if(!cursor)return
      if(++count>limit)games.delete(cursor.primaryKey)
      cursor.continue()
    }
  })
}

export class ReplayArchive {
  games:Recording[]=[]
  loading=true
  saved=true
  private db?:IDBDatabase
  private ready=this.restore()
  private async restore(){
    try{
      this.db=await openArchive()
      this.games.push(...await load(this.db))
      this.games.splice(limit)
    }catch{this.saved=false}
    finally{this.loading=false}
  }
  async add(recording:Recording){
    this.games.unshift(recording)
    this.games.splice(limit)
    await this.ready
    if(!this.db)return
    try{await append(this.db,recording)}
    catch{this.saved=false}
  }
}
