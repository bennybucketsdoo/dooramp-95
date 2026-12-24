import { c, colors, tau, tint, tones } from './pixels.ts'
import type { Color } from './pixels.ts'
import type { Look } from './appearance.ts'
import { crown, hairMotion, hanging } from './hair.ts'
import type { HeadPose, Paint } from './hair.ts'
import { expressionPixels } from './expressions.ts'
import { wolfHead } from './wolf.ts'

// The origin is the upper left of the 12 x 14 head, before mirroring.
// The silhouettes extend past the temples. Partings and bangs turn with
// the face, while the crown and back stay visible from every direction.
function patch(put:Paint,rows:string[],palette:Color[],x:number,y:number,layer:number){
  for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
    const key=rows[j][i]
    if(key!=='.')put(x+i,y+j,palette[Number(key)],layer)
  }
}
// Each crown starts with its top offset. Center the rows on the skull
// so a full head of curls can extend beyond a close cut on both sides.
const haircuts:Record<Exclude<Look['cut'],'short'|'bald'|'receding'>,[number,...string[]]>={
  tousled:[-4,
    '.....4...3..4...',
    '...3.34.43.32...',
    '.3.43434334323..',
    '..4333453433223.',
    '.34434333433232.',
    '4433342323232233',
    '.32433233223222.',
    '3323222221221223',
    '.22.1.22..1.211.',
    '..1....1....11..',
  ],
  crop:[-2,
    '.....43..4......',
    '...343343343....',
    '..45434433233...',
    '..34334433223...',
    '..33232223222...',
    '...2...2..12....',
  ],
  fringe:[-2,
    '......344333....',
    '....443333332...',
    '...43333332332..',
    '..433323323232..',
    '..333232232323..',
    '..232322322222..',
    '..222212221212..',
    '...22..12.1.2...',
  ],
  swept:[-3,
    '........4.4.....',
    '....4.453453....',
    '..454543443343..',
    '..354354334332..',
    '..343433433322..',
    '..333232322222..',
    '...2.......12...',
  ],
  parted:[-1,
    '....44443...',
    '..443255443.',
    '.3432454332.',
    '.3324343322.',
    '.22..333..1.',
    '.2........1.',
  ],
  slick:[-1,
    '...333332...',
    '..44343432..',
    '.4343432322.',
    '.3232322221.',
  ],
  curly:[-4,
    '....43..343.....',
    '..344334543.33..',
    '..5344342334333.',
    '.43233443432323.',
    '.34345333343323.',
    '.43333234223222.',
    '..3234233232222.',
    '.23223222231212.',
    '..22.12.222.12..',
    '...1..2..1..1...',
  ],
  curlyFade:[-4,
    '....34..344.3...',
    '..34533454334...',
    '..453424334453..',
    '.34333454234323.',
    '..3432343323332.',
    '..234332344323..',
    '...23232323221..',
    '....2.2..2.1....',
  ],
  feathered:[-2,
    '.....433433.....',
    '...4432434333...',
    '..454323443332..',
    '..4432..344332..',
    '.4432....343332.',
    '.432......34322.',
    '.32........3322.',
    '.23.........232.',
    '.32..........22.',
    '.23..........21.',
    '32..........221.',
    '2.3.........2.12',
    '..2.........2...',
  ],
  bangs:[-1,
    '.....344333.....',
    '...4343333333...',
    '..434434333232..',
    '..433323323232..',
    '..332223232212..',
    '...2.2.222.12...',
    '.....1...2..1...',
  ],
  waves:[-3,
    '....3443.333....',
    '...4544333433...',
    '..443233432232..',
    '..343344332343..',
    '.34433422343332.',
    '.33234233233322.',
    '432232..23332223',
    '.3222...1222232.',
    '..21......21.2..',
  ],
  side:[-2,
    '......34433.....',
    '....445333333...',
    '...44334333332..',
    '..443323443332..',
    '..333222343322..',
    '..222...233322..',
    '...1.....1222...',
    '...........1....',
  ],
  shag:[-3,
    '.....3434.33....',
    '...3444354333...',
    '..443543443343..',
    '.44343443334323.',
    '.43333332333222.',
    '.33233433223212.',
    '.32324333223222.',
    '.23233232322221.',
    '..222222222112..',
    '..21.2..1.2..1..',
  ],
  coils:[-2,
    '....3433333.....',
    '...4343433333...',
    '..343333333232..',
    '..433332323232..',
    '..332222222222..',
    '..22........12..',
    '..21........12..',
  ],
  bushy:[-5,
    '.....43..43.3.....',
    '...34333353343....',
    '..34433443323333..',
    '.3533443334332333.',
    '.3435334343243332.',
    '343342334433332223',
    '.3323435322324322.',
    '343442333323323222',
    '232333222332223212',
    '.2332222322212221.',
    '32321..21.2..11222',
    '.222..1....1...21.',
  ],
  brush:[-2,
    '.....4.433......',
    '...4544344333...',
    '..434343333332..',
    '..332232322232..',
    '..22........22..',
    '..2..........1..',
  ],
  spikes:[-4,
    '.....4......4...',
    '...4.443.4.43.4.',
    '..435345435443..',
    '.343453434343334',
    '..434323423232..',
    '..3432332332333.',
    '..322233232212..',
    '...12..22.12.2..',
    '.......1...1....',
  ],
  long:[-3,
    '....3443.343....',
    '...4543333443...',
    '..454333323443..',
    '.44334322334332.',
    '.433332..223332.',
    '.33322....23232.',
    '34432......23223',
    '4332........2222',
  ],
  flow:[-4,
    '.....45.4..3......',
    '...34543434333....',
    '..4454343433423...',
    '..45434343323433..',
    '.4534343332332323.',
    '.44334323232223432',
    '3432222....222332.',
    '.432..........332.',
    '.432..........232.',
  ],
  bowl:[-2,
    '.....444333.....',
    '...4454433332...',
    '..454443333332..',
    '.44434332333332.',
    '.34333333332322.',
    '.33332323222222.',
    '.22322222222112.',
    '..211211.11211..',
  ],
  curtains:[-2,
    '...34433.3333...',
    '..454433323433..',
    '..443332.22333..',
    '.443332...23232.',
    '.43332.....2322.',
    '.3332.......232.',
    '.3232.......232.',
  ],
  mullet:[-3,
    '....43.34433....',
    '...33443333333..',
    '..434433443332..',
    '.43433333233232.',
    '.43332334223232.',
    '4323433322323232',
    '.33233432323222.',
    '.3233232232222..',
    '..23222.2221.1..',
    '..221.1...1.12..',
  ],
}
const cap=[
  '.....yyrr.....',
  '...byyyrrrg...',
  '..BbyyYrrRgg..',
  '.BbbYYyrrRggG.',
  '.BbbyyrrrRggG.',
  'BBbbbyrrrRggGG',
  '.BBbbYRRRGgGG.',
]
const swatch:Record<string,Color>={
  b:c('338afe'),B:c('2043ad'),y:c('ffdc3e'),Y:c('ffa520'),r:c('ff443c'),R:c('b41a36'),
  g:c('48d885'),G:c('118159'),
}
const [gold,lemon,stem,white,glass,rim,steel,lens,sky]=colors('ffb51b fff49a 495474 fffce2 b2e8f9 16182a 634855 263956 5495b9')

