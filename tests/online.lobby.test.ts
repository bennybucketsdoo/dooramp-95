import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Lobby } from '../src/online/lobby.ts'
import { canPick, canStart, codeAlphabet, overtimes, protocol } from '../src/online/protocol.ts'
import type { LobbyAction, Settings } from '../src/online/protocol.ts'
import type { Multiplayer } from '../src/shared.ts'

function lobby(mode:Multiplayer='versus'){
  const rooms=new Lobby()
  const act=(id:string,action:LobbyAction,now=0)=>rooms.act(id,action,now)
  const room=act('a',{type:'create',version:protocol,mode})
  const join=(id:string,now=0)=>act(id,{type:'join',version:protocol,code:room.code},now)
  const patch=(id:string,patch:Partial<Settings>)=>act(id,{type:'settings',patch})
  const ready=(id:string,ready=true,now=0)=>act(id,{type:'ready',ready},now)
  return {room,rooms,act,join,patch,ready}
}

test('rematches need a fresh, unanimous and reversible vote in a full room',()=>{
  const {room,rooms,act,join,ready}=lobby('duos')
  const ids=['a','b','c','d']
  for(const id of ids.slice(1))join(id)
  const vote=(id:string,yes=true)=>act(id,{type:'rematch',yes})
  assert.throws(()=>vote('a'),/invalid/i)
  for(const id of ids)ready(id)
  act('a',{type:'start'})
  assert.throws(()=>vote('a'),/invalid/i)
  const settings=structuredClone(room.settings)
  room.phase='final'
  assert.throws(()=>act('d',{type:'rematch',yes:1} as unknown as LobbyAction),/invalid/i)
  vote('a');vote('a');vote('c');vote('b')
  vote('c',false);vote('d')
  assert.equal(room.phase,'final')
  vote('c')
  assert.equal(room.phase,'countdown')
  assert.ok(room.members.every(m=>!m.rematch&&!m.ready))
  assert.deepEqual(room.settings,settings)
  room.phase='final'
  vote('b')
  rooms.reopen(room,100)
  assert.ok(room.members.every(m=>!m.rematch&&!m.ready))
  room.phase='final'
  vote('d')
  act('a',{type:'leave'})
  assert.equal(room.host,'b')
  assert.throws(()=>vote('b'),/fill/i)
  assert.ok(room.members.every(m=>!m.rematch))
})

test('six unambiguous characters identify each private room, with one seat per connection',()=>{
  const {room,rooms,act,join}=lobby()
  assert.equal(room.code.length,6)
  assert.ok([...room.code].every(c=>codeAlphabet.includes(c)))
  assert.equal(rooms.roomOf('a'),room)
  assert.throws(()=>join('a'),/already in/i)
  assert.throws(()=>act('a',{type:'create',version:protocol,mode:'duos'}),/already in/i)
  assert.throws(()=>act('b',{type:'create',version:'old',mode:'versus'}),/version/i)
  assert.throws(()=>act('b',{type:'join',version:'old',code:room.code}),/version/i)
  assert.throws(()=>act('b',{type:'join',version:protocol,code:'000000'}),/not found/i)
  assert.equal(rooms.rooms.size,1)
  assert.equal(rooms.roomOf('b'),undefined)
  assert.equal(act('b',{type:'join',version:protocol,code:' '+room.code.toLowerCase()+' '}),room)
  assert.throws(()=>join('c'),/full/i)
  const other=act('c',{type:'create',version:protocol,mode:'coop'})
  assert.notEqual(other.code,room.code)
  assert.equal(rooms.roomOf('c'),other)
  assert.deepEqual(room.members.map(m=>m.seat),[0,1])
})

