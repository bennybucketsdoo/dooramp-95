import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Game } from '../src/game/model.ts'
import { MatchDriver } from '../src/online/driver.ts'
import { readFrame } from '../src/online/match.ts'
import { initialSettings, type HostCommand, type HostReply } from '../src/online/protocol.ts'
import { neutral, type Input, type Multiplayer } from '../src/shared.ts'

type Frame=Extract<HostReply,{type:'hostFrame'}>
function start(mode:Multiplayer,benny=false):HostCommand{
  return {type:'hostStart',settings:{...initialSettings(mode),quarter:15,benny}}
}
function input(seat:number,seq:number,keys:Partial<Input>):HostCommand{
  return {type:'hostInput',seat,packet:{type:'input',seq,input:{...neutral(),...keys}}}
}
function setup(){
  const frames:Frame[]=[],errors:Extract<HostReply,{type:'hostError'}>[]=[]
  let state:Game|undefined
  const driver=new MatchDriver(reply=>{
    assert.notEqual(reply.type,'hostFailed')
    if(reply.type==='hostError')errors.push(reply)
    if(reply.type==='hostFrame'){
      frames.push(reply)
      state=readFrame(state,JSON.parse(JSON.stringify(reply.data)))
    }
  })
  return {driver,frames,errors,game:()=>state!}
}

test('the host opens a full frame, waits for relay confirmation and advances at 120 Hz with 20 Hz deltas',()=>{
  const {driver,frames,game}=setup()
  driver.receive({type:'hostPlay'})
  driver.advance(1000)
  assert.equal(frames.length,0)
  driver.receive(start('versus'))
  assert.ok(!('switchByTeam' in game().setup))
  assert.equal(game().tick,0)
  assert.ok('game' in frames[0].data)
  driver.receive(input(0,1,{shoot:true}))
  driver.receive({type:'hostCoach',seat:0,action:{kind:'plan',tactic:'alley'}})
  driver.advance(3000)
  assert.equal(frames.length,1)
  driver.receive({type:'hostPlay'})
  for(const ms of [NaN,-9,Infinity,5,10,1,33])driver.advance(ms)
  assert.equal(frames.length,1)
  driver.receive({type:'hostPlay'})
  driver.advance(1)
  assert.equal(game().tick,6)
  assert.equal(game().tactics[0],'balanced')
  assert.deepEqual(game().inputs[0],neutral())
  driver.receive(input(1,1,{x:1}))
  driver.advance(950)
  assert.equal(game().inputs[1].x,1)
  assert.equal(frames.length,21)
  for(let i=1;i<frames.length;i++){
    const {data}=frames[i]
    assert.ok('from' in data)
    assert.equal(data.from,(i-1)*6)
    assert.equal(data.tick,i*6)
  }
})

test('a reconnect, including a replacement socket, gives everyone a full frame and neutral controls',()=>{
  const {driver,frames,game}=setup()
  driver.receive(start('duos'))
  assert.ok(!('switchByTeam' in game().setup))
  driver.receive({type:'hostSeat',seat:3,connected:false})
  assert.equal(game().seats![3].connected,false)
  driver.receive({type:'hostPlay'})
  driver.receive(input(3,55,{x:.75}))
  driver.advance(50)
  assert.deepEqual(game().inputs[3],neutral())
  for(const [seq,x] of [[105,1],[1,-1]]){
    driver.receive({type:'hostSeat',seat:3,connected:true})
    assert.ok('game' in frames.at(-1)!.data)
    assert.equal(game().seats![3].connected,true)
    assert.deepEqual(game().inputs[3],neutral())
    driver.receive(input(3,seq,{x}))
    driver.receive(input(3,seq,{x:0}))
    driver.advance(50)
    assert.equal(game().inputs[3]!.x,x)
  }
  driver.receive({type:'hostSeat',seat:3,connected:false})
  assert.equal(game().seats![3].connected,false)
  assert.deepEqual(game().inputs[3],neutral())
})

test('the connected captain controls the team and coaching continues during a frozen game clock',()=>{
  const {driver,errors,game,frames}=setup()
  driver.receive(start('duos',true))
  driver.receive({type:'hostPlay'})
  driver.advance(10)
  const timeout={kind:'timeout'} as const
  driver.receive({type:'hostCoach',seat:1,action:timeout})
  assert.match(errors[0].message,/captain/)
  assert.equal(errors[0].seat,1)
  driver.receive({type:'hostCoach',seat:2,action:timeout})
  assert.match(errors[1].message,/inbound/)
  assert.equal(errors[1].seat,2)
  driver.receive({type:'hostCoach',seat:0,action:timeout})
  driver.advance(1000)
  assert.equal(frames.length,21)
  assert.ok(frames.slice(1).every(f=>f.data.tick===1))
  // The break began one tick after the six-tick transmission boundary.
  assert.equal(game().onlineTimeout,30)
  driver.advance(50)
  assert.equal(game().onlineTimeout,29)
  driver.receive({type:'hostSeat',seat:0,connected:false})
  driver.receive({type:'hostCoach',seat:0,action:{kind:'resume'}})
  assert.match(errors[2].message,/captain/)
  driver.receive({type:'hostCoach',seat:1,action:{kind:'plan',tactic:'attack'}})
  driver.receive({type:'hostCoach',seat:1,action:{kind:'sub',out:0,into:4}})
  driver.receive({type:'hostSeat',seat:0,connected:true})
  assert.equal(game().seats![0].player,4)
  assert.equal(game().tactics[0],'attack')
  driver.receive({type:'hostCoach',seat:1,action:{kind:'resume'}})
  assert.match(errors[3].message,/captain/)
  driver.receive({type:'hostCoach',seat:0,action:{kind:'resume'}})
  driver.advance(50)
  assert.equal(game().onlineTimeout,undefined)
  assert.equal(game().tick,6)
  assert.equal(errors.length,4)
})

test('the host emits one self-contained final, stops and can start a fresh rematch',t=>{
  t.mock.method(Math,'random',()=>1995/0x100000000)
  let last:Frame|undefined,finals=0,count=0
  const driver=new MatchDriver(reply=>{
    assert.equal(reply.type,'hostFrame')
    last=reply
    count++
    if(reply.final)finals++
  })
  driver.receive(start('coop'))
  driver.receive({type:'hostPlay'})
  for(const seat of [0,1])driver.receive({type:'hostSeat',seat,connected:false})
  for(let i=0;i<500 && !finals;i++)driver.advance(1000)
  assert.equal(finals,1)
  assert.equal(last?.final,true)
  const result=readFrame(undefined,last!.data)
  assert.equal(result.ref.phase,'final')
  assert.ok(result.ref.winner!=null)
  const sent=count
  driver.receive({type:'hostSeat',seat:1,connected:true})
  driver.receive({type:'hostPlay'})
  driver.advance(1000)
  assert.equal(count,sent)
  driver.receive(start('versus',true))
  assert.equal(count,sent+1)
  const fresh=readFrame(undefined,last!.data)
  assert.equal(fresh.tick,0)
  assert.equal(fresh.ref.phase,'inbound')
  assert.deepEqual(fresh.ref.score,[0,0])
  assert.ok(fresh.seats!.every(s=>s.connected))
})
