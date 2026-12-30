/** Verify the actual handoff archive without making a public deployment.
 * An optional directory checks an extracted source release instead. */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile, mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium,devices} from 'playwright-core'

const root=resolve(process.argv[2]??'.')
const zip=resolve(root,'Website/Dooramp95-website.zip')
const windows=process.platform==='win32'
const unpack=(...args)=>execFileSync(windows?'tar.exe':'unzip',args,
  {windowsHide:true,maxBuffer:16*1024*1024})
const files=unpack(windows?'-tf':'-Z1',zip).toString().trim().split(/\r?\n/).sort()
const expected={
  'dooramp-95.html':'Play/Dooramp 95.html',
  'dooramp-95.png':'docs/evidence/title.png',
  'controls.txt':'docs/How to play.txt',
  'update-log.txt':'docs/Update log.txt',
  'embed.txt':'Website/embed.txt',
  'README.md':'Website/README.md',
}
assert.deepEqual(files,Object.keys(expected).sort())
const contents={}
for(const name of files){
  const data=unpack(windows?'-xOf':'-p',zip,name)
  assert.ok(data.equals(await readFile(resolve(root,expected[name]))),name+' is out of date')
  contents[name]=data
}
const browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome',headless:true})
try{
  const out='test-results/website'
  await mkdir(out,{recursive:true})
  for(const [label,width,height,mobile] of [
    ['desktop',1280,900,false],['narrow-desktop',375,900,false],
    ['phone',375,812,true],['landscape',844,390,true],
  ]){
    const restricted=label!=='desktop'
    const ctx=await browser.newContext({...(mobile?devices['Pixel 5']:{}),deviceScaleFactor:1,viewport:{width,height},offline:true})
    const errors=[],base='https://dooramp.test'
    ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
    await ctx.route('**/*',route=>{
      const url=route.request().url()
      if(url===base+'/dooramp-95.html')return route.fulfill({contentType:'text/html',body:contents['dooramp-95.html']})
      if(url===base+'/club/play/')return route.fulfill({
        contentType:'text/html',headers:restricted?{'Permissions-Policy':'gamepad=()'}:{},
        body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Embed test</title><button id="before">Before</button>'+
          contents['embed.txt'].toString()+'<button>After</button>',
      })
      errors.push(url)
      return route.abort()
    })
    const page=await ctx.newPage()
    await page.goto(base+'/club/play/')
    const frame=page.frameLocator('iframe')
    const screen=key=>frame.locator('canvas[data-screen="'+key+'"]').waitFor({timeout:6000})
    await screen('home')
    assert.deepEqual(errors,[])
    const size=await page.locator('iframe').boundingBox()
    const ratio=mobile ? (width>height ? .5 : 14/9) : .75
    assert.ok(size.width<=width && Math.abs(size.height-Math.min(size.width*ratio,mobile?height*.96:Infinity))<=1)
    const canvas=await frame.locator('#game').boundingBox()
    assert.ok(Math.abs(canvas.height-.75*canvas.width)<=1)
    assert.equal(await frame.locator('#touch').count(),mobile?1:0,label+' touch visibility')
    const rendering=await frame.locator('canvas').evaluate(c=>getComputedStyle(c).imageRendering)
    assert.equal(rendering,canvas.width<640?'auto':'pixelated')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const touch=key=>frame.locator('#touch [data-action="'+key+'"]').tap({timeout:5000})
    const confirm=()=>mobile?touch('ok'):page.keyboard.press('Enter')
    if(!mobile)await frame.locator('canvas').click()
    const move=(action,key)=>mobile?touch(action):page.keyboard.press(key)
    await move('down','ArrowDown')
    await confirm()
    await screen('online')
    await page.locator('iframe').screenshot({path:out+'/'+label+'-online.png'})
    await move('left','ArrowLeft')
    await frame.locator('#game[data-multiplayer="duos"]').waitFor({timeout:3000})
    await move('up','ArrowUp')
    await confirm()
    // Wrapping up from Host goes straight to Join, without networking.
    await screen('join')
    const field=frame.getByRole('textbox',{name:'Room code or invite link'})
    assert.equal(await field.inputValue(),'')
    await page.locator('iframe').screenshot({path:out+'/'+label+'-join.png'})
    await move('back','Escape')
    assert.ok(await field.isHidden())
    await screen('online')
    await frame.locator('#game[data-multiplayer="duos"]').waitFor({timeout:3000})
    await page.reload()
    await screen('home')
    if(!mobile)await frame.locator('canvas').click()
    await confirm()
    await screen('matchup')
    await confirm()
    await screen('game')
    await frame.locator('canvas[data-broadcast="pregame"]').waitFor({timeout:3000})
    await confirm()
    const tick=await frame.locator('canvas').getAttribute('data-tick')
    await frame.locator('canvas[data-screen="game"]:not([data-tick="'+tick+'"])').waitFor({timeout:3000})
    await page.locator('iframe').screenshot({path:out+'/'+label+'.png'})
    if(mobile){
      const court=await frame.locator('#game').boundingBox()
      const shot=await frame.locator('#touch [data-action="shoot"]').boundingBox()
      const pad=await frame.locator('#touch [data-stick]').boundingBox()
      if(width>height)assert.ok(pad.x+pad.width<=court.x+1&&shot.x>=court.x+court.width-1)
      else assert.ok(Math.min(shot.y,pad.y)>=court.y+court.height-1)
      await touch('pause')
    }else{
      await page.keyboard.press('Shift+Tab')
      await page.locator('#before:focus').waitFor({timeout:3000})
    }
    await screen('pause')
    const [direct]=await Promise.all([ctx.waitForEvent('page'),page.locator('a').click()])
    await direct.locator('canvas[data-screen="home"]').waitFor({timeout:6000})
    assert.deepEqual(errors,[])
    console.log(label,size.width+'x'+size.height,restricted?'gamepad blocked':'gamepad allowed','2 vs 2 selection and code entry,',
      mobile?'Touch Quick Game, pause and direct link passed':'Quick Game, focus return, pause and direct link passed')
    await ctx.close()
  }
}finally{await browser.close()}