function propeller(put:Paint,dir:number,tick:number){
  for(const [j,row] of cap.entries())for(let i=0;i<row.length;i++){
    if(row[i]!=='.')put(i-1,j-4,swatch[row[i]],2)
  }
  // A foreshortened bill on the near side of the cap.
  const left=[0,4,8,11,0][dir],right=[11,13,14,12,-1][dir]
  for(let x=left;x<=right;x++){
    put(x,2,swatch.B,3)
    if(x>left&&x<right)put(x,3,swatch.b,3)
  }
  put(3,-2,white,3)
  put(6,-5,stem,3)
  put(6,-6,white,3)
  // Two blades on a tilted horizontal plane. The simulation clock makes
  // the propeller pause, rewind and step along with the replay.
  const angle=tick*tau/48
  const dx=Math.cos(angle),dy=Math.sin(angle)*.38
  for(const side of [-1,1]){
    for(let j=12;j>=2;j--){
      const x=6+Math.round(side*j*.5*dx),y=-7+Math.round(side*j*.5*dy)
      put(x,y,side===1?lemon:gold,4)
      if(j>=7)put(x+Math.round(dy*2),y+Math.round(Math.abs(dx)),side===1?gold:lemon,5)
    }
  }
  put(6,-7,swatch.R,6)
  put(6,-8,swatch.r,6)
}

