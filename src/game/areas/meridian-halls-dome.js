import {vec} from '../common.js'

// The lines of the Meridian Arena: tiers in twenty bays around a court, under a dome of
// steel lattice. For the builder (meridian-halls-arena.js) and for the models. In the
// frame of a bay the middle of the court is the origin and +z runs out along the bay.
export const BOWL={
  bays:20,step:Math.PI/10,court:16.4,
  low:{rows:10,first:17.4,run:.86,foot:.75,rise:.42},
  high:{rows:11,first:28.2,run:.86,foot:7.4,rise:.62},
  ring:41,spring:17.2,crown:33.4,cuts:[41,27.5,13],wall:43.4
}
// Heights between which the wall behind the blades is a lamp.
export const BAND=[6.2,12.4]
const {ring,spring,crown}=BOWL,rise=crown-spring,sphere=(ring*ring+rise*rise)/(2*rise)
// Height of the dome above the middle line of its shell, r metres from its axis.
export const domeAt=r=>crown-sphere+Math.sqrt(sphere*sphere-r*r)
export const domePoint=(r,a)=>vec(Math.sin(a)*r,domeAt(r),Math.cos(a)*r)
// Tread of row i of a tier: [distance from the middle, height].
export const rowOf=({first,run,foot,rise},i)=>[first+i*run,foot+i*rise]