test('only captains edit their own teams, only the host changes rules, and settings reset readiness',()=>{
  const {room,join,ready,patch,act}=lobby('duos')
  join('b');join('c');join('d')
  for(const id of ['a','b','c','d'])ready(id)
  assert.ok(canStart(room))
  const before=structuredClone(room)
  assert.throws(()=>patch('a',{home:4,away:7}),/captain/i)
  assert.throws(()=>patch('b',{home:2}),/captain/i)
  assert.throws(()=>patch('c',{lineups:[[1,2],[1,2]]}),/captain/i)
  assert.throws(()=>patch('d',{away:3}),/captain/i)
  assert.throws(()=>patch('c',{away:2,quarter:60}),/host/i)
  assert.throws(()=>act('b',{type:'start'}),/host/i)
  patch('c',{lineups:[[0,1],[0,1]]})
  assert.deepEqual(room,before)
  patch('c',{away:3,lineups:[[0,1],[2,0]]})
  assert.ok(room.members.every(m=>!m.ready))
  assert.equal(room.settings.away,3)
  assert.deepEqual(room.settings.lineups[1],[2,0])
  ready('b')
  patch('c',{away:8})
  assert.deepEqual(room.settings.lineups[1],[0,1])
  assert.ok(!room.members[1].ready)
  ready('a')
  patch('a',{quarter:60,rules:'classic',court:'school',difficulty:'rookie',benny:true})
  assert.equal(room.settings.court,'school')
  assert.ok(!room.members[0].ready)
  assert.throws(()=>act('a',{type:'start'}),/ready/i)
})

test('only a host can change OT, and only a valid change resets readiness',()=>{
  const {room,join,ready,patch}=lobby()
  join('b');ready('a');ready('b')
  assert.equal(room.settings.overtime,60)
  assert.throws(()=>patch('b',{overtime:15}),/host/i)
  for(const overtime of [0,11,30.5,300,NaN,Infinity])
    assert.throws(()=>patch('a',{overtime}),/invalid/i)
  patch('a',{overtime:60})
  assert.ok(canStart(room))
  for(const overtime of overtimes){
    patch('a',{overtime})
    assert.equal(room.settings.overtime,overtime)
    assert.equal(room.settings.quarter,120)
    assert.ok(room.members.every(m=>!m.ready))
    ready('a');ready('b')
  }
})

test('co-op host picks the CPU opponent and the Ben Rule keeps a legal starting pair',()=>{
  const {room,join,patch,ready}=lobby('coop')
  join('b')
  assert.throws(()=>patch('b',{away:2}),/captain/i)
  patch('a',{away:3,lineups:[[2,3],[1,2]]})
  assert.deepEqual(room.settings.lineups,[[2,3],[1,2]])
  ready('a');ready('b')
  patch('a',{benny:true})
  assert.deepEqual(room.settings.lineups,[[2,1],[1,2]])
  assert.ok(!canStart(room))
  ready('a');ready('b')
  patch('a',{lineups:[[1,3],[1,2]]})
  assert.deepEqual(room.settings.lineups[0],[1,3])
  assert.ok(!canStart(room))
})

test('seat changes preserve membership, reject occupied seats and transfer captain permissions',()=>{
  const {room,join,act,patch,ready}=lobby('duos')
  join('b');ready('a');ready('b')
  assert.throws(()=>act('a',{type:'seat',seat:1}),/taken/i)
  assert.throws(()=>act('b',{type:'seat',seat:4}),/invalid/i)
  assert.ok(room.members.every(m=>m.ready))
  act('a',{type:'seat',seat:3})
  assert.equal(room.host,'a')
  assert.ok(canPick(room,'a',1))
  assert.ok(canPick(room,'b',0))
  assert.ok(room.members.every(m=>!m.ready))
  patch('b',{home:1})
  join('c');join('d')
  assert.deepEqual(room.members.map(m=>m.seat),[3,1,0,2])
  assert.ok(canPick(room,'c',0) && canPick(room,'d',1))
  assert.throws(()=>patch('a',{mode:'versus'}),/too many/i)
  assert.equal(room.settings.mode,'duos')
})

test('format changes preserve sides when possible, and never leave a guest in a nonexistent position',()=>{
  const {room,join,act,patch,ready}=lobby()
  join('b');ready('a');ready('b')
  patch('a',{mode:'duos'})
  assert.deepEqual(room.members.map(m=>m.seat),[0,2])
  assert.ok(room.members.every(m=>!m.ready))
  ready('a');ready('b')
  assert.throws(()=>act('a',{type:'start'}),/ready/i)
  patch('a',{mode:'coop'})
  assert.deepEqual(room.members.map(m=>m.seat),[0,1])
  assert.ok(canPick(room,'a',1))
})

