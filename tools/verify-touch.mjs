/** Exercise the shipped HTML offline, including simultaneous fingers in Practice.
 * Uses Chromium touch input, with the same visible controls as a phone. */
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,devices} from 'playwright-core'

const url=pathToFileURL(resolve(process.argv[2]??'Play/Dooramp 95.html')).href
const out='test-results/touch'
await mkdir(out,{recursive:true})
const errors=[]
const browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome',headless:true})
const open=async device=>{
  const page=await browser.newPage({...devices[device],offline:true,deviceScaleFactor:1})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url()!==url&&!r.url().startsWith('data:'))errors.push(r.url().slice(0,100))})
  await page.goto(url)
  await page.locator('#game[data-screen="home"]').waitFor()
  return page
}
const action=(p,key)=>p.locator('#touch [data-action="'+key+'"]')
async function fit(page,width,height,name){
  await page.setViewportSize({width,height})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const rects=await page.evaluate(()=>{
    const box=e=>e.getBoundingClientRect().toJSON()
    return [box(document.querySelector('#game')),...Array.from(document.querySelectorAll('#touch button'),box).filter(b=>b.width&&b.height)]
  })
  const [canvas,...buttons]=rects
  assert.equal(await action(page,'switch').count(),0,name+' shows a manual switch')
  const middle=page.locator('#touch .middle:not(.menu)')
  if(await middle.count()){
    const layout=await middle.evaluate(e=>({
      keys:[...e.children].map(b=>b.dataset.action),
      sizes:[...e.children].map(b=>b.getBoundingClientRect().height),
      bottomGap:e.getBoundingClientRect().bottom-e.lastElementChild.getBoundingClientRect().bottom,
    }))
    assert.deepEqual(layout.keys,['pass','two'])
    assert.ok(layout.sizes.every(size=>size>=44) && Math.abs(layout.bottomGap)<1,name+' action rows')
  }
  assert.ok(Math.abs(canvas.width*.75-canvas.height)<=1,name+' court ratio')
  assert.ok(buttons.length>=6,name+' buttons missing')
  for(const b of buttons){
    assert.ok(b.left>=-1&&b.top>=-1&&b.right<=width+1&&b.bottom<=height+1,name+' offscreen '+JSON.stringify(b))
    assert.ok(b.right<=canvas.left+1||b.left>=canvas.right-1||b.top>=canvas.bottom-1,name+' covers court')
  }
  if(width/height>1.7){
    assert.ok(buttons.some(b=>b.right<=canvas.left+1)&&buttons.some(b=>b.left>=canvas.right-1),name+' side controls')
    assert.ok(buttons.every(b=>b.right<=canvas.left+1||b.left>=canvas.right-1))
  }
  await page.screenshot({path:out+'/'+name+'.png'})
  console.log(name,width+'x'+height,'court',canvas.width+'x'+canvas.height,'controls',buttons.length)
}
try{
  const page=await open('Pixel 5')
  const screen=name=>page.locator('#game[data-screen="'+name+'"]').waitFor()
  const tap=key=>action(page,key).tap()
  const labels=async expected=>{
    for(const [key,text] of Object.entries(expected)){
      const button=action(page,key)
      await button.waitFor()
      assert.equal(await button.getAttribute('data-label'),text,key+' button')
      assert.equal(await button.getAttribute('aria-label'),text,key+' accessible name')
    }
  }
  const session=await page.context().newCDPSession(page)
  const finger=async(key,id)=>{
    const {x,y,width,height}=await action(page,key).boundingBox()
    return {id,x:x+width/2,y:y+height/2}
  }
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const size=async value=>page.locator('#touch[data-size="'+value+'"]').waitFor()
  const reminder=page.locator('#touch .rotate-hint')
  await fit(page,390,844,'portrait-menu')
  await reminder.waitFor()
  await size('medium')
  await fit(page,844,390,'landscape-menu')
  assert.equal(await reminder.isVisible(),false)
  await tap('up')
  await tap('ok')
  await screen('options')
  await tap('up')
  await page.locator('#game[data-focus="16"]').waitFor()
  const padWidth=async()=>(await page.locator('[data-stick]').boundingBox()).width
  const medium=await padWidth()
  await tap('right')
  await size('large')
  assert.ok(await padWidth()>medium)
  await fit(page,844,390,'options-large')
  await fit(page,320,490,'compact-large')
  await page.reload()
  await screen('home')
  await size('large')
  await tap('up')
  await tap('ok')
  await screen('options')
  await tap('up')
  await tap('right')
  await size('small')
  await fit(page,844,390,'options-small')
  assert.ok(await padWidth()<medium)
  await tap('right')
  await size('medium')
  await page.reload()
  await screen('home')
  await fit(page,390,844,'menu-restored')
  await tap('view')
  await screen('news')
  assert.equal(await action(page,'extra').count(),0)
  await tap('down')
  await page.locator('#game[data-news-page="1"]').waitFor()
  await tap('ok')
  await page.locator('#game[data-tab="1"][data-news-page="1"]').waitFor()
  await tap('ok')
  await page.locator('#game[data-tab="0"][data-news-page="1"]').waitFor()
  await tap('back')
  await screen('home')
  await tap('down')
  await page.locator('#game[data-focus="1"]').waitFor()
  await tap('ok')
  await screen('online')
  await tap('right')
  await page.locator('#game[data-multiplayer="coop"]').waitFor()
  await tap('right')
  await page.locator('#game[data-multiplayer="duos"]').waitFor()
  await tap('up')
  await page.locator('#game[data-screen="online"][data-focus="2"]').waitFor()
  await tap('back')
  await screen('home')
  await tap('up')
  await tap('ok')
  await screen('matchup')
  await tap('up')
  await tap('right')
  await page.locator('#game[data-screen="matchup"][data-players="0"]').waitFor()
  await tap('left')
  await page.locator('#game[data-screen="matchup"][data-players="1"]').waitFor()
  await tap('down')
  await tap('ok')
  await screen('game')
  // Skip the opening broadcast using the original canvas target.
  const select=async(x,y)=>{
    const b=await page.locator('#game').boundingBox()
    await page.touchscreen.tap(b.x+x*b.width/640,b.y+y*b.height/480)
  }
  await select(563,26)
  await page.locator('#game[data-broadcast=""]').waitFor()
  await action(page,'shoot').waitFor()
  for(const [w,h,label] of [[844,390,'landscape'],[568,300,'small'],[320,490,'compact'],[390,844,'portrait']]){
    await fit(page,w,h,label)
  }
  await tap('pause')
  await screen('pause')
  await tap('back')
  await screen('game')
  const stick=await finger('up',1),right=await finger('right',1),shot=await finger('shoot',2)
  // The release window can be shorter than a screenshot or locator poll.
  await page.evaluate(()=>{
    const button=document.querySelector('[data-action="shoot"]')
    window.releaseGlow=false
    const observer=new MutationObserver(()=>{
      if(button.matches('[data-perfect][data-held][data-label="RELEASE"]')){
        window.releaseGlow=getComputedStyle(button).getPropertyValue('--face').trim()
        observer.disconnect()
      }
    })
    observer.observe(button,{attributes:true})
  })
  await touch('touchStart',stick,shot)
  await touch('touchMove',{...right,y:stick.y},shot)
  for(const key of ['up','right','shoot'])await page.locator('[data-action="'+key+'"][data-held]').waitFor()
  await page.waitForFunction(()=>window.releaseGlow)
  assert.equal(await page.evaluate(()=>window.releaseGlow),'#49ec9a')
  await touch('touchEnd')
  assert.equal(await page.locator('[data-held]').count(),0)
  await page.locator('#game[data-holder=""]').waitFor()
  assert.equal(await page.locator('#touch [data-perfect]').count(),0)
  await page.reload()
  await screen('home')
  await page.setViewportSize({width:844,height:390})
  await tap('down')
  await tap('down')
  await tap('ok')
  await screen('lessons')
  const drill=async n=>{
    for(let i=0;i<n;i++)await tap('down')
    await tap('ok')
    await screen('game')
    await page.locator('#game[data-lesson="playing"]').waitFor()
  }
  const complete=()=>page.locator('#game[data-lesson="success"]').waitFor()
  const lessons=async()=>{
    await page.reload()
    await screen('home')
    await tap('down')
    await tap('down')
    await tap('ok')
    await screen('lessons')
  }
  await drill(0)
  await labels({redirect:'POP UP',pass:'PASS',shoot:'KICK 3'})
  await page.screenshot({path:out+'/pop-up.png'})
  await tap('redirect')
  await complete()
  await tap('ok')
  await page.locator('#game[data-lesson="playing"]').waitFor()
  await labels({pass:'PASS',two:'HEADER 2',shoot:'SHOOT'})
  await page.screenshot({path:out+'/attack.png'})
  await tap('pass')
  await complete()
  await page.locator('#game[data-holder="1"][data-controlled="1,"]').waitFor()
  await lessons()
  await drill(3)
  await touch('touchStart',await finger('two',1))
  await page.waitForFunction(()=>document.querySelector('#touch [data-action="two"][data-perfect][data-label="RELEASE"]'))
  await touch('touchEnd')
  await complete()
  await page.screenshot({path:out+'/self-header.png'})
  await lessons()
  await drill(6)
  await labels({pass:'STEAL'})
  assert.equal(await action(page,'switch').count(),0)
  await page.screenshot({path:out+'/defense.png'})
  await tap('up')
  await complete()
  await page.locator('#game[data-controlled="1,"]').waitFor()
  await tap('ok')
  await labels({pass:'STEAL'})
  await tap('pass')
  await complete()
  await tap('ok')
  await labels({pass:'BLOCK'})
  await tap('pass')
  await complete()
  await page.reload()
  await screen('home')
  await tap('up')
  await tap('ok')
  await screen('options')
  for(let n=0;n<4;n++)await tap('up')
  await page.locator('#game[data-focus="13"]').waitFor()
  await tap('right')
  await lessons()
  await drill(5)
  await labels({shoot:'KICK 3'})
  await touch('touchStart',await finger('shoot',1))
  await page.waitForFunction(()=>Number(document.querySelector('#game').dataset.tick)>=56)
  await labels({shoot:'RELEASE'})
  assert.equal(await page.locator('#touch [data-perfect]').count(),0,'Shot timing off')
  await touch('touchEnd')
  assert.equal(await page.locator('[data-held]').count(),0)
  console.log('Control followed the pass on offense and defense without a switch button.')
  await page.close()
  const tablet=await open('iPad (gen 7)')
  await fit(tablet,1024,768,'tablet')
  await tablet.close()
  assert.deepEqual(errors,[])
  console.log('Touch sizes, rotation prompt, green release, meter off, pause, dedicated header, defense, pass and pop-up passed offline.')
}finally{await browser.close()}
