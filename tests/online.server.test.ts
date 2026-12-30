import assert from 'node:assert/strict'
import { on, once } from 'node:events'
import { test, type TestContext } from 'node:test'
import { WebSocket } from 'ws'
import { createRoomServer } from '../src/online/server.ts'
import { MatchDriver } from '../src/online/driver.ts'
import { protocol, socketPath, type ClientMessage, type ServerMessage } from '../src/online/protocol.ts'
import { readFrame } from '../src/online/match.ts'
import { neutral, type Multiplayer } from '../src/shared.ts'
import type { Game } from '../src/game/model.ts'

type Message<K>=Extract<ServerMessage,{type:K}>

// Simulate the host worker on the socket selected by the relay. It must keep
// serving the other players while a test is reading only the guest's socket.
function browserHost(socket:WebSocket){
  let host=false
  let timer:ReturnType<typeof setInterval>|undefined
  function stop(){clearInterval(timer);timer=undefined}
  const driver=new MatchDriver(reply=>{
    if(reply.type==='hostFrame' && reply.final)stop()
    if(socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify(reply))
  })
  socket.once('close',stop)
  socket.on('message',data=>{
    const msg:ServerMessage=JSON.parse(data.toString())
    if(msg.type==='room'){
      host=msg.room.host===msg.id
      if(!host || msg.room.phase==='lobby')stop()
      return
    }
    if(msg.type!=='hostStart' && msg.type!=='hostPlay' && msg.type!=='hostInput' &&
        msg.type!=='hostCoach' && msg.type!=='hostSeat')return
    assert.ok(host,'Only the room host receives simulation commands')
    if(msg.type==='hostStart')stop()
    driver.receive(msg)
    if(msg.type==='hostPlay'){
      assert.equal(timer,undefined)
      let last=performance.now()
      timer=setInterval(()=>{
        const now=performance.now()
        driver.advance(Math.min(250,now-last))
        last=now
      },8)
    }
  })
}

// A real transport on a private ephemeral port. Each client sees only the
// packets delivered to its socket and reconstructs its own game.
async function setup(t:TestContext){
  const server=createRoomServer({html:Buffer.from('test game'),countdownMs:100})
  t.after(()=>server.close())
  server.http.listen(0,'127.0.0.1')
  await once(server.http,'listening')
  const address=server.http.address()
  assert.ok(address && typeof address!=='string')
  const url='ws://127.0.0.1:'+address.port+socketPath

  async function connect(){
    const socket=new WebSocket(url)
    await once(socket,'open')
    browserHost(socket)
    const packets=on(socket,'message',{close:['close'],signal:t.signal})
    const send=(msg:ClientMessage)=>socket.send(JSON.stringify(msg))
    let game:Game|undefined
    async function next<K extends ServerMessage['type']>(type:K,accept?:(value:Message<K>)=>boolean){
      while(true){
        const {done,value}=await packets.next()
        assert.ok(!done,'Socket closed while waiting for '+type)
        const msg:ServerMessage=JSON.parse(value[0].toString())
        if(msg.type==='frame')game=readFrame(game,msg.data)
        if(msg.type==='error' && type!=='error')assert.fail(msg.message)
        if(msg.type===type && (!accept || accept(msg as Message<K>)))return msg as Message<K>
      }
    }
    async function frame(accept:(game:Game)=>boolean=()=>true){
      await next('frame',()=>accept(game!))
      return game!
    }
    return {socket,send,next,frame}
  }
  async function enter(action:Extract<ClientMessage,{type:'join'|'create'|'resume'}>){
    const client=await connect()
    client.send(action)
    const {ticket}=await client.next('ticket')
    const {room,id}=await client.next('room')
    assert.ok(!JSON.stringify(room).includes(ticket))
    return {...client,room,id,ticket}
  }
  const create=(mode:Multiplayer)=>enter({type:'create',version:protocol,mode})
  const join=(code:string)=>enter({type:'join',version:protocol,code})
  const resume=(code:string,ticket:string)=>enter({type:'resume',version:protocol,code,ticket})
  return {connect,create,join,resume}
}

