import assert from 'node:assert/strict'
import {test} from 'node:test'
import {jumpPose} from '../src/art/jump.ts'
import {playerAt} from '../src/fixture.ts'
import {createGame,lineUp,place} from '../src/game/flow.ts'
import {snapshot} from '../src/game/model.ts'
import {stepGame} from '../src/game/step.ts'
import {jumpPower,matHeight,stepPlayers,timeToLaunch} from '../src/physics/index.ts'
import {COURT,HZ} from '../src/preset.ts'
import {beginInbound} from '../src/rules/index.ts'
import {neutral} from '../src/shared.ts'
import {Controls,defaultKeys,touchCode} from '../src/ui/input.ts'
import {touchActions,touchTiming} from '../src/ui/touchActions.ts'

test('holding at touchdown loads one real bounce, caps power and releases a stronger jump',()=>{
  function jump(hold:number){
    const p=playerAt(0,0,0)
    p.grounded=false
    p.p.z=1
    p.v.z=-5
    let landed=0,lift=0,highest=0
    for(let t=1;t<hold+2*HZ;t++){
      const charging=t<=hold
      const contacts=stepPlayers([p],[{x:0,y:0,pump:t===1,chargeJump:charging}],t)
      for(const c of contacts){
        if(c.kind==='land'){
          if(lift)return {highest,lift}
          assert.equal(landed,0)
          landed=t
        }
        if(c.kind==='launch'){
          assert.ok(landed && !charging && !lift)
          assert.equal(c.action,'pump')
          assert.equal(p.jumpCharge,undefined)
          lift=c.after.z
        }
      }
      if(charging && landed && t>landed+COURT.compressionTicks){
        assert.equal(timeToLaunch(p),Infinity)
        assert.equal(p.landTick,landed)
        assert.equal(p.v.z,0)
        assert.ok(p.grounded && p.compress && jumpPose(p,t)!.hip.z<2.2)
        assert.ok(p.feet.every(f=>f.z===p.p.z && f.surface==='mat'))
        assert.equal(matHeight([p],0,0),p.p.z)
        if(t>=landed+HZ)assert.equal(jumpPower(p),1)
      }
      highest=Math.max(highest,p.p.z)
    }
    assert.fail('missing complete jump')
  }
  const tap=jump(0),half=jump(60),full=jump(2*HZ)
  assert.equal(tap.lift,COURT.pump)
  assert.ok(half.highest>tap.highest && full.highest>half.highest)
  assert.equal(full.lift,COURT.pump*1.2)
  assert.deepEqual(jump(4*HZ),full)
})

function defense(){
  const g=createGame({humans:2})
  beginInbound(g.ref,1,2)
  lineUp(g)
  return g
}

test('keyboard, touch and controller hold only the selected player and launch once on release',()=>{
  for(const key of ['Space',touchCode('pump'),'pad']){
    const g=defense(),p=g.players[0],input=new Controls(defaultKeys)
    if(key==='pad')input.pads=[{id:'P1',axes:[],buttons:[true]},{id:'P2',axes:[],buttons:[]}]
    else input.press(key)
    for(let t=0;t<2*HZ;t++)stepGame(g,input.sample(2))
    assert.equal(jumpPower(p),1)
    assert.ok(g.players[1].launchTick>0 && g.players[3].launchTick>0)
    assert.equal(touchActions(g).pump,'RELEASE')
    assert.equal(touchTiming(g,touchActions(g)),'pump')
    const replay=snapshot(g)
    const coiled=jumpPose(p,g.tick)!,regular=jumpPose({...p,jumpCharge:0},g.tick)!
    assert.ok(coiled.hip.z<regular.hip.z && coiled.arms[0].y<regular.arms[0].y)
    assert.deepEqual(coiled.legs,regular.legs)
    if(key==='pad')input.pads[0].buttons[0]=false
    else input.release(key)
    input.press('KeyD')
    let launches=0
    for(let t=0;t<COURT.compressionTicks;t++){
      stepGame(g,input.sample(2))
      launches+=g.contacts.filter(c=>c.kind==='launch' && c.player===0).length
    }
    assert.equal(launches,1)
    assert.ok(!p.grounded && p.v.x>0)
    assert.equal(jumpPower(replay.players[0]),1)
    assert.deepEqual(jumpPose(replay.players[0],replay.tick),coiled)
    assert.equal(touchActions(g).pump,'JUMP')
    assert.equal(g.ref.penalty,null)
  }
})

test('P2 can hold Jump from the yard onto the mat and release or switch without getting stuck',()=>{
  for(const change of [false,true]){
    const g=createGame({humans:2}),input=new Controls(defaultKeys)
    beginInbound(g.ref,0,0)
    lineUp(g)
    const p=g.players[2]
    place(p,COURT.springs+.4,0)
    input.press('ArrowLeft')
    input.press('Numpad0')
    for(let i=0;i<1.5*HZ;i++)stepGame(g,input.sample(2))
    assert.equal(p.launchTick,1)
    assert.ok(Math.hypot(p.p.x,p.p.y)<COURT.black)
    assert.equal(jumpPower(p),1)
    if(change)input.press('Numpad2')
    else input.release('Numpad0')
    for(let i=0;i<COURT.compressionTicks;i++)stepGame(g,input.sample(2))
    assert.equal(g.controlled[1],change?3:2)
    assert.ok(!p.grounded && p.v.z>0)
    assert.equal(p.jumpCharge,undefined)
  }
})

test('short pumps, modifier jumps and the inbound step retain their normal takeoff',()=>{
  for(const mod of [false,true]){
    const g=defense()
    for(let t=1;t<=COURT.compressionTicks;t++)
      stepGame(g,[{...neutral(),pump:mod || t===1,mod},neutral()])
    assert.equal(g.players[0].launchTick,COURT.compressionTicks)
    assert.equal(g.players[0].jumpCharge,undefined)
    assert.ok(g.contacts.some(c=>c.action==='pump' && c.player===0))
  }
  const g=defense()
  for(let t=0;t<60;t++)stepGame(g,[neutral(),{...neutral(),pump:true}])
  assert.equal(g.players[2].jumpCharge,undefined)
  assert.ok(g.players[2].launchTick>0)
  assert.equal(g.ref.penalty,null)
})
