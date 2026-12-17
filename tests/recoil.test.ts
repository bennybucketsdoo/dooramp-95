import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { compressMat, paintEquipment } from '../src/art/equipment.ts'
import { Pixels } from '../src/art/pixels.ts'
import { CX, CY, SX, SY, world } from '../src/art/projection.ts'
import { playerAt } from '../src/fixture.ts'
import { stepPlayers } from '../src/physics/index.ts'
import { COURT } from '../src/preset.ts'
import type { Player } from '../src/shared.ts'

const end=COURT.compressionTicks
const base=new Pixels()
paintEquipment(base,'titans')
const hash=(g:Pixels)=>crc32(new Uint8Array(g.a.buffer))

function bounce(x:number,y:number,speed:number,pump=true) {
  const p=playerAt(0,x,y),frames:Player[]=[]
  p.grounded=false
  p.v.z=-speed
  for(let t=0;t<=end+30;t++){
    stepPlayers([p],[{x:0,y:0,pump}],t)
    frames.push(structuredClone(p))
  }
  return frames
}

// Measure visible contrast and where it falls, independent of the weave.
function measure(p:Player,tick:number) {
  const g=base.copy(),origin=world(p.p.x,p.p.y)
  compressMat(g,base,p,tick,'titans')
  let contrast=0,moment=0
  for(let i=0;i<g.a.length;i++)if(g.a[i]!==base.a[i]){
    const x=i%g.w,y=Math.floor(i/g.w)
    assert.ok(((x-CX)/SX)**2+((y-CY)/SY)**2<COURT.black**2,'fixed hem')
    const change=Math.abs((g.a[i]>>>8&255)-(base.a[i]>>>8&255))
    contrast+=change
    moment+=change*Math.hypot((x-origin.x)/SX,(y-origin.y)/SY)
  }
  return {contrast,radius:moment/(contrast||1),hash:hash(g)}
}

test('the fabric follows impact depth and the speed of the actual push-off',()=>{
  const hard=bounce(0,0,13),soft=bounce(0,0,4),normal=bounce(0,0,13,false)
  const mid=end/2
  assert.equal(measure(hard[0],0).hash,hash(base))
  const peak=measure(hard[mid],mid)
  assert.ok(peak.contrast>measure(hard[2],2).contrast)
  assert.ok(peak.contrast>measure(soft[mid],mid).contrast)
  const t=end+4
  assert.ok(measure(hard[t],t).contrast>measure(normal[t],t).contrast)
})

test('a travelling ripple spreads, fades and settles without retaining replay state',()=>{
  const frames=bounce(-2,-1,13),original=hash(base)
  const read=(age:number)=>measure(frames[end+age],end+age)
  const early=read(4),middle=read(12),late=read(21)
  assert.ok(early.radius<middle.radius&&middle.radius<late.radius)
  assert.ok(late.contrast>0&&late.contrast<early.contrast/2)
  assert.equal(read(30).hash,original)
  assert.deepEqual(read(4),early)
  assert.equal(hash(base),original)
})

test('a rim landing flexes only the cloth and jumping inward from the yard leaves it still',()=>{
  const edge=bounce(5.9,0,13)
  for(const t of [end/2,end+4,end+16])assert.ok(measure(edge[t],t).contrast>0)
  const yard=playerAt(0,7.1,0)
  for(let t=1;t<=22;t++){
    stepPlayers([yard],[{x:-1,y:0,pump:true}],t)
    if(t===1||t===6||t===22)assert.equal(measure(yard,t).hash,hash(base))
  }
  assert.ok(yard.p.x<COURT.springs&&!yard.grounded)
})
