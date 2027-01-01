// The same ordered room protocol runs on a Node relay or in a browser host.
import type { Game } from '../game/model.ts'
import { readFrame } from './match.ts'
import { Lobby, changeHost } from './lobby.ts'
import { teamFor, protocol, hostHasTitle, type BrowserBackup, type ClientMessage, type HostCommand, type Room, type ServerMessage } from './protocol.ts'

export interface HubPort {
  readonly readyState:number
  readonly bufferedAmount:number
  send(text:string):void
  close(code?:number,reason?:string):void
  terminate():void
}

interface Session {
  id:string;socket?:HubPort;ticket:string;awaitingFrame?:boolean
  probe?:{seq:number;time:number};ms?:number
}
interface Running {
  start?:number;count:number;last:number;tick?:number;ended?:number;latest?:Game
}
type Options={countdownMs?:number;clock?:()=>number;roomCode?:string;backup?:BrowserBackup & {ticket:string}}
const codeError='Rejoin unavailable. Ask the host for a new room.'
const encoder=new TextEncoder()
const open=1,maxFrame=1024*1024

// getRandomValues also works when the game is served over plain LAN HTTP.
// Both token lengths are multiples of three, so Base64 needs no padding.
function token(length:18|24){
  const bytes=crypto.getRandomValues(new Uint8Array(length))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_')
}

// Only one-way checks of the random, per-seat tickets travel to the backup
// browsers. A room code or a published check cannot be used as a ticket.
async function ticketProof(ticket:string){
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode(ticket))
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}

