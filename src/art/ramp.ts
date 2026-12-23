import { Pixels, c, colors, point, tint } from './pixels.ts'

// The narrow SUPPORTING line uses a condensed 3 x 5 alphabet.
const small:Record<string,string>={
  G:'34553',I:'72227',N:'57775',O:'25552',P:'65644',R:'65655',S:'74217',T:'72222',U:'55557',
}
const bold:Record<string,number[]>={
  4:[6,14,30,54,127,6,6],
  T:[127,28,28,28,28,28,28],H:[99,99,99,127,99,99,99],A:[28,54,54,99,127,99,99],
  N:[99,115,115,107,103,103,99],K:[99,102,108,120,108,102,99],
  R:[126,99,99,126,108,102,99],M:[99,119,127,107,99,99,99],P:[126,99,99,126,96,96,96],
}
const ink=c('101323'),red=c('a20f24'),white=c('ecebdb')

function lettering(g:Pixels){
  function title(text:string,x:number,y:number,h:number,step:number,color=ink){
    for(const [i,ch] of Array.from(text).entries()){
      for(let j=0;j<h;j++)for(let k=0;k<7;k++){
        if(bold[ch][Math.floor(j*7/h)]&(64>>k))g.put(x+i*step+k,y+j,color)
      }
    }
  }
  title('THANK',7,8,11,8)
  // Extra-bold red YOU!
  for(const x of [7,15]){
    g.rect(x,21,3,3,red)
    g.line(point(x+1,24),point(12,29),red,3)
  }
  g.rect(11,29,3,7,red)
  for(const x of [19,30]){
    const top=x===19?23:21
    g.rect(x,top,3,34-top,red);g.rect(x+7,top,3,34-top,red)
    g.rect(x+1,33,8,2,red);g.rect(x+2,35,6,1,red)
  }
  g.rect(20,22,8,2,red);g.rect(21,21,6,1,red)
  g.rect(42,21,4,10,red);g.rect(42,33,4,3,red)
  title('4',4,38,8,8)
  for(const [i,ch] of Array.from('SUPPORTING').entries()){
    for(let j=0;j<5;j++)for(let k=0;k<3;k++)
      if(+small[ch][j]&(4>>k))g.put(13+i*4+k,40+j,ink)
  }
  title('RAMP',6,48,13,11)
  for(let x=14;x<=47;x+=11)g.rect(x,59,2,2,ink)
  title('RAMP',60,31,7,8,white)
}

function seal(g:Pixels){
  const [blue,gold,wine,green]=colors('192c6b c18b37 8e2038 196047')
  g.oval(75,34,21,26,ink)
  g.filterOval(75,34,19.5,24.5,(_,x,y)=>x===75?ink:y<34?(x<75?blue:gold):(x<75?wine:green))
  g.rect(55,30,41,9,ink)
  // Runner, paintbrush, lyre and leaf in the four quadrants.
  g.oval(68,17,1.5,1.5,white)
  const line=(x:number,y:number,u:number,v:number,w=1)=>g.line(point(x,y),point(u,v),white,w)
  line(68,20,65,24,2);line(64,22,65,19);line(65,19,70,21);line(70,21,71,19)
  line(65,23,69,24);line(69,24,68,28);line(65,23,63,27);line(63,27,60,26)
  line(81,28,82,20,2);line(82,20,85,17);line(83,20,85,18)
  g.oval(65,44,3,3,white);g.oval(65,44,2,2,wine)
  line(62,43,63,50);line(63,50,67,45);line(65,43,65,47)
  line(79,51,85,42);line(80,49,81,45,2);line(81,45,85,42,2)
  line(85,43,84,47);line(84,47,81,49)
}

export function rampSign(g:Pixels){
  const metal=colors('242b39 455463 73848f a3b2b8 c5cecd f3f5dc')
  // Perforated, galvanized post planted just inside the fence line.
  g.filterOval(67,209,19,5,v=>tint(v,ink,.4))
  g.filterOval(58,208,7,3,v=>tint(v,ink,.57))
  g.rect(54,169,8,40,metal[0]);g.rect(55,169,6,39,metal[2])
  g.rect(55,169,1,39,metal[4]);g.rect(57,169,2,39,metal[3]);g.rect(60,169,1,39,metal[1])
  for(let y=186;y<207;y+=6){g.rect(57,y,2,3,metal[4]);g.rect(57,y,2,2,metal[0])}

  const face=new Pixels(98,69)
  for(let y=0;y<face.h;y++){
    const inset=Math.max(0,4-y,y-64)
    face.span(inset,97-inset,y,metal[1])
    if(y>0&&y<68)face.span(inset+1,96-inset,y,metal[5])
    if(y>1&&y<68)face.span(inset+2,96-inset,y,tint(metal[4],metal[3],y/210))
  }
  for(const y of [4,64])face.span(5,92,y,ink)
  seal(face)
  lettering(face)
  for(const y of [8,60]){
    face.oval(52,y,2,3,metal[2]);face.oval(52,y,1.5,2,metal[1])
    face.put(52,y-1,metal[4]);face.put(51,y,metal[3]);face.put(52,y+1,metal[0])
  }
  // Keep every row of the lettering intact as the sign recedes to the right.
  for(let x=0;x<face.w;x++)for(let y=0;y<face.h;y++){
    const color=face.a[y*face.w+x]
    if(!color)continue
    const u=x+6,v=118+y-Math.floor((x+4)/16)
    g.put(u+1,v+2,metal[0]);g.put(u,v+1,metal[2]);g.put(u,v,color)
  }
}
