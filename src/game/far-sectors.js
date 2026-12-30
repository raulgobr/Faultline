import {vec} from './common.js'
import {Batch} from './batches.js'

const corner=vec()
// The skyline across the water, in a few large sectors. Unlike the city it is
// worth culling: most of it is behind the player. The alpha channel carries
// the height of the roofs around a part, and names the course of a boat.
export function farSectors({fixed,boats}){
  const groups=new Map(),sectors=[]
  for(const a of fixed)if(a.sector!==undefined){
    let group=groups.get(a.sector)
    if(!group){
      group={batch:new Batch(),lo:vec(Infinity,Infinity,Infinity),hi:vec(-Infinity,-Infinity,-Infinity)}
      groups.set(a.sector,group)
    }
    const half=a.s.length()*.5
    group.lo.min(corner.copy(a.p).addScalar(-half))
    group.hi.max(corner.copy(a.p).addScalar(half))
    group.batch.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param,a.canyon??1)
  }
  for(const {batch,lo,hi} of groups.values()){
    const center=lo.clone().lerp(hi,.5)
    sectors.push({batch,center,radius:center.distanceTo(hi),visible:true})
  }
  // Boats move in the vertex stage, anywhere in the harbour.
  const fleet=new Batch()
  for(const a of boats||[])fleet.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param,a.canyon)
  sectors.push({batch:fleet,center:vec(),radius:900,visible:true})
  return sectors
}
