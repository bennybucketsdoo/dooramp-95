import type {Snapshot} from '../shared.ts'
import { paintEquipment } from './equipment.ts'
import { Pixels } from './pixels.ts'
import { courtCamera, winterCamera } from './projection.ts'

// Sample the arena floor once underneath the equipment. Shadows and mat
// compression use the original court coordinates at every camera distance.
function makeLayer(stadium:Pixels){
  const {scale,x:left,y:top}=winterCamera
  const floor=new Pixels()
  for(let y=0;y<floor.h;y++){
    const row=(top+Math.floor((y+.5)*scale))*stadium.w+left
    for(let x=0;x<floor.w;x++)floor.a[y*floor.w+x]=stadium.a[row+Math.floor((x+.5)*scale)]
  }
  const base=floor.copy()
  paintEquipment(base,'winterdome')
  return {base,floor,field:base.copy(),backdrop:new Pixels(),
    columns:new Int16Array(floor.w),seats:new Uint16Array(floor.w)}
}
let layer:ReturnType<typeof makeLayer>|undefined

// Sample the background and action separately, directly at output resolution.
// At full zoom, every pixel of the players and the ball is drawn 1:1.
export function winterField(screen:Pixels,stadium:Pixels,paint:(field:Pixels,base:Pixels)=>void,s?:Snapshot){
  const {field,base,floor,columns,seats,backdrop}=layer??=makeLayer(stadium)
  field.a.set(base.a)
  paint(field,base)
  const lens=s?courtCamera(s):winterCamera
  const width=screen.w
  backdrop.a.set(screen.a)
  for(let i=0;i<width;i++){
    const x=(i+.5-lens.x)/lens.scale
    columns[i]=Math.floor(x)
    seats[i]=Math.floor(winterCamera.x+x*winterCamera.scale)
  }
  for(let j=0;j<screen.h;j++){
    const y=(j+.5-lens.y)/lens.scale
    const back=Math.floor(winterCamera.y+y*winterCamera.scale)*width
    const row=Math.floor(y)*width
    for(let i=0;i<width;i++){
      const b=back+seats[i],x=columns[i],k=row+x
      let color=backdrop.a[b]
      if(y>=0&&y<field.h&&x>=0&&x<width){
        // A standing reserve is in front of the lower goal frame but
        // behind active players and the ball.
        if(field.a[k]!==base.a[k] || (base.a[k]!==floor.a[k] && color===stadium.a[b]))
          color=field.a[k]
      }
      screen.a[j*width+i]=color
    }
  }
}
