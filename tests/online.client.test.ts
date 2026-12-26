import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OnlineClient, invite, parseInvite, serverAddress } from '../src/online/client.ts'
import { initialSettings, type Room } from '../src/online/protocol.ts'

test('download accepts invite links or a six-character code on the chosen server',()=>{
  const local='http://127.0.0.1:9595',site='https://court.example'
  const code='BM2X9D'
  assert.equal(serverAddress('127.0.0.1:9595'),local)
  assert.equal(serverAddress('wss://court.example/rooms'),site)
  assert.deepEqual(parseInvite(' bm2x9d ',local),{address:local,code})
  assert.deepEqual(parseInvite(invite(site,code),local),{address:site,code})
  assert.throws(()=>parseInvite('BMOXID',site))
  assert.throws(()=>parseInvite('file:///anything/#room='+code,site))
  assert.throws(()=>parseInvite('https://user:pw@court.example/#room='+code,site))
  assert.throws(()=>serverAddress('https://court.example/other-path'))
  const client=new OnlineClient()
  client.setAddress(local)
  client.room={code,settings:initialSettings('coop'),members:[],host:'a',phase:'lobby'} satisfies Room
  assert.equal(client.link,local+'/#room='+code)
  client.close()
  assert.equal(client.link,'')
})

test('a refreshed tab only returns its seat ticket to the original room and server',()=>{
  const address='https://court.example',code='ABCDEF',ticket='private-test-ticket'
  const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  const oldSocket=globalThis.WebSocket
  let record=JSON.stringify({address,code,ticket,until:Date.now()+60_000})
  let socket:Socket
  class Socket {
    sent?:{type:string;ticket?:string}
    readyState=1
    onopen?:()=>void
    constructor(){socket=this}
    send(data:string){this.sent=JSON.parse(data)}
    close(){}
  }
  function request(text:string){
    const client=new OnlineClient()
    try{
      client.join(text)
      socket.onopen!()
      return socket.sent
    }finally{client.close(false)}
  }
  try{
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:()=>record}})
    Object.defineProperty(globalThis,'WebSocket',{configurable:true,writable:true,value:Socket})
    const original=invite(address,code)
    assert.equal(new OnlineClient().rejoinLink,original)
    assert.equal(request(original)?.ticket,ticket)
    for(const other of ['http://court.example','https://elsewhere.example',address+':9595']){
      const sent=request(invite(other,code))
      assert.equal(sent?.type,'join')
      assert.equal(sent?.ticket,undefined)
    }
    assert.equal(request(invite(address,'ZYXWVU'))?.ticket,undefined)
    record=JSON.stringify({address,code,ticket,until:Date.now()-1})
    assert.equal(request(original)?.ticket,undefined)
  }finally{
    globalThis.WebSocket=oldSocket
    if(oldStorage)Object.defineProperty(globalThis,'sessionStorage',oldStorage)
    else Reflect.deleteProperty(globalThis,'sessionStorage')
  }
})
