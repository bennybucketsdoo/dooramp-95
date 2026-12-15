/** Exercise both ways of starting an extracted GitHub download offline.
 * node tools/verify-download.mjs [root of the extracted repository] */
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const root=resolve(process.argv[2]??'.')
const html=resolve(root,'Play/Dooramp 95.html')
const digest=async p=>createHash('sha256').update(await readFile(p)).digest('hex')
const hash=await digest(html)
assert.equal(hash,await digest('Release/Dooramp 95.html'),'Run the build and copy the tested HTML to Play first.')
const file=pathToFileURL(html).href
const index=pathToFileURL(resolve(root,'index.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const entry of [index,file]){
    const errors=[], page=await browser.newPage({offline:true,viewport:{width:640,height:480}})
    page.on('request',r=>{if(![index,file].includes(r.url()) && !r.url().startsWith('data:'))errors.push(r.url().slice(0,180))})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
    await page.goto(entry,{waitUntil:'commit'})
    await page.waitForURL(file)
    await page.waitForSelector('canvas[data-screen="home"]')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await page.waitForSelector('canvas[data-screen="game"][data-phase="opening"]')
    await page.keyboard.press('F4')
    await page.waitForSelector('canvas[data-screen="plans"]')
    assert.deepEqual(errors,[])
    console.log(entry===index?'index.html':'Play/Dooramp 95.html','opened the game, Quick Game and Game Plan offline.')
    await page.close()
  }
  console.log('Verified offline build',hash)
}finally{await browser.close()}
