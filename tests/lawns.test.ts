import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paintBackyard } from '../src/art/backyards.ts'
import { rampSign } from '../src/art/ramp.ts'
import { previewPixels } from '../src/art/scene.ts'
import { courtIds } from '../src/courts.ts'
import { c, Pixels, tint } from '../src/art/pixels.ts'
import { paintRiver } from '../src/art/river.ts'
import { paintYard, turf } from '../src/art/yard.ts'
import { projectWorld, SX, SY, world } from '../src/art/projection.ts'
import { courtWalls, sweepWalls } from '../src/physics/walls.ts'
import { COURT } from '../src/preset.ts'
import { vec } from '../src/shared.ts'

test('the RAMP sign and four-color seal are visible only in The Backyard',()=>{
  const sign=new Pixels(),court=new Pixels()
  rampSign(sign)
  const colors=['a20f24','192c6b','c18b37','8e2038','196047'].map(c)
  const marks:number[]=[]
  for(const color of colors){
    const start=marks.length
    sign.a.forEach((v,i)=>{if(v===color)marks.push(i)})
    assert.ok(marks.length-start>80,'missing lettering or seal quadrant')
  }
  for(const id of courtIds){
    previewPixels(court,id,0)
    const matches=marks.filter(i=>court.a[i]===sign.a[i]).length
    assert.equal(matches,id==='bdt'?marks.length:0,id)
  }
})

test('the raised Mouse House wall has a mulched border on the grass side',()=>{
  const wall=courtWalls.mice.at(-1)!
  const a=projectWorld(wall.a),b=projectWorld(wall.b)
  const plate=new Pixels()
  paintBackyard(plate,'mice')
  const chips=new Set(['352836','513431','654634','946442'].map(c))
  for(let x=455;x<=612;x++){
    const base=Math.round(a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x))
    for(let y=base+1;y<=base+7;y++)assert.ok(chips.has(plate.a[y*plate.w+x]),'mulch at '+x+', '+y)
  }
  assert.ok(sweepWalls('mice',vec(-4,19,1.55),vec(-4,23,1.55),0))
  assert.equal(sweepWalls('mice',vec(-4,19,2),vec(-4,23,2),0),null)
})

// Check the plate before the equipment and its own cast shadows are added.
// Comparing the actual grass pattern also catches a flat painted patch, a
// copied rectangle or a misplaced tree shadow behind the back of the goal.
test('the five lawns continue unbroken from the open grass through the whole dome',()=>{
  const grass=new Pixels()
  turf(grass)
  const center=world(0,COURT.domeY)
  for(const court of ['mice','bdt','cutters','original','river'] as const){
    const plate=new Pixels()
    if(court==='original')paintYard(plate)
    else if(court==='river')paintRiver(plate)
    else paintBackyard(plate,court)
    const wash=c(court==='cutters'?'624739':'555e6b')
    const amount=court==='cutters'?.39:court==='bdt'?.33:0
    const isLawn=(x:number,y:number)=>{
      const i=y*plate.w+x
      return plate.a[i]===(amount?tint(grass.a[i],wash,amount):grass.a[i])
    }
    const yard=court==='mice'||court==='bdt'||court==='cutters'
    for(let x=380;x<plate.w;x++){
      // Allow the far fence behind the dome, preserving at least half a
      // foot of open turf beyond the curved footprint, including its feet.
      const dx=(x-center.x)/SX
      const reach=Math.sqrt(Math.max(0,(COURT.domeRadius+.5)**2-dx*dx))
      const start=yard?Math.floor(center.y-reach*SY):0
      for(let y=start;y<=205;y++){
        if(!isLawn(x,y))assert.fail(court+' interrupts the lawn at '+x+', '+y)
      }
    }
    if(yard){
      // Compare the collision overlay's baseline to the visible wall and
      // the first strip of plain grass after the edging at each column.
      for(const panel of courtWalls[court]){
        const a=projectWorld(panel.a),b=projectWorld(panel.b)
        for(let x=Math.max(380,Math.ceil(a.x));x<=Math.min(639,b.x);x++){
          const y=Math.round(a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x))
          assert.ok(!isLawn(x,y-2),court+' missing wall above '+x+', '+y)
          if(court==='mice'&&(x<455||x>612))continue // trees
          const edge = 12
          assert.ok(!isLawn(x,y+edge-2)&&isLawn(x,y+edge+1),court+' wall shifted at '+x+', '+y)
        }
      }
    }
  }
})
