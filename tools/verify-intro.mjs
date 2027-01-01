/** Run this against the packaged game with an offline Chrome profile.
 * node tools/verify-intro.mjs [path/to/Dooramp 95.html]
 * Verify the opening shot and Ben Rule inbound after skipping the pregame. */
import {chromium,devices} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
const url=pathToFileURL(resolve(process.argv[2]??'Play/Dooramp 95.html')).href
const run=async(touch)=>{
 const page=await browser.newPage({...touch?devices['Pixel 5']:{},viewport:touch?{width:844,height:390}:{width:640,height:480},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 // Use a fixed clock so a held key spans exactly the same frames in every run.
 await page.addInitScript(()=>{
   let t=1000,i=0,stack=new Map()
   window.requestAnimationFrame=f=>{stack.set(++i,f);return i}
   window.cancelAnimationFrame=k=>stack.delete(k)
   window.advance=ticks=>{
     do{const n=Math.min(ticks,12),callbacks=Array.from(stack.values());t+=n*1000/120;ticks-=n;stack.clear();for(const f of callbacks)f(t)}while(ticks>0)
     return {...document.querySelector('#game').dataset}
   }
   window.buttons=[]
   Object.defineProperty(navigator,'getGamepads',{value:()=>[{index:0,connected:true,id:'Test',axes:[0,0],buttons:Array.from({length:17},(_,i)=>({pressed:window.buttons.includes(i),value:Number(window.buttons.includes(i))}))}]})
 })
 const advance=(ticks=0)=>page.evaluate(ticks=>window.advance(ticks),ticks)
 const key=async(...keys)=>{for(const k of keys)await page.keyboard.press(k);return advance()}
 const pad=async(...n)=>page.evaluate(keys=>{window.buttons=keys;return window.advance(0)},n)
 const session=touch?await page.context().newCDPSession(page):null
 const finger=async id=>{
   const r=await page.locator('#touch [data-action="'+id+'"]').boundingBox()
   return {id:1,x:r.x+r.width/2,y:r.y+r.height/2}
 }
 const down=async id=>session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await finger(id)]})
 const release=()=>session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await page.goto(url);await advance();await advance(120)
 // A primary click anywhere on the broadcast belongs to Skip, even if
 // pressed and released between frames or held well into the opening.
 for(const test of (touch?['tap']:['click','hold'])){
   await page.reload();await advance();await advance(120)
   await key('Enter','Enter')
   const start=await advance(117)
   assert.equal(start.broadcast,'pregame')
   assert.equal(start.phase,'opening')
   if(touch){
     const b=await page.locator('#game').boundingBox()
     await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
   }else if(test==='hold'){
     await page.mouse.move(320,240)
     await page.mouse.down()
   }else await page.mouse.click(320,240)
   const skipped=await advance(90)
   assert.equal(skipped.broadcast,'',test)
   assert.equal(skipped.phase,'opening',test)
   assert.equal(skipped.holder,'0',test)
   if(test==='hold')await page.mouse.up()
   const waiting=await advance(95)
   assert.equal(waiting.phase,'opening',test)
   assert.equal(waiting.holder,'0',test)
   assert.equal(waiting.call,'',test)
   if(touch)await down('shoot');else await page.mouse.down()
   await advance(66)
   if(touch)await release();else await page.mouse.up()
   assert.equal((await advance(5)).holder,'',test+' must allow a new shot')
   console.log(test,'skipped the pregame and a fresh shot left the opener’s hands')
 }
 await page.reload();await advance();await advance(120)
 await key('ArrowUp','Enter',...Array(4).fill('ArrowDown'),'ArrowRight','Escape')
 for(const test of (touch?['ok','shoot','redirect']:['Enter','NumpadEnter','repeat','Space','l','l+Enter','Enter+l','button','outside','pad','padshoot','padboth','mapped'])){
   await page.reload();await advance();await advance(120)
   if(test==='mapped'){
     await key('ArrowUp','Enter',...Array(9).fill('ArrowDown'),'Enter',...Array(7).fill('ArrowDown'),'Enter','NumpadEnter')
     assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('dooramp95.settings.v1')).autoBindings.keys[7]),'NumpadEnter')
     await page.reload();await advance();await advance(120)
     await key('NumpadEnter','NumpadEnter')
   }else await key('Enter','Enter')
   const start=await advance(117)
   assert.equal(start.broadcast,'pregame')
   if(touch)await down(test)
   else if(test==='button')await page.mouse.click(568,28)
   else if(test==='outside')await page.mouse.click(256,200)
   else if(test==='repeat')for(let t=0;t<3;t++){await page.keyboard.down('Enter');await advance(2)}
   else if(test==='mapped')for(let t=0;t<3;t++){await page.keyboard.down('NumpadEnter');await advance(2)}
   else if(test==='Enter+l'){await page.keyboard.down('Enter');await page.keyboard.down('l')}
   else if(test==='l+Enter'){await page.keyboard.down('l');await page.keyboard.down('Enter')}
   else if(test==='pad')await pad(0)
   else if(test==='padshoot')await pad(3)
   else if(test==='padboth')await pad(0,3)
   else await page.keyboard.down(test)
   const s=await advance(35)
   assert.equal(s.broadcast,'',test)
   assert.equal(s.phase,'inbound',test)
   assert.equal(s.holder,'1',test)
   if(touch)await release()
   else if(test.startsWith('pad'))await pad()
   else if(!['button','outside'].includes(test))for(const k of test==='repeat'?['Enter']:test==='mapped'?['NumpadEnter']:test.split('+'))await page.keyboard.up(k)
   const q=await advance(155)
   assert.equal(q.broadcast,''); assert.equal(q.phase,'inbound'); assert.equal(q.holder,'1');assert.equal(q.call,'')
   if(touch)await down('pass')
   else if(test.startsWith('pad'))await pad(1)
   else await page.keyboard.down('Space')
   const after=await advance(2)
   assert.equal(after.phase,'play');assert.equal(after.holder,'');assert.equal(after.call,'')
   if(touch)await release();else if(test.startsWith('pad'))await pad();else await page.keyboard.up('Space')
   console.log(test,start.phase,start.holder,'→',s.broadcast||s.phase,s.holder,'→',q.phase,q.holder,'→ first pass',after.phase)
 }
 assert.deepEqual(errors,[])
 await page.close()
}
try{await run(false);await run(true)}finally{await browser.close()}
