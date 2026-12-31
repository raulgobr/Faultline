import {MAT as M,part,vec} from '../common.js'
import {layers,ASPHALT} from './airport-ground.js'
import {barrier,bench,busShelter,planter,taxiSign,trolleys} from './airport-props.js'
import {CHALK,NAVY,SAFETY,STEEL,STONE,TEAL,quarter} from './airport-parts.js'

// The side of the airport that faces the city: the kerb in front of the
// terminal, two car parks, and a hotel with its neighbours.
const PAVED=.262
const east=-quarter
const SHADES=['car','suv','car','cab','car','suv']

// ---- the kerb where taxis and coaches stop ----
export function forecourt(kit){
  const {pave,paint}=layers(kit)
  const flat=(x0,x1,z0,z1,color=0xc3bcb0)=>kit.box((x0+x1)/2,PAVED-.06,(z0+z1)/2,x1-x0,.12,z1-z0,color,M.PAVING)
  // Paving below and around the building, out to the lane behind it.
  flat(-26,138,573.4,609)
  pave(-20,132,568.1,573.3,ASPHALT,.258)
  // The bay for taxis is cut out of the pavement, with a broad kerb behind it.
  kit.box(56,.3,573.5,152,.12,.34,STONE,M.CONCRETE)
  for(let x=-14;x<126;x+=7)paint(x,x+.14,569.2,572.6,CHALK,.268)
  paint(-14,126,569.1,569.24,CHALK,.268)
  for(const x of [28,42,70,84])kit.vehicle('cab',x,570.9,east)
  kit.vehicle('suv',105,570.9,east)
  kit.vehicle('car',8,570.9,east)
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
  // One car in seven or eight places, never twice the same in a row.
  let k=0
  for(const [row,[a,b,open]] of rows.entries())for(let i=2+row;i<n-1;i+=9+row%2*2){
    kit.vehicle(SHADES[(k+++row)%SHADES.length],left+(i+.5)*bay,(a+b)/2,open>0?0:Math.PI)
    if(k>=6)return
  }
}

// ---- the quarter west of the car parks ----
export function lodgings(kit){
  const flat=(x0,x1,z0,z1,color=0xb7aea2)=>kit.box((x0+x1)/2,PAVED-.06,(z0+z1)/2,x1-x0,.12,z1-z0,color,M.PAVING)
  flat(-134,-70,515,549)
  kit.tower(-96,531,{nx:6,nz:4,levels:7,style:1,site:{kind:'hotel',name:'HOTEL',color:TEAL,tint:0xc4b9a4}})
  flat(-206,-146,515,549)
  kit.tower(-176,532,{nx:5,nz:4,levels:3,style:3,site:{kind:'office',name:'CREW HOUSE',color:NAVY,tint:0xa8a398}})
  flat(-262,-222,515,549)
  kit.tower(-240,532,{nx:4,nz:3,levels:2,style:2,site:{kind:'office',name:'CAR RENTAL',color:SAFETY,tint:0xcdbfa8}})
  for(const [x,z] of [[-140,522],[-140,541],[-212,522],[-212,541],[-216,532],[-66.5,522],[-66.5,541]])kit.tree(x,z,.8+.4*kit.rng())
  for(const x of [-120,-112])bench(kit,x,546.6,Math.PI)
}
