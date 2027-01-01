import {vec,quat,part,rot,ID,MAT as M} from './common.js'
import {TAG} from './tracks.js'
import {specs} from './automotive-specs.js'
import {FINISH as F} from './finishes.js'

// What is seen through the windows of the road vehicles: a handful of baked
// models (tools/models/cabin.mjs) instead of thirty boxes. The box of each has
// its middle at the head of the driver, so the shader knows how far it is to
// each window, see render/cabin-glsl.js.

// The finishes of the bodies. They borrow numbers that make no sense on a
// person; the shader tells the two apart by the material of the part. The coat
// has the finish 0: it wears the colour of the part.
export const BODY={PAINTED:F.TILE,SKIN:F.SKIN,HAIR:F.LEAF,LEGS:F.CANVAS,EYES:F.WINDOW}
// Materials that tell the shader what a part of a cabin is.
export const ROOM=M.PLAIN,WHEEL=M.METAL,RIDER=M.PERSON
// How far in front of the seat somebody carries the head, and where the
// steering wheel is from there: [down, forward, tilt, radius].
export const PITCH=-.132
export const HELM={car:[-.3,-.46,.4,.185],van:[-.36,-.43,.72,.2]}
// Drivers of heavy vehicles: height of the head over the road, how far they sit
// from the middle, and how far back.
export const HEAVY={truck:{head:2.3,x:.58,z:-3.47},crew:{head:2.26,x:.6,z:-3.87}}
export const seated=name=>({...HEAVY[name],z:HEAVY[name].z-PITCH})
// The boxes of the models, in metres around the head. Dents squeeze a box, so
// it has to reach as far to the front as the dashboard does.
export const EXTENT={car:[2,2.4,3.6],van:[2.2,3.4,6.8],heavy:[2.6,2.8,4.2],helm:[.5,.5,.5],body:[1,1,1]}
// Who drives what. Women and men, young and old. Their coat and skin are those
// of the driver, who keeps them when getting out.
const PEOPLE=['Consultant','Teacher','Student','Manager','Engineer','Runner'],HAULIERS=['Courier','Designer']
// Cloth and leather of the seats.
const TRIM=[0x55585d,0x8a7a64,0x2b2d31,0x6d6f73,0x9c9384,0x3b3230,0x70614f,0x4b5057]
// Sets of things people leave behind. The richest one would take the SUV, with
// its third row of headrests, over the budget of triangles.
const THINGS=3,TURNS=6,AXLE=vec(0,0,1),turned=quat(),tilts=new Map()
const tilted=angle=>tilts.get(angle)??tilts.set(angle,rot(angle)).get(angle)
const PLAIN=[1,1,1]

// `y` and `z` are the place of the head, `scale` stretches the whole cabin.
function furniture({room,model,kit,person,coat,skin,number,x:side,y,z,scale=PLAIN}){
  const [kx,ky,kz]=scale,van=room!=='car',[down,ahead,tilt]=HELM[van?'van':'car']
  const add=(x,h,d,extent,color,mat,shape,param=1,q=ID)=>{
    const [w,t,l]=EXTENT[extent]
    return part(x*kx,y+h*ky,z+d*kz,w*kx,t*ky,l*kz,color,mat,q,shape,param)
  }
  const wheel=add(-side,down,ahead,'helm',0xffffff,WHEEL,van?'steeringWheelVan':'steeringWheel',1,tilted(tilt).clone())
  wheel.helm=tilted(tilt)
  const cloth=TRIM[number*5%TRIM.length],inside=[add(0,0,0,room,cloth,ROOM,model+'Cabin'),wheel]
  if(kit)inside.push(add(0,0,0,room,TRIM[(number*3+1)%TRIM.length],ROOM,kit))
  if(person){
    // The number behind the colour of the coat is that of the skin, below
    // zero in a tall cab, where the light comes in from higher windows.
    const rider=add(-side,0,0,'body',coat,RIDER,'driver'+person,van?-1-skin:1+skin)
    rider.rider=true
    inside.push(rider)
  }
  for(const a of inside)a.cabin=number
  return inside
}
export function cabin(serial,style,driver){
  const {base,inside:model,cargo,heavy,seat:{head,x,z}}=style
  if(!model)return []
  const list=cargo||heavy?HAULIERS:PEOPLE
  return furniture({room:heavy?'heavy':cargo?'van':'car',model,x,y:head-base,z:z+PITCH,number:15000+serial,
    kit:heavy?null:style.kit??model+'Things'+serial%(model==='suv'?THINGS-1:THINGS),
    person:driver&&list[serial%list.length],coat:driver?.coat,skin:driver?.skin})
}

// The city services. Patrol car and ambulance wear stretched pressings of the
// saloon and the van, see automotive-patrol.js and ambulance.js.
const SERVICE={
  patrol:{room:'car',model:'saloon',kit:'patrolKit',person:'Officer',coat:0x1f2c47,seat:specs.saloon.seat,scale:[1.09,1.11,1.0632],shift:-.0316},
  ambulance:{room:'van',model:'van',kit:'vanThings0',person:'Medic',coat:0x2c5a4c,seat:specs.van.seat,scale:[1.02,1.05,1.06],shift:-.491},
  works:{room:'van',model:'van',kit:'vanThings0',person:'Courier',coat:0xe0772c,seat:specs.van.seat,scale:PLAIN,shift:0},
  engine:{room:'heavy',model:'crew',person:'Firefighter',coat:0x3a3a36,seat:seated('crew'),scale:PLAIN,shift:0},
  // The farmers of Goldfield, see farm-machines.js.
  tractor:{room:'heavy',model:'farmTractor',person:'Courier',coat:0x4f6a8c,seat:{head:2.33,x:0,z:.768-PITCH},scale:PLAIN,shift:0},
  combine:{room:'heavy',model:'farmCombine',person:'Designer',coat:0x9a4436,seat:{head:3.24,x:0,z:-1.5-PITCH},scale:PLAIN,shift:0}
}
const SKINS=[0x9a7462,0xcfa892,0x7d5a49,0xb08a74]
let units=0
// The cabin of a unit whose middle is `half` over the road, or nothing.
export function serviceCabin(kind,half){
  const service=SERVICE[kind]
  if(!service)return null
  const {seat,scale,shift}=service,n=units++
  return furniture({...service,x:seat.x,y:seat.head*scale[1]-half,z:(seat.z+PITCH)*scale[2]+shift,skin:SKINS[n%4],number:16000+n%380})
}

// Puts the cabin of a car into the picture behind the panes. The steering
// wheel follows the front wheels. The seat is empty in a burnt one and while the
// crew of a unit is on the street, and the tag that moving bodies use for their
// number tells the shader about the soot.
// A unit keeps the list of its crew after they have climbed back in. Whoever is
// on the street stands in the grid of the crowd. A parked one is for the player, unless
// somebody works with it.
const away=car=>car.offDuty&&!car.atWork||!!car.crew?.some(a=>a.dead||a.cells?.length>0)
export function furnish(rooms,parts,car,p,q){
  const angle=car.steering?.[0]?.angle??car.wheels?.[0]?.steer??0
  for(const a of parts)if(a.helm&&a.turned!==angle){
    a.turned=angle
    a.q.copy(a.helm).multiply(turned.setFromAxisAngle(AXLE,angle*TURNS))
  }
  const burnt=car.wrecked||car.hp<=0,left=burnt||away(car)
  const seen=left&&parts.at(-1)?.rider?parts.length-1:parts.length
  rooms.parts(parts,p,q,burnt?TAG:0,0,seen)
}