export function createHub({countdownMs=3000,clock=()=>performance.now(),roomCode,backup}:Options={}){
  const lobby=new Lobby(roomCode),sessions=new Map<string,Session>(),games=new Map<Room,Running>()
  const ports=new Map<HubPort,ReturnType<typeof setTimeout>>()
  let closed=false
  if(backup){
    const room=structuredClone(backup.room)
    room.host=backup.id
    lobby.restore(room,Date.now())
    for(const m of room.members)sessions.set(m.id,{id:m.id,ticket:m.id===backup.id?backup.ticket:''})
    games.set(room,{count:0,last:clock(),latest:backup.game})
  }
  function send(ws:HubPort|undefined,data:ServerMessage|string){
    if(!ws || ws.readyState!==open)return
    // A client must receive every delta. Rejoin on a full frame if it falls behind.
    if(ws.bufferedAmount>maxFrame){ws.terminate();return}
    ws.send(typeof data==='string'?data:JSON.stringify(data))
  }
  function broadcast(room:Room,data:ServerMessage){
    const encoded=JSON.stringify(data)
    for(const {id} of room.members)send(sessions.get(id)?.socket,encoded)
  }
  function announce(room:Room,notice?:string){
    for(const {id} of room.members)send(sessions.get(id)?.socket,{type:'room',room,id,notice})
  }
  function host(room:Room,cmd:HostCommand){
    if(cmd.type==='hostStart')cmd.winterdomeUnlocked=hostHasTitle(room)
    send(sessions.get(room.host)?.socket,cmd)
  }
  function shareProof(s:Session,room:Room){
    if(!roomCode || !globalThis.crypto?.subtle)return
    void ticketProof(s.ticket).then(proof=>{
      const m=room.members.find(member=>member.id===s.id)
      if(!closed && m && sessions.get(s.id)===s){
        m.proof=proof
        // During a game an updated proof follows a successful seat rejoin.
        if(games.has(room))announce(room)
      }
    }).catch(()=>{}) // Unavailable on some insecure browser origins.
  }
  function migrate(room:Room,run:Running,hostId:string){
    changeHost(room,hostId)
    room.phase='countdown'
    room.migrating=true
    run.last=clock()
    run.start=run.tick=undefined
    run.count=Math.ceil(countdownMs/1000)
    const connected=room.members.filter(m=>sessions.get(m.id)?.socket).map(m=>m.seat)
    for(const m of room.members){
      const session=sessions.get(m.id)!
      session.awaitingFrame=true
    }
    announce(room)
    broadcast(room,{type:'count',seconds:run.count})
    host(room,{type:'hostStart',settings:room.settings,
      restore:run.latest?{game:run.latest,connected}:undefined})
    // A disconnect before the opening frame still needs the CPU seats.
    if(!run.latest)for(const m of room.members)if(!connected.includes(m.seat))
      host(room,{type:'hostSeat',seat:m.seat,connected:false})
  }
  function lostHost(room:Room,run:Running,old:string){
    // The browser transport itself is going away. Peers will compete for
    // the one directory registration and start a fresh hub from their copy.
    if(roomCode){
      games.delete(room)
      for(const m of room.members)if(m.id!==old)send(sessions.get(m.id)?.socket,{type:'handoff'})
      return
    }
    const next=room.members.find(m=>m.id!==old && sessions.get(m.id)?.socket)
    if(next)migrate(room,run,next.id)
    else expire(room,'No players left in the match.')
  }
  function hostStopped(room:Room,run:Running,notice:string){
    // Treat a stalled live simulation like a closed host tab. If no host
    // can even load this snapshot, avoid a loop of failed worker starts.
    const owner=sessions.get(room.host)?.socket
    if(owner && room.phase==='playing' && run.tick!=null &&
       room.members.some(m=>m.id!==room.host && sessions.get(m.id)?.socket)){
      run.last=clock()
      owner.terminate()
    }else finish(room,notice)
  }
  function finish(room:Room,notice?:string){
    delete room.migrating
    room.phase='final'
    for(const m of room.members.slice()){
      const s=sessions.get(m.id)!
      if(!s.socket){
        lobby.act(s.id,{type:'leave'},Date.now())
        sessions.delete(s.id)
      }else s.awaitingFrame=false
    }
    if(!room.members.length){games.delete(room);return}
    if(notice){
      games.delete(room)
      lobby.reopen(room,Date.now())
    }else games.get(room)!.ended=clock()
    announce(room,notice)
  }
  function leave(s:Session){
    const room=lobby.roomOf(s.id)
    sessions.delete(s.id)
    if(!room)return
    const seat=room.members.find(m=>m.id===s.id)!.seat,wasHost=room.host===s.id
    lobby.act(s.id,{type:'leave'},Date.now())
    if(!room.members.length){games.delete(room);return}
    const run=games.get(room)
    if(run && room.phase!=='final'){
      if(wasHost){lostHost(room,run,s.id);return}
      host(room,{type:'hostSeat',seat,connected:false})
    }else if(wasHost && roomCode){expire(room,'The host closed the room.');return}
    announce(room)
  }
  function expire(room:Room,why:string){
    games.delete(room)
    for(const {id} of room.members.slice()){
      const s=sessions.get(id)
      if(!s)continue
      sessions.delete(id)
      if(lobby.roomOf(id))lobby.act(id,{type:'leave'},Date.now())
      send(s.socket,{type:'error',message:why,fatal:true})
      s.socket?.close()
    }
  }
  function receive(s:Session,msg:ClientMessage,isGuest:boolean,proof?:string){
    if(!msg || typeof msg!=='object' || typeof msg.type!=='string')throw Error('Invalid message')
    const room=lobby.roomOf(s.id)
    if(isGuest && !room && msg.type!=='join' && msg.type!=='resume')
      throw Error('Guests can only join or rejoin a room')
    const ws=s.socket!
    if(msg.type==='pong'){
      if(room && s.probe && msg.seq===s.probe.seq){
        const ms=Math.max(0,clock()-s.probe.time)
        s.ms=Math.min(9999,Math.round(s.ms==null?ms:s.ms*.65+ms*.35))
        delete s.probe
      }
      return
    }
    if(msg.type==='resume'){
      if(room || msg.version!==protocol || typeof msg.code!=='string' || typeof msg.ticket!=='string')
        throw Error(codeError)
      const old=lobby.rooms.get(msg.code),run=old && games.get(old)
      const member=old?.members.find(m=>{
        const ticket=sessions.get(m.id)?.ticket
        return ticket?ticket===msg.ticket:!!proof && proof===m.proof
      })
      const adopting=!!backup && !isGuest && old?.host===member?.id && member?.id===backup.id
      if(!old || !run || !member || old.host===member.id && !adopting || old.phase==='final')throw Error(codeError)
      const saved=sessions.get(member.id)!
      // A reconnect may arrive before the old socket's close event.
      const prior=saved.socket
      saved.socket=undefined
      prior?.terminate()
      s.id=saved.id
      sessions.set(s.id,s)
      s.awaitingFrame=true
      send(ws,{type:'ticket',ticket:s.ticket})
      delete member.proof
      if(msg.winterdomeUnlocked===true)member.winterdomeUnlocked=true
      else delete member.winterdomeUnlocked
      shareProof(s,old)
      if(adopting){backup=undefined;migrate(old,run,s.id);return}
      send(ws,{type:'room',room:old,id:s.id})
      send(ws,{type:'count',seconds:run.count})
      host(old,{type:'hostSeat',seat:member.seat,connected:true})
      return
    }
    if(msg.type==='leave'){leave(s);ws.close();return}
    if(msg.type==='hostFrame'||msg.type==='hostError'||msg.type==='hostFailed'){
      if(!room || room.host!==s.id)throw Error('Only the host can send match updates')
      const run=games.get(room)
      if(!run || room.phase==='final')return
      if(msg.type==='hostFailed'){hostStopped(room,run,'Host could not run the game. Try again.');return}
      if(msg.type==='hostError'){
        const m=room.members.find(m=>m.seat===msg.seat)
        if(m && typeof msg.message==='string')send(sessions.get(m.id)?.socket,{type:'error',message:msg.message.slice(0,100)})
        return
      }
      const data=msg.data
      if(!data || typeof data!=='object'||!Number.isSafeInteger(data.tick)||data.tick<0 ||
         room.phase==='countdown' && (data.tick!==(room.migrating?run.latest?.tick??0:0)||msg.final) ||
         ('game' in data ? data.game?.tick!==data.tick : run.tick==null||data.from!==run.tick))
        throw Error('Invalid host frame')
      // The relay keeps one authoritative baseline. Direct peers already
      // apply each ordered delta to their own local copy.
      if(!roomCode)run.latest=readFrame(run.latest,data)
      run.last=clock()
      run.start??=run.last+countdownMs
      run.tick=data.tick
      const encoded=JSON.stringify({type:'frame',data})
      for(const {id} of room.members){
        const dest=sessions.get(id)!
        if(dest.awaitingFrame && !('game' in data))continue
        dest.awaitingFrame=false
        send(dest.socket,encoded)
      }
      if(msg.final===true)finish(room)
      return
    }
    if(msg.type==='input'){
      if(room?.phase!=='playing')return
      const seat=room.members.find(m=>m.id===s.id)!.seat
      host(room,{type:'hostInput',seat,packet:msg})
      return
    }
    if(msg.type==='coach'){
      if(!room || room.phase!=='playing')throw Error('Match not in play')
      const member=room.members.find(m=>m.id===s.id)!
      const side=teamFor(room.settings.mode,member.seat)
      if(room.members.some(m=>m.seat<member.seat && teamFor(room.settings.mode,m.seat)===side && sessions.get(m.id)?.socket))
        throw Error('Only the team captain can coach')
      host(room,{type:'hostCoach',seat:member.seat,action:msg.action})
      return
    }
    if(msg.type==='reopen'){
      if(!room || room.host!==s.id || room.phase!=='final')throw Error('Only the host can reopen the room')
      lobby.reopen(room,Date.now())
      games.delete(room)
      announce(room)
      return
    }
    const current=lobby.act(s.id,msg,Date.now())
    if(!room){
      sessions.set(s.id,s)
      shareProof(s,current)
      send(ws,{type:'ticket',ticket:s.ticket})
    }
    if(msg.type!=='start' && !(msg.type==='rematch' && current.phase==='countdown')){
      announce(current);return
    }
    const run={count:Math.ceil(countdownMs/1000),last:clock()}
    games.set(current,run)
    announce(current)
    broadcast(current,{type:'count',seconds:run.count})
    host(current,{type:'hostStart',settings:current.settings})
  }
  function attach(ws:HubPort,isGuest=false){
    if(closed || ports.size>=128){
      ws.close(1013,'Server busy')
      return {receive(){},disconnect(){}}
    }
    const s:Session={id:crypto.randomUUID?.()??token(18),socket:ws,ticket:token(24)}
    let period=Date.now(),count=0
    const hello=setTimeout(()=>{if(!lobby.roomOf(s.id))ws.close(1008,'Room required')},10_000)
    ports.set(ws,hello)

    function onMessage(text:string){
      if(closed || s.socket!==ws || ws.readyState!==open)return
      if(Date.now()-period>=1000){period=Date.now();count=0}
      const limit=lobby.roomOf(s.id)?.host===s.id?maxFrame:2048
      if(++count>300 || typeof text!=='string' || text.length>limit ||
        (text.length*3>limit && encoder.encode(text).length>limit)){
        ws.close(1008,'Invalid traffic');return
      }
      try{
        const msg=JSON.parse(text) as ClientMessage
        if(roomCode && isGuest && msg?.type==='resume' && typeof msg.ticket==='string' && msg.ticket &&
           lobby.rooms.get(roomCode)?.members.some(m=>!sessions.get(m.id)?.ticket && m.proof)){
          void ticketProof(msg.ticket).then(proof=>{
            if(!closed && s.socket===ws && ws.readyState===open)receive(s,msg,true,proof)
          }).catch(()=>{
            send(ws,{type:'error',message:codeError,fatal:true})
            ws.close()
          })
        }else receive(s,msg,isGuest)
      }catch(e){
        const fatal=!lobby.roomOf(s.id)
        const message=e instanceof SyntaxError?'Invalid message':e instanceof Error?e.message:'Room error'
        send(ws,{type:'error',message,fatal})
        if(fatal)ws.close()
      }
    }
    function disconnect(){
      clearTimeout(hello)
      ports.delete(ws)
      if(closed || s.socket!==ws)return
      s.socket=undefined
      const room=lobby.roomOf(s.id)
      if(!room || room.phase==='lobby'||room.phase==='final'){leave(s);return}
      if(room.host===s.id){
        const run=games.get(room)
        if(run)lostHost(room,run,s.id)
        return
      }
      host(room,{type:'hostSeat',seat:room.members.find(m=>m.id===s.id)!.seat,connected:false})
    }
    return {receive:onMessage,disconnect}
  }
  function advance(room:Room,run:Running,now:number){
    if(run.ended!=null){
      if(now-run.ended>15*60_000)expire(room,'Finished room closed')
      return
    }
    if(now-run.last>20_000){hostStopped(room,run,'Host stopped responding. Back to the room.');return}
    if(room.phase==='countdown' && run.start!=null){
      const seconds=Math.max(0,Math.ceil((run.start-now)/1000))
      if(seconds!==run.count){run.count=seconds;broadcast(room,{type:'count',seconds})}
      if(seconds)return
      delete room.migrating
      room.phase='playing'
      announce(room)
      host(room,{type:'hostPlay'})
    }
  }
  const timer=setInterval(()=>{
    const now=clock()
    for(const [room,run] of games){
      try{advance(room,run,now)}
      catch(error){console.error('Match stopped',error);expire(room,'Match stopped. Please create a new room.')}
    }
  },40)
  let seq=0
  const ping=setInterval(()=>{
    ++seq
    for(const room of lobby.rooms.values()){
      const ms:(number|null)[]=[]
      for(const m of room.members){
        const s=sessions.get(m.id)
        if(!s?.socket){ms[m.seat]=null;continue}
        const time=clock()
        // Keep a slow round trip measurable beyond the polling interval.
        // Expire an unanswered probe instead of showing old green bars.
        if(s.probe && time-s.probe.time>=5000){
          delete s.ms
          delete s.probe
        }
        ms[m.seat]=s.ms??null
        if(s.probe)continue
        s.probe={seq,time}
        send(s.socket,{type:'ping',seq})
      }
      broadcast(room,{type:'latency',ms})
    }
  },1200)
  const heartbeat=setInterval(()=>{
    for(const room of lobby.expire(Date.now()))expire(room,'Room expired')
  },10_000)
  return {
    attach,
    close(){
      if(closed)return
      closed=true
      clearInterval(timer);clearInterval(heartbeat);clearInterval(ping)
      for(const [port,hello] of ports){
        clearTimeout(hello)
        port.terminate()
      }
      ports.clear()
      sessions.clear()
      games.clear()
      lobby.clear()
    },
  }
}
