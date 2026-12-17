import { Pixels, c, colors, clamp, point as p, random, tau, tint, tones } from './pixels.ts'
import type { Color } from './pixels.ts'
import { field } from './yard.ts'

const ink=c('100927'),cream=c('fffbd9')
const pink=colors('3c144d 6d105d a71c76 e32987 ff51a9 ff9adf ffe6f5')
const blue=colors('0c2044 10456f 196d99 29a9da 35e8ff 9dffff e6ffff')
const trim=colors('100c2c 261b49 3f3260 68598d 8d82af c5bddc fff3ff')
const carpet=colors('130e31 1f1644 27194f 33255f 413174 4c398b 584397')
const maple=colors('431636 6d2745 923647 b35254 d66c55 e98d66 f3a772 ffc88c ffe7a6')
const lanes=[54,177,300]
const pinShadow=c('71425f'), red=c('ee1542')

// The edge of the approach sweeps toward the back of the room well
// before the goal. No gutter, lit bumper or lane runs behind the dome.
const boundary=(y:number)=>y<196?364-114*(y/196)**6.5:(262-y)/.264

function carpetFloor(g:Pixels){
  const noise=field(1985),rand=random(858)
  for(let y=0;y<480;y++)for(let x=Math.max(0,Math.floor(boundary(y)));x<640;x++){
    const overhead=clamp(1-Math.abs(x-238)/313)*1.6+clamp((465-y)/185)
    const edge=clamp((y-403)/58)+clamp((47-x)/30)+clamp((x-509)/127)
    const tuft=noise(x/4,y/2)+noise(x/47,y/32)+rand()*.82
    const col=carpet[clamp(Math.floor(2.8+tuft+overhead-edge*1.44),0,6)]
    const quiet=clamp((x-321)/57)*clamp((255-y)/67)
    const shade=tint(carpet[2],carpet[5],clamp(.59+(y-x*.2)/318))
    g.put(x,y,tint(col,shade,quiet*.72))
  }
  // Blacklight carpet, with outlines and confetti printed into the pile.
  for(let i=0;i<490;i++){
    const x=rand()*640,y=144+rand()*337
    if(x<boundary(y-9)+14 || (x>360&&y<218))continue
    const col=[c('724986'),c('a43f82'),c('5149a6'),c('317193'),c('4a3184')][i%5]
    const a=rand()*tau,size=rand()*8+4
    const at=(theta:number,k=1)=>p(x+k*size*Math.cos(theta),y+k*.59*size*Math.sin(theta))
    if(i%7===0){
      const points=[at(a),at(a+2.1),at(a+4.2)]
      for(let j=0;j<3;j++)g.line(points[j],points[(j+1)%3],col,2)
    }else if(i%7===1)g.arc(x,y,size*.56,size*.31,col,2,a,a+4.7)
    else if(i%7===2){
      for(let j=0;j<2;j++)g.line(at(a+j*1.57,.54),at(a+j*1.57,-.54),col,2)
    }else g.line(at(a,.52),p(x,y),col,2)
  }
  for(const [col,w] of [[ink,10],[trim[3],6],[ink,4],[blue[3],2]]){
    for(let y=0;y<262;y++)g.line(p(boundary(y),y),p(boundary(y+1),y+1),col,w)
  }
  for(let y=0;y<262;y++)if(y%7<3)g.line(p(boundary(y),y),p(boundary(y+1),y+1),blue[5])
}

function bowlingBall(g:Pixels,x:number,y:number,r:number,col:Color){
  const pal=tones(col,ink,cream)
  g.oval(x,y,r,r,ink)
  for(let i=0;i<4;i++)g.oval(x-r*i*.05,y-r*i*.11,r*(.94-i*.124),r*(.94-i*.13),pal[i])
  g.arc(x,y,r*.83,r*.83,pal[4],1,.21,1.19)
  g.arc(x,y,r*.68,r*.72,pal[5],2,3.64,4.58)
  g.oval(x-r*.39,y-r*.53,r*.15,r*.1,cream)
  for(const [u,v] of [[.1,-.66],[.46,-.45],[.06,-.17]]){
    const a=x+r*u,b=y+r*v
    g.oval(a,b+1,r*.13,r*.14,pal[4])
    g.oval(a,b,r*.13,r*.14,ink)
  }
}

