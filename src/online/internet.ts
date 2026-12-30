// PeerJS Cloud introduces the browsers. The host owns a private room and
// sends each guest the same ordered updates as the optional WebSocket server.
import { Peer, type DataConnection } from 'peerjs'
import type { Hello, RoomSocket } from './client.ts'
import { createHub, type HubPort } from './hub.ts'
import { codeAlphabet, type BrowserBackup } from './protocol.ts'
import { maxPacket, packetReader, sendPacket } from './packets.ts'

const prefix='dooramp95-room-'
const label='dooramp95'
const unavailable='Room service unavailable. Check your Internet connection.'
const noRoom='Room not found. Check the code and that the host is online.'
const blocked='Could not reach the host. Try another network or room service.'
const random=(length:number)=>Array.from(crypto.getRandomValues(new Uint8Array(length)),
  byte=>codeAlphabet[byte%codeAlphabet.length]).join('')

type Hub=ReturnType<typeof createHub>
type Session=ReturnType<Hub['attach']>

// Each channel is reliable and ordered. A dropped or oversized update ends
// this connection so rejoining always starts with a fresh, complete frame.
function channel(conn:DataConnection,limit:number,opened:(port:HubPort)=>Session,
                 closed?:(dispose:()=>void)=>void){
  let session:Session|undefined,done=false
  const read=packetReader(limit)
  const timer=setTimeout(close,20_000)
  function close(){
    if(done)return
    done=true
    clearTimeout(timer)
    closed?.(close)
    session?.disconnect()
    conn.close()
  }
  const port:HubPort={
    get readyState(){return !done && conn.open?1:3},
    get bufferedAmount(){return conn.dataChannel?.bufferedAmount??0},
    send(text){
      if(!conn.open || done)return
      try{sendPacket(text,chunk=>conn.send(chunk))}catch{close()}
    },
    close(){setTimeout(close,100)}, // Let a final notice reach the guest.
    terminate:close,
  }
  conn.on('open',()=>{
    clearTimeout(timer)
    if(!done)session=opened(port)
  })
  conn.on('data',part=>{
    if(!session || done)return
    try{
      const text=read(part)
      if(text!==undefined)session.receive(text)
    }catch{close()}
  })
  conn.on('iceStateChanged',state=>{if(state==='disconnected')close()})
  conn.on('error',close)
  conn.on('close',close)
  return close
}

export function openInternet(hello:Hello,backup?:BrowserBackup):RoomSocket{
  let peer:Peer,hub:Hub|undefined,local:Session|undefined,remote:HubPort|undefined
  let state=0,retry:ReturnType<typeof setTimeout>|undefined,retries=0
  // A guest that loses its host first tries the same unique directory
  // registration. If occupied, rejoin the existing host with our own ticket.
  const candidate=hello.type==='resume' && backup?.room.code===hello.code && !!backup.id
  let hosting=hello.type==='create'||candidate
  const pending=new Set<()=>void>()
  function finish(reason=''){
    if(state===3)return
    state=3
    clearTimeout(retry)
    local?.disconnect()
    const active=peer
    const release=()=>{
      hub?.close()
      for(const close of pending)close()
      active.destroy()
    }
    // Let a voluntary handoff notice leave the channel before shutdown.
    if(hub)setTimeout(release,180)
    else release()
    socket.onclose?.(new CloseEvent('close',{reason}))
  }
  function deliver(text:string){
    if(state===1)socket.onmessage?.(new MessageEvent('message',{data:text}))
  }
  const socket:RoomSocket={
    get readyState(){return state},
    get bufferedAmount(){return remote?.bufferedAmount??0},
    onopen:null,onclose:null,onmessage:null,
    send(text){
      if(state!==1)return
      if(local)local.receive(text)
      else remote?.send(text)
    },
    close:()=>finish(hosting?unavailable:blocked),
  }
  function ready(){
    state=1
    socket.onopen?.(new Event('open'))
  }
  function start(code:string,attempt:number){
    const id=hosting?prefix+code:'dooramp95-guest-'+random(24)
    const current=peer=new Peer(id,{secure:true,token:random(32)})
    current.on('call',call=>call.close())
    current.on('connection',conn=>{
      if(current!==peer || state!==1 || !hub || conn.label!==label || !conn.reliable ||
         conn.serialization!=='raw' || pending.size>=8){conn.close();return}
      // Untrusted guests can send only the small client commands, never frames.
      pending.add(channel(conn,2048,port=>hub!.attach(port,true),dispose=>pending.delete(dispose)))
    })
    current.on('open',()=>{
      if(current!==peer || state===3)return
      retries=0
      if(state===1)return // Signaling recovered without interrupting play.
      if(hosting){
        hub=createHub({roomCode:code,backup:backup && hello.type==='resume'?{...backup,ticket:hello.ticket}:undefined})
        backup=undefined
        local=hub.attach({
          get readyState(){return state},bufferedAmount:0,
          send(text){queueMicrotask(()=>deliver(text))},
          close(){queueMicrotask(()=>finish())},terminate:()=>finish(),
        })
        ready()
      }else{
        const conn=current.connect(prefix+code,{label,reliable:true,serialization:'raw'})
        const dispose=channel(conn,maxPacket,port=>{
          remote=port
          ready()
          return {receive:deliver,disconnect:()=>finish()}
        })
        pending.add(dispose)
        conn.on('error',()=>{if(state===0)finish(blocked)})
      }
    })
    current.on('error',error=>{
      if(current!==peer)return
      // A replacement may have claimed the room while this browser lost
      // signaling. Stop the old simulation and rejoin the new owner.
      if(state===1 && hosting && error.type==='unavailable-id'){finish();return}
      if(state!==0)return
      if(candidate && hosting && error.type==='unavailable-id'){
        hosting=false
        current.destroy()
        start(code,attempt+1)
        return
      }
      if(hosting && error.type==='unavailable-id' && attempt<4){
        current.destroy()
        start(random(6),attempt+1)
        return
      }
      finish(error.type==='peer-unavailable'?noRoom:unavailable)
    })
    current.on('disconnected',()=>{
      if(current!==peer || state!==1 || !hosting)return
      // An existing game can keep running while the directory is offline.
      // Register the same code again for new guests and seat recovery.
      clearTimeout(retry)
      retry=setTimeout(()=>{
        if(state===1 && current.disconnected && !current.destroyed)current.reconnect()
      },Math.min(15_000,1000*2**Math.min(retries++,4)))
    })
  }
  start(hello.type==='create'?random(6):hello.code,0)
  return socket
}
