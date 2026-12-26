/** Check automatic bounce height while Pass is held and released
 * from a stationary start in the Spens drill.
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
  const mode=touch?'touch':'mouse'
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
  // The default ball carrier wears gold. Track the median jersey row above
  // the same spot on the mat, excluding the crowd and the selection ring.
  const jersey=()=>page.evaluate(()=>{
    const top=196,width=34
    const pixels=document.querySelector('#game').getContext('2d').getImageData(217,top,width,299-top).data
    const rows=[]
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i]>198 && pixels[i+1]>125 && pixels[i+2]<103)rows.push(Math.floor(i/(4*width))+top)
    }
    if(rows.length<50)throw Error('P1 jersey not found')
    return rows[Math.floor(rows.length/2)]
  })
  const session=touch?await page.context().newCDPSession(page):null
  async function hold(id){
    if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...await center(id)}]})
    else await page.mouse.down({button:'right'})
  }
  async function release(){
    if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else await page.mouse.up({button:'right'})
  }

  await page.goto(url)
  await advance()
  assert.equal((await advance(120)).screen,'home')
  // Enter the fifth drill. Its grounded start lets us press Pass before
  // takeoff and follow the same player for several uninterrupted bounces.
  await press('ArrowDown','down')
  await press('ArrowDown','down')
  assert.equal((await press('Enter','ok')).screen,'lessons')
  for(let i=0;i<4;i++)await press('ArrowDown','down')
  const start=await press('Enter','ok')
  assert.equal(start.screen,'game')
  assert.equal(start.holder,'0')
  if(touch){
    assert.equal(await button('pump').count(),0,'old Jump button is still present')
    assert.equal(await button('pass').getAttribute('aria-label'),'PASS')
  }

  async function bounce(name){
    const rows=[]
    for(let elapsed=0;elapsed<100;elapsed+=10){
      const state=await advance(10/.7)
      assert.equal(state.lesson,'playing')
      assert.equal(state.controlled,'0,')
      assert.equal(state.call,'')
      rows.push(await jersey())
      if(elapsed===40)await shot(name)
    }
    const high=Math.min(...rows),low=Math.max(...rows)
    assert.ok(low-high>30,name+' must include a full rise and fall, observed rows '+rows)
    return high
  }
  // A grounded press must not queue a pass or change bounce height.
  await hold('pass')
  assert.equal((await advance(3)).holder,'0','player should keep the ball')
  const held=await bounce('holding')
  const again=await bounce('still-held')
  await release()
  const released=await bounce('released')
  const normal=await bounce('automatic')
  for(const peak of [held,again,released])assert.ok(Math.abs(peak-normal)<6,
    'unexpected change in bounce height '+[held,again,released,normal])
  console.log(mode,'automatic bounces passed. Peak jersey rows',held,again,released,normal)
  await page.close()
}
try{
  await run(false)
  await run(true)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