const [silver,glint,shade]=colors('c0c7d1 e9fcff 758199')
function glasses(put:Paint,dir:number,style:Look['glasses'],skin:Color,closed:boolean){
  if(dir===4)return
  const dark=style==='dark',clear=style==='clear'
  const frame=dark||style==='black'||style==='sport'?rim:clear?silver:steel
  const length=[0,4,6,4][dir]
  const start=[0,1,1,7][dir]
  for(let x=start;x<start+length;x++)put(x,6,frame,2)
  if(dir===3)return
  if(style==='sport'){
    const left=[0,3,6][dir],right=12
    for(let x=left;x<right;x++){
      put(x,6,rim,3)
      put(x,7,x===left+2?glint:sky,3)
      if(x!==left)put(x,8,x===left+1?sky:lens,3)
    }
    return
  }
  const eyes=dir===0?[3,8]:dir===1?[6,10]:[9]
  for(const x of eyes){
    const narrow=dir===1&&x===10
    if(!narrow&&(style==='round'||style==='black')){
      const round=style==='round'
      const shape=round?['.000.','01220','02320','02220','.000.']:['00000','01320','02220','.000.']
      patch(put,shape,[frame,glint,tint(skin,glass,round?.65:.23),rim],x-2,round?5:6,3)
      if(closed)for(let i=x-1;i<=x+1;i++)put(i,7,steel,4)
      if(dir===0)put(5,7,frame,4)
      continue
    }
    const left=x-(narrow?0:1),right=x+1
    for(let i=left;i<=right;i++){
      put(i,6,frame,3)
      put(i,8,dark?rim:clear?shade:steel,3)
      put(i,7,dark?lens:closed?steel:i===x?rim:glass,3)
    }
    put(left,7,dark?sky:clear?glint:white,4)
    put(left-1,7,frame,3)
    if(right<11)put(right+1,7,frame,3)
  }
}

// The receding cut leaves the scalp visible through the crown. A strip
// around the back wraps forward just far enough to meet the sideburns.
function temples(put:Paint,dir:number,hair:Color[],highHairline=false){
  if(highHairline&&dir<3){
    const rows=[
      ['....4443....','..43333332..','.33......22.','.3........2.','.3........2.','.2........1.','.1........1.'],
      ['....4443....','..44333332..','.433....32..','.43.........','343.........','32..........','22..........','1...........'],
      ['....4443....','..44433332..','.44433....2.','.4343.......','33332.......','32222.......','2122........','11..........'],
    ]
    return patch(put,rows[dir],hair,0,0,1)
  }
  const fringe=[
    ['...4.43.3...','..4..3...3..','.4........3.','.3........2.','.2........1.','.1........1.'],
    ['..44.44.33..','.434....2...','.43.........','343.........','32..........','22..........','1...........'],
    ['...443..3...','.44433....3.','.4343.......','33332.......','32222.......','2122........','11..........'],
    ['...4433.3...','.44433333...','3433333233..','3333322222..','2222211122..','2211111..1..','.11111......','..111.......'],
    ['..4433..33..','.4433333332.','343433332332','333332322322','232322222221','.2222222211.','..22121211..','....1111....'],
  ]
  patch(put,fringe[dir],hair,0,dir>2?2:1,1)
}

