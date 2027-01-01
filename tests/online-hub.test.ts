import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { createHub } from '../src/online/hub.ts'
import { Match } from '../src/online/match.ts'
import { protocol, type ClientMessage, type ServerMessage } from '../src/online/protocol.ts'
import { createRoomServer } from '../src/online/server.ts'
import { neutral } from '../src/shared.ts'

const code='ABC234'
const create={type:'create',mode:'versus',version:protocol} as const
const join={type:'join',code,version:protocol} as const

// An in-memory browser transport can report a close synchronously.
function connect(hub:ReturnType<typeof createHub>,guest=false){
  const messages:ServerMessage[]=[]
  let disconnect=()=>{}
  const port={
    readyState:1,bufferedAmount:0,
    send(text:string){messages.push(JSON.parse(text))},
    close(){this.readyState=3;disconnect()},
    terminate(){this.close()},
  }
  const connection=hub.attach(port,guest)
  disconnect=connection.disconnect
  function latest<K extends ServerMessage['type']>(type:K){
    const found=messages.filter(m=>m.type===type).at(-1)
    assert.ok(found,'Missing '+type)
    return found as Extract<ServerMessage,{type:K}>
  }
  return {port,latest,messages,send:(msg:ClientMessage)=>connection.receive(JSON.stringify(msg))}
}

test('the host alone determines whether Random can roll Winterdome',t=>{
  t.mock.method(Math,'random',()=>.99999)
  for(const hostWon of [false,true]){
    const hub=createHub({roomCode:code})
    t.after(()=>hub.close())
    const host=connect(hub),guest=connect(hub,true)
    host.send({...create,winterdomeUnlocked:hostWon})
    guest.send({...join,winterdomeUnlocked:!hostWon})
    host.send({type:'settings',patch:{court:'random'}})
    for(const player of [host,guest])player.send({type:'ready',ready:true})
    host.send({type:'start'})
    const cmd=host.latest('hostStart')
    assert.equal(cmd.winterdomeUnlocked,hostWon)
    const game=new Match(cmd.settings,cmd.restore,cmd.winterdomeUnlocked).game
    assert.equal(game.setup.court,hostWon?'winterdome':'hills')
  }
})

test('a browser owns one fixed code and guests can only enter a room the host created',t=>{
  const hub=createHub({roomCode:code})
  t.after(()=>hub.close())
  const outsider=connect(hub,true)
  outsider.send(create)
  assert.equal(outsider.latest('error').fatal,true)
  assert.equal(outsider.port.readyState,3)
  const host=connect(hub)
  host.send(create)
  assert.equal(host.latest('room').room.code,code)
  const duplicate=connect(hub)
  duplicate.send(create)
  assert.equal(duplicate.latest('error').fatal,true)
  const friend=connect(hub,true)
  friend.send(join)
  assert.equal(friend.latest('room').room.host,host.latest('room').id)
  friend.send({type:'start'})
  assert.match(friend.latest('error').message,/host/i)
  host.port.close()
  assert.equal(friend.latest('error').fatal,true)
  assert.equal(friend.port.readyState,3)
  const pending=connect(hub,true)
  hub.close()
  assert.equal(pending.port.readyState,3)
})

test('browser ports restore the original guest seat and resume on a fresh full frame',async t=>{
  const hub=createHub({roomCode:code,countdownMs:0})
  t.after(()=>hub.close())
  const host=connect(hub),guest=connect(hub,true)
  host.send(create)
  guest.send(join)
  for(const player of [host,guest])player.send({type:'ready',ready:true})
  host.send({type:'start'})
  const match=new Match(host.latest('hostStart').settings)
  host.send({type:'hostFrame',data:match.packet(true)})
  await wait(80)
  assert.equal(guest.latest('room').room.phase,'playing')
  const ticket=guest.latest('ticket').ticket
  guest.port.close()
  assert.deepEqual(host.latest('hostSeat'),{type:'hostSeat',seat:1,connected:false})
  const back=connect(hub,true)
  back.send({type:'resume',code,ticket,version:protocol})
  assert.deepEqual(host.latest('hostSeat'),{type:'hostSeat',seat:1,connected:true})
  assert.equal(back.latest('room').id,guest.latest('room').id)
  assert.notEqual(back.latest('ticket').ticket,ticket)
  match.step()
  host.send({type:'hostFrame',data:match.packet()})
  assert.ok(!back.messages.some(m=>m.type==='frame'))
  host.send({type:'hostFrame',data:match.packet(true)})
  assert.deepEqual(back.latest('frame'),host.latest('frame'))
  back.send({type:'input',seq:1,input:neutral()})
  assert.equal(host.latest('hostInput').seat,1)
})

