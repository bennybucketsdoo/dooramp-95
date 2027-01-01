import { BRET_GOLD, HZ, LEGACY_GOLD } from '../preset.ts'
import type { Input, MatchInputs, RuleEvent, Snapshot } from '../shared.ts'
import { readInputs, snapshot, type Game } from './model.ts'
import { Replay } from './replay.ts'
import { stepGame } from './step.ts'

// Keep the real teams, players, CPU state and random streams. A seek runs at
// most ten seconds of simulation, regardless of the length of the match.
// The first seven numbers match the original two-input archive format.
type Change=[tick:number,x:number,y:number,buttons:number,x2:number,y2:number,buttons2:number,...more:number[]]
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
  before(g:Game,inputs:MatchInputs,tape:Replay){
    let segment=this.segments.at(-1)
    const handoff=g.seats?.some((s,i)=>s.connected!==segment?.game.seats?.[i].connected)
    if(!segment || this.changed || handoff || g.tick-segment.game.tick>=10*HZ){
      // The referee journal only grows. Store it once with the final result.
      segment=structuredClone({game:{...g,ref:{...g.ref,events:[]}},motion:tape.motion,
        eventCount:g.ref.events.length,changes:[]})
      this.segments.push(segment)
      this.changed=false
    }
    const actual=g.seats?readInputs(g,inputs):inputs
    if(actual.some((now,i)=>{
      const old=g.inputs[i]
      return now && (!old || now.x!==old.x || now.y!==old.y || buttons(now)!==buttons(old))
    })){
      const [a,b,...rest]=actual
      const change:Change=[g.tick,a.x,a.y,buttons(a),b.x,b.y,buttons(b)]
      for(const extra of rest)if(extra)change.push(extra.x,extra.y,buttons(extra))
      segment.changes.push(change)
    }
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
      // Older recordings can include deliberate changes of player. Replay
      // those commands only here, never when starting or joining a game.
      const old=this.game.setup as {manualSwitch?:boolean;switchByTeam?:[boolean,boolean]}
      if(old.switchByTeam)this.game.recordedSelection=old.switchByTeam
      else if(typeof old.manualSwitch==='boolean')this.game.recordedSelection=[old.manualSwitch,old.manualSwitch]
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
        for(let i=7;i+2<change.length;i+=3)keys.push(input(change[i],change[i+1],change[i+2]))
        this.index++
      }
      stepGame(g,keys)
      this.tape.animate(g)
    }
    return this.tape.present(snapshot(g))
  }
}

const limit=3
// Archived match sheets are independent of the current roster. Correct the
// in-memory copy before the booth draws thumbnails or seeks to a segment.
export function restoreRecordedNames(recording:Recording){
  if(!recording.final.players.some(p=>p.name===LEGACY_GOLD))return recording
  const rename=(name:string)=>name===LEGACY_GOLD?BRET_GOLD:name
  const roster=(s:Pick<Snapshot,'players'|'teams'>)=>{
    for(const p of s.players)p.name=rename(p.name)
    for(const team of s.teams)if(team.draftedNames)team.draftedNames=team.draftedNames.map(rename)
  }
  roster(recording.final)
  for(const {game} of recording.segments){
    roster(game)
    const {setup}=game
    for(const list of setup.rosters??[])for(const bio of list)bio[0]=rename(bio[0])
    if(setup.captains)setup.captains=[rename(setup.captains[0]),rename(setup.captains[1])]
    if(setup.limited)setup.limited=setup.limited.map(row=>row.map(rename))
    for(const injury of game.injuries??[])injury.name=rename(injury.name)
    if(game.injuryNotice?.replacement)game.injuryNotice.replacement=rename(game.injuryNotice.replacement)
  }
  return recording
}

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
      this.games.push(...(await load(this.db)).map(restoreRecordedNames))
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