// The close fade wraps above the ears and around the nape. Keep the
// hairline fixed while the short combed strands shift with the crown.
function fade(put:Paint,dir:number,hair:Color[],skin:Color){
  const rows=[
    ['.3255554463.','.2........2.','.1........1.','.0........0.'],
    ['.3322555446.','3221........','2111........','10.0........'],
    ['3333333222..','33222221....','2211111.....','110..01.....','01..........'],
    ['33333333333.','33332222223.','22221111112.','1111100..0..','11000.......','.0000.......'],
    ['333333333333','333222222333','222222222222','.1111111111.','.0011111100.','.0000110000.','..00000000..','....0000....'],
  ]
  patch(put,rows[dir],[tint(hair[2],skin,.56),tint(hair[2],skin,.36),tint(hair[2],skin,.16),hair[2],
    skin,tint(skin,c('ffdfb4'),.23),tint(skin,c('371b2a'),.23)],0,3,2)
}

// Swept hair leaves the brow and jaw visible. Break up the
// silhouette of the longer strands where they fall over the shoulders.
function flowingHair(put:Paint,dir:number,hair:Color[],base:Color,strandPaint:Paint){
  if(dir<3){
    const skin=tones(base,c('371b2a'),c('ffdfb4'))
    const brow=[tint(hair[1],hair[2],.44),hair[2]]
    if(dir===0){
      patch(put,['100..001'],brow,2,6,2)
      patch(put,['2........1','.23232211.','..122211..'],skin,1,11,1)
    }else{
      patch(put,['100'],brow,dir===1?5:7,6,2)
      patch(put,['.232211','..12211'],skin,dir===1?3:4,12,1)
    }
  }
  const wave=[0,0,-1,-1,-1,0,0,0,1,1,0,0,0,-1,-1,-1,-1,0,0,1,1,1,0,0,0,0,0]
  const part=[1,4,6,10,14][dir]
  for(const [j,bend] of wave.entries()){
    // Outside the head, cancel the skull's curved depth falloff so the
    // ends drape down the shirt and stay behind an arm crossing in front.
    const y=j+4,layer=2+Math.max(0,y-10)**2*.5
    const left=-2+bend-Number(dir===2&&y>10)
    const right=dir===4?12-left:part+bend-Number(y>11&&dir>0)+Number(y>12&&dir===0)
    for(let x=left;x<right;x++){
      const strand=x-left
      const end=(dir===3?22:23)-Math.abs(strand-6)*.55+(strand*3)%4
      if(j>end)continue
      const tone=[2,4,3,2,3,4,3][strand%7]
      const glint=Number((strand===1||strand===5)&&(j<5||j===12||j===18))
      const dark=Number(j>16||x===right-1)+Number(end-j<3)
      strandPaint(x,y,hair[tone+glint-dark],layer)
    }
    if(dir<2){
      const start=dir===0?12-right:11
      for(let x=start;x<12-left;x++){
        const strand=11-left-x
        if(j>21+strand%4)continue
        strandPaint(x,y,hair[(strand===1?4:strand===2?3:2)-Number(j>11)],layer)
      }
    }
  }
}

