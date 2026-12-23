import { Pixels, clamp, mix, random } from '../art/pixels.ts'
import { previewPixels, renderPixels } from '../art/scene.ts'
import { courts } from '../courts.ts'
import { edition } from '../game/paper.ts'
import { teamLabel } from '../game/roster.ts'
import type { Snapshot } from '../shared.ts'
import { badge } from './badges.ts'
import { box, print } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { Layer, View } from './view.ts'

const ink='#191e26',paper='#f5ecd5',red='#a72c21',muted='#54504b'
const editions=new WeakMap<Layer,ReturnType<typeof press>>()
type Issue=ReturnType<typeof edition>

function canvas(w:number,h:number){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  return el.getContext('2d')!
}

// Print a real replay still for a played match. Simulated games show the venue.
// The full-color copy sits behind the paper, out of focus.
function photo(c:Ctx,issue:Issue,frames:Snapshot[]){
  const g=new Pixels()
  const shot=frames.slice().reverse().find(s=>s.contacts.some(e=>e.tick===s.tick &&
    e.player!=null && ['shot','kick','dropkick','header','tip','rear'].includes(e.action??'')))
  const scene=shot??frames[Math.floor(frames.length*.5)]
  if(scene)renderPixels(g,scene,{training:false,replay:true,debug:false,showMarkers:false})
  else previewPixels(g,issue.court,120)
  const still=canvas(640,480),back=canvas(640,480)
  const pixels=still.createImageData(640,480)
  pixels.data.set(new Uint8Array(g.a.buffer))
  still.putImageData(pixels,0,0)
  back.filter='blur(5px)'
  back.drawImage(still.canvas,-20,-15,680,510)
  back.filter='none'
  box(back,0,0,640,480,'#03112d99')
  const w=320,h=154,picture=still.createImageData(w,h)
  const dither=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(x+y*w),at=(2*y+(scene?76:12))*640+2*x
    let light=0
    for(const offset of [0,1,640,641]){
      const p=g.a[at+offset]
      light+=.3*(p&255)+.59*((p>>8)&255)+.11*((p>>16)&255)
    }
    const a=clamp(Math.round((light/4-19+(dither[x%4+y%4*4]-7.5)*4.2)/47)/4)
    picture.data[i]=21+219*a
    picture.data[i+1]=28+201*a
    picture.data[i+2]=35+171*a
    picture.data[i+3]=255
  }
  still.putImageData(picture,0,0)
  box(c,18,164,324,149,ink)
  c.imageSmoothingEnabled=false
  c.drawImage(still.canvas,0,0,w,h,20,166,320,145)
  return back.canvas
}

function type(c:Ctx,text:string,x:number,y:number,font:string,max:number,align:CanvasTextAlign='left',color=ink){
  c.font=font;c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color
  c.fillText(text,x,y,max)
}

// Break at the word nearest the middle in print, not just in character count.
function column(c:Ctx,issue:Issue){
  box(c,18,338,262,2,red)
  const tag='bold 12px Arial, sans-serif'
  c.font=tag
  const label=Math.ceil(c.measureText(issue.byline).width)+23
  box(c,18,331,label,17,red)
  type(c,issue.byline,18+label/2,344,tag,label-10,'center',paper)
  type(c,'OPINION',342,344,'bold 11px Arial, sans-serif',64,'right',red)
  const font='bold italic 16px Georgia, serif'
  const words=issue.opinion.split(' ')
  c.font=font
  const measure=(text:string)=>c.measureText(text).width
  let lineA=issue.opinion,lineB='',best=Infinity
  for(let i=1;i<words.length;i++){
    const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ')
    const size=Math.max(measure(a),measure(b))
    if(size<best){best=size;lineA=a;lineB=b}
  }
  type(c,lineA,18,370,font,324)
  type(c,lineB,18,390,font,324)
}

