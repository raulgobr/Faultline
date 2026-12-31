// The boxes of the baked shapes of the stations: where the middle of each lies in the
// frame that it was drawn in, and its size, in metres. The models are drawn by
// tools/models/stations*.mjs, part lists put them in place with stand().
import {vec,part,ID,MAT as M} from './common.js'
import {BEAM,PLATFORM as P} from './viaduct-route.js'

// Lengths that repeat: a bay of the platform, one of its roof, a length of railing.
export const BAY=2.5,ROOF=5,RUN=1.3
// Edges of a platform to the right of the rails, and the height of its eaves.
export const EDGE=1.66,BACK=4.95,EAVES=11.32
// Stairs from the end of a platform down to the kerb strip, in flights of some steps.
export const STAIR={from:1.1,run:12.7,x:8.42,width:1.5},FOOT=.22,FLIGHTS=6,STEPS=7
export const RISE=(P-FOOT)/FLIGHTS,GOING=STAIR.run/FLIGHTS
// Bulbs below the enamel shades of a bay of the roof, and globes at the foot of the stairs.
export const LAMPS=[[3,1.25],[3,-1.25]],GLOBE={x:.9,y:3.68,r:.17}
const box=(x0,x1,y0,y1,z0,z1)=>({p:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],s:[x1-x0,y1-y0,z1-z0]})
const along=(x0,x1,y0,y1,l)=>box(x0,x1,y0,y1,-l/2,l/2)

export const BOX={
  // Heights above the street, x to the right of the rails.
  staDeck:along(1.6,5,P-.66,P+.02,BAY),
  staPlanks:along(2.11,4.97,P-.05,P+.003,BAY),
  staScreen:along(4.84,5.06,P,P+2.16,BAY),
  staTrestle:box(2.03,4.78,BEAM,P-.6,-.13,.13),
  staCanopy:along(1.9,5.3,P,EAVES+.1,ROOF),
  staRoof:along(1.86,5.26,EAVES,EAVES+.32,ROOF),
  staBoard:along(3.55,3.65,10.11,11.12,4),
  staClock:box(3.18,3.82,10.2,11.2,-.12,.12),
  // Things on the platform, with their foot at the middle of the frame.
  staBench:box(-.36,.36,0,.92,-1.08,1.08),
  staBin:box(-.26,.26,0,.92,-.26,.26),
  staPoster:box(-.05,.02,0,1.02,-.78,.78),
  staBooth:box(-.62,.62,0,2.62,-.95,.95),
  staGate:box(-.34,.34,0,1.12,-.16,.16),
  // Stairs. A flight is as wide as the stairs and has its lowest step at z=0.
  staFlight:box(-.86,.86,0,RISE+1.06,-GOING,0),
  staLanding:box(-3.66,3.66,-.36,.02,-.55,.55),
  staRailing:along(-.04,.04,0,1.08,RUN),
  staPortal:box(-1.02,1.02,0,3.9,-.16,.16),
  staLeg:box(-.12,.12,0,7.76,-.42,.42)
}
// One of them as a part. `long` replaces its length along z, `wide` that along x.
export function stand(name,x,y,z,color,{mat=M.METAL,q=ID,long,wide,param=0}={}){
  const {p,s}=BOX[name],o=vec(p[0],p[1],p[2]).applyQuaternion(q)
  return part(x+o.x,y+o.y,z+o.z,wide??s[0],s[1],long??s[2],color,mat,q,name,param)
}