const copper=colors('9f4430 dd783d ffbd6f')
const scarlet=colors('8f1a43 e13743 ff7d5b')
const straw=colors('b87834 ecb94c ffe997')
function hairAccent(put:Paint,dir:number,style:Look['accent'],hair:Color[],cut:Look['cut']){
  const temple=[1,2,4,7,9][dir]
  // A dyed streak follows the part. Side cuts follow the visible temple.
  switch(style){
    case 'silver':{
      // Gray sideburns and a few lighter strands in the combed-back crown.
      const gray=[tint(hair[2],silver,.36),tint(hair[3],silver,.63),silver]
      patch(put,['..0.1..','.0.1.0.'],gray,2,-1,2)
      if(dir===0||dir===4){
        patch(put,['.1','10','2.','0.'],gray,1,1,3)
        patch(put,['0.','01','.1','.0'],gray,9,1,3)
      }else patch(put,['.11','120','01.','.0.'],gray,temple-1,1,3)
      break
    }
    case 'copper':
      patch(put,['.21','210','10.'],copper,temple+1,-1,2)
      break
    case 'zigzag':
      patch(put,['22111','...10','..10.','.10..','11100'],scarlet,temple-1,0,2)
      break
    case 'crown':
      patch(put,['.....2.....','2...212...2','12..111..21','01111011110'],straw,0,-5,2)
      break
    case 'fin':
      // A single swept peak narrows when the player faces the camera.
      patch(put,dir===0||dir===4?['..4.','.43.','.432','4332']:['43....','443...','34332.','333232'],hair,[4,3,2,3,4][dir],-6,2)
      break
    case 'steps':
      patch(put,['00.','.10','.00'],[hair[1],hair[5]],temple,2,2)
      break
    case 'slash':
      patch(put,['..0','.1.','1..'],[glint,silver],temple,2,2)
      break
    case 'wick':
      patch(put,['1.','01','01','.0'],[lemon,white],temple+1,-3,2)
      break
    case 'tips':
      if(cut==='coils'){
        patch(put,['..2....2..','2.1.2..1.2','1.0.1.20.1','0...0.1..0'],straw,1,-5,2)
      }else{
        patch(put,['1......1...','..10..11..1','..0..0.0.10'],straw,3,-4,2)
      }
      break
    case 'patch':
      patch(put,['.22.','2211','2110','110.','.0..'],straw,temple,-1,2)
      break
    case 'cowlick':
      patch(put,['.45543.','43..432','.....32','....32.','...32..'],hair,2,-7,2)
      break
  }
}

function sweatband(put:Paint,dir:number,base:Color){
  const bright=tint(base,white,.35),dark=tint(base,rim,.32)
  for(let x=0;x<12;x++){
    const end=x===0||x===11
    const y=(dir>2?5:4)-Number(end)
    put(x,y,x<4?bright:base,3)
    put(x,y+1,x<6?base:dark,3)
  }
}

// The center part opens toward the player's face. The near lock
// broadens at the temple in profile, then meets the hair at the nape.
function locks(put:Paint,cut:Look['cut'],hair:Color[],dir:number){
  // Tuck the ends of Orion's hair inward and let Jack's curl back
  // out above the shoulder. Stagger the tips to break up the outline.
  const bends=cut==='curtains'?[0,0,0,0,0,0,1,1,1,2,2,1]:
    cut==='long'?[0,0,0,-1,-1,-1,0,0,0,-1,-1,-1,-1,0,0,1]:[0,0,0,-1,-1,-1,0,0,1,1]
  const part=[2,5,7,10,13][dir]
  for(let j=0;j<bends.length;j++){
    const y=j+4,bend=bends[j],toEnd=bends.length-1-j
    const left=-1+bend
    const right=dir===4?12-left:part+bend-Number(y>=10&&dir>0)
    for(let x=left;x<right;x++){
      const strand=(x+4-bend)%5
      if(toEnd===0&&strand%2===0)continue
      const dark=Number(y>10&&x>=2&&x<=9)+Number(x===right-1||toEnd<2)
      const color=strand===3?4:strand===1?2:3
      put(x,y,hair[Math.max(0,color-dark)],2)
    }
    // At three quarters only the far edge of the opposite lock shows.
    if(dir<2&&toEnd>0){
      const start=dir===0?12-right:y<7?12:11
      for(let x=start;x<12-left;x++)put(x,y,hair[(x+bend)%4===0?3:toEnd<3?1:2],2)
    }
  }
}

