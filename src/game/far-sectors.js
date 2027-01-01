import {vec} from './common.js'
import {Batch} from './batches.js'

const corner=vec()
// The skyline across the water. It used to be cut into sectors, and those beside
// the picture were left out. But a call costs the processor more than a thousand
// boxes cost the card, and every sector brought a dozen of them: now one batch
// holds all shores. The alpha channel carries the height of the roofs around a
// part, and names the course of a boat.
export function farSectors({fixed,boats}){
  const shores=new Batch(),lo=vec(Infinity,Infinity,Infinity),hi=vec(-Infinity,-Infinity,-Infinity)
  for(const a of fixed)if(a.sector!==undefined){
    const half=a.s.length()*.5
    lo.min(corner.copy(a.p).addScalar(-half))
    hi.max(corner.copy(a.p).addScalar(half))
    shores.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param,a.canyon??1)
  }
  const sectors=[]
  if(shores.lists.length){
    const center=lo.clone().lerp(hi,.5)
    sectors.push({batch:shores,center,radius:center.distanceTo(hi),visible:true})
  }
  // Boats move in the vertex stage, anywhere in the harbour.
  const fleet=new Batch()
  for(const a of boats||[])fleet.add(a.shape,a.p,a.s,a.q,a.color,a.mat,a.param,a.canyon)
  sectors.push({batch:fleet,center:vec(300,0,0),radius:1500,visible:true})
  return sectors
}