function neon(g:Pixels){
  // Three neon tubes, slanted letters and an atom-era ball on a starburst.
  const glow=(x:number,y:number,r:number,h:number,col:Color)=>{
    g.filterOval(x,y,r,h,(v,i,j)=>tint(v,col,.65*clamp(1-((i-x)/r)**2-((j-y)/h)**2)))
  }
  for(const [x,y] of [[76,44],[336,45],[530,36]])glow(x,y,105,64,blue[2])
  glow(186,48,118,66,pink[2])
  for(let i=0;i<4;i++){
    const col=i%2?blue:pink
    for(const dir of [-1,1]){
      const from=p(185+dir*47,39+i*9),to=p(185+dir*221,12+i*15)
      g.line(from,to,col[2],6);g.line(from,to,col[4],3);g.line(from,to,col[6])
    }
  }
  const rnd=random(728)
  for(let i=0;i<62;i++){
    const x=rnd()*640,y=rnd()*74,r=i%5?1.5:4
    g.oval(x,y,r,r*.16,blue[5]);g.oval(x,y,r*.16,r,cream)
  }
  for(const x of [50,322]){
    const points=Array.from({length:18},(_,j)=>{
      const a=j*tau/18,r=j%2?16:29
      return p(x+Math.cos(a)*r,58+Math.sin(a)*r*.81)
    })
    g.poly(points,pink[4]);g.line(points[0],points[1],pink[6])
    bowlingBall(g,x,59,15,x===50?c('1cd6ee'):c('ffb83b'))
  }
  g.poly([p(88,72),p(114,38),p(289,39),p(270,78)],ink)
  // Atomic star and orbit over the illuminated marquee.
  for(let j=-1;j<=1;j++){
    const dx=j*53,dy=j===0?0:6
    const w=j===0?20:12
    const star=Array.from({length:10},(_,k)=>{
      const a=k*tau/10-1.57,r=k%2?w*.42:w
      return p(186+dx+Math.cos(a)*r,19+dy+Math.sin(a)*r)
    })
    g.poly(star,j===0?c('fa7a22'):pink[3])
    for(let i=0;i<10;i++)g.line(star[i],star[(i+1)%10],cream,2)
  }
  g.arc(186,19,52,8,blue[4],3,-.1,3.19)
  g.arc(186,19,52,8,cream,1,-.1,3.19)
  bowlingBall(g,220,25,7,pink[4])
  for(const [hue,w] of [[pink[2],8],[pink[4],4],[pink[6],1]]){
    const corners=[p(95,72),p(113,41),p(286,41),p(269,75)]
    for(let i=0;i<4;i++)g.line(corners[i],corners[(i+1)%4],hue,w)
  }
  const glyphs=[
    [[0,0,21,0,25,4,25,12,21,16,0,16,22,16,26,20,26,28,22,32,0,32,0,0]],
    [[6,0,21,0,26,5,26,27,21,32,5,32,0,27,0,5,6,0]],
    [[0,0,5,32,15,17,23,32,31,0]],
    [[0,0,0,32,25,32]],
  ]
  for(const [hue,width] of [[blue[2],8],[blue[4],5],[cream,2]]){
    glyphs.forEach((glyph,index)=>{
      const at=(x:number,y:number)=>p(125+index*37+x-y*.29,49+y*.62)
      for(const path of glyph)for(let j=2;j<path.length;j+=2){
        const a=at(path[j-2],path[j-1]),b=at(path[j],path[j+1])
        g.line(a,b,hue,width);g.oval(a.x,a.y,width*.45,width*.45,hue)
        g.oval(b.x,b.y,width*.45,width*.45,hue)
      }
    })
  }
}

// Lane boards widen on the approach. The gutter LEDs are reflected in
// the varnish, and the gradient gets darker under each pinsetter.
function hardwood(g:Pixels){
  const noise=field(221),rand=random(173)
  for(let y=103;y<263;y++){
    const scale=1+(y-105)*.0032
    for(let x=0;x<=boundary(y)+1;x++){
      const u=(x-319)/scale+327
      const lane=Math.floor(u/123),s=u-lane*123
      const gutter=Math.min(s,123-s)
      const violet=lane%2===0?pink:blue
      let color=ink
      if(gutter<2)color=violet[5]
      else if(gutter<4)color=violet[2]
      else if(gutter<10)color=trim[Math.floor((gutter-6)**2/5)]
      else if(gutter<12)color=trim[4]
      else{
        const plank=Math.floor(s/5)
        const seam=s%5<.48||((y+plank*73)%59)<1
        const grain=noise(u*1.3,y*.08)*.75+noise(plank,y*.007)+rand()*.42
        const light=clamp((y-115)/51)*2.6+clamp((y-184)/25)*-.88
        const idx=3.8+grain+light-(seam?.96:0)
        color=maple[clamp(Math.floor(idx),0,8)]
        const glint=clamp(1-(gutter-10)/33)*(.95-.3*rand())
        color=tint(color,violet[4],glint)
        const reflection=noise(u*.1+rand()*.2,y*.02)+noise(u*.037,y*.014)
        color=tint(color,cream,.44*clamp(reflection+.21))
        const arrow=Math.round((s-61)/12)*12
        const v=y-173-.43*Math.abs(arrow)
        if(v>=0&&v<7&&Math.abs(s-61-arrow)<v*.43)color=maple[1]
      }
      g.put(x,y,color)
    }
  }
}

