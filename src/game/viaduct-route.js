import {PITCH} from './common.js'

// The way of the elevated railway: one closed loop above the streets of the
// island. Trains go south over 6 AV, turn at the plaza beside the start, run
// east over 28 ST, north over 2 AV and west over PINE ST. All four corners
// turn left with the same radius. A place on the line is `s`, the metres
// along the rails from the north end of the first straight.
export const LOOP={left:0,right:3*PITCH,top:-3*PITCH,bottom:2*PITCH}
export const RADIUS=25
// Heights above the street: top of the rails, top and bottom of the girders
// that cross the street, top of a platform.
export const RAIL=7.16,BEAM=6.2,UNDERSIDE=5.36,PLATFORM=8.12
// Columns stand on the pavement behind the kerb, out of the way of traffic
// and of the walkers further in.
export const COLUMN=8.42
// Metres from the middle of a crossing to its first columns, behind the
// zebra crossing and clear of every turning vehicle.
export const CLEAR=12.5

const quarter=Math.PI/2,bend=RADIUS*quarter,legs=[]
let total=0
function straight(x,z,dx,dz,length){
  legs.push({from:total,length,x,z,dx,dz,arc:false})
  total+=length
}
function corner(x,z,turn){
  legs.push({from:total,length:bend,x,z,turn,arc:true})
  total+=bend
}
{
  const {left,right,top,bottom}=LOOP,R=RADIUS
  const long=bottom-top-2*R,wide=right-left-2*R
  straight(left,top+R,0,1,long);corner(left+R,bottom-R,Math.PI)
  straight(left+R,bottom,1,0,wide);corner(right-R,bottom-R,quarter)
  straight(right,bottom-R,0,-1,long);corner(right-R,top+R,0)
  straight(right-R,top,-1,0,wide);corner(left+R,top+R,-quarter)
}
export const LENGTH=total
export const LEGS=legs

export const onLoop=s=>s-Math.floor(s/LENGTH)*LENGTH
// Metres from one place forward to another.
export const ahead=(from,to)=>onLoop(to-from)
// Place and heading at `s`, written to `out`: x, z, dx, dz and 1 on a curve.
export function along(s,out={}){
  s=onLoop(s)
  let i=legs.length-1
  while(i>0&&s<legs[i].from)i--
  const leg=legs[i],d=s-leg.from
  if(leg.arc){
    const a=leg.turn-d/RADIUS,c=Math.cos(a),n=Math.sin(a)
    out.x=leg.x+RADIUS*c
    out.z=leg.z+RADIUS*n
    out.dx=n
    out.dz=-c
    out.curve=1
  }else{
    out.x=leg.x+leg.dx*d
    out.z=leg.z+leg.dz*d
    out.dx=leg.dx
    out.dz=leg.dz
    out.curve=0
  }
  return out
}
// Turn about the vertical that points -Z along a heading.
export const heading=(dx,dz)=>Math.atan2(-dx,-dz)

// The portals that carry the line. Every block between two crossings has
// three of them. On a corner the first and the last third of the curve lie
// above the pavement strip of one street each, so a portal stands there too.
// `x`, `z` and `dx`, `dz` belong to the street that it spans.
export const PORTALS=[]
for(const leg of legs){
  if(leg.arc){
    const before=along(leg.from-.01),after=along(leg.from+leg.length+.01)
    for(const [part,street] of [[1/3,before],[2/3,after]]){
      const s=leg.from+leg.length*part,p=along(s)
      const x=street.dx?p.x:street.x,z=street.dz?p.z:street.z
      PORTALS.push({s,x,z,dx:street.dx,dz:street.dz})
    }
    continue
  }
  const start=leg.dx?leg.x:leg.z,way=leg.dx||leg.dz
  for(let d=0;d<leg.length;d+=.5){
    const place=start+way*d,rest=place-Math.floor(place/PITCH)*PITCH
    if(rest===CLEAR||rest===PITCH/2||rest===PITCH-CLEAR)
      PORTALS.push({s:leg.from+d,x:leg.x+leg.dx*d,z:leg.z+leg.dz*d,dx:leg.dx,dz:leg.dz})
  }
}
// Span i lies on portal i and on the next one. `cross` marks those over a
// crossing, which are longer and have deeper girders.
export const SPANS=PORTALS.map((a,i)=>{
  const b=PORTALS[(i+1)%PORTALS.length],length=ahead(a.s,b.s)
  return {i,from:a.s,length,next:(i+1)%PORTALS.length,cross:length>20}
})
export function spanAt(s){
  s=onLoop(s)
  let low=0,high=SPANS.length-1
  if(s<SPANS[0].from)return SPANS[high]
  while(low<high){
    const middle=low+high+1>>1
    if(SPANS[middle].from<=s)low=middle
    else high=middle-1
  }
  return SPANS[low]
}

// Each station lies over a crossing: its platform reaches from the middle of
// one block to the middle of the next, on the outer side of the loop.
const stop=(name,x,z)=>{
  const middle=SPANS.findIndex(a=>{
    const p=along(a.from+CLEAR)
    return a.cross&&Math.hypot(p.x-x,p.z-z)<1
  })
  return {name,s:SPANS[middle].from+CLEAR,first:middle-1}
}
export const HALF_PLATFORM=PITCH/2
export const STATIONS=[
  stop('PARK STREET',0,-PITCH),
  stop('FOUNTAIN PLAZA',PITCH,2*PITCH),
  stop('EAST GARDENS',3*PITCH,-PITCH),
  stop('PINE STREET',2*PITCH,-3*PITCH)
]
