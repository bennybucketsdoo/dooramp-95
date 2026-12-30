import { HZ } from '../preset.ts'
import { MatchDriver } from './driver.ts'
import type { HostCommand, HostReply } from './protocol.ts'

// Keep the match clock independent of rendering and the host's local menus.
let timer:ReturnType<typeof setInterval>|undefined
let failed=false
function stop(){
  clearInterval(timer)
  timer=undefined
}
function report(reply:HostReply){
  if(reply.type==='hostFrame' && reply.final)stop()
  self.postMessage(reply)
}
function fail(){
  stop()
  if(!failed){
    failed=true
    report({type:'hostFailed'})
  }
  return true
}
const driver=new MatchDriver(report)
self.onerror=fail
self.onmessageerror=fail
self.onmessage=({data}:MessageEvent<HostCommand>)=>{
  if(failed)return
  if(data.type==='hostStart')stop()
  driver.receive(data)
  if(data.type==='hostPlay' && timer==null){
    let previous=performance.now()
    timer=setInterval(()=>{
      const now=performance.now()
      // Avoid a burst of overdue gameplay after device suspension.
      driver.advance(Math.min(250,now-previous),true)
      previous=now
    },1000/HZ)
  }
}
