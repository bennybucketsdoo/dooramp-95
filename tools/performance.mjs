/** Real-time production measurement. No mocked frame clock or renderer. */
import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {parseArgs} from 'node:util'
const {values}=parseArgs({options:{
  browser:{type:'string',default:'chrome'},seconds:{type:'string',default:'20'},
  file:{type:'string',default:'Release/Dooramp 95.html'},mobile:{type:'string'},
}})
const mobile=values.mobile
assert.ok(mobile===undefined || ['landscape','portrait'].includes(mobile),'Use --mobile=landscape or --mobile=portrait')
const viewport=mobile==='landscape'?{width:844,height:390}:mobile?{width:390,height:844}:{width:1280,height:960}
const duration=Number(values.seconds)*1000
assert.ok(duration>=2000 && duration<=300000,'Use 2–300 seconds')

// In an exhibition no one owns the touch buttons. Play Quick Game instead,
// through the real touch panel, using only labels and visible game state.
async function startPhone(page){
  const tap=key=>page.locator('#touch [data-action="'+key+'"]').tap({timeout:4000})
  await tap('ok')
  await page.locator('#game[data-screen="matchup"]').waitFor({timeout:4000})
  await tap('ok')
  await page.locator('#game[data-screen="game"][data-players="1"]').waitFor({timeout:4000})
  await tap('ok') // skip the broadcast
  await page.locator('#touch [data-label="SHOOT"]').waitFor({timeout:4000})
  const session=await page.context().newCDPSession(page)
  let down=false
  await page.exposeFunction('moveThumb',async point=>{
    if(down)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    if(point)await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
    down=!!point
  })
}
async function startDesktop(page){
  // Auto highlights intentionally stop the live clock. Measure gameplay
  // at full speed, with the normal landing marker and HUD still enabled.
  for(const key of ['ArrowUp','Enter','ArrowUp','ArrowUp','ArrowUp','ArrowUp','ArrowLeft','Escape','ArrowDown'])
    await page.keyboard.press(key)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('dooramp95.settings.v1')).highlights),false)
  for(const key of ['Enter','ArrowUp','ArrowLeft','ArrowDown','Enter'])await page.keyboard.press(key)
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.players==='0',null,{timeout:3000})
  await page.keyboard.press('Enter') // skip the pregame before timing a live exhibition
}
const browser=await chromium.launch({channel:values.browser,headless:true})
try{
  const page=await browser.newPage({...(mobile?{...devices['Pixel 5'],screen:viewport}:{}),viewport,offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // The mobile benchmark uses an isolated profile, a long quarter and no
  // automatic replay pauses. All HUD, audio and assistance defaults remain.
  if(mobile)await page.addInitScript(()=>localStorage.setItem('dooramp95.settings.v1',
    JSON.stringify({highlights:false,config:{quarter:300}})))
  await page.goto(pathToFileURL(resolve(values.file)).href)
  if(mobile)await startPhone(page)
  else await startDesktop(page)
  const data=await page.evaluate(async ({duration,mobile})=>{
    const canvas=document.querySelector('canvas')
    if(canvas.dataset.screen!=='game' || canvas.dataset.players!==(mobile?'1':'0'))throw Error('Match did not start')
    let held=null,since=0,moving,greenFrames=0,touches=0
    const button=key=>document.querySelector('#touch [data-action="'+key+'"]')
    function play(){
      const {screen,tick,phase,status}=canvas.dataset
      const green=document.querySelector('#touch [data-perfect]')
      if(green)greenFrames++
      if(moving)return
      let action=null
      if(screen!=='game')action='ok'
      else if(phase==='stoppage')action='pass'
      else if(button('pump').dataset.label==='ENTER')action='pump'
      else if(button('shoot').dataset.label==='BLOCK')action='shoot'
      else if(phase==='play' && status!=='live')action='redirect'
      else if(button('toss').dataset.label==='CATCH')action='toss'
      else if(button('shoot').dataset.label==='SHOOT')action='shoot'
      // Cap a held shot for builds without the green release cue.
      else if(held==='shoot' && !green && tick-since<68)action='shoot'
      if(action===held)return
      let point=null
      if(action){
        const b=button(action).getBoundingClientRect()
        point={id:1,x:b.x+b.width/2,y:b.y+b.height/2}
        touches++
      }
      held=action;since=Number(tick)
      // Input is asynchronous, so the frame sampler never waits for CDP.
      moving=window.moveThumb(point).then(()=>{moving=undefined})
    }
    const next=()=>new Promise(requestAnimationFrame)
    const frame=mobile?async()=>{const t=await next();play();return t}:next
    const warmup=await frame()
    while((await frame())-warmup<1800){}
    const warmupGreenFrames=greenFrames
    greenFrames=0;touches=0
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
    if(moving)await moving
    gaps.sort((a,b)=>a-b)
    const round=n=>Math.round(n*100)/100
    return {seconds:round(time/1000),frames:gaps.length,renderFps:round(gaps.length*1000/time),
      ticks,simulationHz:round(ticks*1000/time),medianMs:round(gaps[Math.floor(gaps.length*.5)]),
      p95Ms:round(gaps[Math.floor(gaps.length*.95)]),longerThan25ms:gaps.filter(d=>d>25).length,
      phases:[...states],score:canvas.dataset.score,...(mobile?{mobile,dpr:devicePixelRatio,touches,greenFrames,warmupGreenFrames}:{})}
  },{duration,mobile})
  console.log(JSON.stringify({browser:values.browser,version:browser.version(),viewport:viewport.width+'x'+viewport.height,...data}))
  assert.deepEqual(errors,[])
  assert.ok(data.simulationHz>110,'The simulation fell behind real time')
  assert.ok(data.phases.includes('play'),'No live action observed')
}finally{await browser.close()}
