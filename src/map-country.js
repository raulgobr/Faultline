import {FIELD_EAST,FIELD_WEST,MERIDIAN,NATURE,ROOMS,WEST} from './game/world.js'
import {CELL,heightAt} from './game/terrain.js'
import {rect} from './map-marks.js'
import {reliefMap} from './map-relief.js'

// The open country on the sheets of the map: its relief, and lines through all
// points of the same height, which stay sharp however close one looks.
const PALE='#0a1c2250',BOLD='#0a1c2299'
const EVERY=5             // each fifth line is a strong one
// Metres between two lines, for so many pixels a metre.
export const stepOf=scale=>scale>8?5:scale>2.4?10:scale>.7?20:50

const touches=box=>box.top<NATURE.bottom&&box.bottom>NATURE.top&&box.left<NATURE.right&&box.right>NATURE.left

// Calls line(x0,z0,x1,z1,level) for every piece of a line in a box. The two
// triangles of a square are those of the ground itself, see terrain.js.
export function contours(box,cell,step,line){
  const first=(v,from)=>from+Math.floor((v-from)/cell)*cell
  const x0=Math.max(NATURE.left,first(box.left,NATURE.left)),z0=Math.max(NATURE.top,first(box.top,NATURE.top))
  const x1=Math.min(NATURE.right,box.right),z1=Math.min(NATURE.bottom-cell,box.bottom),wide=Math.ceil((x1-x0)/cell)+1
  if(wide<2||z1<=z0)return
  let north=new Float32Array(wide),south=new Float32Array(wide)
  const read=(row,z)=>{for(let i=0;i<wide;i++)row[i]=heightAt(Math.min(NATURE.right,x0+i*cell),z)}
  read(north,z0)
  for(let z=z0;z<z1;z+=cell){
    read(south,z+cell)
    for(let i=0;i<wide-1;i++){
      const a=north[i],b=north[i+1],d=south[i],e=south[i+1]
      const high=Math.max(a,b,d,e)
      if(high<step)continue
      const low=Math.min(a,b,d,e),x=x0+i*cell
      for(let level=Math.max(1,Math.ceil(low/step))*step;level<=high;level+=step){
        cross(x,z,a,x+cell,z,b,x+cell,z+cell,e,level,line)
        cross(x,z,a,x,z+cell,d,x+cell,z+cell,e,level,line)
      }
    }
    const spare=north;north=south;south=spare
  }
}
// Where a height runs through a triangle.
function cross(ax,az,a,bx,bz,b,dx,dz,d,level,line){
  let x=0,z=0,n=0
  for(let i=0;i<3;i++){
    const [px,pz,p,qx,qz,q]=i===0?[ax,az,a,bx,bz,b]:i===1?[bx,bz,b,dx,dz,d]:[dx,dz,d,ax,az,a]
    if(p<level===q<level)continue
    const t=(level-p)/(q-p),u=px+(qx-px)*t,v=pz+(qz-pz)*t
    if(n++)return line(x,z,u,v,level)
    x=u;z=v
  }
}

const strong=[]
function lines(c,box,scale){
  const step=stepOf(scale),around={left:box.left-CELL,right:box.right+CELL,top:box.top-CELL,bottom:box.bottom+CELL}
  strong.length=0
  c.beginPath()
  contours(around,scale>4?CELL*.5:CELL,step,(x0,z0,x1,z1,level)=>{
    if(level%(step*EVERY)===0)return strong.push(x0,z0,x1,z1)
    c.moveTo(x0,z0);c.lineTo(x1,z1)
  })
  c.lineWidth=.9/scale
  c.strokeStyle=PALE
  c.stroke()
  if(!strong.length)return
  c.beginPath()
  for(let i=0;i<strong.length;i+=4){c.moveTo(strong[i],strong[i+1]);c.lineTo(strong[i+2],strong[i+3])}
  c.lineWidth=1.5/scale
  c.strokeStyle=BOLD
  c.stroke()
}

// Behind the last hill, behind the docks and behind the new town the land goes on,
// but nobody gets there.
const BEYOND=1400,FOOT=NATURE.bottom-36
const yonder=[[NATURE.left-BEYOND,NATURE.left,NATURE.top,FOOT],[NATURE.right,NATURE.right+BEYOND,NATURE.top,FOOT],
  [NATURE.left-BEYOND,NATURE.right+BEYOND,NATURE.top-BEYOND,NATURE.top],
  [NATURE.left-BEYOND,WEST.left,FOOT,FIELD_WEST.top-30],[MERIDIAN.right+60,NATURE.right+BEYOND,FOOT,FIELD_EAST.top-60]]
function beyond(c,box){
  for(const [x0,x1,z0,z1] of yonder)if(x0<box.right&&x1>box.left&&z0<box.bottom&&z1>box.top)rect(c,(x0+x1)*.5,(z0+z1)*.5,x1-x0,z1-z0,'#132a2c')
}
export function paintCountry(c,box,scale){
  beyond(c,box)
  if(!touches(box))return
  reliefMap().draw(c,box,scale)
  lines(c,box,scale)
}

// Water that nobody can cross is darker. It begins without an edge.
const DARK='#0a2130',SOFT=[90,60,30]
const meet=(r,box,e)=>({left:Math.max(r.left-e,box.left),right:Math.min(r.right+e,box.right),top:Math.max(r.top-e,box.top),bottom:Math.min(r.bottom+e,box.bottom)})
function fillRoom(c,r,box,e,tint){
  const {left,right,top,bottom}=meet(r,box,e)
  if(right>left&&bottom>top)rect(c,(left+right)*.5,(top+bottom)*.5,right-left,bottom-top,tint)
}
export function paintSea(c,box,sea){
  const all=[(box.left+box.right)*.5,(box.top+box.bottom)*.5,box.right-box.left,box.bottom-box.top]
  if(ROOMS.some(r=>r.left<=box.left&&r.right>=box.right&&r.top<=box.top&&r.bottom>=box.bottom))return rect(c,...all,sea)
  rect(c,...all,DARK)
  for(const e of SOFT)for(const r of ROOMS)fillRoom(c,r,box,e,sea+'55')
  for(const r of ROOMS)fillRoom(c,r,box,0,sea)
}
