/** Play an offline Quick Game from the title screen with a keyboard and two
 * fingers. Run with node tools/verify-self-header.mjs [path/to/Dooramp 95.html]. */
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
async function run(touch){
  const mode=touch?'touch':'keyboard'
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
  const keys={up:'ArrowUp',left:'ArrowLeft',down:'ArrowDown',ok:'Enter',shoot:'l',pump:'Space',toss:'j',redirect:'i'}
  const finger=async(action,id)=>{
    const rect=await button(action).boundingBox()
    assert.ok(rect,'missing '+action)
    return {id:id+1,x:rect.x+rect.width/2,y:rect.y+rect.height/2}
  }
  async function press(ticks,...actions){
    if(touch){
      const touchPoints=await Promise.all(actions.map(finger))
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints})
    }else for(const action of actions)await page.keyboard.down(keys[action])
    if(ticks)await advance(ticks)
    if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    else for(const action of actions)await page.keyboard.up(keys[action])
    await advance()
  }

  await page.goto(url)
  await advance()
  await expect(120,{screen:'home'})
  // Choose Rookie in Quick Game. The Pro defender blocks this exact shot.
  for(const action of ['ok','up','up','left','down','down','ok','shoot'])await press(0,action)
  await expect(186,{phase:'stoppage',possession:0,players:1})
  await press(0,'ok')
  // Enter, bobble, drop and knee-pop, as in smoke.mjs's pass-and-header play.
  await press(11,'pump')
  await advance(34)
  await press(50,'toss')
  await advance(10)
  await press(158,'redirect')
  await expect(15,{screen:'game',status:'live',holder:0,tick:464,score:'0-0'})
  if(touch){
    assert.equal(await button('toss').getAttribute('aria-label'),'BOBBLE')
    assert.equal(await button('redirect').getAttribute('aria-label'),'DROP')
  }
  await press(3,'toss','redirect')
  await expect(5,{holder:'',controlled:'0,',score:'0-0'})
  if(touch)assert.equal(await button('redirect').getAttribute('aria-label'),'HEADER')
  await page.screenshot({path:out+'/'+mode+'-toss.png'})
  await expect(74,{holder:'',controlled:'0,',score:'0-0',tick:546})
  await page.screenshot({path:out+'/'+mode+'-contact.png'})
  await expect(70,{score:'2-0',phase:'stoppage',finish:'header',call:''})
  await page.screenshot({path:out+'/'+mode+'-goal.png'})
  console.log(mode,'Quick Game self header scored two points.')
  await page.close()
}
try{
  await run(false)
  await run(true)
}finally{await browser.close()}