test('hosted rooms enforce the configured web origins and optional download access',{timeout:10_000},async t=>{
  const html=Buffer.from('game')
  for(const origins of ['','*','https://good.example/path','file:///']){
    assert.throws(()=>createRoomServer({html,origins}))
  }
  const server=createRoomServer({html,origins:'https://court.example, https://play.example:9443, null'})
  t.after(()=>server.close())
  server.http.listen(0,'127.0.0.1')
  await once(server.http,'listening')
  const address=server.http.address()
  assert.ok(address && typeof address!=='string')
  for(const origin of ['https://court.example','https://play.example:9443','null','https://play.example',
    'http://court.example','https://different.example',undefined]){
    const socket=new WebSocket('ws://127.0.0.1:'+address.port+socketPath,{origin})
    if(origin && ['https://court.example','https://play.example:9443','null'].includes(origin)){
      await once(socket,'open')
      socket.close()
    }else await assert.rejects(once(socket,'open'),/401/)
  }
})

test('away coaching follows the connected captain, including during a disconnect',{timeout:10_000},async t=>{
  const {create,join,resume}=await setup(t)
  const host=await create('duos'),code=host.room.code,home=await join(code)
  const a=await join(code),b=await join(code)
  const plan={type:'coach',action:{kind:'plan',tactic:'alley'}} as const
  a.send(plan)
  assert.match((await a.next('error')).message,/not in play/i)
  for(const p of [host,home,a,b])p.send({type:'ready',ready:true})
  await host.next('room',m=>m.room.members.every(p=>p.ready))
  host.send({type:'start'})
  await b.next('room',m=>m.room.phase==='playing')
  b.send(plan)
  assert.match((await b.next('error')).message,/captain/i)
  a.send({type:'coach',action:{kind:'plan',tactic:'attack'}})
  await b.frame(g=>g.tactics[1]==='attack')
  a.socket.terminate()
  await b.frame(g=>!g.seats![2].connected)
  b.send(plan)
  await b.frame(g=>g.tactics[1]==='alley')
  const captain=await resume(code,a.ticket)
  await captain.frame(g=>g.tactics[1]==='alley')
  b.send(plan)
  assert.match((await b.next('error')).message,/captain/i)
  captain.send({type:'coach',action:{kind:'plan',tactic:'pressure'}})
  await b.frame(g=>g.tactics[1]==='pressure')
})

test('socket rejects invalid requests and isolates a bad connection from a valid lobby',{timeout:10_000},async t=>{
  const {connect,create,join}=await setup(t)
  const host=await create('versus'),code=host.room.code
  for(const [raw,expected] of [
    ['{',/invalid/i],
    [JSON.stringify({type:'join',code,version:'alpha.1'}),/version/i],
    [JSON.stringify({type:'join',code:'000000',version:protocol}),/expired/i],
    [JSON.stringify({type:'start'}),/join/i],
  ] as const){
    const bad=await connect()
    bad.socket.send(raw)
    const error=await bad.next('error')
    assert.match(error.message,expected)
    assert.equal(error.fatal,true)
  }
  const friend=await join(code)
  assert.deepEqual(friend.room.members.map(m=>m.id),[host.id,friend.id])
  assert.notEqual(friend.ticket,host.ticket)
  for(const [msg,expected] of [
    [{type:'join',version:protocol,code},/already in/i],
    [{type:'seat',seat:0},/taken/i],
    [{type:'settings',patch:{quarter:15}},/host/i],
    [{type:'settings',patch:{home:13}},/captain/i],
    [{type:'start'},/host/i],
  ] as const){
    friend.send(msg)
    const error=await friend.next('error')
    assert.match(error.message,expected)
    assert.ok(!error.fatal)
  }
  friend.send({type:'settings',patch:{away:13}})
  assert.equal((await host.next('room',m=>m.room.settings.away===13)).room.host,host.id)
  friend.send({type:'leave'})
  const vacant=await host.next('room',m=>m.room.members.length===1)
  assert.equal(vacant.room.members[0].id,host.id)
  assert.equal((await join(code)).room.members[1].seat,1)
})

