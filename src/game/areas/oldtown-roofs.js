import {ID,MAT as M,TAU,link,part,placed,rot,vec} from '../common.js'
import {plastered,trimming,wallOf} from './oldtown-houses.js'

// Roofs of the old houses. Each house of a row brings its own. The parts are
// laid out with the row along x and its fronts along z, and every slope is cut
// at the bays, because a roof part hangs on the one tile below its middle.
export const CLAY=1,SLATE=2          // coverings of roof.js, by the param of a ROOF part
const BAY=5.2,pot=0xa4553a,iron=0x2f3437,glass=0x24343d
const covering=color=>(color>>16)>(color&255)+40?CLAY:SLATE

function chimney(out,x,z,high,brick=0x7d4433){
  out.push(part(x,high*.5,z,.82,high,1.3,brick,M.BRICK),trimming(part(x,high+.06,z,.98,.14,1.46,0x55504a,M.CONCRETE)))
  for(const s of [-1,1])out.push(trimming(part(x,high+.36,z+s*.33,.27,.5,.27,pot,M.PLAIN,ID,'drum')))
}

// The gable looks at the street: steps of brick with a coping on each.
function gable(out,house,x0,width,depth,bays){
  const {color,trim,tile}=house,x=x0+width/2,high=Math.min(width*.44,5),wall=wallOf(color)
  const lean=Math.atan2(high,width/2),slope=Math.hypot(width/2,high),steps=width>8?5:4
  for(let k=0;k<bays;k++)for(const s of [-1,1])
    out.push(part(x+s*width/4,high/2+.05,(k+.5-bays/2)*BAY,slope,.2,BAY+.02,tile,M.ROOF,rot(0,0,-s*lean),'box',covering(tile)))
  out.push(trimming(part(x,high+.12,0,.34,.16,depth,tile,M.PLAIN)))
  for(const s of [-1,1]){
    const z=s*(depth/2-.17)
    for(let k=0;k<steps;k++){
      const y=k*high/steps,w=width*(1-k/steps)-.04,h=high/steps
      out.push(part(x,y+h/2+.16,z,w,h+.32,.36,color,wall),trimming(part(x,y+h+.36,z,w+.14,.11,.52,trim)))
    }
    out.push(trimming(part(x,high*.36,z+s*.2,1.5,2,.05,trim)),trimming(part(x,high*.36,z+s*.235,1.14,1.64,.03,glass,M.GLASS)),
      trimming(part(x,high*.36,z+s*.25,.08,1.64,.03,trim)))
    // The beam over the attic window once pulled up sacks and furniture.
    if(!plastered(color))out.push(trimming(part(x,high*.36+1.35,z+s*.75,.16,.2,1.4,0x3d2b20,M.WOOD)))
  }
  chimney(out,x+width*.25,depth*.12,high+.9)
}

// The ridge runs with the street, with dormers in the slope.
function eaves(out,house,x0,width,depth,first,last){
  const {color,trim,tile}=house,high=depth*.36,lean=Math.atan2(high,depth/2),slope=Math.hypot(depth/2,high)+.25
  const bays=Math.round(width/BAY)
  for(let i=0;i<bays;i++)for(const s of [-1,1]){
    const x=x0+(i+.5)*BAY
    out.push(part(x,high/2+.02,s*(depth/4+.05),BAY+.02,.2,slope,tile,M.ROOF,rot(s*lean),'box',covering(tile)))
    if((i+(s>0?0:1))%2&&bays>1)continue
    const z=s*depth*.3,y=high*.4
    out.push(part(x,y+.72,z,1.62,1.7,2.1,color,wallOf(color)),part(x,y+1.64,z+s*.08,1.96,.16,2.5,0x43474a,M.METAL),
      trimming(part(x,y+.82,z+s*1.07,1.24,1.2,.04,trim)),trimming(part(x,y+.82,z+s*1.1,1.02,.98,.03,glass,M.GLASS)))
  }
  out.push(trimming(part(x0+width/2,high+.1,0,width,.16,.34,tile,M.PLAIN)))
  // Bare triangles at the ends of a row, as far as they show.
  for(const [show,x] of [[first,x0+.17],[last,x0+width-.17]])if(show)for(let k=0;k<5;k++)
    out.push(part(x,(k+.5)*high/5,0,.32,high/5+.01,depth*(1-(k+.72)/5),color,wallOf(color)))
  chimney(out,x0+.62,-depth*.1,high+1.1)
}

