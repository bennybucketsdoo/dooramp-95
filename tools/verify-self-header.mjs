/** Check the dedicated two-point control through the real self header drill.
 * Run with node tools/verify-self-header.mjs [path/to/Dooramp 95.html]. */
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,devices} from 'playwright-core'

const url=pathToFileURL(resolve(process.argv[2]??'Release/Dooramp 95.html')).href
const out='test-results/self-header'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome',headless:true})
const errors=[]
async function run(mode){
  const touch=mode==='touch'
  const viewport=touch?{width:844,height:390}:{width:640,height:480}
  const page=await browser.newPage({...touch?devices['Pixel 5']:{},offline:true,deviceScaleFactor:1,viewport})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,120))})
  // Step the display clock for repeatable inputs. All state comes from the UI.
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
  const advance=(ticks=0)=>page.evaluate(n=>window.advance(n),ticks)
  const expect=async(ticks,fields)=>{
    const state=await advance(ticks)
    assert.deepEqual(errors,[])
    for(const [k,v] of Object.entries(fields))assert.equal(state[k],String(v),mode+' '+k+' in '+JSON.stringify(state))
  }
  const button=id=>page.locator('#touch [data-action="'+id+'"]')
  const session=touch?await page.context().newCDPSession(page):null
  const keys={down:'ArrowDown',ok:'Enter',two:'q'}
  async function down(action){
    if(touch){
      const box=await button(action).boundingBox()
      assert.ok(box,'missing '+action)
      const finger={id:1,x:box.x+box.width/2,y:box.y+box.height/2}
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]})
    }else await page.keyboard.down(keys[action])
  }
  async function up(action){
    if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else await page.keyboard.up(keys[action])
  }
  async function press(action){
    await down(action)
    await up(action)
    await advance()
  }

  await page.goto(url)
  await advance()
  await expect(120,{screen:'home'})
  for(const action of ['down','down','ok'])await press(action)
  await expect(0,{screen:'lessons'})
  for(const action of ['down','down','down','down','ok'])await press(action)
  await expect(0,{screen:'game',lesson:'playing',status:'live',holder:0,score:'0-0'})
  if(touch)assert.equal(await button('two').getAttribute('aria-label'),'HEADER 2')
  await down('two')
  // Practice runs at 70% speed. The first part of the windup is early.
  await expect(20,{holder:0,score:'0-0'})
  if(touch){
    assert.equal(await button('two').getAttribute('aria-label'),'RELEASE')
    assert.equal(await button('two').getAttribute('data-perfect'),null)
  }
  await expect(39,{holder:0,score:'0-0'})
  if(touch)assert.equal(await button('two').evaluate(el=>el.matches('[data-perfect][data-held]')),true)
  await page.screenshot({path:out+'/'+mode+'-meter.png'})
  await up('two')
  await expect(9,{holder:'',controlled:'0,',score:'0-0'})
  await page.screenshot({path:out+'/'+mode+'-toss.png'})
  await expect(390,{score:'2-0',lesson:'success',finish:'header',call:''})
  await page.screenshot({path:out+'/'+mode+'-goal.png'})
  console.log(mode,'timed self header scored two points.')
  await page.close()
}
try{
  for(const mode of ['keyboard','touch'])await run(mode)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