for(const mode of ['versus','coop','duos'] as const)
  test(mode+' shares countdown, opening possession, teams and authenticated input across sockets',{timeout:10_000},async t=>{
    const {create,join,connect}=await setup(t)
    const host=await create(mode),code=host.room.code
    const clients=[host]
    while(clients.length<(mode==='duos'?4:2))clients.push(await join(code))
    const last=clients.at(-1)!
    const away=mode==='coop'?host:mode==='versus'?clients[1]:clients[2]
    host.send({type:'settings',patch:{quarter:30,court:'school',benny:mode!=='versus'}})
    await away.next('room',m=>m.room.settings.court==='school')
    away.send({type:'settings',patch:{away:13}})
    await host.next('room',m=>m.room.settings.away===13)
    for(const client of clients)client.send({type:'ready',ready:true})
    await host.next('room',m=>m.room.members.every(p=>p.ready))
    host.send({type:'start'})
    // Both messages arrive before the timer can step the simulation.
    host.send({type:'input',seq:1,input:{...neutral(),shoot:true}})
    for(const client of clients){
      const {room}=await client.next('room',m=>m.room.phase==='countdown')
      assert.deepEqual(room.members.map(m=>m.id),clients.map(c=>c.id))
      assert.equal((await client.next('count')).seconds,1)
    }
    const opening=await Promise.all(clients.map(c=>c.frame()))
    for(const g of opening){
      assert.deepEqual(g,opening[0])
      assert.equal(g.tick,0)
      assert.equal(g.setup.court,'school')
      assert.equal(g.setup.away,13)
      assert.equal(g.ref.config.quarter,30)
      assert.equal(g.ref.phase,mode==='versus'?'opening':'inbound')
      assert.equal(g.ball.holder,mode==='versus'?0:1)
      assert.equal(g.seats!.length,clients.length)
    }
    for(const client of clients){
      assert.equal((await client.next('count')).seconds,0)
      await client.next('room',m=>m.room.phase==='playing')
      const live=await client.frame()
      assert.equal(live.tick,4)
      assert.equal(live.attempting,false)
      assert.deepEqual(live.inputs[0],neutral())
    }
    const late=await connect()
    late.send({type:'join',code,version:protocol})
    assert.match((await late.next('error')).message,/started/i)
    // Clients cannot select a different seat by writing a seat into an input.
    last.socket.send(JSON.stringify({type:'input',seq:1,seat:0,input:{...neutral(),x:-.75}}))
    const live=await Promise.all(clients.map(c=>c.frame(g=>g.inputs.at(-1)?.x===-.75)))
    for(const g of live){
      assert.deepEqual(g,live[0])
      assert.equal(g.inputs[0].x,0)
    }
  })

test('the relay rejects guest frames and only the host can advance the game',{timeout:10_000},async t=>{
  const {create,join}=await setup(t)
  const host=await create('versus'),friend=await join(host.room.code)
  for(const p of [host,friend])p.send({type:'ready',ready:true})
  await host.next('room',m=>m.room.members.every(p=>p.ready))
  host.send({type:'start'})
  await friend.next('room',m=>m.room.phase==='playing')
  const {data}=await friend.next('frame')
  friend.send({type:'hostFrame',data,final:true})
  const denied=await friend.next('error')
  assert.match(denied.message,/host/i)
  assert.ok(!denied.fatal)
  friend.send({type:'input',seq:1,input:{...neutral(),x:.5}})
  const live=await host.frame(g=>g.inputs[1].x===.5)
  assert.ok(live.tick>data.tick)
  assert.deepEqual(await friend.frame(g=>g.inputs[1].x===.5),live)
})

