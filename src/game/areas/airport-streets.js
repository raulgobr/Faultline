import {MAT as M,ID,part,rot,vec} from '../common.js'
import {layers,ASPHALT} from './airport-ground.js'
import {fence,put} from './fort-yard.js'
import {barrier,bench,busShelter,planter,taxiSign,trolleys} from './airport-props.js'
import {CHALK,NAVY,SAFETY,SIDES,STEEL,STONE,TEAL,WHITE,YELLOW,quarter,trim} from './airport-parts.js'

// The side of the airport that faces the city: the kerb in front of the
// terminal, a garden, a car park, and a hotel with its neighbours.
const PAVED=.262,LINK=14
const east=-quarter
// Cars that stand at a kerb or in a bay, see traffic().
const stop=(kit,kind,x,z,turn)=>{
  const yards=kit.city.yards??=[]
  let own=yards.find(a=>a.area===kit.area.id)
  if(!own)yards.push(own={area:kit.area.id,customers:[]})
  own.customers.push({kind,p:vec(x,.23,z),turn})
}
const flatOf=kit=>(x0,x1,z0,z1,color=0xb7aea2)=>kit.box((x0+x1)/2,PAVED-.06,(z0+z1)/2,x1-x0,.12,z1-z0,color,M.PAVING)

// ---- the kerb where taxis and coaches stop ----
export function forecourt(kit){
  const {pave,paint}=layers(kit)
  const flat=flatOf(kit)
  // Paving below and around the building, out to the lane behind it.
  flat(-26,138,573.4,609,0xc3bcb0)
  pave(-20,132,568.1,573.3,ASPHALT,.258)
  // The bay for taxis is cut out of the pavement, with a broad kerb behind it.
  kit.box(56,.3,573.5,152,.12,.34,STONE,M.CONCRETE)
  for(let x=-14;x<126;x+=7)paint(x,x+.14,569.2,572.6,CHALK,.268)
  paint(-14,126,569.1,569.24,CHALK,.268)
  for(const [x,kind] of [[15,'hatch'],[28,'cab'],[42,'cab'],[84,'cab'],[105,'suv']])stop(kit,kind,x,570.9,east)
  busShelter(kit,-14,575.8,Math.PI)
  busShelter(kit,126,575.8,Math.PI)
  taxiSign(kit,24.4,574.6)
  taxiSign(kit,88,574.6)
  for(const x of [2,16,34,78,96,112])bench(kit,x,577.3,Math.PI)
  for(const x of [9,25,45,67,87,105])planter(kit,x,576.2)
  trolleys(kit,48,577.6,quarter)
  trolleys(kit,64,577.6,quarter)
  // Posts keep cars off the doors.
  for(let x=20;x<=92;x+=2.4)kit.prop('post',x,574.4,vec(.18,.95,.18),[part(0,.47,0,.16,.94,.16,STEEL,M.METAL,undefined,'drum'),part(0,.88,0,.17,.07,.17,CHALK,M.PLAIN,undefined,'drum')],undefined,null,PAVED).mass=.04
}

// ---- a car park with four rows between two streets ----
// Who stands in which bay, from the ring road to the terminal.
const PARKED=[[[3,'car'],[4,'suv'],[11,'hatch'],[19,'car']],[[8,'van'],[21,'car']],[[6,'suv'],[15,'car'],[16,'hatch']],
  [[2,'car'],[4,'suv'],[5,'hatch'],[9,'car'],[13,'car'],[14,'van'],[22,'cab'],[24,'suv']]]
export function carPark(kit,x0,x1){
  const {pave,paint}=layers(kit),z0=516.2,z1=547.8,bay=2.75,n=Math.floor((x1-x0-9)/bay),left=(x0+x1-n*bay)/2
  pave(x0,x1,z0,z1,ASPHALT,.256)
  const rows=[[z0+.3,z0+5.3,1],[526.9,531.6,-1],[532.4,537.1,1],[z1-5.3,z1-.3,-1]]
  for(const [a,b,open] of rows){
    for(let i=0;i<=n;i++)paint(left+i*bay-.06,left+i*bay+.06,a,b,CHALK,.266)
    const back=open>0?a:b
    paint(left,left+n*bay,back-.06,back+.06,CHALK,.266)
  }
  // Trees on a strip between the two rows in the middle, and at the ends.
  kit.box((x0+x1)/2,.34,532,n*bay,.24,.7,STONE,M.CONCRETE)
  for(let i=1;i<n;i+=6)kit.tree(left+i*bay,532,.7+.3*kit.rng())
  // Ways in and out over the pavement, on the side of the terminal road.
  for(const x of [x0+7,x1-7])kit.box(x,.246,550.2,6.4,.03,4.8,0x8d8a84,M.CONCRETE)
  barrier(kit,x0+4,548.6,0)
  barrier(kit,x1-10,548.6,0)
  for(const x of [x0+2.2,x1-2.2])kit.prop('sign',x,549.4,vec(.4,3.4,.4),[
    part(0,1.7,0,.12,3.4,.12,STEEL,M.METAL,undefined,'rod'),part(0,3,0,3,.7,.14,NAVY,M.METAL),kit.sign('PARKING',0,3,.085,2.4,.44,CHALK)],undefined,null,.24)
  // Most people park close to the doors, the rest along the ring road.
  for(const [row,bays] of PARKED.entries())for(const [i,kind] of bays){
    const [a,b,open]=rows[row]
    stop(kit,kind,left+(i+.5)*bay,(a+b)/2,open>0?0:Math.PI)
  }
}

