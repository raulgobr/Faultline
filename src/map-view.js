import {PITCH,clamp} from './game/common.js'
import {CENTRAL,NORTH,WORLD} from './game/world.js'
import {crossings,quarters} from './game/navigation.js'

// What the opened map looks at: a square around x,z with r metres to each side.
const RIM=23
const middle=(a,b)=>(a+b)*.5
const around=({land,grid})=>{
  // A district with the quay in front of it and the rim of the land behind.
  const x0=Math.max(land.left,grid.left*PITCH-44),x1=Math.min(land.right,grid.right*PITCH+44)
  const z0=Math.max(land.top,grid.top*PITCH-30),z1=Math.min(land.bottom,grid.bottom*PITCH+30)
  return {x:middle(x0,x1),z:middle(z0,z1),r:Math.max(x1-x0,z1-z0)*.5+14}
}
export const views={
  overview:{x:0,z:middle(WORLD.top,WORLD.bottom),r:(WORLD.bottom-WORLD.top)*.5+RIM},
  central:{x:0,z:0,r:CENTRAL.right+21},
  north:{x:middle(NORTH.left,NORTH.right),z:middle(NORTH.top,NORTH.bottom),r:(NORTH.right-NORTH.left)*.5+18}
}
for(const q of quarters)views[q.id]??=around(q)
for(const a of crossings)views['bridge'+a.k]={...a,r:154}

export const CLOSEST=55
// From here on the names of the districts are shown, below it those of places.
export const WIDE=560
const MARGIN=40
export const inView=(view,x,z,r=0)=>Math.abs(view.x-x)<=view.r+r&&Math.abs(view.z-z)<=view.r+r

const hold=(v,least,most,r)=>least+r>most-r?middle(least,most):clamp(v,least+r,most-r)
// Moves the view, but never further out than the overview nor off the world.
export function aim(view,x,z,r=view.r){
  const {overview}=views
  if(r>=overview.r)return Object.assign(view,{x:overview.x,z:overview.z,r:overview.r})
  view.r=Math.max(r,CLOSEST)
  view.x=hold(x,WORLD.left-MARGIN,WORLD.right+MARGIN,view.r)
  view.z=hold(z,WORLD.top-MARGIN,WORLD.bottom+MARGIN,view.r)
  return view
}
// Closer (factor below 1) or further away, with the point at u,v (0 to 1 across
// the picture) staying where it is.
export function zoom(view,factor,u=.5,v=.5){
  const r=clamp(view.r*factor,CLOSEST,views.overview.r),x=view.x+(2*u-1)*view.r,z=view.z+(2*v-1)*view.r
  return aim(view,x-(2*u-1)*r,z-(2*v-1)*r,r)
}
// Just as far as needed to show a point.
export function reveal(view,x,z){
  const room=view.r*.86
  return aim(view,clamp(view.x,x-room,x+room),clamp(view.z,z-room,z+room))
}

// Where a mark goes that must not leave the picture: on its place, or on the rim
// in the direction of it, `margin` metres from the edge. The frame of the radar
// (`tall` below 1) hides the top and the bottom of its square, and the name of
// the key covers a corner.
const spot={x:0,z:0,inside:false}
export function pin(view,p,margin){
  const {tall=1,r}=view,wide=r-margin,high=r*tall-margin
  spot.x=clamp(p.x,view.x-wide,view.x+wide)
  spot.z=clamp(p.z,view.z-high,view.z+high)
  if(tall<1&&spot.x<view.x-.26*r+margin)spot.z=Math.min(spot.z,view.z+.63*r-margin)
  spot.inside=spot.x===p.x&&spot.z===p.z
  return spot
}