function planting(out,x,z,seed){
  out.push(part(x,.36,z,1.5,.5,.6,0x7d4f36,M.WOOD))
  for(let i=0;i<3;i++)out.push(trimming(part(x+(i-1)*.46,.86,z,.8,.66,.9,[0x657766,0x72806a,0x5c6e61][i],M.TREE,rot(-.4,i*2.4+seed),'leaf',.6+i*.4)))
}
function pergola(out,x,z){
  for(const s of [-1,1])for(const e of [-1,1])out.push(trimming(part(x+s*1.6,1.35,z+e*1.4,.13,2.6,.13,0x6b4a33,M.WOOD)))
  for(const e of [-1,1])out.push(trimming(part(x,2.66,z+e*1.4,3.7,.15,.12,0x6b4a33,M.WOOD)))
  for(let i=0;i<6;i++)out.push(trimming(part(x-1.6+i*.64,2.78,z,.08,.12,3.3,0x7a583e,M.WOOD)),
    trimming(part(x-1.6+i*.64,2.5,z+(i&1?.7:-.7),.13,.16,.13,0xffc877,M.GLOW,ID,'ball')))
  out.push(trimming(part(x,.72,z,1.1,.06,1.1,0xd9d2c2,M.PLAIN,ID,'drum')),trimming(part(x,.36,z,.1,.72,.1,iron,M.METAL,ID,'rod')))
  for(const s of [-1,1])out.push(trimming(part(x+s*.95,.45,z,.42,.07,.44,0x9c3b2c)),trimming(part(x+s*1.14,.74,z,.05,.5,.44,0x9c3b2c)))
}
// Somebody's garden on a flat roof. The stairs of the house come out here.
function terrace(out,house,x0,width,depth,first,last,seed){
  const {color,trim}=house,x=x0+width/2,wall=wallOf(color)
  for(const s of [-1,1])out.push(part(x,.5,s*(depth/2-.17),width,1,.34,color,wall),
    trimming(part(x,1.05,s*(depth/2-.17),width+.04,.12,.5,trim)))
  for(const [show,at] of [[first,x0+.17],[last,x0+width-.17]])if(show)
    out.push(part(at,.5,0,.34,1,depth,color,wall),trimming(part(at,1.05,0,.5,.12,depth,trim)))
  out.push(trimming(part(x,.045,0,width-1,.07,depth-1.1,0x8a6b4d,M.WOOD)))
  pergola(out,x0+width*.24,depth*.2)
  planting(out,x0+width*.24,-depth/2+.9,seed)
  planting(out,x0+width*.8,depth/2-.9,seed+1)
}
// Flat gravel with the wash of the house on a line.
function flat(out,house,x0,width,depth,first,last,seed){
  const {color,trim}=house,x=x0+width/2,wall=wallOf(color)
  for(const s of [-1,1])out.push(part(x,.36,s*(depth/2-.17),width,.72,.34,color,wall),
    trimming(part(x,.76,s*(depth/2-.17),width+.04,.1,.48,trim)))
  for(const [show,at] of [[first,x0+.17],[last,x0+width-.17]])if(show)out.push(part(at,.36,0,.34,.72,depth,color,wall))
  chimney(out,x0+.7,depth*.24,2.1)
  out.push(...laundry(x,-depth*.18,Math.min(width-2,6),seed))
}
export function laundry(x,z,length,seed=0,y=0){
  const out=[],hues=[0xe9e4d6,0x9fb7c4,0xd9826b,0xe9e4d6,0xd8b04a,0x6f8f7d]
  for(const s of [-1,1])out.push(trimming(part(x+s*length/2,y+1,z,.08,2,.08,0x5c4636,M.WOOD)))
  out.push(trimming(link(vec(x-length/2,y+1.92,z),vec(x+length/2,y+1.92,z),.02,0xd8d2c4)))
  const n=Math.floor(length/1.05)
  for(let i=0;i<n;i++){
    const tall=.6+((i*7+seed*3)%4)*.16
    out.push(trimming(part(x+(i+.5-n/2)*1.02,y+1.9-tall/2,z,.78,tall,.025,hues[(i+seed)%hues.length],M.PLAIN,rot(.06*((i%3)-1)))))
  }
  return out
}

// The tank keeps the marks by which its legs carry it, see roof-support.js.
export function smallTank(x,z){
  const tank=[]
  for(const sx of [-1,1])for(const sz of [-1,1])
    tank.push({...link(vec(x+sx*.85,0,z+sz*.85),vec(x+sx*.85,1.9,z+sz*.85),.14,iron,M.METAL),pillar:true})
  tank.push(part(x,1.98,z,2.9,.16,2.9,iron,M.METAL,ID,'drum'),part(x,3.4,z,2.7,2.7,2.7,0x85644c,M.WOOD,ID,'barrel'),
    part(x,5.12,z,3,.8,3,0x566268,M.METAL,ID,'cone'))
  for(let i=0;i<4;i++)tank.push(trimming(part(x,2.3+i*.68,z,2.76,.06,2.76,iron,M.PLAIN,ID,'barrel')))
  return tank.map(a=>Object.assign(a,{tankAssembly:true}))
}

const styles={gable:(out,h,x0,w,d,first,last,bays)=>gable(out,h,x0,w,d,bays),
  eaves:(out,h,x0,w,d,first,last)=>eaves(out,h,x0,w,d,first,last),
  terrace:(out,h,x0,w,d,first,last,bays,seed)=>terrace(out,h,x0,w,d,first,last,seed),
  flat:(out,h,x0,w,d,first,last,bays,seed)=>flat(out,h,x0,w,d,first,last,seed)}
export function houseRoofs(b,houses){
  const alongX=b.nx>=b.nz,long=alongX?b.w:b.d,deep=alongX?b.d:b.w,bays=alongX?b.nz:b.nx,out=[]
  let x0=-long/2
  for(const [n,house] of houses.entries()){
    const width=house.bays*BAY
    styles[house.roof](out,house,x0,width,deep,!n,n===houses.length-1,bays,b.index+n)
    if(house.tank)out.push(...smallTank(x0+width*.72,-deep*.2))
    x0+=width
  }
  return placed(out,vec(b.x,b.top,b.z),alongX?ID:rot(0,-TAU/4))
}
