/** Real-time production measurement. No mocked frame clock or renderer. */
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {parseArgs} from 'node:util'
const {values}=parseArgs({options:{browser:{type:'string',default:'chrome'},seconds:{type:'string',default:'20'}}})
const duration=Number(values.seconds)*1000
assert.ok(duration>=2000 && duration<=300000,'Use 2–300 seconds')
const browser=await chromium.launch({channel:values.browser,headless:true})
try{
  const page=await browser.newPage({viewport:{width:1280,height:960},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(resolve('Release/Dooramp 95.html')).href)
  // Auto highlights intentionally stop the live clock. Measure gameplay
  // at full speed, with the normal landing marker and HUD still enabled.
  for(const key of ['ArrowUp','Enter','ArrowUp','ArrowUp','ArrowUp','ArrowUp','ArrowLeft','Escape','ArrowDown'])
    await page.keyboard.press(key)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('dooramp95.settings.v1')).highlights),false)
  for(const key of ['Enter','ArrowUp','ArrowLeft','ArrowDown','Enter'])await page.keyboard.press(key)
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.players==='0',null,{timeout:3000})
  await page.keyboard.press('Enter') // skip the pregame before timing a live exhibition
  const data=await page.evaluate(async duration=>{
    const canvas=document.querySelector('canvas')
    if(canvas.dataset.screen!=='game' || canvas.dataset.players!=='0')throw Error('Exhibition did not start')
    const frame=()=>new Promise(requestAnimationFrame)
    const warmup=await frame()
    while((await frame())-warmup<1800){}
    let prev=await frame(),first=prev,start=Number(canvas.dataset.tick)
    const gaps=[]
    const states=new Set()
    while(prev-first<duration){
      const now=await frame()
      gaps.push(now-prev)
      states.add(canvas.dataset.phase)
      prev=now
    }
    const time=prev-first
    const ticks=Number(canvas.dataset.tick)-start
    gaps.sort((a,b)=>a-b)
    const round=n=>Math.round(n*100)/100
    return {seconds:round(time/1000),frames:gaps.length,renderFps:round(gaps.length*1000/time),
      ticks,simulationHz:round(ticks*1000/time),medianMs:round(gaps[Math.floor(gaps.length*.5)]),
      p95Ms:round(gaps[Math.floor(gaps.length*.95)]),longerThan25ms:gaps.filter(d=>d>25).length,
      phases:[...states],score:canvas.dataset.score}
  },duration)
  console.log(JSON.stringify({browser:values.browser,version:browser.version(),viewport:'1280x960',...data}))
  assert.deepEqual(errors,[])
  assert.ok(data.simulationHz>110,'The simulation fell behind real time')
  assert.ok(data.phases.includes('play'),'No live action observed')
}finally{await browser.close()}
