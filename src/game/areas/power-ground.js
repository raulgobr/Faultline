import {rot,TAU,MAT as M} from '../common.js'
import {YARD} from './power-lines.js'
import {basin} from './power-cooling.js'

// Surfaces of Dynamo Flats: service roads, gravel, crane rails and what the
// coal has left. The yard of a lot lies at .24 m, see ground.js.
const Y=.255,ASPHALT=0x5d5f62,GRAVEL=0x8f8a7e,DUST=0x2b2b2d,STEEL=0x6f6a63,BED=0x8b867a,LINE=0xd6a43c,WHITE=0xd8d5cd
export const HEAP_X=546,STACKER_X=520,CRANE_X=474
export const COOLING=[-460,-393,-326].map(z=>[728,z])

export function layYards(kit){
  const flat=(x0,x1,z0,z1,color,mat=M.ROAD,y=Y,high=.03)=>kit.box((x0+x1)/2,y,(z0+z1)/2,x1-x0,high,z1-z0,color,mat)
  // Power block: the road between halls and boilers, one behind the filters,
  // and three that join them.
  flat(546.4,555.2,-490,-350,ASPHALT)
  flat(646,653,-490,-376,ASPHALT)
  for(const [a,b] of [[-436.6,-429.4],[-489,-482.6],[-383,-376]])flat(555.2,646,a,b,ASPHALT)
  flat(517,546.4,-382.6,-368.4,ASPHALT)
  for(let i=0;i<=8;i++)flat(518.6+i*3.2,518.72+i*3.2,-382,-377,WHITE,M.MARK,Y+.02,.012)
  // Coal and gas: black ground around the heap, gravel for the turbines.
  flat(525,567.4,-325,-216,DUST)
  flat(575,658,-326,-262,GRAVEL)
  flat(583,650,-256,-240,ASPHALT)
  flat(596,603,-240,-181,ASPHALT)
  for(let i=0;i<=5;i++)flat(610+i*4.2,610.12+i*4.2,-255.4,-249,WHITE,M.MARK,Y+.02,.012)
  // The switchyard.
  flat(684.6,771.4,-292.5,-180.6,GRAVEL)
  flat(690,766,-229.5,-222.5,ASPHALT,M.ROAD,Y+.012)
  rails(flat,[STACKER_X-3,STACKER_X+3],-322,-216)
  rails(flat,[CRANE_X-6.5,CRANE_X+6.5],-318,-206)
  for(const s of [-1,1])flat(CRANE_X+s*9.1-.1,CRANE_X+s*9.1+.1,-318,-206,LINE,M.MARK,Y+.02,.012)
  // Coal that never reached the belt.
  for(let i=0;i<9;i++){
    const r=2.4+kit.rng()*3.4,x=CRANE_X+3+(kit.rng()-.5)*9,z=-310+i*12+kit.rng()*6
    kit.box(x,Y+.012,z,r,.012,r*(.6+kit.rng()*.5),DUST,M.ROAD,rot(0,kit.rng()*TAU),'drum')
  }
  for(const [x,z] of COOLING)kit.fixed(...basin(x,z))
  // Oil pans below the transformers, full of stones.
  for(const i of [-1.5,-.5,.5,1.5])kit.box(YARD.x+i*YARD.bay,Y+.02,-211,9.6,.05,7,0x6d6a62,M.ROAD)
}
function rails(flat,xs,z0,z1){
  for(const x of xs){
    flat(x-.62,x+.62,z0,z1,BED,M.CONCRETE,Y+.015,.05)
    flat(x-.06,x+.06,z0,z1,STEEL,M.METAL,Y+.08,.1)
  }
}
