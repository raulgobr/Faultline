import {part,ID,MAT as M} from './common.js'
import {FAR} from './far-shore.js'

// Collects the plain parts of a boat: bow along +X, water line at y 0. `solid`
// parts stop shots. What is not part of the hull can be torn off, see
// boat-damage.js.
export function plainCraft(){
  const out=[]
  const add=(x,y,z,w,h,d,color,shape='box',style=FAR.BLANK)=>{
    const a=part(x,y,z,w,h,d,color,M.FAR,ID,shape,style+.5)
    a.solid=Math.min(w,h,d)>.9
    out.push(a)
    return a
  }
  const keel=(...a)=>{add(...a).hull=true}
  return {out,add,keel}
}