function pinsetters(g:Pixels) {
  for(let i=0;i<3;i++){
    const x=lanes[i],col=i%2?blue:pink
    g.rect(x-61,76,123,28,trim[1]);g.rect(x-61,76,123,2,trim[4])
    g.rect(x-55,85,111,17,ink)
    g.rect(x-61,101,123,3,col[1])
    g.rect(x-50,88,101,15,col[0])
    g.rect(x-49,92,99,11,ink)
    for(const d of [-1,1]){
      const vx=x+d*54
      g.rect(vx-4,80,8,25,trim[3]);g.rect(vx-3,81,6,21,trim[0])
      g.rect(vx-1,83,2,19,col[4])
    }
    g.rect(x-12,74,25,14,ink)
    g.rect(x-10,75,21,11,col[2])
    const digit=['010110010010111','111001111100111','111001111001111'][i%3]
    for(let j=0;j<15;j++)if(digit[j]==='1')
      g.rect(x-3+j%3*2,76+Math.floor(j/3)*2,2,2,cream)
  }
}

function returnRack(g:Pixels){
  // Chrome ball cradle in the corner of the approach.
  const at=(x:number,y:number)=>p(x,341+x*.46-y)
  g.filterOval(43,373,68,28,col=>tint(col,ink,.55))
  for(const x of [6,82]){
    g.oval(x,at(x,0).y,9,4,ink)
    g.line(at(x,2),at(x,31),trim[0],8);g.line(at(x-1,2),at(x-1,31),trim[4],3)
  }
  for(const h of [36,17]){
    for(const [v,w,col] of [[0,8,ink],[1,5,trim[3]],[2,2,trim[5]]])
      g.line(at(-9,h+v),at(91,h+v),col,w)
    if(h===36){
      const palette=colors('e22370 12b5ed 9a6cfa ffa836')
      for(let i=0;i<4;i++){
        const cx=10+21*i
        bowlingBall(g,cx,at(cx,31).y,13,palette[i])
      }
    }
  }
}

export function paintAlley(g:Pixels){
  g.rect(0,0,640,114,ink)
  neon(g)
  hardwood(g)
  pinsetters(g)
  carpetFloor(g)
  returnRack(g)
}

const pearl=colors('1c1038 483061 866db5 cfc7fa fff6ef ffffff')
function pin(g:Pixels,x:number,y:number,angle:number){
  const sin=Math.sin(angle),cos=Math.cos(angle)
  // Turn a striped pin around its foot, in the plane of the fallen rack.
  const at=(u:number,v:number)=>p(x+cos*u+sin*v,y+sin*u-cos*v)
  for(let i=0;i<=22;i++){
    const r=i<9?3+Math.sin(i*.38)*1.5:i<14?3-(i-9)*.3:i<17?1.8:2.95-Math.abs(i-19)*.36
    const pal=pearl
    const col=i===0||i===22?pearl[0]:pal[2]
    g.line(at(-r-1,i),at(r+1,i),pearl[0],2)
    g.line(at(-r,i),at(r,i),col,2)
    if(i>0&&i<22)g.line(at(-r+.45,i),at(r*.5,i),pal[4],2)
    if(i>2&&i<21){
      const spec=at(-r*.5,i)
      g.put(spec.x,spec.y,pal[5])
    }
  }
  for(const v of [13,15])g.line(at(-1.9,v),at(1.9,v),red)
}

export function animateAlley(g:Pixels,tick:number,cheer:number){
  const pulse=Math.floor(tick/11)%8
  for(let i=0;i<3;i++){
    const x=lanes[i],pal=i%2?blue:pink
    for(let n=0;n<16;n++){
      const phase=(pulse+n)%8
      const glow=cheer>.5?(phase%2?blue[6]:pink[4]):pal[phase<2?6:phase<5?4:2]
      const xx=x+(n<8?-46:17)+(n%8)*4
      g.rect(xx,80,3,3,glow)
    }
    let j=0
    for(let row=0;row<4;row++){
      for(let k=0;k<4-row;k++,j++){
        const order=(j*31+i*13)%7/7
        const tilt=clamp((cheer-order*.31)*1.42)
        const dir=k*2+row===3?(i%2?-1:1):k*2+row>3?1:-1
        const bx=x+(k*2-3+row)*9+(x-327)*(.002+row*.02)
        const by=111+row*7
        const a=tilt*(1.4+order*.28)*dir
        const px=bx+dir*tilt*(order*4-1),py=by+tilt*(order*11-6)
        g.oval(px+Math.sin(a)*9,py+2,6+Math.abs(Math.sin(a))*9,2,pinShadow)
        pin(g,px,py,a)
      }
    }
  }
}
