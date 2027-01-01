import {placed,rot,vec} from '../common.js'
import {loose} from './cargo-parts.js'

// Several things that stand side by side are one prop as long as nobody touches them: one
// shape for the solver, however long the row is. The first blow takes it apart, and each of
// them stands for itself from then on. Same idea as the piles of trunks in
// pinewood-logs.js.
//   list   {u,w,size,parts,mass,kind,turn}: metres from the middle of the group, and the
//          thing itself from the ground up
export function group(kit,x,z,yaw,list,options){
  const low=vec(Infinity,0,Infinity),high=vec(-Infinity,0,-Infinity)
  for(const {u,w,size:[a,b,c],turn=0} of list){
    const wide=(Math.abs(Math.cos(turn))*a+Math.abs(Math.sin(turn))*c)/2,deep=(Math.abs(Math.sin(turn))*a+Math.abs(Math.cos(turn))*c)/2
    low.min(vec(u-wide,0,w-deep))
    high.max(vec(u+wide,b,w+deep))
  }
  const mid=low.clone().add(high).setY(0).multiplyScalar(.5),size=[high.x-low.x,high.y,high.z-low.z],shift=mid.clone().applyQuaternion(rot(0,yaw))
  const items=list.map(a=>({...a,at:vec(a.u,0,a.w).sub(mid),q:rot(0,a.turn??0)}))
  const o=loose(kit,'crate',x+shift.x,z+shift.z,size,items.flatMap(a=>placed(a.parts,a.at,a.q)),yaw,list.reduce((n,a)=>n+a.mass,0),options)
  // Each keeps its own height, so that nobody climbs on air beside the tallest.
  o.hulls=items.map(a=>({p:a.at.clone().setY((a.size[1]-size[1])/2),s:vec(...a.size),q:a.q}))
  o.spill=(arena,o)=>apart(arena,o,items,size[1])
  return o
}
// Whoever is closest to the player becomes the thing that was hit.
function apart(arena,o,items,high){
  const ph=arena.physics,ground=o.p.y-high/2,eye=arena.viewer??o.p,base=o.p.clone(),turn=o.q.clone()
  o.spill=null
  if(o.collider){
    ph.release(o.collider)
    o.collider=null
  }
  const places=items.map(a=>{
    const [w,h,d]=a.size
    return {kind:a.kind,p:a.at.clone().applyQuaternion(turn).add(base).setY(ground+h/2),q:turn.clone().multiply(a.q),s:vec(w,h,d),mass:a.mass,parts:placed(a.parts,vec(0,-h/2)),hulls:null,area:o.area}
  }).sort((a,b)=>a.p.distanceToSquared(eye)-b.p.distanceToSquared(eye))
  // All of them are loose now, so that a blast throws more than one.
  for(const [i,a] of places.entries()){
    const one=i?a:Object.assign(o,a)
    if(i)arena.objects.push(one)
    ph.mount(one)
    if(!i)continue
    one.unpaid=!!arena.unpaid
    arena.activate(one)
  }
}
