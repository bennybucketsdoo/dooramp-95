import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultConfig } from '../src/fixture.ts'
import { nextHint } from '../src/game/controls.ts'
import { createGame, lineUp, place, stopped } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { beginInbound } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'
import { touchActions, touchHint } from '../src/ui/touchActions.ts'

function inbound(seed=8,human=false) {
  const g=createGame({home:0,away:1,humans:human?1:0,seed,tactics:['alley','balanced'],
    config:{...defaultConfig,mode:'classic',ben:null}})
  beginInbound(g.ref,0,0)
  lineUp(g)
  return g
}

for(const human of [false,true])test(`Alley Oop against live defenders: ${human?'manual redirect for three':'CPU catch and self-header for two'}`,()=>{
  const g=inbound(human?8:7,human), [lead,wing]=g.players
  const actions:string[]=[]
  let passes=0, startY=0
  for(let t=0;t<800&&!stopped(g);t++){
    const i=neutral(), holder=g.ball.holder
    if(human){
      if(g.ref.phase==='inbound')i.pump=true
      else if(g.ref.status!=='live')i.redirect=true
      else if(holder==null)i.toss=true
      else if(g.tick-g.agents[holder].got>=8&&passes<2){
        assert.equal(nextHint(g,g.players[holder])[0],'K')
        assert.equal(touchHint(g,touchActions(g))[0],'PASS')
        i.pass=true
        i.redirect=passes===1
      }
    }
    stepGame(g,[i,neutral()])
    for(const c of g.contacts){
      if(c.action==='pop'||c.action==='pass'||c.action==='header')actions.push(c.player+' '+c.action)
      if(passes===2&&c.player===lead.id&&(c.kind==='catch'||c.action==='bobble'))actions.push('0 '+c.action)
      if(c.kind==='catch'&&c.player===wing.id&&human)assert.equal(g.controlled[0],wing.id)
      if(c.action==='pass'){
        passes++
        if(passes===1){
          assert.ok(lead.p.x>0 && wing.p.x<-3)
          startY=lead.p.y
          assert.equal(g.pass?.to,wing.id)
          assert.equal(g.pass?.redirect,false)
        }else{
          assert.ok(lead.p.y>startY+.75)
          assert.equal(g.pass?.to,lead.id)
          assert.equal(g.pass?.redirect,human)
        }
      }
      if(c.action==='header'){
        assert.ok(lead.p.y>0 && lead.p.x>0)
        assert.equal(g.ref.shot?.forwarded,false)
        assert.equal(g.ref.shot?.assist,wing.id)
        assert.equal(g.ref.shot?.value,human?3:2)
      }
    }
  }
  assert.deepEqual(actions,['0 pop','0 pass','1 pass',...(human?[]:['0 catch','0 bobble']),'0 header'])
  assert.deepEqual(g.ref.score,[human?3:2,0])
  const line=human?[0,0,1]:[0,1,0]
  assert.deepEqual(g.ref.stats[lead.id].attempts,line)
  assert.deepEqual(g.ref.stats[lead.id].made,line)
  assert.equal(g.ref.stats[wing.id].assists,1)
  assert.ok(g.ref.events.some(e=>e.text==='ASSISTS'&&e.player===wing.id))
  assert.equal(g.alley,undefined)
})

test('CPU always returns to the cutter’s hands, even down three at game point',()=>{
  let normal=0
  for(let seed=1;seed<=32;seed++){
    const g=inbound(seed)
    if(seed%2)g.ref.score=[3,6]
    for(let i=0;i<600&&!stopped(g)&&g.ref.possession===0;i++){
      stepGame(g)
      if(!g.alley?.returning||g.pass?.from!==1)continue
      assert.equal(g.pass.redirect,false)
      normal++
      break
    }
    if(seed===8){
      assert.equal(g.pass?.redirect,false)
      let caught=false
      for(let i=0;i<400&&!stopped(g);i++){
        stepGame(g)
        if(g.ball.holder===0)caught=true
      }
      assert.ok(caught)
      assert.deepEqual(g.ref.score,[1,0])
      assert.deepEqual(g.ref.stats[0].made,[1,0,0])
      assert.equal(g.ref.stats[1].assists,1)
    }
  }
  assert.ok(normal>16)
})

test('A late Alley Oop can still finish with a legal catch and hand shot',()=>{
  const g=inbound(8,true)
  g.freeze=[2,3]
  place(g.players[2],-5,3)
  place(g.players[3],5,3)
  let returned=false,caught=false
  for(let t=0;t<800&&!stopped(g);t++){
    const i=neutral(),holder=g.ball.holder
    if(g.ref.phase==='inbound')i.pump=true
    else if(g.ref.status!=='live')i.redirect=true
    else if(holder==null)i.toss=true
    else if(returned&&holder===0){
      assert.equal(g.controlled[0],0)
      caught=true
      i.shoot=g.tick-g.agents[0].got<8
    }else if(holder===0)i.pass=g.tick-g.agents[0].got>=11
    else if(g.tick-g.agents[1].got>=48){
      assert.deepEqual(nextHint(g,g.players[1]),['K','RETURN FOR A CATCH'])
      i.pass=true
    }
    stepGame(g,[i,neutral()])
    if(g.pass?.from===1){
      assert.equal(g.pass.redirect,false)
      returned=true
    }
  }
  assert.ok(caught)
  assert.deepEqual(g.ref.score,[1,0])
})

test('The defense can intercept the return and immediately break up Alley Oop',()=>{
  const g=inbound(3)
  for(let i=0;i<600&&g.ref.possession===0&&!stopped(g);i++)stepGame(g)
  assert.ok(g.contacts.some(c=>c.action==='steal'))
  assert.equal(g.ref.possession,1)
  assert.equal(g.alley,undefined)
  assert.deepEqual(g.ref.score,[0,0])
})

test('Switching plans mid-flight cancels the cut without deleting the pass',()=>{
  const g=inbound()
  for(let i=0;i<400&&!g.alley;i++)stepGame(g)
  assert.equal(g.alley?.lead,0)
  const pass=g.pass
  g.tactics[0]='balanced'
  stepGame(g)
  assert.equal(g.alley,undefined)
  assert.ok(pass&&g.pass===pass)
})
