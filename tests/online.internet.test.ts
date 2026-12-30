import assert from 'node:assert/strict'
import {test} from 'node:test'
import {invite, OnlineClient, parseInvite, serverAddress} from '../src/online/client.ts'
import {maxPacket, packetReader, sendPacket} from '../src/online/packets.ts'

test('Internet codes work across standalone files and nested static game pages without leaking the path on disk',()=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'location')
  const address='https://club.example/games/dooramp-95.html',code='P4WN6H'
  try{
    Object.defineProperty(globalThis,'location',{configurable:true,value:new URL('file:///Downloads/game.html')})
    assert.equal(new OnlineClient().address,'auto')
    assert.equal(serverAddress(' AUTO '),'auto')
    assert.equal(invite('auto',code),code)
    assert.deepEqual(parseInvite(code.toLowerCase(),'auto'),{address:'auto',code})
    Object.defineProperty(globalThis,'location',{configurable:true,value:new URL(address+'?private=1#unrelated')})
    assert.equal(new OnlineClient().address,'auto')
    const link=invite('auto',code)
    assert.equal(link,address+'#join='+code)
    assert.deepEqual(parseInvite(link,'http://localhost:9595'),{address:'auto',code})
    assert.deepEqual(parseInvite(address+'#room='+code,'auto'),{address:'auto',code})
    assert.deepEqual(parseInvite('https://club.example/#room='+code+'&service=auto','http://localhost:9595'),{address:'auto',code})
    assert.throws(()=>parseInvite('file:///game.html#join='+code,'auto'))
    assert.throws(()=>parseInvite('https://user:pass@club.example/#join='+code,'auto'))
    assert.throws(()=>parseInvite('file:///game.html#room='+code+'&service=auto','auto'))
    assert.throws(()=>parseInvite('https://user:pass@club.example/#room='+code+'&service=auto','auto'))
    assert.deepEqual(parseInvite('https://relay.example/#room='+code,'auto'),{address:'https://relay.example',code})
  }finally{
    if(saved)Object.defineProperty(globalThis,'location',saved)
    else Reflect.deleteProperty(globalThis,'location')
  }
})

test('Internet keeps large snapshots, UTF-8 split at packet boundaries and following deltas intact',()=>{
  const read=packetReader(maxPacket)
  for(const data of ['x'.repeat(15*1024-1)+'🏀'.repeat(55000), 'x'.repeat(maxPacket),'{"tick":4321}']){
    const out:string[]=[]
    sendPacket(data,chunk=>{
      assert.ok(chunk.byteLength<16384)
      const text=read(chunk.buffer)
      if(text!==undefined)out.push(text)
    })
    assert.deepEqual(out,[data])
  }
})

test('downloads always ignore manual LAN preferences, even after a rejoin ticket expires',()=>{
  const fields=['location','sessionStorage','localStorage']
  const old=fields.map(name=>Object.getOwnPropertyDescriptor(globalThis,name))
  const saved={address:'auto',code:'NDF7YR',ticket:'hidden',until:Date.now()+60000}
  const values=[new URL('file:///Downloads/game.html'),{getItem:()=>JSON.stringify(saved)},
    {getItem:()=>'http://127.0.0.1:9595'}]
  try{
    fields.forEach((key,i)=>Object.defineProperty(globalThis,key,{configurable:true,value:values[i]}))
    const client=new OnlineClient()
    assert.equal(client.address,'auto')
    assert.equal(client.rejoinLink,saved.code)
    saved.address='https://court.example'
    const guest=new OnlineClient()
    assert.equal(guest.address,'auto')
    assert.equal(guest.rejoinLink,saved.address+'/#room='+saved.code)
    saved.until=Date.now()-1
    assert.equal(new OnlineClient().address,'auto')
    assert.equal(new OnlineClient().rejoinLink,'')
  }finally{
    fields.forEach((key,i)=>{
      const before=old[i]
      if(before)Object.defineProperty(globalThis,key,before)
      else Reflect.deleteProperty(globalThis,key)
    })
  }
})

test('Internet packet framing rejects malformed chunks and bounds guest input and host frames',()=>{
  const read=packetReader(2048)
  assert.throws(()=>read('ignored'))
  assert.throws(()=>read(new Uint8Array([0,6]).buffer))
  assert.throws(()=>read(new Uint8Array([2,4]).buffer))
  assert.throws(()=>packetReader(maxPacket)(new Uint8Array([1,255]).buffer))
  assert.throws(()=>sendPacket('x'.repeat(2049),chunk=>packetReader(2048)(chunk.buffer)))
  assert.throws(()=>sendPacket('x'.repeat(maxPacket+1),()=>{}))
})
