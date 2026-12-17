import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paintBackyard } from '../src/art/backyards.ts'
import { c, Pixels, tint } from '../src/art/pixels.ts'
import { paintRiver } from '../src/art/river.ts'
import { paintYard, turf } from '../src/art/yard.ts'

// Check the plate before the equipment and its own cast shadows are added.
// Comparing the actual grass pattern also catches a flat painted patch, a
// copied rectangle or a misplaced tree shadow behind the back of the goal.
test('the five lawns continue unbroken from the open grass through the whole dome',()=>{
  const grass=new Pixels()
  turf(grass)
  for(const court of ['mice','bdt','cutters','original','river'] as const){
    const plate=new Pixels()
    if(court==='original')paintYard(plate)
    else if(court==='river')paintRiver(plate)
    else paintBackyard(plate,court)
    const wash=c(court==='cutters'?'624739':'555e6b')
    const amount=court==='cutters'?.39:court==='bdt'?.33:0
    for(let y=0;y<=205;y++)for(let x=380;x<plate.w;x++){
      const i=y*plate.w+x
      const expected=amount?tint(grass.a[i],wash,amount):grass.a[i]
      if(plate.a[i]!==expected)assert.fail(court+' interrupts the lawn at '+x+', '+y)
    }
  }
})
