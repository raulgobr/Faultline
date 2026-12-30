import {vec,part,ID,MAT as M} from './common.js'
import {bounds,boxed,loft} from './bake.js'

// A blade of bent sheet for plazas and parks: a lens in section, cupped like a
// sail, that leans, turns and runs out into a tip. One metre high, foot at the
// origin, the broad side along z.
function blade(){
  const out=[],wide=v=>.21*Math.pow(Math.sin(Math.PI*(.2+.79*v)),.75)
  loft(out,20,16,(v,a)=>{
    const half=wide(v),z=Math.cos(a)*half
    const x=Math.sin(a)*.034*(1-.72*v)+.055*(z/.21)**2,turn=.85*v
    return vec(
      x*Math.cos(turn)+z*Math.sin(turn)+.1*Math.sin(2.8*v),v,
      z*Math.cos(turn)-x*Math.sin(turn)+.12*v*v)
  })
  return out
}
let made
function model(){
  if(made)return made
  const mesh=blade(),box=bounds(mesh)
  return made={box,shapes:{sail:boxed(mesh,box)}}
}
export const sculptureShapes=()=>model().shapes

// `slim` narrows a tall blade.
export function sail(height,color,slim=1){
  const {p,s}=model().box,k=height*slim
  return part(p.x*k,p.y*height,p.z*k,s.x*k,s.y*height,s.z*k,color,M.METAL,ID,'sail')
}

// Rusted steel in the basins of Linden Gardens, painted steel on the plaza.
export const corten=0x6d4331, vermilion=0xd0582a
