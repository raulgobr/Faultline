// Everything that stands about in the harbour because somebody works there:
// lorries in the queue, machines, goods, fish boxes, bollards, lamps.
import {MAT as M,ID,part,vec} from '../common.js'
import {barrels,barrier,bollard,fishBoxes,forklift,lorry,pallets,reel,shunter,stacker,stall,straddler} from './docks-gear.js'
import {EDGE,TOP,customs,gate,sheds,sidings,slip} from './docks-plan.js'
import {container,stack} from './docks-stacks.js'

const STEEL=0x8b8f8d
function machines(kit){
  straddler(kit,-524,-128,0,true)
  straddler(kit,-524,-52,0,false)
  straddler(kit,-530,16,1,true)
  stacker(kit,-690,-150,3,true)
  stacker(kit,-627,17,1,false)
  shunter(kit,sidings[0],-150-9.6)
  shunter(kit,sidings[2],-120+6*14.7+1)
}
// Queue before the gate, lorries under the cranes and in the truck court.
function traffic(kit){
  const {x,z}=gate
  for(const [i,row] of [[0,1],[0,2],[1,1],[3,1]])lorry(kit,x-10.5+i*7,z+6-row*21.5+6,0,{loaded:row!==2})
  lorry(kit,-479,-52,0)
  lorry(kit,-484,22,0,{loaded:false})
  lorry(kit,-645,112,1)
  lorry(kit,-603,108,3,{loaded:false})
  lorry(kit,-537,122,0)
  lorry(kit,-551,122,0,{loaded:false})
  lorry(kit,-765,121,0)
  lorry(kit,-752,121,0)
  lorry(kit,-739,121,0,{loaded:false})
}
// Boxes of the day that wait on the quay, and refrigerated ones at the market.
function quayBoxes(kit){
  for(const [x,z,n] of [[-476,-96,2],[-476,-24,1],[-488,-68,2],[-488,-8,1],[-473,112,1]])
    stack(kit,x,z,Array.from({length:n},()=>container(kit)),1)
  for(const [x,z,n] of [[-556,152,2],[-543,152,1],[-700,120,3],[-700,123,2],[-700,134,3],[-714,120,1],[-714,134,2]])
    stack(kit,x,z,Array.from({length:n},()=>container(kit)),0)
}
function goods(kit){
  const {rng}=kit,{north,south}=sheds
  // Between the doors of the halls, always clear of the walls.
  for(const x of north.x)for(const d of [-11.5,-6.2,4.6,9.8,14.2]){
    pallets(kit,x+d+rng(),98.2+rng()*1.1,1+Math.floor(rng()*4),Math.floor(rng()*4),rng()*.3)
    if(rng()<.45)pallets(kit,x+d+1.6,68.3-rng(),1+Math.floor(rng()*3),Math.floor(rng()*4),rng()*.4)
  }
  for(const x of south.x)for(const d of [-13,-7.6,5.4,10.6]){
    if(rng()<.7)barrels(kit,x+d,125.6-rng()*1.4,rng())
    else pallets(kit,x+d,125.4,2,1,rng()*.4)
  }
  for(const [x,z] of [[-608,103],[-582,121],[-634,120],[-476,98],[-706,103]])forklift(kit,x,z,rng()*6,rng()<.7)
  for(let i=0;i<5;i++)reel(kit,-557+i*2.4,102+(i%2)*2.6,rng()*3)
  for(let i=0;i<4;i++)barrier(kit,-620.5+i*2.7,46.6,1)
  for(let i=0;i<9;i++)barrier(kit,-578+i*2.7,46.6,1)
}
function market(kit){
  const {x,z}=sheds.market,front=x+7.8+3.4
  const colors=[0x39738a,0xa2432c,0x4f7a52,0xb98a2f]
  for(let i=0;i<4;i++)stall(kit,front,z-11+i*6.4,1,colors[i])
  for(let i=0;i<8;i++)fishBoxes(kit,front+2.6+(i%2)*.9,z-13+i*3.3,i*.4,2+i%3)
}
function shipyard(kit){
  const {x,z}=slip
  for(let i=0;i<4;i++)pallets(kit,x-10.5,z-20+i*9,2,2,i)
  for(const d of [-12,12])reel(kit,x-11.5,z+d+3,1.2)
}
function edges(kit){
  for(const z of [-112,-90,-66,-44,-22,0,24,84,104,126,148])bollard(kit,EDGE-1.5,z)
}
// The lamps of the streets. Their arms reach over the road.
function lamps(kit){
  for(let x=-764;x<-515;x+=36)kit.lamp(x,65,1)
  for(let x=-746;x<-515;x+=36)kit.lamp(x,47,3)
  for(let z=-140;z<40;z+=45){kit.lamp(-513,z,0);kit.lamp(-678,z,0)}
  for(const z of [76,116,152]){kit.lamp(-513,z,0);kit.lamp(-678,z,0)}
}
// A little green in front of the customs house, and flags on both sides of its door.
function forecourt(kit){
  const {x,z}=customs
  for(const d of [-12,-4,8])kit.tree(x+d,z+16,.8)
  for(const d of [-1,1])kit.prop('flagpole',x+18.2-1.4,z+d*8.4,vec(.2,9,.2),[part(0,4.5,0,.14,9,.14,0xd5d2c8,M.METAL,ID,'rod'),
    part(0,7.9,.95,.04,1.4,1.9,d>0?0x2c5f77:0xa2432c,M.PLAIN)])
}

export function fillDocks(kit){
  machines(kit)
  traffic(kit)
  quayBoxes(kit)
  goods(kit)
  market(kit)
  shipyard(kit)
  edges(kit)
  lamps(kit)
  forecourt(kit)
  kit.vehicle('patrol',customs.x-22,customs.z-14.6,Math.PI/2)
  kit.vehicle('truck',-690,140,0)
}
export {TOP,STEEL}