const cloth=colors('10101c 1b1c2c 272a3e 3d4253 646e86')
const flag=colors('dcac5e 142850 dd6854 fbe6c3')
function baseballCap(put:Paint,dir:number){
  patch(put,[
    '......33......',
    '...33322221...',
    '..3433222211..',
    '.343222222111.',
    '.332222222111.',
    '32222222221111',
    '22111111111110',
    '.110000000000.',
  ],cloth,-1,-4,3)
  if(dir<3){
    const face=['0000000','0112220','0113330','0222220','0000000']
    const badge=dir===0?face:dir===1?['00000','01120','01130','02220','00000']:['00','02','03','02','00']
    patch(put,badge,flag,[3,6,10][dir],-2,4)
  }
  const left=[0,4,8,11,0][dir],right=[11,13,15,12,-1][dir]
  for(let x=left;x<=right;x++){
    put(x,3,cloth[2],4)
    put(x,4,cloth[0],4)
    if(x>left&&x<right)put(x,3,cloth[3],5)
  }
}

function durag(put:Paint,dir:number,tails:Paint){
  patch(put,[
    '....33322...',
    '..343232221.',
    '.33321322111',
    '.32221222111',
    '222221222110',
    '333322222221',
    '111111111100',
  ],cloth,0,-1,3)
  // The band dips to a small knot and two differently folded tails.
  if(!dir)return
  const knot=[0,-1,-1,2,6][dir]
  for(let x=0;x<=[0,3,5,9,11][dir];x++){
    const drop=Math.max(0,3-Math.floor(Math.abs(knot-x)*.6))
    for(let j=0;j<drop;j++)put(x,6+j,j===drop-2?cloth[2]:cloth[1],3)
  }
  if(dir===1){
    patch(tails,['.31','320','10.','2..','1..'],cloth,-2,7,4)
    return
  }
  patch(tails,[
    '..330..',
    '.13210.',
    '.20132.',
    '.31032.',
    '321.121',
    '21..121',
    '21..12.',
    '1....2.',
    '.....1.',
  ],cloth,knot-3,7,4)
}

const pelt=colors('2b2023 543d34 855d42 b18b64 d3b587 ffe0a9')
function coonskin(put:Paint,tail:Paint,dir:number){
  // The ringed tail hangs off the back of the cap, beside the near ear.
  const base=[-1,-1,0,2,6][dir]
  for(let y=0;y<17;y++){
    const x=base-Math.round(2.8*Math.sin(y*.18))
    const band=Math.floor((y+1)/3)%2===0?1:3
    const width=y<3||y>14?1:2
    const layer=dir<2?-3:4
    for(let j=-width;j<=width;j++){
      const tone=(y===16?0:band)+(j===-1?1:j===width&&band===3?-1:0)
      tail(x+j,y+1,pelt[tone],layer)
    }
  }
  patch(put,[
    '....34344323....','..434544343332..','.34343432343232.',
    '.43434334332322.','3433232323232212','2323232222121211',
    '.12121121111111.','.1............1.',
  ],pelt,-2,-4,6)
}

