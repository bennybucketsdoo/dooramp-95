import { c, colors, tau, tint } from './pixels.ts'
import type { Color } from './pixels.ts'
import type { Look } from './appearance.ts'

// The origin is the upper left of the 12 x 14 head, before mirroring.
// The silhouettes extend past the temples. Partings and bangs turn with
// the face, while the crown and back stay visible from every direction.
type Paint=(x:number,y:number,color:Color,layer:number)=>void
// Each crown starts with its top offset. Center the rows on the skull
// so a full head of curls can extend beyond a close cut on both sides.
const haircuts:Record<Exclude<Look['cut'],'short'>,[number,...string[]]>={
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
function glasses(put:Paint,dir:number,style:Look['glasses']){
  if(dir===4)return
  const dark=style==='dark',clear=style==='clear'
  const frame=dark?rim:clear?silver:steel
  const length=[0,4,6,4][dir]
  const start=[0,1,1,7][dir]
  for(let x=start;x<start+length;x++)put(x,6,frame,2)
  if(dir===3)return
  const eyes=dir===0?[3,8]:dir===1?[6,10]:[9]
  for(const x of eyes){
    const narrow=dir===1&&x===10
    const left=x-(narrow?0:1),right=x+1
    for(let i=left;i<=right;i++){
      put(i,6,frame,3)
      put(i,8,dark?rim:clear?shade:steel,3)
      put(i,7,dark?lens:i===x?rim:glass,3)
    }
    put(left,7,dark?sky:clear?glint:white,4)
    put(left-1,7,frame,3)
    if(right<11)put(right+1,7,frame,3)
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

const salt=colors('443236 63514e 806d60 ac9e92 ccc0aa')
function facialHair(put:Paint,dir:number,beard:Look['beard'],skin:Color){
  if(dir>2)return
  const lip=[5,8,10][dir]
  // The shadow is a thin upper lip, leaving the mouth itself visible.
  const color=beard==='shadow'?tint(skin,salt[0],.72):salt[1]
  for(let i=lip-2;i<=Math.min(11,lip+2);i++)put(i,10,color,2)
  if(beard==='shadow')return
  const rows=[
    ['.2........1.','.32......21.','.43.2..2.11.','..331..121..','..24332221..','...143212...','....2321....'],
    ['...2........','...32.......','...432..2.1.','...24321..1.','....2433221.','.....24211..','......221...'],
    ['.....2......','.....32.....','.....432....','.....24321.1','......243221','.......2311.','........21..'],
  ][dir]
  for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
    if(row[i]!=='.')put(i,j+8,salt[Number(row[i])],3)
  }
}

export function details(put:Paint,look:Look,hair:Color[],dir:number,tick:number){
  if(look.cut!=='short'){
    const [top,...rows]=haircuts[look.cut]
    const highlight=tint(hair[3],white,.5)
    for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
      if(row[i]==='.')continue
      const x=i+6-row.length/2,y=j+top
      const extra=dir>=2&&x<6&&y>=2?1:0
      if(extra&&y===2)put(x,y,hair[3],1)
      put(x,y+extra,row[i]==='5'?highlight:hair[Number(row[i])],1)
    }
    if(look.cut==='fringe'&&dir<=2){
      const x=[4,7,9][dir]
      put(x,5,hair[1],2)
      put(x+2,5,hair[2],2)
    }
    if(look.cut==='swept'&&dir<3){
      const x=[4,6,8][dir]
      for(let i=0;i<4;i++)put(x+i,2-i,hair[4],2)
    }
    if(look.cut==='long'||look.cut==='curtains'||look.cut==='mullet')locks(put,look.cut,hair,dir)
  }
  if(look.glasses)glasses(put,dir,look.glasses)
  if(look.beard)facialHair(put,dir,look.beard,c(look.skin))
  if(look.hat)propeller(put,dir,tick)
}
