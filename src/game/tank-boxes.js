import {ACROSS,ROAD_WHEEL,end,stretches} from './tank-belt.js'

// The boxes of the parts of the battle tank, in metres in its own frame: y is the
// height above the road, the bow points to -z. The game places the parts by them,
// and tools/models/tank.mjs models inside them. A close-up may reach out of its box.
const box=(x,y,z,w,h,d)=>({p:[x,y,z],s:[w,h,d]})
const BELT=.68
export const boxes={
  tankTub:box(0,.805,-.02,2.12,.71,7.32),
  tankHull:box(0,1.335,-.04,3.39,.5,7.44),
  // Both belts in one plain piece, for a tank far away.
  tankBelts:box(0,end.y,0,2*ACROSS+BELT,1,2*end.z+1),
  tankSkirts:box(0,1.06,0,3.64,.88,6.72),
  tankSkirtsOdd:box(0,1.06,0,3.64,.88,6.72),
  tankTurret:box(0,1.995,-.4,3.02,.8,3.42),
  tankTurretOdd:box(0,2,0,3.02,.7,2),
  tankRoof:box(0,2.63,-.1,2.1,.5,2.2),
  tankStowage:box(0,1.99,1.64,2.36,.5,.72),
  tankMantlet:box(0,2.0315,-1.96,.96,.6,1.1),
  tankBarrel:box(0,2.0315,-4.17,.36,.36,4.24),
  // Whatever turns or travels has its own middle in the origin.
  tankWheel:box(0,0,0,.56,2*ROAD_WHEEL,2*ROAD_WHEEL),
  tankIdler:box(0,0,0,.66,.76,.76),
  tankSprocket:box(0,0,0,.66,.76,.76)
}
for(const s of stretches){
  const wide=2*(s.radius??0)+.12
  boxes['tankBelt'+s.shape]=s.radius?box(0,0,0,BELT,wide,wide):box(0,0,0,BELT,.17,s.length)
}
