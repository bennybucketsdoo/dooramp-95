import type { Game } from '../game/model.ts'
import type { Input } from '../shared.ts'
import { protocol, socketPath, codeAlphabet, type BrowserBackup, type ClientMessage, type Room, type ServerMessage, type HostCommand, type HostReply } from './protocol.ts'

const storageKey='dooramp95.rooms.v1'
const resumeKey='dooramp95.match.'+protocol
const internet='auto'
export function serverAddress(value:string){
  const raw=value.trim()
  if(raw.toLowerCase()===internet)return internet
  if(!raw)throw Error('Enter the room server address')
  const url=new URL(raw.includes('://')?raw:'http://'+raw)
  if(url.protocol==='ws:')url.protocol='http:'
  if(url.protocol==='wss:')url.protocol='https:'
  if(!['http:','https:'].includes(url.protocol) || url.username || url.password ||
      !['/',socketPath,'/dooramp-95.html'].includes(url.pathname))throw Error('Enter a valid server address')
  return url.origin
}
export function invite(server:string,code:string){
  if(server!==internet)return server+'/#room='+code
  // Never share a local filename, private search parameters or a rejoin ticket.
  const page=globalThis.location
  if(!page || !/^https?:$/.test(page.protocol))return code
  return page.origin+page.pathname+'#room='+code+'&service=auto'
}
export function parseInvite(text:string,current:string){
  const raw=text.trim(),url=raw.includes('://')?new URL(raw):undefined
  const params=url && new URLSearchParams(url.hash.slice(1))
  const code=(params?params.get('room')??'':raw).toUpperCase()
  if(code.length!==6 || ![...code].every(c=>codeAlphabet.includes(c)))throw Error('Use a six-character code or invite link')
  if(url && params?.get('service')===internet){
    if(!/^https?:$/.test(url.protocol)||url.username||url.password)throw Error('Invalid invite')
    return {code,address:internet}
  }
  return {code,address:url?serverAddress(raw):current}
}
function initialAddress(){
  const configured=globalThis.document?.querySelector?.<HTMLMetaElement>('meta[name="dooramp-relay"]')?.content
  if(configured==='self')return globalThis.location.origin
  if(configured)return serverAddress(configured)
  if(globalThis.location?.protocol==='file:'){
    // A downloaded game displays only the rejoin code. A previous Internet
    // invite may have overridden a LAN address saved on this device.
    if(savedSeat()?.address===internet)return internet
    try{return serverAddress(localStorage.getItem(storageKey)??'')}catch{/* Optional on disk. */}
  }
  return internet
}

// Keep the rotating credential in this tab, scoped to the original room
// and transport. An invite link must never contain the seat credential.
interface SavedSeat {address:string;code:string;ticket:string;until:number}
function savedSeat():SavedSeat|undefined{
  try{
    const s=JSON.parse(sessionStorage.getItem(resumeKey)??'null') as SavedSeat|null
    if(s && s.until>Date.now() && typeof s.ticket==='string' && s.ticket &&
       s.address===serverAddress(s.address) && s.code===parseInvite(s.code,s.address).code)return s
  }catch{/* Storage is optional in embedded and downloaded games. */}
}