test('malformed proposals cannot change the lobby or assign a caller to another identity',()=>{
  const {room,join,act,ready}=lobby()
  join('b');ready('a');ready('b')
  const before=structuredClone(room)
  for(const patch of [null,[],{mode:'other'},{rules:'rush'},{quarter:10},{court:'other'},{home:99},
    {away:0.4},{benny:'no'},{difficulty:0},{lineups:[]},{lineups:[[0,0],[0,1]]},
    {lineups:[[0,1],[0,999]]},{lineups:[[0,'2'],[1,0]]},{members:[]},{phase:'playing'},
    JSON.parse('{"__proto__":{"ready":true}}')]){
    assert.throws(()=>act('a',{type:'settings',patch}))
    assert.deepEqual(room,before)
  }
  for(const action of [{type:'ready',ready:'true'},{type:'seat',seat:0.5},{type:'seat',seat:-1},{type:'other'}])
    assert.throws(()=>act('a',action as LobbyAction))
  assert.throws(()=>act('c',{type:'start'}),/join/i)
  assert.throws(()=>act('c',{type:'create',version:protocol,mode:'x'} as unknown as LobbyAction),/invalid/i)
  assert.deepEqual(room,before)
})

test('start locks the lobby, transfers host on leave and allows fresh ready checks after the final',()=>{
  const {room,rooms,act,join,ready}=lobby()
  ready('a')
  assert.throws(()=>act('a',{type:'start'}),/ready/i)
  join('b');ready('b')
  ready('a',false)
  assert.throws(()=>act('a',{type:'start'}),/ready/i)
  ready('a')
  act('a',{type:'start'})
  assert.equal(room.phase,'countdown')
  for(const phase of ['countdown','playing','final'] as const){
    room.phase=phase
    assert.throws(()=>join('c'),/started/i)
    assert.throws(()=>act('a',{type:'start'}),/started/i)
    assert.throws(()=>ready('b',false),/started/i)
    assert.deepEqual(rooms.expire(4_000_000),[])
  }
  rooms.reopen(room,4_000_001)
  assert.equal(room.phase,'lobby')
  assert.deepEqual(rooms.expire(4_000_002),[])
  assert.ok(room.members.every(m=>!m.ready))
  ready('b',true,4_000_003)
  assert.equal(act('a',{type:'leave'},4_000_004),room)
  assert.equal(room.host,'b')
  assert.equal(rooms.roomOf('a'),undefined)
  assert.deepEqual(room.members,[{id:'b',seat:1,ready:false}])
  join('c',4_000_005)
  assert.equal(room.members[1].seat,0)
  room.phase='playing'
  act('b',{type:'leave'},4_000_006)
  assert.deepEqual(room.members,[{id:'c',seat:0,ready:false}])
  act('c',{type:'leave'},4_000_007)
  assert.equal(rooms.rooms.size,0)
  assert.equal(rooms.roomOf('c'),undefined)
})

test('expired room codes fail at the deadline even before cleanup and activity cannot keep one alive forever',()=>{
  const minute=60_000
  const {rooms,room,join,ready,act}=lobby()
  assert.deepEqual(rooms.expire(15*minute-1),[])
  assert.throws(()=>join('b',15*minute),/expired/i)
  assert.throws(()=>ready('a',true,15*minute),/expired/i)
  assert.deepEqual(rooms.expire(15*minute),[room])
  assert.equal(rooms.roomOf('a'),undefined)
  const fresh=act('a',{type:'create',version:protocol,mode:'coop'},20*minute)
  for(let t=30;t<=70;t+=10)ready('a',t%20===0,t*minute)
  assert.deepEqual(rooms.expire(80*minute-1),[])
  assert.deepEqual(rooms.expire(80*minute),[fresh])
  assert.equal(rooms.rooms.size,0)
})