const salt=colors('443236 63514e 806d60 ac9e92 ccc0aa')
function facialHair(put:Paint,dir:number,beard:Look['beard'],skin:Color,hair:Color[]){
  if(dir>2)return
  const lip=[5,8,10][dir]
  if(beard==='moustache'){
    const rows=[
      ['...343.43...','..34433432..','.23......22.'],
      ['......343.32','.....3443332','....23.....2'],
      ['.........343','........3443','.......23...'],
    ]
    return patch(put,rows[dir],hair,0,9,3)
  }
  if(beard==='horseshoe'){
    // Keep the chin open between the two ends of the moustache.
    const rows=[
      ['...332.33...','..32222221..','..21....21..','..21....21..','..21....21..','..1......1..'],
      ['......33.32.','.....3222221','.....21...1.','.....21...1.','.....11.....'],
      ['.........33.','........3222','........21..','........21..','........1...'],
    ][dir]
    patch(put,rows,hair,0,9,3)
    return
  }
  if(beard==='full'){
    const rows=[
      ['.3........2.','.32......21.','.32.3333.21.','.3322..2221.','..33233221..','..23332221..','...232211...','....1111....'],
      ['...3........','...32.......','...332.3332.','...23222..21','....2333332.','....2233221.','.....22211..','......111...'],
      ['.....3......','.....32.....','.....332..33','.....233222.','......233332','......22222.','.......2211.','........11..'],
    ][dir]
    patch(put,rows,hair,0,8,3)
    return
  }
  if(beard==='stubble'){
    const rows=[
      ['.1........0.','.1..2222..0.','..11....10..','...121110...','....1000....'],
      ['...1........','...11..2222.','....11....0.','....011211..','.....0100...'],
      ['.....1......','......11..22','......0111..','.......0111.','........00..'],
    ][dir]
    patch(put,rows,[tint(hair[1],skin,.14),hair[3],tint(hair[3],skin,.33)],0,9,2)
    return
  }
  // The shadow is a thin upper lip, leaving the mouth itself visible.
  const color=beard==='shadow'?tint(skin,salt[0],.72):salt[1]
  for(let i=lip-2;i<=Math.min(11,lip+2);i++)put(i,10,color,2)
  if(beard==='shadow')return
  const rows=[
    ['.2........1.','.32......21.','.43.2..2.11.','..331..121..','..24332221..','...143212...','....2321....'],
    ['...2........','...32.......','...432..2.1.','...24321..1.','....2433221.','.....24211..','......221...'],
    ['.....2......','.....32.....','.....432....','.....24321.1','......243221','.......2311.','........21..'],
  ][dir]
  patch(put,rows,salt,0,8,3)
}

// The hood replaces the head in every view, including during facial reactions.
// Its golden question mark wraps around a smoked faceplate with a violet rim.
export const maskFabric=colors('080818 121127 1c1b36 2a2a49 404363 686e90')
const maskColors=colors('070719 17162e 303057 6149a2 9184da d7dcff a95c16 ffaf24 ffd95e fff5b4')
const masks=[
  [
    '....344433....','..3455444433..','.341111111133.','.411299887011.',
    '34129877887013','34128700687013','23106001887012','23100007870012',
    '22100078700012','22100076000012','.210000000012.','.210008700012.',
    '..3100760012..','..1310000121..','...12333321...','.....1111.....',
  ],[
    '....344443....','..2345544443..','.232211111133.','.321112998701.',
    '33211298778701','23211287006701','22310060007801','22310000078701',
    '21210000787001','22110000760001','.211000000001.','.211000087001.',
    '..2110007601..','...131000012..','....1223321...','......111.....',
  ],[
    '....344443....','..2345544443..','.232222221133.','.322122211871.',
    '33222221187171','23222121170171','22333321000771','21212221001761',
    '21122221007601','22111121006001','.212222100001.','.112121100701.',
    '..1121110061..','....11210012..','.....112321...','.......111....',
  ],[
    '....344443....','..2345544433..','.232223332223.','.322222222112.',
    '33222221112112','23222211111212','22333333333312','21222111112212',
    '21211222221112','22111111111112','.211212211111.','.211121111111.',
    '..1211111111..','...11112211...','.....11111....','......111.....',
  ],[
    '....344433....','..2345544432..','.232222222222.','.322221211112.',
    '33222212111112','23222112111112','22333333333322','21222222222212',
    '21111222211112','22111122111112','.211211112111.','.211121121111.',
    '..1211221111..','...11111111...','....111111....','.....1111.....',
  ],
]

const platinum=colors('594638 8b6b4b c09964 e6c488 fff3bb fffbe2')
function ageDetails(put:Paint,look:Look,hair:Color[],dir:number){
  if(dir>2)return
  const skin=c(look.skin)
  const crease=tint(skin,c('68302c'),.3)
  patch(put,['.000.','1...1'],[crease,tint(skin,white,.12)],[3,5,7][dir],3,3)
  if(look.cut==='receding'){
    const tufts=['..3.','.343','443.','334.','22..']
    patch(put,tufts,hair,dir===2?0:-1,2,3)
    if(!dir)patch(put,['.3..','343.','.343','.332','..22'],hair,9,2,3)
  }
}

