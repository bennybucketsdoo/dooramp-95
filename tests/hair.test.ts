import assert from 'node:assert/strict'
import {test} from 'node:test'
import {appearance} from '../src/art/appearance.ts'
import {details} from '../src/art/headwear.ts'
import {c,tones} from '../src/art/pixels.ts'
import type {Expression} from '../src/art/rig.ts'
import {playerAt,teams} from '../src/fixture.ts'
import {COURT,ROSTER} from '../src/preset.ts'
import {vec} from '../src/shared.ts'

function portrait(logo:keyof typeof ROSTER,slot:number){
  const p=playerAt(0,0,0,0,ROSTER[logo][slot])
  const look=appearance(p,{logo})!
  const frame=(tick:number,dir=0,expression?:Expression,mirrored=false)=>{
    const pixels:{x:number;y:number;color:number}[]=[]
    details((x,y,color,depth)=>{
      assert.ok(Number.isFinite(color)&&Number.isFinite(depth))
      pixels.push({x,y,color})
    },look,tones(c(look.hair)),dir,tick,{player:p,expression,mirrored})
    return pixels
  }
  return {p,frame}
}

test('Casey’s locks trail the run, lift on descent and rewind with recorded motion',()=>{
  const {p,frame}=portrait('kruck',1)
  const edge=(mirrored=false)=>Math.min(...frame(90,2,undefined,mirrored).filter(a=>a.y>=18).map(a=>a.x))
  const end=()=>Math.max(...frame(90,2).map(a=>a.y))
  const still=edge()
  p.v=vec(COURT.cos*8,COURT.sin*8)
  assert.ok(edge()<still&&edge(true)>still)
  const snapshot=structuredClone(p),run=frame(90,2)
  assert.deepEqual(p,snapshot)
  p.grounded=false
  p.v.z=12
  const rising=end()
  p.v.z=-12
  assert.ok(end()<rising)
  Object.assign(p,snapshot)
  assert.deepEqual(frame(90,2),run)
})

test('landing springs the crown, and only the ties of Creighton’s durag swing',()=>{
  for(const [logo,slot,hat] of [['mice',0,false],['scooters',1,true],['scooters',5,true]] as const){
    const {p,frame}=portrait(logo,slot)
    const crown=()=>frame(90,2).filter(a=>a.y<=4)
    const tails=()=>frame(90,2).filter(a=>a.y>=9)
    const top=crown(),tips=tails()
    p.landTick=90
    p.launchTick=14
    p.impactSpeed=13
    if(hat)assert.deepEqual(crown(),top)
    else assert.notDeepEqual(crown(),top)
    if(slot===1)assert.notDeepEqual(tails(),tips)
  }
})

test('eyes blink behind clear lenses while the frames stay fixed',()=>{
  const {frame}=portrait('scooters',3)
  const row=(t:number,y:number)=>frame(t).filter(a=>a.y===y)
  const open=row(80,7)
  const alternate=Array.from({length:50},(_,i)=>80+i*10).find(t=>JSON.stringify(row(t,7))!==JSON.stringify(open))
  assert.ok(alternate)
  assert.deepEqual(row(80,6),row(alternate,6))
  assert.deepEqual(row(80,8),row(alternate,8))
})

test('the face changes on effort, a missed shot and a cheer without showing through the back',()=>{
  const {p,frame}=portrait('mice',0)
  const face=(expression?:Expression)=>frame(120,0,expression).filter(a=>a.y>=5)
  const rest=face(),shock=face({reaction:{kind:'miss',tick:110}}),frown=face({reaction:{kind:'miss',tick:70}})
  assert.notDeepEqual(rest,shock)
  assert.notDeepEqual(shock,frown)
  assert.deepEqual(rest,face({reaction:{kind:'miss',tick:20}}))
  assert.deepEqual(frame(120,4),frame(120,4,{reaction:{kind:'miss',tick:110}}))
  assert.notDeepEqual(face({act:{kind:'doublePump',t:.12}}),face({act:{kind:'doublePump',t:.5}}))
  p.pose='shoot'
  const focus=face()
  assert.notDeepEqual(rest,focus)
  p.pose='dive'
  assert.notDeepEqual(focus,face())
})

test('all hair and accessory palettes render from every angle during a jump',()=>{
  for(const team of teams)for(const slot of ROSTER[team.logo].keys()){
    const {p,frame}=portrait(team.logo,slot)
    p.grounded=false
    p.v=vec(7,3,-11)
    for(let dir=0;dir<=4;dir++)frame(98,dir)
  }
})

test('a wince, an appeal and a raised eyebrow stay distinct through glasses and a beard',()=>{
  for(const [team,slot] of [['mice',0],['scooters',3]] as const){
    const {frame}=portrait(team,slot)
    const face=(kind:'miss'|'call',age:number)=>frame(160,0,{reaction:{kind,tick:160-age,stopped:true}})
      .filter(a=>a.y>=5 && a.y<=13)
    assert.notDeepEqual(face('miss',30),face('call',30))
    assert.notDeepEqual(face('miss',30),face('miss',81))
    assert.notDeepEqual(face('call',30),face('call',45))
    assert.deepEqual(face('call',30),face('call',62))
    assert.deepEqual(face('call',120),face('miss',120))
  }
})