// Typeset once at double resolution. A rotated sheet needs subpixel precision
// for the small scores and captions, even after the newspaper comes to rest.
function press(issue:Issue,frames:Snapshot[]){
  const c=canvas(1200,820)
  c.scale(2,2)
  box(c,0,0,600,410,paper)
  const grain=random(95)
  for(let i=0;i<6000;i++)box(c,grain()*600,grain()*410,1,1,'#693f120f')
  box(c,18,7,564,2,ink)
  box(c,18,11,564,1,ink)
  box(c,18,17,104,36,red)
  print(c,'FINAL',70,21,2,paper,'center',88,true,false,2)
  print(c,'EDITION',70,39,1.38,paper,'center',88,false,false,1.8)
  type(c,'NDL NEWS',300,52,'900 italic 53px Georgia, serif',313,'center')
  type(c,'25¢',530,39,'bold 29px Georgia, serif',98,'center')
  print(c,'SPORTS',530,44,1.26,ink,'center',98,false,false,2)
  box(c,18,59,564,2,ink)
  print(c,'National Dooramp League',18,66,1.48,ink,'left',260,true)
  print(c,issue.issue+(issue.simulated?'  /  SIM':'  /  LIVE'),582,66,1.48,ink,'right',284,true)
  box(c,18,80,564,1,ink)
  type(c,issue.title.toUpperCase(),300,118,'900 41px Impact, Arial Black, sans-serif',564,'center')
  type(c,issue.lead,18,138,'bold 17px Georgia, serif',564)
  type(c,issue.detail,18,157,'16px Georgia, serif',564)
  const background=photo(c,issue,frames)
  print(c,issue.simulated?'Venue':'From the court',18,317,1.32,red,'left',135,true)
  print(c,courts[issue.court].name,342,317,1.32,ink,'right',185,true)
  column(c,issue)
  box(c,354,164,1,230,'#9e9786')
  box(c,367,164,215,20,red)
  print(c,issue.instant?'Instant win':'Final score',475,169,1.5,paper,'center',202,true,false,.8)
  for(const [i,club] of [issue.winning,issue.losing].entries()){
    const y=204+i*37
    badge(c,club,386,y,.73)
    type(c,teamLabel(club),407,y+5,'bold 16px Georgia, serif',131)
    type(c,String(i?issue.lost:issue.won),579,y+7,'bold 23px Georgia, serif',37,'right',i?muted:ink)
    if(!i)box(c,368,y+17,213,1,'#bdb39c')
  }
  box(c,367,261,215,20,ink)
  print(c,issue.sidebar,475,266,1.5,paper,'center',202,true,false,.8)
  const step=Math.min(23,Math.floor(114/issue.rows.length))
  for(const [i,[a,b]] of issue.rows.entries()){
    const y=281+i*step
    if(i%2===0)box(c,367,y,215,step,'#e3dac5')
    print(c,a,375,y+Math.floor((step-11)/2),1.55,ink,'left',110)
    print(c,b,574,y+Math.floor((step-11)/2),1.55,ink,'right',92)
  }
  box(c,18,399,564,2,ink)
  // A faint vertical fold in the newsprint.
  const fold=c.createLinearGradient(279,0,315,0)
  fold.addColorStop(0,'#75490b00')
  fold.addColorStop(.52,'#75490b12')
  fold.addColorStop(.57,'#ffffff47')
  fold.addColorStop(1,'#ffffff00')
  c.fillStyle=fold;c.fillRect(279,0,36,410)
  const direction=(issue.won*3+issue.lost+issue.winning.short.charCodeAt(0))%2?1:-1
  return {page:c.canvas,background,direction}
}

// Drop straight toward the court, land with a slap and settle off square.
// The shadow closes as the stack meets the surface. Keep the text still
// after the single rebound, regardless of how long the paper stays open.
export function paperPose(ms:number,direction:number){
  const drop=clamp(ms/135),settle=clamp((ms-135)/175)
  const height=1-drop*drop
  const rebound=4*settle*(1-settle)**2
  return {
    scale:1+.55*height+.061*rebound,
    tilt:direction*mix(.009,.051,drop*drop+.28*rebound),
    shadow:5+34*height+7*rebound,
  }
}

export function drawPaper(v:View){
  const {layer,ctx:c}=v,sim=layer.note==='simulation'
  let copy=editions.get(layer)
  if(!copy){
    const issue=edition(sim?undefined:v.game,sim||v.seasons.active?v.seasons.current:undefined)
    copy=press(issue,sim?[]:v.tape.frames)
    editions.set(layer,copy)
  }
  const {page,background,direction}=copy
  const time=window.matchMedia('(prefers-reduced-motion: reduce)').matches?310:v.now-(layer.entered??0)
  const pose=paperPose(time,direction)
  c.drawImage(background,0,0)
  c.save()
  c.translate(320,223)
  c.rotate(pose.tilt)
  c.scale(pose.scale,pose.scale)
  box(c,-297+pose.shadow*.6,-201+pose.shadow,602,412,'#03071689')
  box(c,-296,-200,600,410,'#948c79')
  box(c,-298,-202,600,410,'#c5baa2')
  box(c,-299,-204,600,410,'#ded2b8')
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  c.drawImage(page,-300,-205,600,410)
  c.restore()
  const key=v.input.device==='touch'?'TAP':v.input.device==='pad'?'A':'ENTER'
  const dest=sim||layer.note==='season'?'Season':layer.note==='home'?'Main menu':layer.note==='rematch'?'Rematch':'Results'
  box(c,0,451,640,29,'#061429df')
  print(c,key+'   •   '+dest,320,459,1.9,'#ffeab1','center',550,true)
  area(v,-2,0,0,640,480)
}
