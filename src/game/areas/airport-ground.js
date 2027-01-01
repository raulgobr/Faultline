import {MAT as M,ID,TAU,rot} from '../common.js'
import {CHALK,GREEN_LIGHT,SIDES} from './airport-parts.js'

// Thin layers of paving and paint in and around the old buildings of the airport. The
// field itself, with its runways, lanes and stands, is one layer: airfield-ground.js.
const TOP=.262,PAINT=.27
// The variants of the road surface for the open field, see airfield.js in the materials.
const GROOVED=41,ASPHALT=42,SLABS=43
const TAR=0x55585c,GREY=0x6b6d6e,CONCRETE=0x9c9a93,OCHRE=0xe7ab1e

function layers(kit){
  const flat=(x0,x1,z0,z1,top,color,mat,param=0)=>{
    const a=kit.box((x0+x1)*.5,top-.006,(z0+z1)*.5,x1-x0,.012,z1-z0,color,mat)
    a.param=param
    return a
  }
  return {
    pave:(x0,x1,z0,z1,kind=ASPHALT,top=TOP)=>flat(x0,x1,z0,z1,top,kind===SLABS?CONCRETE:kind===GROOVED?TAR:GREY,M.ROAD,kind),
    paint:(x0,x1,z0,z1,color=CHALK,top=PAINT)=>flat(Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),top,color,M.MARK),
    line:(a,b,wide,color=OCHRE,top=PAINT)=>{
      const x=b[0]-a[0],z=b[1]-a[1],long=Math.hypot(x,z)
      kit.box((a[0]+b[0])*.5,top-.006,(a[1]+b[1])*.5,wide,.012,long+wide,color,M.MARK,rot(0,Math.atan2(x,z)))
    }
  }
}
// A round pad for a helicopter with its H.
export function pad(kit,x,z,r=9.5){
  const layer=(w,d,top,color,mat,param,q=ID,shape='box')=>{kit.box(x,top-.006,z,w,.012,d,color,mat,q,shape).param=param}
  layer(r*2+4,r*2+4,TOP+.002,TAR,M.ROAD,ASPHALT)
  layer(r*2,r*2,PAINT,0x2f6a63,M.MARK,0,ID,'barrel')
  for(let i=0;i<30;i++){
    const a=TAU*i/30
    kit.box(x+Math.sin(a)*(r-.5),PAINT+.002,z+Math.cos(a)*(r-.5),TAU*(r-.5)/30+.04,.012,.55,CHALK,M.MARK,rot(0,a))
  }
  for(const s of SIDES)kit.box(x+s*2.1,PAINT+.002,z,1.05,.012,7,CHALK,M.MARK)
  kit.box(x,PAINT+.002,z,3.2,.012,1.05,CHALK,M.MARK)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    kit.box(x+Math.sin(a)*(r+1),PAINT+.03,z+Math.cos(a)*(r+1),.16,.08,.16,GREEN_LIGHT,M.GLOW,ID,'drum')
  }
}

// Concrete in and around the halls, level with the apron: [x0, x1, z0, z1].
const YARDS=[[-271,-185,570,609],[-173,-141,575,609],[-121,-82,584,609],[-62,-42,584,609],[164,228,572.2,609],[-134,-124,567.6,609]]
export function yards(kit){
  const {pave,paint}=layers(kit)
  for(const [x0,x1,z0,z1] of YARDS)pave(x0,x1,z0,z1,SLABS,TOP-.002)
  // Bays for the trucks that bring the freight.
  for(let x=170;x<=226;x+=11)paint(x-.1,x+.1,572.6,579.4,CHALK)
}

export {layers,SLABS,ASPHALT}
