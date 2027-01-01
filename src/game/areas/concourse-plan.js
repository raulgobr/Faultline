import {TAU} from '../common.js'
import {PIERS,STANDS} from '../airfield-plan.js'
import {FLOOR} from './airport-parts.js'

// The plan of Breakwater International, for its builder, for the modeller of its
// pieces (tools/models/concourse*.mjs) and for whoever works at its gates. Metres.
//
// The hall is 19 bays long and stands on the frame of a bay: x from its middle, z from
// LINE, y from the floor. Two trees of steel carry the roof of a bay and nothing else,
// so it comes down bay by bay. The piers begin behind the bays 3 and 15.
export const BAY=65/3,COUNT=19,MIDDLE=610,LINE=660
export const centre=i=>MIDDLE+(i-(COUNT-1)/2)*BAY
export const FRONT=-22,BACK=28          // the two walls of glass
export const TREES=[-17,17]             // the two rows of trees
// Departures are up here, on both wings of the hall. Between them it is open from the
// floor to the roof, with a gallery along the back wall that joins the two piers.
// Boxes of neighbours that touch would wedge in a piece that falls between them.
export const PLAY=.06
export const DECK=5.4,SLAB=.5,GALLERY=8,BALCONY=-14
export const isWing=i=>i<6||i>12

// ---- the roof ----
// One wave to a bay. The whole line rises towards the middle of the hall, and the
// front lifts its brow over the drive.
export const WAVE=3.2,THICK=1.1,FORK=7.6
export const troughAt=i=>17.2+5.6*Math.sin(Math.PI*Math.min(COUNT,Math.max(0,i))/COUNT)**1.2
export const wave=u=>WAVE*.5*(1+Math.cos(TAU*u/BAY))
export const brow=z=>z<1?.0021*(1-z)**2:0
// Three lengths of roof: over the drive, over the front of the hall, over its back.
export const ROOFS=[[-38,-17],[-17,1],[3,32]]
export const thickAt=z=>{
  const edge=Math.min(1,(z+38)/6,(32-z)/6)
  return .28+(THICK-.28)*Math.sin(Math.max(0,edge)*Math.PI/2)
}
// The height of the lowest line of a bay over its floor, and how far it leans.
export const roofOf=i=>{
  const a=troughAt(i),b=troughAt(i+1)
  return {y:(a+b)/2,tilt:Math.atan2(b-a,BAY)}
}

// ---- the piers ----
// Fifteen lengths each, on a frame with x from the middle of the pier and z from the
// middle of the length.
export const PIER={half:12,count:15,long:190/15,eaves:9.2,crown:12.9,core:10.2}
export const pierRoof=x=>PIER.eaves+(PIER.crown-PIER.eaves)*(1-(x/12.9)**2)
const lengthAt=(pier,k)=>pier.z0+(k+.5)*PIER.long
// Where the bridges to the aircraft begin: one opening in the glass of the upper floor
// for each stand, on the side of the doors of the plane and at least AHEAD metres from
// its axis, in the middle of a length. `x`,`z` is the middle of the opening on the
// outside of the wall, `y` the floor there, `out` the way to the plane along x.
const AHEAD=9
export const GATES=STANDS.filter(s=>PIERS.some(p=>p.id===s.pier)).map(s=>{
  const pier=PIERS.find(p=>p.id===s.pier),side=Math.sign(s.x-pier.x)
  let length=-1
  for(let k=0;k<PIER.count;k++){
    const off=side*(lengthAt(pier,k)-s.z)
    if(off>=AHEAD&&(length<0||off<side*(lengthAt(pier,length)-s.z)))length=k
  }
  return {id:s.id,pier:s.pier,length,x:pier.x+side*PIER.half,y:FLOOR+DECK,z:lengthAt(pier,length),out:side,wide:4,high:3,stand:s}
})
export {lengthAt}

// A shop is a house without a front in the hall, or on a pier.
export const SHOP={wide:9.6,deep:6.4,high:3.1}
// Shops on the upper floor by bay: where along the bay, what it sells, its name, its paint.
export const SHOPS={1:[[-5.4,'clothes','TAILOR',0x9b4a36],[5.4,'books','BOOKS',0x2f5a4c]],5:[[-5.4,'grocery','SHOP',0x2c5b78],[5.4,'bakery','BAKERY',0xc27a2c]],
  6:[[0,'cafe','CAFE',0x7a4a2c]],8:[[0,'bar','PORT',0x40302a]],10:[[0,'bakery','BAKERY',0xc27a2c]],12:[[0,'books','PAPERS',0x355c7d]],
  13:[[-5.4,'cafe','CAFE',0x7a4a2c],[5.4,'chemist','PHARMACY',0x3f8f6b]],17:[[-5.4,'grocery','DUTY FREE',0xa8863c],[5.4,'records','TOYS',0xc2503a]]}
// Bays with stairs up to the gallery, and with a board that shows the flights.
export const CLIMBS=[7,11],BOARDS={8:[0,9.4,-2],10:[0,9.4,-2],2:[10.83,4.6+5.4,-13.4],15:[10.83,4.6+5.4,-13.4]}
// Middles of the baggage belts on the lower floor, by their number.
export const BELTS=[447.5,469.2,490.8,729.2,750.8,772.5].map((x,n)=>({n:n+1,x,z:LINE+15}))
