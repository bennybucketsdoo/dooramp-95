import { courtChoices } from '../courts.ts'
import { teams } from '../fixture.ts'
import { bennySide, startingPair, validLineup } from '../game/roster.ts'
import type { Multiplayer, Pair } from '../shared.ts'
import { canPick, canStart, hostHasTitle, capacity, codeAlphabet, initialSettings, overtimes, protocol, quarters, teamFor } from './protocol.ts'
import type { LobbyAction, Room, Settings } from './protocol.ts'

const idleLimit=15*60_000, lifetime=60*60_000
const validMode=(value:unknown)=>value==='versus'||value==='coop'||value==='duos'
const samePair=(a:Pair<number>,b:Pair<number>)=>a[0]===b[0] && a[1]===b[1]
const clearReady=(room:Room)=>room.members.forEach(m=>{m.ready=false;delete m.rematch})

// Keep existing teammates together when possible. A format change never
// evicts a guest or assigns two connections to the same position.
function reseat(room:Room,mode:Multiplayer){
  const available=Array.from({length:capacity(mode)},(_,i)=>i)
  for(const member of room.members){
    const team=teamFor(room.settings.mode,member.seat)
    const index=available.findIndex(i=>teamFor(mode,i)===team)
    member.seat=available.splice(Math.max(0,index),1)[0]
  }
}

// A running game's venue lives in its snapshot. Only the next game
// changes if a guest without the title takes over hosting.
export function changeHost(room:Room,id:string){
  room.host=id
  if(room.settings.court==='winterdome'&&!hostHasTitle(room))room.settings.court='home'
}

function configure(room:Room,id:string,patch:Partial<Settings>){
  const old=room.settings
  if(!patch || typeof patch!=='object' || Array.isArray(patch))throw Error('Invalid settings')
  const keys=Object.keys(patch) as (keyof Settings)[]
  for(const key of keys){
    if(!Object.hasOwn(old,key))throw Error('Unknown setting')
    if(key!=='home' && key!=='away' && key!=='lineups' && id!==room.host)
      throw Error('Only the host can set the rules')
  }
  const next={...old,...patch}
  if(!validMode(next.mode) || !courtChoices.includes(next.court) ||
    !['league','classic'].includes(next.rules) || !['rookie','pro','allstar'].includes(next.difficulty) ||
    !quarters.includes(next.quarter) || !overtimes.includes(next.overtime) || typeof next.benny!=='boolean')
    throw Error('Invalid match settings')
  if(next.court==='winterdome'&&!hostHasTitle(room))
    throw Error('Host must win the Franchise Grand Finals to unlock Winterdome')
  if(capacity(next.mode)<room.members.length)throw Error('Too many players for this mode')
  if(!Array.isArray(next.lineups) || next.lineups.length!==2)throw Error('Invalid starters')
  // Build and validate the entire proposal before changing any shared state.
  next.lineups=[...next.lineups]
  for(const side of [0,1] as const){
    const key=side?'away':'home', index=next[key],changed=index!==old[key]
    if(!Number.isInteger(index) || !teams[index])throw Error('Invalid team')
    if(changed && !patch.lineups)next.lineups[side]=[0,1]
    if(!validLineup(teams[index],next.lineups[side]))throw Error('Invalid starters')
    if((changed || !samePair(next.lineups[side],old.lineups[side])) && !canPick(room,id,side))
      throw Error('Only the team captain can pick')
  }
  const ben=bennySide([teams[next.home],teams[next.away]],next.benny)
  for(const side of [0,1] as const)
    next.lineups[side]=startingPair(teams[side?next.away:next.home],next.lineups[side],side===ben)
  const changed=keys.some(k=>k!=='lineups' && old[k]!==next[k]) ||
    next.lineups.some((pair,i)=>!samePair(pair,old.lineups[i]))
  if(changed){
    if(next.mode!==old.mode)reseat(room,next.mode)
    room.settings=next
    clearReady(room)
  }
}

/** Connections, not messages, supply the member id. Only the room itself
 * is broadcast. Expiry and the membership index stay on the server. */
export class Lobby {
  readonly rooms=new Map<string,Room>()
  private membership=new Map<string,Room>()
  private deadlines=new WeakMap<Room,{created:number;active:number}>()
  private readonly roomCode?:string

  constructor(roomCode?:string){
    if(roomCode!==undefined && (roomCode.length!==6 || [...roomCode].some(c=>!codeAlphabet.includes(c))))
      throw Error('Invalid room code')
    this.roomCode=roomCode
  }