test('disconnect enables CPU cover, a private ticket restores the guest and leaving gives up the seat',{timeout:10_000},async t=>{
  const {create,join,resume,connect}=await setup(t)
  const host=await create('versus'),code=host.room.code
  const friend=await join(code)
  host.send({type:'ready',ready:true})
  friend.send({type:'ready',ready:true})
  await host.next('room',m=>m.room.members.every(p=>p.ready))
  host.send({type:'start'})
  await friend.next('room',m=>m.room.phase==='playing')
  friend.send({type:'input',seq:42,input:{...neutral(),x:.5}})
  await host.frame(g=>g.inputs[1].x===.5)
  friend.socket.terminate()
  const cpu=await host.frame(g=>!g.seats![1].connected)
  assert.deepEqual(cpu.inputs[1],neutral())
  const returning=await resume(code,friend.ticket)
  assert.equal(returning.id,friend.id)
  assert.equal(returning.room.host,host.id)
  assert.notEqual(returning.ticket,friend.ticket)
  const restored=await returning.frame()
  assert.ok(restored.tick>=cpu.tick)
  assert.ok(restored.seats![1].connected)
  assert.deepEqual(restored.inputs[1],neutral())
  const stale=await connect()
  stale.send({type:'resume',code,version:protocol,ticket:friend.ticket})
  assert.match((await stale.next('error')).message,/rejoin/i)
  returning.send({type:'input',seq:15,input:{...neutral(),x:-1}})
  await host.frame(g=>g.inputs[1].x===-1)
  // A browser may reconnect before the server gets the old close event.
  const replacement=await resume(code,returning.ticket)
  const replaced=await replacement.frame()
  assert.deepEqual(replaced.inputs[1],neutral())
  replacement.send({type:'input',seq:1,input:{...neutral(),x:.25}})
  await host.frame(g=>g.inputs[1].x===.25)
  replacement.send({type:'leave'})
  const {room}=await host.next('room',m=>m.room.members.length===1)
  assert.equal(room.host,host.id)
  assert.equal(room.members[0].seat,0)
  assert.ok((await host.frame(g=>!g.seats![1].connected)).seats![0].connected)
})

for(const exit of ['leave','disconnect'] as const)
  test('host '+exit+' hands a frozen match to the guest, then resumes on the same clock',{timeout:10_000},async t=>{
    const {create,join,resume}=await setup(t)
    const host=await create('versus'),code=host.room.code,friend=await join(code)
    for(const p of [host,friend])p.send({type:'ready',ready:true})
    await host.next('room',m=>m.room.members.every(p=>p.ready))
    host.send({type:'start'})
    const before=await friend.frame(g=>g.tick>=32)
    if(exit==='leave')host.send({type:'leave'})
    else host.socket.terminate()
    const {room}=await friend.next('room',m=>!!m.room.migrating)
    assert.equal(room.phase,'countdown')
    assert.equal(room.code,code)
    assert.equal(room.host,friend.id)
    const frozen=await friend.frame()
    assert.ok(frozen.tick>=before.tick)
    assert.equal(frozen.setup.seed,before.setup.seed)
    assert.deepEqual(frozen.ref.score,before.ref.score)
    assert.deepEqual(frozen.seats!.map(s=>s.connected),[false,true])
    assert.deepEqual(frozen.inputs,[neutral(),neutral()])
    const active=await friend.next('room',m=>m.room.phase==='playing')
    assert.ok(!active.room.migrating)
    const live=await friend.frame()
    assert.equal(live.tick,frozen.tick+4)
    if(exit==='disconnect'){
      const back=await resume(code,host.ticket)
      assert.equal(back.room.host,friend.id)
      const g=await back.frame()
      assert.ok(g.seats!.every(s=>s.connected))
      assert.equal(g.setup.seed,before.setup.seed)
    }else assert.deepEqual(room.members.map(m=>m.id),[friend.id])
  })
