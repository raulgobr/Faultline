// The container yard: four blocks of forty-foot boxes under three portal cranes,
// a depot of empty ones beside the railway, and the wagons that wait there.
import {container,stack} from './docks-stacks.js'
import {sidings,yard} from './docks-plan.js'
import {wagon} from './docks-gear.js'

// How high a slot is stacked: more towards the middle of a block, some gaps, and
// room for the crane and for whoever walks along the lanes.
function height(rng,i,rows){
  if(rng()<.42)return 0
  const middle=1-Math.abs(i-(rows-1)*.5)/(rows*.5)
  return 1+Math.floor(rng()*(2.3+middle*2.2))
}
function blocks(kit){
  const {rng}=kit,{blocks,rows,row,slots}=yard
  for(const x of blocks)for(const z of slots){
    // Slots at the lanes stay lower, so that a tower crane driver sees them.
    for(let i=0;i<rows;i++){
      const n=height(rng,i,rows)
      if(!n)continue
      stack(kit,x+(i-(rows-1)*.5)*row,z,Array.from({length:Math.min(5,n)},()=>container(kit)),1)
    }
  }
}
// Empties of one line at a time stand six high in a solid wall.
function depot(kit){
  const lines=[0,1,3]
  lines.forEach((line,n)=>{
    for(let i=0;i<3;i++)for(let j=0;j<2;j++)
      stack(kit,-734+n*17.5+i*2.62,-139+j*12.5,
        Array.from({length:i===2?4:6},()=>container(kit,{line,mass:4})),1)
  })
}
// Boxes that the customs have put aside, in single rows with room around them.
function apart(kit){
  for(let i=0;i<8;i++)stack(kit,-729+i*6,10+(i%3)*.5,Array.from({length:1+(i*5+1)%3},()=>container(kit)),1)
}
// Two trains: flat wagons, most of them with a box on top.
function trains(kit){
  const {rng}=kit
  for(const [x,from,n] of [[sidings[0],-146,7],[sidings[2],-120,6],[sidings[3],-34,4]])for(let i=0;i<n;i++){
    const z=from+i*14.7,car=wagon(kit,x,z)
    if(rng()<.82)car.above=stack(kit,x,z,[container(kit)],1,car.floor)
  }
}

export function layYard(kit){
  blocks(kit)
  depot(kit)
  apart(kit)
  trains(kit)
}
