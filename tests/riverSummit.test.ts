import assert from 'node:assert/strict'
import {test} from 'node:test'
import {c,Pixels} from '../src/art/pixels.ts'
import {animateRiver} from '../src/art/river.ts'
import {summitFan} from '../src/art/summitFan.ts'

test('the Summit toast interrupts a sip, raises the can above the hat and rewinds cleanly',()=>{
  const g=new Pixels()
  const green=(v:number)=>(v>>8&255)>Math.max(v&255,v>>16&255)+40
  function can(tick:number,cheer:number){
    g.a.fill(0)
    summitFan(g,tick,cheer)
    const y=Math.floor(g.a.findIndex(green)/g.w)
    assert.ok(y>=189,'drink visible below the dome')
    return y
  }
  for(const tick of [15,45,180,250,390,612]){
    const rest=can(tick,0),idle=g.a.slice()
    const visitor=can(tick,.35),home=can(tick,.55),three=can(tick,1)
    assert.ok(rest>visitor&&visitor>home&&home>three)
    assert.ok(three<196,'the rim clears the knit cap')
    can(tick,0)
    assert.deepEqual(g.a,idle)
  }
})

test('the Kings wave lifts the near tube before the far one and replays the spray',()=>{
  const g=new Pixels(),gold=c('fff289'),foam=c('fffce4')
  function frame(tick:number,cheer:number){
    g.a.fill(0)
    animateRiver(g,tick,cheer)
    function crown(x:number){
      for(let y=60;y<128;y++){
        const row=y*g.w+x
        if(g.a.subarray(row,row+40).includes(gold))return y
      }
      assert.fail('crowned fan missing')
    }
    const spray=g.a.subarray(g.w*120,g.w*182).reduce((n,v)=>n+Number(v===foam),0)
    return {near:crown(24),far:crown(190),spray}
  }
  const start=frame(15,1),pixels=g.a.slice()
  const end=frame(60,1)
  assert.ok(start.near+10<end.near)
  assert.ok(start.far>end.far+6)
  assert.ok(start.spray>frame(15,0).spray)
  frame(15,1)
  assert.deepEqual(g.a,pixels)
})
