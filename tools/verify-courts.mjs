/** Offline checks against the standalone release. Input goes through real
 * browser controls, and all pictures come directly from the game canvas.
 * node tools/verify-courts.mjs [--browser=msedge] [--file=path/to/game.html] */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const {values}=parseArgs({options:{
  browser:{type:'string',default:'chrome'},
  file:{type:'string',default:'Release/Dooramp 95.html'},
}})
const url=pathToFileURL(resolve(values.file)).href
const out='test-results/courts'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:values.browser,headless:true})
const page=await browser.newPage({offline:true,viewport:{width:640,height:480}})
const errors=[]
page.on('pageerror',e=>errors.push(e.stack??e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,200))})

// Use the same fixed clock as the main smoke suite. Replays can then be
// compared with their actual opening frames, including animated scenery.
await page.addInitScript(()=>{
  let now=1000,id=0
  const pending=new Map()
  window.button=-1
  Object.defineProperty(navigator,'getGamepads',{value:()=>[{
    index:0,connected:true,id:'Test pad',axes:[0,0,0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:window.button===i,value:Number(window.button===i)})),
  }]})
  window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
  window.cancelAnimationFrame=key=>pending.delete(key)
  window.advance=ticks=>{
    const canvas=document.querySelector('canvas')
    do {
      const step=Math.min(ticks,12)
      now+=step*1000/120
      ticks-=step
      const callbacks=[...pending.values()]
      if(!callbacks.length)throw Error('Animation stopped')
      pending.clear()
      for(const fn of callbacks)fn(now)
    }while(ticks>0 && canvas.dataset.screen!=='result')
    return {...canvas.dataset}
  }
})
const clock=(ticks=0)=>page.evaluate(t=>window.advance(t),ticks)
const expect=async fields=>{
  const state=await clock()
  assert.deepEqual(errors,[])
  for(const [key,value] of Object.entries(fields))
    assert.equal(state[key],String(value),key+' in '+JSON.stringify(state))
  return state
}
const ok='Enter',back='Escape',left='ArrowLeft',right='ArrowRight',up='ArrowUp',down='ArrowDown'
async function key(...keys){
  for(const k of keys)await page.keyboard.press(k)
  return clock()
}
async function pad(id){
  for(const button of [id,-1])await page.evaluate(b=>{window.button=b;window.advance(0)},button)
}
async function home(clear=true){
  if(page.url()===url){
    if(clear)await page.evaluate(()=>localStorage.clear())
    await page.reload()
  }else await page.goto(url)
  await clock(120)
  await expect({screen:'home',focus:0})
}
async function capture(name){
  const png=await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1])
  await writeFile(resolve(out,name+'.png'),Buffer.from(png,'base64'))
}
// Sample away from the scoreboard, player names and replay controls. Checking
// the artwork catches a stale cached court even when the label looks right.
function fingerprint(rect=[8,110,122,78]){
  return page.evaluate(rect=>{
    const image=document.querySelector('canvas').getContext('2d').getImageData(...rect)
    let hash=2166136261
    for(const byte of image.data)hash=Math.imul(hash^byte,16777619)
    return hash>>>0
  },rect)
}

const courts=['mice','bdt','cutters','sewer','original']
async function manual(){
  const art=new Set(),previews=new Set()
  // Keep one browser session for all five to catch stale scene caches.
  await home()
  for(const [index,court] of courts.entries()){
    await key(ok,'c',...Array(index===0?3:1).fill(down))
    await expect({screen:'courts',focus:index+3,court})
    previews.add(await fingerprint([330,135,238,104]))
    await capture('preview-'+court)
    await key(ok)
    await expect({screen:'matchup',focus:5,court})
    if(index===0)await capture('team-select')
    await key(ok)
    await expect({screen:'game',court,phase:'opening',players:1,tick:0})
    const opening=await fingerprint()
    art.add(opening)
    await capture('opening-'+court)
    await page.keyboard.down('l')
    await clock(64)
    await page.keyboard.up('l')
    await clock(8)
    await expect({screen:'game',tick:72,court})
    await capture('court-'+court)
    const flight=await fingerprint()
    await key('r')
    await expect({screen:'replay',frame:0,court})
    assert.equal(await fingerprint(),opening,'Replay lost the '+court+' background')
    await clock(144)
    await expect({screen:'replay',frame:72,tick:72,court})
    assert.equal(await fingerprint(),flight,'Replay ambience differs at tick 72 on '+court)
    await key(back,back)
    await clock(60)
    await expect({screen:'pause',tick:72,court})
    await key(back)
    await expect({screen:'game',tick:72,court})
    await key(back,up,ok,down,ok)
    await expect({screen:'home'})
  }
  assert.equal(previews.size,courts.length,'Every selectable court needs distinct preview art')
  assert.equal(art.size,courts.length,'Every selectable court needs distinct match art')
  console.log('Five previews, openings, timed shots, pauses and replay backgrounds passed.')
}