export type Hello=Extract<ClientMessage,{type:'create'|'join'|'resume'}>
export interface RoomSocket {
  readonly readyState:number
  readonly bufferedAmount:number
  onopen:((event:Event)=>void)|null
  onmessage:((event:MessageEvent)=>void)|null
  onclose:((event:CloseEvent)=>void)|null
  send(data:string):void
  close():void
}
export class OnlineClient {
  address=initialAddress()
  room?:Room
  latest?:Game
  pings:(number|null)[]=[]
  get ping(){return this.pings[this.member?.seat??-1]??null}
  get migrating(){return !!this.room?.migrating}
  id=''
  countdown=0
  connecting=false
  reconnecting=false
  error=''
  onMessage?:(event:ServerMessage)=>void
  createWorker?:()=>Worker
  openInternet?:(hello:Hello,backup?:BrowserBackup)=>RoomSocket
  private worker?:Worker
  get hosting(){return !!this.worker}
  private stopWorker(){
    this.worker?.terminate()
    this.worker=undefined
  }
  private drive(cmd:HostCommand){
    if(!this.host)return
    if(cmd.type==='hostStart'){
      this.stopWorker()
      try{
        const worker=this.worker=this.createWorker!()
        worker.onmessage=({data}:MessageEvent<HostReply>)=>{
          if(this.worker!==worker)return
          this.send(data)
          if(data.type==='hostFailed'||data.type==='hostFrame' && data.final)this.stopWorker()
        }
        worker.onerror=()=>{
          if(this.worker!==worker)return
          this.stopWorker()
          this.send({type:'hostFailed'})
        }
      }catch{this.send({type:'hostFailed'});return}
    }
    this.worker?.postMessage(cmd)
  }
  private socket?:RoomSocket
  private ticket=''
  private saved=savedSeat()
  private seq=0
  private lastInput=''
  private retry?:ReturnType<typeof setTimeout>
  private attempts=0
  private deadline?:ReturnType<typeof setTimeout>
  get member(){return this.room?.members.find(m=>m.id===this.id)}
  get host(){return !!this.room && this.room.host===this.id}
  get link(){return this.room?invite(this.address,this.room.code):''}
  get rejoinLink(){
    const s=this.saved
    return s && s.until>Date.now()?invite(s.address,s.code):''
  }
  private remember(seat?:SavedSeat){
    this.saved=seat
    try{
      if(seat)sessionStorage.setItem(resumeKey,JSON.stringify(seat))
      else sessionStorage.removeItem(resumeKey)
    }catch{/* Keep the in-memory ticket when browser storage is disabled. */}
  }
  setAddress(text:string){
    const address=serverAddress(text)
    this.address=address
    if(globalThis.location?.protocol==='file:'){
      try{localStorage.setItem(storageKey,address)}catch{/* Session only. */}
    }
  }
  join(text:string){
    const {code,address}=parseInvite(text,this.address)
    this.address=address
    if(this.saved && this.saved.address===address && this.saved.code===code && this.saved.until>Date.now())
      this.connect({type:'resume',version:protocol,code,ticket:this.saved.ticket})
    else this.connect({type:'join',version:protocol,code})
  }
  create(mode:Extract<Hello,{type:'create'}>['mode']){
    this.connect({type:'create',version:protocol,mode})
  }
  send(msg:ClientMessage){
    if(this.socket?.readyState!==1)return
    // Local controls reach the simulation without a network round trip.
    if(this.worker && this.member && msg.type==='input'){
      this.drive({type:'hostInput',seat:this.member.seat,packet:msg})
      return
    }
    if(this.socket.bufferedAmount>1024*1024){this.socket.close();return}
    this.socket.send(JSON.stringify(msg))
  }
  input(input:Input){
    if(this.room?.phase!=='playing'||this.reconnecting||this.migrating)return
    const next=JSON.stringify(input)
    if(next===this.lastInput)return
    this.lastInput=next
    this.send({type:'input',seq:++this.seq,input})
  }
  private fail(message:string){
    this.close(false)
    this.error=message
    this.onMessage?.({type:'error',message,fatal:true})
  }
  private connect(hello:Hello){
    if(this.socket)return
    this.error=''
    this.connecting=true
    this.lastInput=''
    this.seq=0
    let ws:RoomSocket
    const direct=this.address===internet
    try{
      // A newly rejoined seat may know the room before receiving its first
      // full frame. Never let an empty snapshot restart a live match.
      const hasBaseline=!!this.latest || (this.room?.phase==='countdown' && !this.migrating)
      const backup=hasBaseline && hello.type==='resume' && this.room && this.id && !this.host && this.reconnecting
        ?{room:this.room,id:this.id,game:this.latest}:undefined
      ws=direct?this.openInternet!(hello,backup):new WebSocket(this.address.replace(/^http/,'ws')+socketPath)
    }catch{this.fail(direct?'Internet rooms need WebRTC. Try another browser.':'Cannot connect. Check the server address and HTTPS.');return}
    this.socket=ws
    this.deadline=setTimeout(()=>{if(this.socket===ws)ws.close()},direct?22_000:7000)
    ws.onopen=()=>{if(this.socket===ws)this.send(hello)}
    ws.onmessage=e=>{
      if(this.socket!==ws)return
      try{
        const msg=JSON.parse(e.data) as ServerMessage
        if(msg.type==='ping'){this.send({type:'pong',seq:msg.seq});return}
        if(msg.type==='latency'){this.pings=msg.ms;return}
        if(msg.type==='handoff'){ws.close();return}
        if(msg.type==='hostStart'||msg.type==='hostPlay'||msg.type==='hostInput'||msg.type==='hostCoach'||msg.type==='hostSeat'){
          this.drive(msg);return
        }
        if(msg.type==='ticket'){this.ticket=msg.ticket;return}
        if(msg.type==='room'){
          clearTimeout(this.deadline)
          if(msg.room.phase==='countdown' && (msg.room.migrating || this.room?.phase!=='countdown')){
            this.lastInput=''
            if(!msg.room.migrating)this.latest=undefined
          }
          if(this.room?.host!==msg.room.host)this.pings=[]
          if(msg.room.host!==msg.id)this.stopWorker()
          this.id=msg.id
          this.room=msg.room
          if(msg.room.phase==='lobby'||msg.room.phase==='final'){
            this.latest=undefined
            this.stopWorker()
            this.countdown=0
          }
          if(msg.room.phase==='countdown'||msg.room.phase==='playing'){
            this.remember({address:this.address,code:msg.room.code,ticket:this.ticket,until:Date.now()+3*60*60_000})
          }else if(this.saved)this.remember()
          this.attempts=0
          this.connecting=this.reconnecting=false
          this.error=''
        }
        if(msg.type==='count'){
          this.countdown=msg.seconds
          if(!msg.seconds)this.lastInput=''
        }
        if(msg.type==='error'){
          if(msg.fatal){
            if(hello.type==='resume'||this.room)this.remember()
            this.fail(msg.message);return
          }
          this.error=msg.message
        }
        this.onMessage?.(msg)
      }catch{this.fail('Invalid match update. Check the game version.')}
    }
    ws.onclose=e=>{
      if(this.socket!==ws)return
      this.socket=undefined
      clearTimeout(this.deadline)
      this.stopWorker()
      if(this.ticket && this.room && ['playing','countdown'].includes(this.room.phase) && ++this.attempts<=7){
        this.reconnecting=true
        const hello:Hello={type:'resume',version:protocol,code:this.room.code,ticket:this.ticket}
        // One directory ID elects the new browser host. Stagger attempts so
        // that connected players with the lowest seat numbers try first.
        const rank=this.room.members.filter(m=>m.id!==this.room!.host && m.seat<(this.member?.seat??0) &&
          this.latest?.seats?.[m.seat]?.connected!==false).length
        const delay=direct && this.attempts===1 ? (this.host?1800:420+rank*450) : Math.min(3500,this.attempts*550)
        this.retry=setTimeout(()=>this.connect(hello),delay)
      }else this.fail(this.room?(this.rejoinLink?'Connection lost. Select Rejoin Game.':'Room connection lost'):
        direct?e.reason||'Could not connect. Check the code or try another network.':
        'Server unavailable. Check the address or start a server.')
    }
  }
  close(leave=true){
    this.stopWorker()
    clearTimeout(this.deadline);clearTimeout(this.retry)
    if(leave && this.room){
      this.remember()
      this.send({type:'leave'})
    }
    const ws=this.socket
    this.socket=undefined
    ws?.close()
    this.room=undefined
    this.latest=undefined
    this.pings=[]
    this.ticket=this.id=this.error=''
    this.attempts=this.countdown=0
    this.connecting=this.reconnecting=false
  }
}
