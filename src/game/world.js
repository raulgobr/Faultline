import {EDGE,PITCH,clamp} from './common.js'

export const WATER=-3.6
export const CENTRAL={left:-EDGE,right:EDGE,top:-EDGE,bottom:EDGE}
export const NORTH={left:-124,right:236,top:-740,bottom:-462}
export const WEST_PAD={left:-476,right:-462,top:34,bottom:78}
export const EAST_PAD={left:462,right:476,top:-78,bottom:-34}
// Outside of these limits only the roads to the far shore can be driven on.
export const OUTER_ROADS=[{left:-650,right:WEST_PAD.left,top:34,bottom:78},{left:EAST_PAD.right,right:650,top:-78,bottom:-34},
  {left:45.5,right:66.5,top:-906,bottom:NORTH.top}]
export const WORLD={left:WEST_PAD.left,right:EAST_PAD.right,top:NORTH.top,bottom:EDGE}
// The player and the boats may also go out on the water south of the island, up
// to the piers of the far shore.
export const HARBOR={...WORLD,bottom:332}
export const northGrid={left:-2,right:4,top:-13,bottom:-9}
export const mainGrid={left:-4,right:4,top:-4,bottom:4}

const within=(b,x,z,m)=>x>=b.left+m&&x<=b.right-m&&z>=b.top+m&&z<=b.bottom-m
export const onNorthbank=(x,z,margin=0)=>within(NORTH,x,z,margin)
export const inWorld=(x,z,margin=0)=>within(HARBOR,x,z,margin)
export function landAt(x,z,margin=0){
  if(within(CENTRAL,x,z,margin))return CENTRAL
  if(within(NORTH,x,z,margin))return NORTH
  if(within(WEST_PAD,x,z,margin))return WEST_PAD
  if(within(EAST_PAD,x,z,margin))return EAST_PAD
  return null
}
export const onLand=(x,z,margin=0)=>!!landAt(x,z,margin)
export function limitToLand(p,land,margin=0){
  p.x=clamp(p.x,land.left+margin,land.right-margin)
  p.z=clamp(p.z,land.top+margin,land.bottom-margin)
  return p
}
export function localGrid(z){
  return z<-6.5*PITCH?northGrid:mainGrid
}

// Intersect the actual stepped segment before discarding a fast projectile.
// The harbour surface exerts drag on bodies but is never a solid floor.
export function waterPoint(origin,dir,reach){
  if(dir.y>=0||origin.y<WATER)return null
  const t=(WATER-origin.y)/dir.y
  if(t>reach)return null
  const x=origin.x+t*dir.x,z=origin.z+t*dir.z
  return onLand(x,z)?null:origin.clone().set(x,WATER,z)
}
