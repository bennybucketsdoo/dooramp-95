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
