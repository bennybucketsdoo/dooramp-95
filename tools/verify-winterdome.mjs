import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createFranchise,nextGame,advance as finish,validSeason} from '../src/season.ts'
import {draftUntilTurn} from '../src/franchise.ts'
import {SeasonBook} from '../src/seasonSaves.ts'
import {defaults,storageKey} from '../src/ui/settings.ts'
import {mkdir,writeFile} from 'node:fs/promises'

// Start from a real Year 1 save tied 2–2, using an isolated browser profile.
let season=createFranchise(0,172,15,'pro')
draftUntilTurn(season.franchise,-1,season.seed)
for(let i=0;i<30;i++){
  const game=nextGame(season)
  if(game.stage==='final'&&game.round===5)break
  const win=game.stage!=='final'||game.round%2===1
  season=finish(season,(game.home===season.team)===win?[12,10]:[10,12])
}
assert.equal(nextGame(season).stage,'final')
assert.equal(nextGame(season).round,5)
assert.ok(validSeason(season))
const store={[storageKey]:JSON.stringify({...defaults(),broadcast:false,highlights:false,training:false})}
new SeasonBook({getItem:()=>null,setItem:(k,v)=>store[k]=v}).start(season)
const url=pathToFileURL(resolve(process.argv[2]??'Release/Dooramp 95.html')).href
const out='test-results/winterdome'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:640,height:480},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(entries=>{
   for(const [k,v] of Object.entries(entries))localStorage.setItem(k,v)
   const source=AudioBufferSourceNode.prototype
   const {start,stop}=source
   window.drums={starts:0,stops:0}
   source.start=function(...args){
     start.apply(this,args)
     if(this.buffer?.duration===10.5)window.drums.starts++
   }
   source.stop=function(...args){
     stop.apply(this,args)
     if(this.buffer?.duration===10.5)window.drums.stops++
   }
   let t=1000,i=0,stack=new Map()
   window.requestAnimationFrame=f=>{stack.set(++i,f);return i}
   window.cancelAnimationFrame=k=>stack.delete(k)
   window.advance=ticks=>{
     do{const n=Math.min(ticks,12),callbacks=Array.from(stack.values());t+=n*1000/120;ticks-=n;stack.clear();for(const f of callbacks)f(t)}while(ticks>0)
     return {...document.querySelector('#game').dataset}
   }
 },store)
 const advance=(ticks=0)=>page.evaluate(ticks=>window.advance(ticks),ticks)
 const key=async(...keys)=>{for(const k of keys)await page.keyboard.press(k);return advance()}
 const snap=async name=>{
   const data=await page.locator('#game').evaluate(c=>c.toDataURL().split(',')[1])
   await writeFile(out+'/'+name+'.png',Buffer.from(data,'base64'))
 }
 await page.goto(url);await advance();await advance(120)
 let state=await key(...Array(4).fill('ArrowDown'),'Enter','Enter')
 assert.equal(state.screen,'seasonHub')
 await snap('game-five')
 state=await key('Enter')
 assert.equal(state.screen,'game')
 assert.equal(state.court,'winterdome')
 await snap('final')
 for(let q=1;q<=2;q++){
   for(let i=0;i<100&&state.screen==='game';i++){
     if(['opening','inbound','play'].includes(state.phase)&&state.holder!==''){
       await page.mouse.down();await advance(55);await page.mouse.up()
     }
     state=await advance(90)
     if(q===1&&state.phase==='play'&&i<14)await snap('live-'+i)
     if(state.screen==='game'&&state.phase==='stoppage')state=await key('Enter')
   }
   console.log('Break',q,state.screen,state.period,state.phase,state.score,state.tick)
   assert.equal(state.screen,'interval')
   assert.equal(state.period,String(q))
   if(q===1)state=await key('Enter')
 }
 const before=state
 await advance(160)
 await snap('halftime')
 state=await advance(750)
 await snap('finale')
 assert.equal(state.tick,before.tick)
 assert.equal(state.score,before.score)
 state=await key('Enter')
 await snap('halftime-menu')
 assert.deepEqual(await page.evaluate(()=>window.drums),{starts:1,stops:1})
 assert.equal(state.screen,'interval')
 state=await key('Enter')
 assert.equal(state.screen,'game')
 assert.equal(state.period,'3')
 assert.deepEqual(errors,[])
 console.log('Game 5 at Winterdome, halftime, skip, and third quarter passed.')
}finally{await browser.close()}