  clear(){
    this.membership.clear()
    this.rooms.clear()
  }
  // A replacement browser hub starts with the last roster it received
  // over its original room connection. No join request can seed a lobby.
  restore(room:Room,now:number){
    if(!this.roomCode || this.roomCode!==room.code || this.rooms.size ||
       !room.members.some(m=>m.id===room.host) || room.phase!=='countdown' && room.phase!=='playing')
      throw Error('Invalid room recovery')
    this.rooms.set(room.code,room)
    for(const m of room.members)this.membership.set(m.id,room)
    this.deadlines.set(room,{created:now,active:now})
  }
  roomOf(id:string){return this.membership.get(id)}
  private newCode(){
    if(this.roomCode){
      if(this.rooms.size)throw Error('Room already exists')
      return this.roomCode
    }
    let code=''
    do{
      // The 32-character alphabet divides the 256 possible byte values evenly.
      const bytes=crypto.getRandomValues(new Uint8Array(6))
      code=Array.from(bytes,b=>codeAlphabet[b%codeAlphabet.length]).join('')
    }while(this.rooms.has(code))
    return code
  }
  private expired(room:Room,now:number){
    const d=this.deadlines.get(room)!
    return room.phase==='lobby' && (now-d.active>=idleLimit || now-d.created>=lifetime)
  }
  expire(now:number){
    const removed:Room[]=[]
    for(const room of this.rooms.values())if(this.expired(room,now)){
      this.rooms.delete(room.code)
      for(const m of room.members)this.membership.delete(m.id)
      removed.push(room)
    }
    return removed
  }
  reopen(room:Room,now:number){
    if(room.phase!=='final'||this.rooms.get(room.code)!==room)throw Error('Match has not finished')
    room.phase='lobby'
    this.deadlines.set(room,{created:now,active:now})
    clearReady(room)
  }

  act(id:string,action:LobbyAction,now:number):Room {
    const room=this.roomOf(id)
    if(action.type==='create'||action.type==='join'){
      if(action.version!==protocol)throw Error('Game version mismatch')
      if(room)throw Error('Already in a room')
      let target:Room
      if(action.type==='create'){
        if(!validMode(action.mode))throw Error('Invalid mode')
        target={code:this.newCode(),host:id,phase:'lobby',members:[],settings:initialSettings(action.mode)}
        this.rooms.set(target.code,target)
        this.deadlines.set(target,{created:now,active:now})
      }else{
        const code=typeof action.code==='string'?action.code.trim().toUpperCase():''
        const found=this.rooms.get(code)
        if(!found || this.expired(found,now))throw Error('Room not found or code expired')
        if(found.phase!=='lobby')throw Error('Match already started')
        target=found
      }
      if(target.members.length>=capacity(target.settings.mode))throw Error('Room is full')
      let seat=0
      while(target.members.some(m=>m.seat===seat))seat++
      target.members.push({id,seat,ready:false,...(action.winterdomeUnlocked===true?{winterdomeUnlocked:true}:{})})
      this.membership.set(id,target)
      this.deadlines.get(target)!.active=now
      return target
    }

    if(!room)throw Error('Join a room first')
    const member=room.members.find(m=>m.id===id)!
    if(action.type==='leave'){
      this.membership.delete(id)
      room.members.splice(room.members.indexOf(member),1)
      if(!room.members.length)this.rooms.delete(room.code)
      else{
        if(room.host===id)changeHost(room,room.members[0].id)
        if(room.phase==='lobby'||room.phase==='final')clearReady(room)
      }
      return room
    }
    if(this.expired(room,now))throw Error('Room expired')
    if(action.type==='rematch'){
      if(room.phase!=='final'||typeof action.yes!=='boolean')throw Error('Invalid rematch vote')
      if(room.members.length!==capacity(room.settings.mode))throw Error('Return to the room to fill open spots')
      member.rematch=action.yes
      if(room.members.every(m=>m.rematch)){
        clearReady(room)
        room.phase='countdown'
      }
      return room
    }
    if(room.phase!=='lobby')throw Error('Match already started')
    switch(action.type){
      case 'settings':configure(room,id,action.patch);break
      case 'seat':
        if(!Number.isInteger(action.seat)||action.seat<0||action.seat>=capacity(room.settings.mode))
          throw Error('Invalid position')
        if(member.seat===action.seat)break
        if(room.members.some(m=>m.seat===action.seat))throw Error('Position already taken')
        member.seat=action.seat
        clearReady(room)
        break
      case 'ready':
        if(typeof action.ready!=='boolean')throw Error('Invalid ready status')
        member.ready=action.ready
        break
      case 'start':
        if(room.host!==id)throw Error('Only the host can start')
        if(!canStart(room))throw Error('Waiting for all players to ready up')
        clearReady(room)
        room.phase='countdown'
        break
      default:throw Error('Unknown room action')
    }
    this.deadlines.get(room)!.active=now
    return room
  }
}
