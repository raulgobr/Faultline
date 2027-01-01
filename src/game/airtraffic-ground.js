import {LANES,RUNWAYS,SIZES,STANDS} from './airfield-plan.js'

// Which runway, lane or stand something that lies on the ground is in the way of. The
// rest of the field belongs to nobody: what has come down there stays where it is.
const WIDE=26                    // metres beside the middle of a runway that have to be free
const GEAR=10                   // and beside the middle of a lane, for wheels and engines
const ENDS=940                  // from the middle of the field to the end of the runways
// The names of LANES that lead to the same stands, or that everybody needs.
const OWNERS={A:'A',C1:'A',C4:200,C5:560,C6:920,N:'N',N1:'N',N2:'N',N3:'N',P1:'P1',P2:'P2',P3:'P3',F:'F',F1:'F',F2:'F'}
const ways=LANES.filter(a=>OWNERS[a.id]).map(({id,axis,at,from,to})=>({to:OWNERS[id],x0:axis?from:at-GEAR,x1:axis?to:at+GEAR,z0:axis?at-GEAR:from,z1:axis?at+GEAR:to}))

export const onRunway=(runway,x,z,r)=>Math.abs(z-runway.z)<WIDE+r&&Math.abs(x)<ENDS
// A hole this deep ends a runway and is never filled in the same run. Every meteor digs one.
// The line of The Runways is cut at the same depth, see districts-causes.js.
export const PIT=1.4            // metres
export const isBroken=(runway,holes)=>holes.some(c=>c.depth>=PIT&&onRunway(runway,c.x,c.z,0))
// Adds to `shut` what it closes: A for everybody, 200, 560 or 920 for a crossing, or the
// name of a lane between the buildings. Says whether that is anything at all.
export function shuts(x,z,r,shut){
  let any=false
  for(const a of ways)if(x+r>a.x0&&x-r<a.x1&&z+r>a.z0&&z-r<a.z1){
    shut?.add(a.to)
    any=true
  }
  return any
}
export const onStand=(x,z,r)=>STANDS.some(a=>{
  const [long,span]=SIZES[a.size],turned=Math.abs(Math.sin(a.yaw))>.5
  return Math.abs(x-a.x)<(turned?long:span)*.5+r&&Math.abs(z-a.z)<(turned?span:long)*.5+r
})
export const inTheWay=(x,z,r)=>RUNWAYS.some(a=>onRunway(a,x,z,r))||shuts(x,z,r)||onStand(x,z,r)