test('latency follows the seat and ignores old pongs without hiding slow round trips',t=>{
  t.mock.timers.enable({apis:['setInterval']})
  let now=0
  const hub=createHub({roomCode:code,clock:()=>now})
  t.after(()=>hub.close())
  const host=connect(hub),guest=connect(hub,true)
  host.send(create)
  guest.send(join)
  t.mock.timers.tick(1200)
  const seq=guest.latest('ping').seq
  assert.deepEqual(guest.latest('latency').ms,[null,null])
  now=9
  host.send({type:'pong',seq})
  now=1200
  t.mock.timers.tick(1200)
  assert.deepEqual(host.latest('latency').ms,[9,null])
  now=1320
  guest.send({type:'pong',seq})
  now=2400
  t.mock.timers.tick(1200)
  assert.deepEqual(host.latest('latency').ms,[9,1320])
  guest.send({type:'pong',seq})
  now=8400
  t.mock.timers.tick(1200)
  assert.deepEqual(guest.latest('latency').ms,[null,null])
})

test('browser handoff restores only the original seats under the same code',async t=>{
  const hub=createHub({roomCode:code,countdownMs:0})
  t.after(()=>hub.close())
  const host=connect(hub),guest=connect(hub,true)
  host.send(create)
  guest.send(join)
  for(const p of [host,guest])p.send({type:'ready',ready:true})
  host.send({type:'start'})
  const match=new Match(host.latest('hostStart').settings)
  host.send({type:'hostFrame',data:match.packet(true)})
  await wait(100)
  const {room,id}=guest.latest('room')
  assert.equal(room.phase,'playing')
  const ticket=host.latest('ticket').ticket,proof=room.members[0].proof
  assert.ok(proof)
  assert.ok(!JSON.stringify(room).includes(ticket))
  host.port.close()
  assert.ok(guest.latest('handoff'))
  const mine=guest.latest('ticket').ticket
  const replacement=createHub({roomCode:code,backup:{room,id,game:match.game,ticket:mine}})
  t.after(()=>replacement.close())
  const owner=connect(replacement)
  owner.send({type:'resume',code,ticket:mine,version:protocol})
  assert.deepEqual(owner.latest('hostStart').restore?.connected,[1])
  assert.equal(owner.latest('room').room.host,id)
  const impostor=connect(replacement,true)
  impostor.send({type:'resume',code,ticket:proof,version:protocol})
  const back=connect(replacement,true)
  back.send({type:'resume',code,ticket,version:protocol})
  await wait(80)
  assert.equal(impostor.latest('error').fatal,true)
  assert.notEqual(back.latest('ticket').ticket,ticket)
  assert.equal(back.latest('room').id,host.latest('room').id)
  assert.deepEqual(owner.latest('hostSeat'),{type:'hostSeat',seat:0,connected:true})
  const replay=connect(replacement,true)
  replay.send({type:'resume',code,ticket,version:protocol})
  await wait(40)
  assert.equal(replay.latest('error').fatal,true)
})

test('a failed live worker and a second disconnect each preserve the last relay update',async t=>{
  const hub=createHub({countdownMs:0})
  t.after(()=>hub.close())
  const players=[connect(hub),connect(hub),connect(hub),connect(hub)]
  const [host,second,third]=players
  host.send({...create,mode:'duos'})
  for(const p of players.slice(1))p.send({...join,code:host.latest('room').room.code})
  for(const p of players)p.send({type:'ready',ready:true})
  host.send({type:'start'})
  const match=new Match(host.latest('hostStart').settings)
  host.send({type:'hostFrame',data:match.packet(true)})
  await wait(80)
  match.step()
  match.game.ref.score=[5,3]
  host.send({type:'hostFrame',data:match.packet()})
  host.send({type:'hostFailed'})
  assert.equal(host.port.readyState,3)
  assert.deepEqual(second.latest('hostStart').restore?.connected,[1,2,3])
  second.port.close()
  const restore=third.latest('hostStart').restore!
  assert.deepEqual(restore.connected,[2,3])
  assert.equal(restore.game.tick,match.game.tick)
  assert.deepEqual(restore.game.ref.score,[5,3])
  assert.ok(third.latest('room').room.migrating)
  const next=new Match(third.latest('hostStart').settings,restore)
  third.send({type:'hostFrame',data:next.packet(true)})
  await wait(80)
  assert.equal(third.latest('room').room.phase,'playing')
  assert.deepEqual(next.game.seats!.map(s=>s.connected),[false,false,true,true])
})

test('the Node server marks unconfigured game pages for same-origin rooms',async t=>{
  const script='<script>document.querySelector(\'meta[name="dooramp-relay"]\')</script>'
  const configured='<head><meta content="https://other.example" name="dooramp-relay"></head>'
  for(const [html,expected] of [
    ['<head></head>'+script,'<head><meta name="dooramp-relay" content="self"></head>'+script],
    [configured,configured],
    ['test game','test game'],
  ]){
    const server=createRoomServer({html:Buffer.from(html)})
    t.after(()=>server.close())
    server.http.listen(0,'127.0.0.1')
    await once(server.http,'listening')
    const address=server.http.address()
    assert.ok(address && typeof address!=='string')
    for(const path of ['/','/dooramp-95.html']){
      const response:Response=await fetch('http://127.0.0.1:'+address.port+path)
      assert.equal(await response.text(),expected)
    }
  }
})
