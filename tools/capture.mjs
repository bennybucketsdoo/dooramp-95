/** Capture only the standalone game's canvas and synthesized Web Audio bus.
 * No system screen, microphone or system audio is requested or recorded. */
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:640,height:480},offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const original=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination && !window.gameAudio){
        window.gameAudio=this.context.createMediaStreamDestination()
        original.call(this,window.gameAudio)
      }
      return original.call(this,dest,...args)
    }
  })
  const url=pathToFileURL(resolve('Release/Dooramp 95.html')).href
  await page.goto(url)
  const wait=ms=>page.waitForTimeout(ms)
  const press=k=>page.keyboard.press(k)
  const screen=()=>page.evaluate(()=>document.querySelector('canvas').dataset.screen)
  const frame=n=>page.waitForFunction(n=>Number(document.querySelector('canvas').dataset.frame)>=n,n,{timeout:14000})
  await wait(850)
  // A fresh browser has no saved games. Complete one CPU vs CPU Classic
  // exhibition before filming its full-game replay in the booth.
  for(const k of ['Enter','ArrowUp','ArrowLeft','ArrowUp','ArrowUp','ArrowRight','ArrowDown','ArrowDown','ArrowDown','Enter'])
    await press(k)
  await page.waitForFunction(()=>['result','paper'].includes(document.querySelector('canvas').dataset.screen),undefined,{timeout:180000})
  for(let i=0;i<3 && await screen()!=='home';i++)await press('Escape')
  assert.equal(await screen(),'home')
  await wait(850)
  const ext=await page.evaluate(()=>{
    const stream=document.querySelector('canvas').captureStream(60)
    stream.addTrack(window.gameAudio.stream.getAudioTracks()[0])
    const mimeType=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/webm;codecs=vp9,opus'].find(t=>MediaRecorder.isTypeSupported(t))
    if(!mimeType)throw Error('MP4 or WebM recording support is required')
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4000000,audioBitsPerSecond:128000})
    const chunks=[]
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    window.finishCapture=()=>new Promise((done,reject)=>{
      recorder.onstop=async()=>{
        const blob=new Blob(chunks,{type:mimeType})
        const reader=new FileReader()
        reader.onload=()=>done(reader.result.split(',').at(-1))
        reader.onerror=reject
        reader.readAsDataURL(blob)
      }
      recorder.stop()
    })
    recorder.start()
    return mimeType.includes('mp4')?'mp4':'webm'
  })
  await wait(1250)
  for(let i=0;i<3;i++){await press('ArrowDown');await wait(130)}
  await press('Enter')
  await wait(950)
  await press('Enter')
  await frame(500)
  await press('z')
  await frame(870)
  await press('z')
  await press('e')
  await wait(4750)
  await wait(600)
  await press('Escape')
  await page.waitForFunction(()=>document.querySelector('canvas').dataset.screen==='chooser')
  await wait(400)
  const file=resolve('Release/Signature Rally.'+ext)
  const data=Buffer.from(await page.evaluate(()=>window.finishCapture()),'base64')
  assert.ok(data.length>100000,'Empty recording')
  await writeFile(file,data)
  assert.deepEqual(errors,[])
  const check=await browser.newPage({offline:true})
  await check.goto(pathToFileURL(file).href)
  await check.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
  const metadata=await check.evaluate(async()=>{
    const v=document.querySelector('video')
    v.muted=true
    await v.play()
    await new Promise(resolve=>v.requestVideoFrameCallback(resolve))
    return {width:v.videoWidth,height:v.videoHeight,seconds:v.duration,bytesOfAudio:v.webkitAudioDecodedByteCount}
  })
  assert.equal(metadata.width,640);assert.equal(metadata.height,480)
  console.log(file,data.length,'bytes',metadata)
}finally{await browser.close()}