export function details(put:Paint,look:Look,hair:Color[],dir:number,tick:number,actor?:HeadPose){
  if(look.mask)return patch(put,masks[dir],maskColors,-1,-1,1)
  if(look.wolf)return wolfHead(put,dir,tick,actor)
  const motion=actor?hairMotion(actor,tick):undefined
  const brush=crown(put,look.cut,motion)
  if(look.cut==='receding')temples(put,dir,hair,look.highHairline)
  else if(look.cut!=='short'&&look.cut!=='bald'){
    const [top,...rows]=haircuts[look.cut]
    const highlight=tint(hair[3],white,.5)
    const split=look.accent==='split'
    const part=[6,10,15,2,6][dir]
    for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
      if(row[i]==='.')continue
      const x=i+6-row.length/2,y=j+top
      const extra=dir>=2&&x<6&&y>=2?1:0
      // Keep the blond half on the same side as the player turns.
      const blond=split&&((dir<=2?x>=part:x<part)!==!!actor?.mirrored)
      const palette=blond?platinum:hair
      if(extra&&y===2)brush(x,y,palette[3],1)
      brush(x,y+extra,!blond&&row[i]==='5'?highlight:palette[Number(row[i])],1)
    }
    if(look.cut==='slick'||look.cut==='curlyFade')fade(put,dir,hair,c(look.skin))
    if(look.cut==='curlyFade'&&dir<3){
      patch(put,['23.322.2','.2.2..21','......1.'],hair,[2,4,6][dir],2,3)
    }
    if(look.cut==='feathered'&&dir<3){
      patch(put,['.32','.23','32.','2..'],hair,[2,4,7][dir],1,2)
    }
    if(look.highHairline&&dir<3){
      // Leave a short peak in the middle and clear the fringe over the brow.
      const skin=tones(c(look.skin),c('371b2a'),c('ffdfb4'))
      const forehead=[
        ['..44....32..','..44443332..','..45443332..','..54443322..'],
        ['.....43..32.','.....444332.','.....454332.','.....443332.'],
        ['........43..','........443.','........442.','........432.'],
      ]
      patch(put,forehead[dir],skin,0,2,3)
    }
    if(look.cut==='fringe'&&dir<=2){
      const x=[4,7,9][dir]
      if(look.highHairline)patch(put,['32332','2.32.','..2..'],hair,x-1,2,4)
      else{
        put(x,5,hair[1],2)
        put(x+2,5,hair[2],2)
      }
    }
    if(look.cut==='swept'&&dir<3){
      const x=[4,6,8][dir]
      for(let i=0;i<4;i++)brush(x+i,2-i,hair[4],2)
    }
    if(look.cut==='long'||look.cut==='curtains'||look.cut==='mullet'){
      const end=look.cut==='long'?19:look.cut==='curtains'?15:13
      locks(hanging(put,motion,end,dir),look.cut,hair,dir)
    }
    if(look.cut==='flow')flowingHair(put,dir,hair,c(look.skin),hanging(put,motion,27,dir))
  }
  if(look.senior)ageDetails(put,look,hair,dir)
  if(look.accent&&look.accent!=='split')hairAccent(brush,dir,look.accent,hair,look.cut)
  if(look.headband)sweatband(put,dir,c(look.headband))
  if(look.beard)facialHair(put,dir,look.beard,c(look.skin),hair)
  const closed=actor?expressionPixels(put,actor,look,dir,tick):false
  if(look.glasses)glasses(put,dir,look.glasses,c(look.skin),closed)
  if(look.hat==='propeller')propeller(put,dir,tick)
  if(look.hat==='cap')baseballCap(put,dir)
  if(look.hat==='coonskin')coonskin(put,hanging(put,motion,17,dir,true),dir)
  if(look.hat==='durag')durag(put,dir,hanging(put,motion,15,dir,true))
}
