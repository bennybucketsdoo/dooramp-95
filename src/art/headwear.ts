import { c, colors, tau, tint } from './pixels.ts'
import type { Color } from './pixels.ts'
import type { Look } from './appearance.ts'

// The origin is the upper left of the 12 x 14 head, before mirroring.
// The silhouettes extend past the temples. Partings and bangs turn with
// the face, while the crown and back stay visible from every direction.
type Paint=(x:number,y:number,color:Color,layer:number)=>void
const haircuts={
  tousled:[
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
  crop:[
    '.....43..4......',
    '...343343343....',
    '..45434433233...',
    '..34334433223...',
    '..33232223222...',
    '...2...2..12....',
  ],
  fringe:[
    '......344333....',
    '....443333332...',
    '...43333332332..',
    '..433323323232..',
    '..333232232323..',
    '..232322322222..',
    '..222212221212..',
    '...22..12.1.2...',
  ],
  swept:[
    '........4.4.....',
    '....4.453453....',
    '..454543443343..',
    '..354354334332..',
    '..343433433322..',
    '..333232322222..',
    '...2.......12...',
  ],
} as const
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

function glasses(put:Paint,dir:number,dark:boolean){
  if(dir===4)return
  const frame=dark?rim:steel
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
      put(i,8,dark?rim:steel,3)
      put(i,7,dark?lens:i===x?rim:glass,3)
    }
    put(left,7,dark?sky:white,4)
    put(left-1,7,frame,3)
    if(right<11)put(right+1,7,frame,3)
  }
}

export function details(put:Paint,look:Look,hair:Color[],dir:number,tick:number){
  if(look.cut!=='short'){
    const rows=haircuts[look.cut]
    const top=look.cut==='tousled'?-4:look.cut==='swept'?-3:-2
    const highlight=tint(hair[3],white,.5)
    for(const [j,row] of rows.entries())for(let i=0;i<row.length;i++){
      if(row[i]==='.')continue
      const x=i-2,y=j+top
      const extra=dir>=2&&x<6&&y>=2?1:0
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
  }
  if(look.glasses)glasses(put,dir,look.glasses==='dark')
  if(look.hat)propeller(put,dir,tick)
}
