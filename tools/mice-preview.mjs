// node tools/mice-preview.mjs — render the 2026 roster directly from source.
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {build,normalizePath} from 'vite'
import {chromium} from 'playwright-core'

// Only a canvas is needed. Bundle the game's own art functions in memory so
// this works offline even before the next playable HTML has been packaged.
const entry=normalizePath(resolve('src/mice-preview.ts'))
const [bundle]=await build({
  configFile:false,logLevel:'error',publicDir:false,
  plugins:[{name:'mice-preview',resolveId(id){if(normalizePath(id)===entry)return entry},load(id){
    if(id===entry)return `
      export {playerAt,ballAt,teams} from './fixture.ts'
      export {COURT,ROSTER} from './preset.ts'
      export {fromScreen} from './art/projection.ts'
      export {Pixels} from './art/pixels.ts'
      export {drawPlayer} from './art/players.ts'
      export {badge} from './ui/badges.ts'
      export {wordmark} from './ui/brand.ts'
      export {network} from './ui/opening.ts'
      export {P,print,shadow,box,stripe} from './ui/pixel.ts'
    `
  }}],
  build:{write:false,lib:{entry,formats:['iife'],name:'gameArt'}},
})

function lineup(){
  const {playerAt,ballAt,teams,COURT,ROSTER,fromScreen,Pixels,drawPlayer,
    badge,wordmark,network,P,print,shadow,box,stripe}=window.gameArt
  const team=teams.find(team=>team.logo==='mice')
  const roster=ROSTER.mice
  const surface=(w,h)=>{
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingEnabled=false
    return ctx
  }
  const board=surface(1440,810),standing=surface(1440,810),study=surface(1344,864)
  const stage=surface(128,166),img=stage.createImageData(128,166)
  const pixels=new Pixels(128,166,new Uint32Array(img.data.buffer))
  const origin=fromScreen(64,138)
  function player(i,octant){
    const model=playerAt(i,origin.x,origin.y,0,roster[i])
    const angle=octant*Math.PI/4,cos=Math.cos(angle),sin=Math.sin(angle)
    model.active=true
    model.face={x:COURT.sin*cos+COURT.cos*sin,y:-COURT.cos*cos+COURT.sin*sin}
    pixels.a.fill(0)
    const head=drawPlayer(pixels,model,team,72,ballAt(0,0,0))
    stage.putImageData(img,0,0)
    // Anchor to the actual head, since idle stances have different leans.
    return (c,x,y,w,h,scale,above)=>{
      const sx=Math.round(head.x-w/2),sy=Math.round(head.y)-above
      c.drawImage(stage.canvas,sx,sy,w,h,x,y,w*scale,h*scale)
    }
  }

  const c=board
  box(c,0,0,1440,810,P.night)
  for(let x=-180;x<1440;x+=95)stripe(c,x,0,42,134,'#0e2347')
  box(c,0,131,1440,5,team.color)
  box(c,0,136,1440,4,team.trim)
  wordmark(c,25,12,218)
  stripe(c,260,16,7,100,P.red)
  stripe(c,274,16,3,100,P.edge)
  badge(c,team,400,67,2.7)
  shadow(c,team.name,494,34,8.5,P.white,'left',680,true,true)
  print(c,'2026  •  TEAM ROSTER',502,103,2.48,team.color,'left',560,true,true,2)
  c.save();c.translate(1170,39);c.scale(2,2);network(c,0,0);c.restore()
  standing.drawImage(c.canvas,0,0)
  box(study,0,0,1344,864,P.night)
  for(const [i,[name,number]] of roster.entries()){
    const x=28+i*280
    box(c,x-3,159,270,628,P.edge)
    box(c,x-2,160,268,626,P.black)
    c.save()
    c.beginPath();c.rect(x,162,264,522);c.clip()
    const sky=c.createLinearGradient(x,162,x+85,606)
    sky.addColorStop(0,'#132853');sky.addColorStop(.68,'#396db3');sky.addColorStop(1,'#244787')
    c.fillStyle=sky;c.fillRect(x,162,264,522)
    c.globalAlpha=.12
    for(let dx=-210;dx<265;dx+=123){
      stripe(c,x+dx,162,56,522,P.ice)
      stripe(c,x+dx+63,162,4,522,P.ice)
    }
    for(let y=162;y<684;y+=4)box(c,x,y,264,1,P.black)
    c.restore()
    standing.drawImage(c.canvas,x-3,159,270,628,x-3,159,270,628)
    box(standing,x,582,264,102,'#142d55')
    box(standing,x,582,264,3,P.edge)
    standing.fillStyle=P.night
    standing.beginPath();standing.ellipse(x+132,628,104,23,0,0,2*Math.PI);standing.fill()
    const front=player(i,0)
    standing.drawImage(stage.canvas,31,24,66,128,x,172,264,512)
    front(c,x,162,44,60,6,19)
    box(c,x,520,264,4,team.color)
    const [first,last]=name.split(' ')
    box(c,x,524,264,91,P.navy)
    box(c,x,524,50,91,team.trim)
    stripe(c,x,524,50,91,team.trim,.18)
    print(c,number,x+27,556,3.8,team.color,'center',43,true,true)
    print(c,first,x+82,539,2.65,P.ice,'left',164,true,true)
    print(c,last,x+70,573,3.15,P.white,'left',185,true,true)
    standing.drawImage(c.canvas,x,520,264,95,x,684,264,95)
    for(const [k,octant] of [1,6].entries()){
      const left=x+132*k
      box(c,left,615,132,169,P.steel)
      player(i,octant)(c,left+1,619,26,33,5,18)
    }
    box(c,x+131,615,2,169,P.night)

    const top=12+i*170
    print(study,last,18,top+74,2,P.yellow,'left',146,true)
    for(let angle=0;angle<8;angle++){
      const left=170+angle*146
      box(study,left,top,140,165,P.steel)
      player(i,angle)(study,left,top,28,33,5,18)
    }
  }
  return [board,study,standing].map(c=>c.canvas.toDataURL().split(',')[1])
}

const browser=await chromium.launch({channel:process.env.DOORAMP_BROWSER??'chrome'})
try{
  const page=await browser.newPage({offline:true})
  await page.addScriptTag({content:bundle.output[0].code})
  const pngs=await page.evaluate(lineup)
  await mkdir('test-results/mice',{recursive:true})
  for(const [i,name] of ['lineup','angles','standing'].entries()){
    const file='test-results/mice/'+name+'.png'
    await writeFile(file,Buffer.from(pngs[i],'base64'))
    console.log(file)
  }
}finally{await browser.close()}
