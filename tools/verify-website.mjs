/** Verify the actual handoff archive without making a public deployment.
 * An optional directory checks an extracted source release instead. */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFile, mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'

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
  for(const [label,width,restricted] of [['desktop',1280,false],['phone',375,true]]){
    const ctx=await browser.newContext({viewport:{width,height:900},offline:true})
    const errors=[],base='https://dooramp.test'
    ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
    await ctx.route('**/*',route=>{
      const url=route.request().url()
      if(url===base+'/dooramp-95.html')return route.fulfill({contentType:'text/html',body:contents['dooramp-95.html']})
      if(url===base+'/club/play/')return route.fulfill({
        contentType:'text/html',headers:restricted?{'Permissions-Policy':'gamepad=()'}:{},
        body:'<!doctype html><meta charset="utf-8"><title>Embed test</title><button id="before">Before</button>'+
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
    assert.ok(size.width<=width && Math.abs(size.height-size.width*.75)<=1)
    const rendering=await frame.locator('canvas').evaluate(c=>getComputedStyle(c).imageRendering)
    assert.equal(rendering,size.width<640?'auto':'pixelated')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await frame.locator('canvas').click()
    await page.keyboard.press('Enter')
    await screen('matchup')
    await page.keyboard.press('Enter')
    await screen('game')
    await frame.locator('canvas[data-broadcast="pregame"]').waitFor({timeout:3000})
    await page.keyboard.press('Enter')
    const tick=await frame.locator('canvas').getAttribute('data-tick')
    await frame.locator('canvas[data-screen="game"]:not([data-tick="'+tick+'"])').waitFor({timeout:3000})
    await page.locator('iframe').screenshot({path:out+'/'+label+'.png'})
    await page.keyboard.press('Shift+Tab')
    await page.locator('#before:focus').waitFor({timeout:3000})
    await screen('pause')
    const [direct]=await Promise.all([ctx.waitForEvent('page'),page.locator('a').click()])
    await direct.locator('canvas[data-screen="home"]').waitFor({timeout:6000})
    assert.deepEqual(errors,[])
    console.log(label,size.width+'x'+size.height,restricted?'gamepad blocked':'gamepad allowed',
      'Quick Game, focus return, pause and direct link passed')
    await ctx.close()
  }
}finally{await browser.close()}
