import {TRAILS} from './terrain-trails.js'
import {WAYS} from './reservoir-path.js'

// The footpaths over the hills: no shrub and no rock lies on them, and what grows
// there is trodden flat. Sorted into squares when somebody asks for the first time.
const CELL=16,REACH=3          // metres, and how far from a path anybody may ask
const HALF=1.25                // metres from its middle that a path is trodden
const PACE=.6                  // metres between two footprints
let cells=null,round=0
const key=(i,j)=>i*4096+j

function sort(){
  cells=new Map()
  for(const line of [...TRAILS,...WAYS])for(let n=1;n<line.length;n++){
    const [x,z]=line[n-1],[u,v]=line[n],way={x,z,dx:u-x,dz:v-z,long:Math.hypot(u-x,v-z),round:0}
    if(way.long<.01)continue
    for(let j=Math.floor((Math.min(z,v)-REACH)/CELL);j<=Math.floor((Math.max(z,v)+REACH)/CELL);j++)for(let i=Math.floor((Math.min(x,u)-REACH)/CELL);i<=Math.floor((Math.max(x,u)+REACH)/CELL);i++){
      const k=key(i,j),list=cells.get(k)
      if(list)list.push(way)
      else cells.set(k,[way])
    }
  }
}
export function onTrail(x,z,r=HALF){
  if(!cells)sort()
  const list=cells.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))
  if(list)for(const a of list){
    const t=Math.max(0,Math.min(1,((x-a.x)*a.dx+(z-a.z)*a.dz)/(a.long*a.long)))
    if(Math.hypot(x-a.x-a.dx*t,z-a.z-a.dz*t)<r)return true
  }
  return false
}
// Presses the paths of a rectangle into the map of country-cover-tread.js.
export function treadTrails(tread,left,right,top,bottom){
  if(!cells)sort()
  round++
  for(let j=Math.floor((top-HALF)/CELL);j<=Math.floor((bottom+HALF)/CELL);j++)for(let i=Math.floor((left-HALF)/CELL);i<=Math.floor((right+HALF)/CELL);i++){
    const list=cells.get(key(i,j))
    if(list)for(const a of list){
      // Long ones lie in several squares.
      if(a.round===round)continue
      a.round=round
      for(let s=0;s<a.long;s+=PACE){
        const x=a.x+a.dx*s/a.long,z=a.z+a.dz*s/a.long
        if(x>left-HALF&&x<right+HALF&&z>top-HALF&&z<bottom+HALF)tread.press(x,z,HALF,a.dx,a.dz,.94)
      }
    }
  }
}
