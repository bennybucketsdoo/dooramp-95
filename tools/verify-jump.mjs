/** Check the offline game through keyboard and touch, including the visible
 * charge meter and the height of a release compared with a normal pump.
 * node tools/verify-jump.mjs [path/to/Dooramp 95.html] */
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,devices} from 'playwright-core'

const url=pathToFileURL(resolve(process.argv[2]??'Release/Dooramp 95.html')).href
const out='test-results/jump'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome',headless:true})
const errors=[]
async function run(touch){
  const mode=touch?'touch':'keyboard'
  const viewport=touch?{width:844,height:390}:{width:640,height:480}
  const page=await browser.newPage({...touch?devices['Pixel 5']:{},offline:true,deviceScaleFactor:1,viewport})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120))})
  // Control only browser frame timing. The game still polls its usual inputs.
  await page.addInitScript(()=>{
    let now=1000,id=0
    const pending=new Map()
    window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
    window.cancelAnimationFrame=key=>pending.delete(key)
    window.advance=ticks=>{
      do{
        const n=Math.min(ticks,12)
        now+=n*1000/120;ticks-=n
        const callbacks=[...pending.values()]
        pending.clear()
        for(const fn of callbacks)fn(now)
      }while(ticks>0)
      return {...document.querySelector('#game').dataset}
    }
  })
  const advance=(n=0)=>page.evaluate(n=>window.advance(n),n)
  const shot=name=>page.screenshot({path:out+'/'+mode+'-'+name+'.png'})
  const button=id=>page.locator('#touch [data-action="'+id+'"]')
  const center=async id=>{
    const rect=await button(id).boundingBox()
    assert.ok(rect,'missing touch button '+id)
    return {x:rect.x+rect.width/2,y:rect.y+rect.height/2}
  }
  async function press(key,id){
    if(touch){
      const {x,y}=await center(id)
      await page.touchscreen.tap(x,y)
    }else await page.keyboard.press(key)
    return advance()
  }
  // The default P1 defender wears gold. Track the median jersey row above
  // the same spot on the mat, excluding the crowd and the selection ring.
  const jersey=()=>page.evaluate(()=>{
    const top=82,width=50
    const pixels=document.querySelector('#game').getContext('2d').getImageData(216,top,width,229-top).data
    const rows=[]
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>198 && pixels[i+1]>125 && pixels[i+2]<103)rows.push(Math.floor(i/(4*width))+top)
    }
    if(rows.length<50)throw Error('P1 jersey not found')
    return rows[Math.floor(rows.length/2)]
  })
  // Sample the center of each of the 15 steps in P1's meter.
  const steps=()=>page.evaluate(()=>{
    const ctx=document.querySelector('#game').getContext('2d')
    return Array.from({length:15},(_,i)=>ctx.getImageData(129+i*10,422,1,1).data.slice(0,3).join(','))
  })
  await page.goto(url)
  await advance()
  assert.equal((await advance(120)).screen,'home')
  await press('ArrowDown','down')
  await press('Enter','ok')
  assert.equal((await press('Enter','ok')).players,'2')
  // Jump without shooting to give P2 the inbound. Leave that seat idle.
  await press('Space','pump')
  assert.equal((await advance(145)).phase,'stoppage')
  const inbound=await press('Enter','ok')
  assert.equal(inbound.phase,'inbound')
  assert.equal(inbound.holder,'2')
  await press('Space','pump')
  await advance(66)
  const tap=await jersey()
  await shot('tap')
  const session=touch?await page.context().newCDPSession(page):null
  if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...await center('pump')}]})
  else await page.keyboard.down('Space')
  await advance(95)
  const lit=(await steps()).filter(s=>s==='255,202,54').length
  assert.ok(lit>0 && lit<15,'partial charge, got '+lit+' steps')
  await shot('charging')
  await advance(60)
  const full=Array(15).fill('107,247,180')
  assert.deepEqual(await steps(),full)
  const held=await jersey()
  assert.ok(held>tap+30)
  await advance(125)
  assert.deepEqual(await steps(),full)
  assert.equal(await jersey(),held)
  await shot('charged')
  if(touch){
    assert.equal(await button('pump').getAttribute('aria-label'),'RELEASE')
    assert.equal(await button('pump').and(page.locator('[data-held][data-perfect]')).count(),1)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else await page.keyboard.up('Space')
  const released=await advance(66)
  assert.equal(released.phase,'inbound')
  assert.equal(released.call,'')
  assert.notDeepEqual(await steps(),full)
  if(touch)assert.equal(await button('pump').getAttribute('aria-label'),'JUMP')
  const charged=await jersey()
  await shot('released')
  assert.ok(charged<tap-10,'charged jump must rise above the tap')
  console.log(mode,'passed. P1 jersey row at tap, hold and release:',tap,held,charged)
  await page.close()
}
try{
  await run(false)
  await run(true)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
