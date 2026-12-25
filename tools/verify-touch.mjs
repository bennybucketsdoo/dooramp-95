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
  await page.locator('#game[data-focus="18"]').waitFor()
  await tap('up')
  await page.locator('#game[data-focus="17"]').waitFor()
  await tap('right')
  const manualSwitch=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dooramp95.settings.v1')).manualSwitch)
  assert.equal(await manualSwitch(),true)
  await tap('left')
  assert.equal(await manualSwitch(),false)
  await tap('down')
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
  await tap('up')
  await tap('ok')
  await screen('matchup')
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
  await select(238,181)
  await screen('game')
  await labels({toss:'BOBBLE',pass:'PASS',redirect:'HEADER',shoot:'SHOOT'})
  await page.screenshot({path:out+'/attack.png'})
  const pass=await finger('pass',1),kick=await finger('redirect',2)
  await touch('touchStart',pass,kick)
  await page.locator('#game[data-lesson="success"]').waitFor()
  await touch('touchEnd')
  await page.screenshot({path:out+'/pass-and-kick.png'})
  // Next drill starts on defense and waits for the first input.
  await tap('ok')
  await page.locator('#game[data-lesson="playing"][data-possession="1"]').waitFor()
  await labels({shoot:'BLOCK',toss:'STEAL',pass:'SWITCH'})
  await page.screenshot({path:out+'/defense.png'})
  await tap('pause')
  await screen('pause')
  await tap('down')
  await tap('down')
  await tap('ok')
  await screen('lessons')
  await select(238,103)
  await screen('game')
  // Mat to Knee uses one continuous press. Verify the visible glyphs change
  // while that finger stays down and the player still completes the catch.
  await labels({redirect:'DROP'})
  const drop=await action(page,'redirect').locator('path').getAttribute('d')
  await touch('touchStart',await finger('redirect',1))
  await page.waitForFunction(before=>{
    const pop=document.querySelector('#touch [data-action="redirect"][data-label="POP UP"][data-held] path')
    return pop && pop.getAttribute('d')!==before
  },drop)
  await labels({redirect:'POP UP',toss:'CATCH'})
  await page.screenshot({path:out+'/pop-up.png'})
  await page.locator('#game[data-lesson="success"]').waitFor()
  await touch('touchEnd')
  assert.equal(await page.locator('[data-held]').count(),0)
  // The guided rally stops exactly when the foot can meet the ball.
  const rally=async()=>{
    await page.reload()
    await screen('home')
    await tap('down')
    await tap('down')
    await tap('ok')
    await screen('lessons')
    await select(238,362)
    await screen('game')
    for(const [tick,key] of [[0,'pump'],[45,'toss'],[137,'redirect']]){
      await page.locator('#game[data-tick="'+tick+'"]').waitFor()
      await tap(key)
    }
    await page.locator('#game[data-tick="272"]').waitFor()
    await labels({redirect:'HEADER',pass:'PASS'})
    await touch('touchStart',await finger('mod',1),await finger('pass',2))
    await page.locator('#game[data-tick="330"]').waitFor()
    await touch('touchEnd')
    await labels({redirect:'KICK'})
  }
  await rally()
  const green=page.locator('#touch [data-perfect][data-label="KICK"]')
  await green.waitFor()
  assert.equal(await green.evaluate(el=>getComputedStyle(el).getPropertyValue('--face').trim()),'#49ec9a')
  await page.screenshot({path:out+'/kick.png'})
  await tap('redirect')
  await page.locator('#game[data-lesson="success"]').waitFor()
  await page.reload()
  await screen('home')
  await tap('up')
  await tap('ok')
  await screen('options')
  for(let n=0;n<5;n++)await tap('up')
  await page.locator('#game[data-focus="14"]').waitFor()
  await tap('right')
  await rally()
  assert.equal(await page.locator('#touch [data-perfect]').count(),0,'Shot timing off')
  await tap('redirect')
  await page.locator('#game[data-lesson="success"]').waitFor()
  // The same touch target still follows its label with split bindings.
  await page.reload()
  await screen('home')
  await tap('up')
  await tap('ok')
  await screen('options')
  for(let i=0;i<5;i++)await tap('down')
  await tap('right') // Ben starts with possession.
  for(let i=0;i<7;i++)await tap('up')
  await page.locator('#game[data-focus="17"]').waitFor()
  await tap('right')
  assert.equal(await manualSwitch(),true)
  await page.reload()
  await screen('home')
  await tap('ok')
  await screen('matchup')
  await tap('ok')
  await screen('game')
  await tap('ok')
  await page.locator('#game[data-broadcast=""][data-holder="1"][data-controlled="1,"]').waitFor()
  await labels({pass:'PASS'})
  await tap('pass')
  await page.locator('#touch [data-action="pass"][data-label="SWITCH"]').waitFor()
  await page.locator('#game[data-controlled="1,"]').waitFor()
  await tap('pass')
  await page.locator('#game[data-controlled="0,"]').waitFor()
  console.log('Manual switching preserved the context-sensitive touch button.')
  await page.close()
  const tablet=await open('iPad (gen 7)')
  await fit(tablet,1024,768,'tablet')
  await tablet.close()
  assert.deepEqual(errors,[])
  console.log('Touch sizes, rotation prompt, green release and kick, meter off, pause, two-finger header, defense and drop-to-pop passed offline.')
}finally{await browser.close()}
