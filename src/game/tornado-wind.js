import {clamp} from './common.js'

// The shape of a funnel and the wind around it. The simulation carries bodies
// with it and src/render/twister.js draws the same shape, so whatever is caught
// flies where the dust is.
//   p       foot of the funnel, on the street or on the water
//   lean    how far its upper end stands beside the foot, in metres
//   r       radius at the ground, power 0 to 1, time in seconds
export const HEIGHT=250
export const RIM=58                // metres that the radius grows up to the cloud
export const SNAKE=9                      // metres that the middle swings to the side

// Where the middle of the funnel is `y` metres above its foot.
export function axisAt({p,lean,time},y,out){
  const u=clamp(y/HEIGHT,0,1.1),bend=u*(.35+.65*u)
  out.x=p.x+lean.x*bend+Math.sin(y*.024-time*.55)*SNAKE*u
  out.z=p.z+lean.z*bend+Math.cos(y*.019-time*.43)*SNAKE*u
  out.y=p.y+y
  return out
}
export function radiusAt({r},y){
  const u=clamp(y/HEIGHT,0,1)
  return r*(.74+.26*Math.exp(-Math.max(0,y)/9))+RIM*u**2.1
}
// Share of the full wind at a distance from the middle: calm in the eye, most
// at the edge of the funnel, and less and less outside.
export function gale(d,r){
  return d<r?.35+.65*d/r:(r/d)**1.35
}
