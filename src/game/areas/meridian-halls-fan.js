import {vec} from '../common.js'

// The opera of Meridian is a fan of twelve folded petals. They open from a hinge under
// the copper tower, sink over the hall and rise again to a crest above the water. This
// file only holds the lines of that shape, for the builder (meridian-halls-opera.js) and
// for the models (tools/models/meridian-halls-opera.mjs). Everything is in the frame of
// one petal: the hinge is the origin, +z runs out along its ridge, y=0 is the floor.
export const FAN={
  count:12,step:11*Math.PI/180,
  cuts:[8,28,41,54],     // metres from the hinge at which a petal is cut into its lengths
  drum:28,glass:40.5,strut:44.2,
  notch:8.5,             // how much shorter a petal is at its valleys than at its ridge
  thick:.42
}
const HALF=Math.tan(FAN.step/2)
// A petal is a little wider than its share of the circle and laps over the next one.
const LAP=1.15
const RIDGE=[[8,18.4],[16,14.9],[28,13.6],[36,15.3],[44,19.8],[54,28.4]]

// A smooth line through [at, value] pairs.
function along(keys,x){
  let i=0
  while(i<keys.length-2&&x>keys[i+1][0])i++
  const slope=j=>{
    const a=keys[Math.max(0,j-1)],b=keys[Math.min(keys.length-1,j+1)]
    return (b[1]-a[1])/(b[0]-a[0])
  }
  const [x0,y0]=keys[i],[x1,y1]=keys[i+1],h=x1-x0,t=(x-x0)/h,u=1-t
  return y0*(1+2*t)*u*u+slope(i)*h*t*u*u+y1*t*t*(3-2*t)-slope(i+1)*h*t*t*u
}
export const ridgeAt=r=>along(RIDGE,r)
export const foldAt=r=>.8+5.6*Math.max(0,(r-8)/46)**1.15
export const halfAt=r=>r*HALF*LAP
// A point of the upper skin: metres from the hinge, and -1..1 from valley to valley.
export const petalAt=(r,u)=>vec(u*halfAt(r),ridgeAt(r)-foldAt(r)*Math.abs(u)**1.3,r)
// Where the crest ends.
export const tipAt=u=>FAN.cuts[3]-FAN.notch*Math.abs(u)
// The height of the ceiling below it, x metres beside the ridge.
export const ceilingAt=(r,x)=>petalAt(r,x/halfAt(r)).y-FAN.thick
// Petals at the sides are lower. The whole petal shrinks in height, from the ground.
export const angleOf=k=>(k-(FAN.count-1)/2)*FAN.step
export const tallness=a=>1-.36*(a/(FAN.step*FAN.count/2))**2