async function tour(){
  await home()
  await key(ok,'c','r')
  for(const court of courts){
    await expect({screen:'tour',court})
    await clock(136)
    await capture('tour-'+court)
    await key(right)
  }
  await expect({court:'mice'})
  await key(back)
  await expect({screen:'courts',focus:0})
  await page.mouse.click(355,156)
  await expect({screen:'tour',court:'mice'})
  await page.mouse.click(600,447)
  await expect({screen:'tour',court:'bdt'})
  await pad(3)
  await expect({screen:'courts',focus:0})
  await pad(3)
  await pad(14)
  await pad(14)
  await expect({screen:'tour',court:'sewer'})
  await pad(0)
  await expect({screen:'matchup',focus:5,court:'sewer'})
  await key(ok)
  await expect({screen:'game',court:'sewer'})
  console.log('Full-size court tour, wraparound, cancel and selection passed.')
}

async function teamDefaults(){
  await home()
  await key(ok,down)
  await expect({screen:'matchup',focus:0,court:'mice'})
  // Change the home club through both Mice rosters, all three other featured
  // teams and the original yard fallback. Changing the visitor has no effect.
  for(const court of ['original','original','bdt','sewer','mice']){
    await key(right)
    await expect({screen:'matchup',focus:0,court})
  }
  await key(...Array(6).fill(left))
  await expect({court:'cutters'})
  await key(down,right,right)
  await expect({court:'cutters'})
  await key('c',right)
  await expect({screen:'courts',focus:1,court:'bdt'})
  await key(ok)
  await expect({screen:'matchup',focus:5,court:'bdt'})
  await home(false)
  await key(ok,'c',left)
  await expect({screen:'courts',focus:0,court:'cutters'})
  await key(back)
  await expect({screen:'matchup',court:'bdt'})
  await key(ok)
  await expect({screen:'game',phase:'opening',court:'bdt'})
  console.log('Home and away mapping, saved choice and cancel passed.')
}

async function local(){
  await home()
  await key(down,ok)
  await page.mouse.click(300,399)
  await expect({screen:'courts',focus:0})
  await page.mouse.click(115,110+6*40)
  await expect({screen:'matchup',focus:5,court:'sewer'})
  await pad(2)
  await expect({screen:'courts',focus:6,court:'sewer'})
  await pad(12)
  await expect({screen:'courts',focus:5,court:'cutters'})
  await pad(0)
  await expect({screen:'matchup',focus:5,court:'cutters'})
  await pad(0)
  await expect({screen:'game',players:2,phase:'opening',court:'cutters'})
  console.log('Mouse, simulated controller and Local Versus passed.')
}

async function exhibition(){
  await home()
  // Classic exhibition with a random venue. It should stay put through a
  // highlight, the final score and a rematch.
  await key(ok,up,left,up,up,right,down,down,down,'c',right,right)
  await expect({screen:'courts',focus:2,court:'random'})
  await key(ok,ok)
  const {court}=await expect({screen:'game',mode:'classic',players:0,tick:0})
  assert.ok(courts.includes(court),'Random must resolve before gameplay starts')
  const opening=await fingerprint()
  for(let i=0;i<120;i++){
    const state=await clock(120)
    assert.equal(state.court,court)
    if(state.screen==='result')break
    assert.ok(state.screen==='game'||state.screen==='replay'&&state.highlight)
  }
  await expect({screen:'result',phase:'final',court})
  await key(up,up,ok)
  await expect({screen:'game',court,phase:'opening',tick:0,score:'0-0'})
  assert.equal(await fingerprint(),opening,'The rematch must keep the same court')
  console.log('Random selection, exhibition and rematch passed on '+court+'.')
}

try{
  await manual()
  await tour()
  await teamDefaults()
  await local()
  await exhibition()
  assert.deepEqual(errors,[])
  console.log('Offline '+values.browser+' '+browser.version()+' passed. Captures in '+out+'.')
}finally{await browser.close()}
