import {MAT} from './common.js'
// Shapes that have a richer twin for close views. Its name is that of the
// plain shape with a plus sign. The renderer fills this in when it has loaded
// the baked models (src/assets/models), so without them nothing changes.
export const closeUps=new Map()
// Every baked shape that can be drawn now, and a number that changes with them.
export const loaded={names:new Set(),edition:0}
// How many triangles each shape has, plain ones included. The renderer fills
// this in as well. Without it nothing costs anything.
export const triangles=new Map()
// A list of plain boxes may bring another one for close views as its property
// `closeUp`: {model, parts}. It holds while the baked model is there. Whatever cuts or
// copies the list loses it, so wreckage always shows the plain parts.
export const nearParts=list=>list.closeUp&&loaded.names.has(list.closeUp.model)?list.closeUp.parts:list
export function offerCloseUps(names){
  loaded.edition++
  for(const name of names){
    loaded.names.add(name)
    if(name.endsWith('+'))closeUps.set(name.slice(0,-1),name)
  }
}
export function clearCloseUps(){
  loaded.edition++
  loaded.names.clear()
  closeUps.clear()
}
// The parts that throw the shadow of a thing right in front of the camera.
// Plain hulls around it would put its close-up model into the shade.
const solids=new WeakMap(),SMALL=.3
export function solidParts(parts){
  let list=solids.get(parts)
  if(!list)solids.set(parts,list=parts.filter(a=>a.mat!==MAT.GLASS&&a.mat!==MAT.GLOW&&Math.max(a.s.x,a.s.y,a.s.z)>SMALL))
  return list
}