// ---- the garden across from it, around the aeroplane on its pole ----
export function garden(kit){
  const flat=flatOf(kit),x0=-43.9,x1=43.9,z=532
  flat(x0,x1,z-1.6,z+1.6)
  for(const s of SIDES)flat(s*22-1.4,s*22+1.4,516.2,547.8)
  kit.box(0,PAVED-.058,z,17,.12,17,0xc3bcb0,M.PAVING,ID,'barrel')
  for(const s of SIDES)for(const t of SIDES){
    for(const [u,v] of [[13,10.5],[29,6],[29,12],[37,9]])kit.tree(s*u,z+t*v,.75+.5*kit.rng())
    bench(kit,s*5.6,z+t*6.6,t>0?s*2.5:s*.6)
    kit.box(s*13,.33,z+t*3.2,9,.18,1.7,s*t>0?0xb8462f:0xe0a93a,M.GRASS)
  }
  for(let i=0;i<5;i++)flag(kit,-10+i*5,518.6,[TEAL,CHALK,SAFETY,CHALK,NAVY][i])
}
function flag(kit,x,z,color){
  const o=kit.prop('sign',x,z,vec(.16,8.4,.16),[part(0,.2,0,.5,.4,.5,STONE,M.CONCRETE,ID,'drum'),part(0,4.2,0,.1,8.4,.1,WHITE,M.PLAIN,ID,'rod'),
    ...[0,1,2].map(i=>part(.42+i*.72,7.55-i*.04,.05*Math.sin(i*2.2),.74,1.36,.03,color,M.PLAIN,rot(0,(i-1)*.22))),part(0,8.46,0,.16,.16,.16,YELLOW,M.METAL,ID,'ball')])
  o.mass=.05
}
// The first thing on the left when one comes off the bridge.
export function welcome(kit){
  const long=15,wall=kit.prop('sculpture',78,476,vec(long,2.6,.9),[part(0,1.25,0,long,2.5,.7,STONE,M.CONCRETE),part(0,2.56,0,long+.3,.16,1,NAVY,M.METAL),
    part(0,.55,0,long+.02,.24,.74,TEAL,M.PLAIN),trim(kit.sign('BREAKWATER FIELD',0,1.55,.36,13,1.3,NAVY))],rot(0,Math.PI+.42))
  wall.mass=26
  for(const [x,z] of [[70,481],[88,477],[92,484]])kit.tree(x,z,.7+.4*kit.rng())
}

// ---- the fence between the city and the aircraft ----
export function fences(kit){
  const z=570.2,panel=fence(LINK),open=[-129,160]
  for(const [from,to] of [[-270,-41],[153,270]])for(let x=from+LINK/2;x+LINK/2<=to+.5;x+=LINK)
    if(!open.some(g=>Math.abs(g-x)<LINK/2+3))put(kit,{...panel,parts:panel.parts.slice(),detail:panel.detail?.slice()},x,z,Math.PI)
  for(const x of open){
    barrier(kit,x-4.4,z,0)
    kit.prop('sign',x+5.4,z+1.6,vec(2.2,2.6,2.2),[part(0,1.2,0,2.1,2.4,2.1,WHITE,M.PLAIN),part(0,1.55,0,2.14,.9,2.14,0x0d1418,M.CAB),part(0,2.5,0,2.6,.16,2.6,SAFETY,M.METAL)]).mass=1.1
  }
}

// ---- the quarter west of the car parks ----
export function lodgings(kit){
  const flat=flatOf(kit)
  flat(-134,-70,515,549)
  kit.tower(-96,531,{nx:6,nz:4,levels:7,style:1,site:{kind:'hotel',name:'HOTEL',color:TEAL,tint:0xc4b9a4}})
  flat(-206,-146,515,549)
  kit.tower(-176,532,{nx:5,nz:4,levels:3,style:3,site:{kind:'office',name:'CREW HOUSE',color:NAVY,tint:0xa8a398}})
  flat(-262,-222,515,549)
  kit.tower(-240,532,{nx:4,nz:3,levels:2,style:2,site:{kind:'office',name:'CAR RENTAL',color:SAFETY,tint:0xcdbfa8}})
  for(const [x,z] of [[-140,522],[-140,541],[-212,522],[-212,541],[-216,532],[-66.5,522],[-66.5,541]])kit.tree(x,z,.8+.4*kit.rng())
  for(const x of [-120,-112])bench(kit,x,546.6,Math.PI)
}
