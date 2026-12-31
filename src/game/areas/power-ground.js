import {rot,TAU,MAT as M} from '../common.js'
import {YARD} from './power-lines.js'
import {basin} from './power-cooling.js'

// Surfaces of Dynamo Flats: service roads, gravel, lawns, crane rails and what
// the coal has left. The yard of a lot lies at .24 m, see ground.js.
const Y=.255,ASPHALT=0x5d5f62,GRAVEL=0x8f8a7e,DUST=0x2b2b2d,STEEL=0x6f6a63,BED=0x8b867a,LINE=0xd6a43c,WHITE=0xd8d5cd,LAWN=0x6f8048
// Numbers of the materials in render/materials/plant.js, for a box and for a
// round patch in it. Their edges fray over the ground below.
const STONES=[292,296],SOOT=[294,295]
export const HEAP_X=546,STACKER_X=520,CRANE_X=474
export const COOLING=[-460,-393,-326].map(z=>[728,z])

export function layYards(kit){
  const flat=(x0,x1,z0,z1,color,mat=M.ROAD,y=Y,high=.03)=>kit.box((x0+x1)/2,y,(z0+z1)/2,x1-x0,high,z1-z0,color,mat)
  const strew=(x0,x1,z0,z1,color,code,y=Y)=>{flat(x0,x1,z0,z1,color,M.CONCRETE,y).param=code[0]}
  const patch=(x,z,w,d,color,code,y=Y,turn=0)=>{kit.box(x,y,z,w,.03,d,color,M.CONCRETE,rot(0,turn)).param=code[1]}
  // Power block: the road between halls and boilers, one behind the filters,
  // and three that join them.
  flat(546.4,555.2,-490,-350,ASPHALT)
  flat(646,653,-490,-376,ASPHALT)
  for(const [a,b] of [[-436.6,-429.4],[-489,-482.6],[-383,-376]])flat(555.2,646,a,b,ASPHALT)
  flat(517,546.4,-382.6,-368.4,ASPHALT)
  for(let i=0;i<=8;i++)flat(518.6+i*3.2,518.72+i*3.2,-382,-377,WHITE,M.MARK,Y+.02,.012)
  // Coal and gas: black ground around the heap, gravel for the turbines and for
  // what waits in the south.
  strew(516,569,-327,-214,DUST,SOOT)
  strew(574,659,-327,-261,GRAVEL,STONES)
  strew(526,596,-212.6,-177,GRAVEL,STONES)
  flat(583,650,-256,-240,ASPHALT)
  flat(596,603,-240,-177,ASPHALT)
  flat(606,663.5,-208,-177,LAWN,M.GRASS)
  for(let i=0;i<=5;i++)flat(610+i*4.2,610.12+i*4.2,-255.4,-249,WHITE,M.MARK,Y+.02,.012)
  // The switchyard.
  strew(684,772,-293,-180,GRAVEL,STONES)
  flat(690,766,-229.5,-222.5,ASPHALT,M.ROAD,Y+.012)
  // Lawns around the cooling towers, with a ring of gravel each and a road
  // behind them, along the water in front of the turbine hall, and in the north.
  flat(680.4,775.8,-495.6,-294.5,LAWN,M.GRASS)
  for(const [x,z] of COOLING)patch(x,z,71,71,GRAVEL,STONES,Y+.012)
  flat(763,769.5,-496,-294.5,ASPHALT,M.ROAD,Y+.02)
  flat(470,495.6,-496,-338,LAWN,M.GRASS)
  flat(512,775,-535,-513.4,LAWN,M.GRASS)
  rails(flat,[STACKER_X-3,STACKER_X+3],-322,-216)
  rails(flat,[CRANE_X-6.5,CRANE_X+6.5],-318,-206)
  for(const s of [-1,1])flat(CRANE_X+s*9.1-.1,CRANE_X+s*9.1+.1,-318,-206,LINE,M.MARK,Y+.02,.012)
  // Coal that never reached the belt.
  patch(CRANE_X+3,-268,15,24,DUST,SOOT)
  for(let i=0;i<11;i++){
    const r=4+kit.rng()*6,x=CRANE_X+4+(kit.rng()-.5)*12,z=-314+i*10.4+kit.rng()*6
    patch(x,z,r,r*(1+kit.rng()*1.2),DUST,SOOT,Y+.012,kit.rng()*TAU)
  }
  for(const [x,z] of COOLING)kit.fixed(...basin(x,z))
  // Oil pans below the transformers, full of stones.
  for(const i of [-1.5,-.5,.5,1.5])strew(YARD.x+i*YARD.bay-5.4,YARD.x+i*YARD.bay+5.4,-215,-207,0x6d6a62,STONES,Y+.02)
}
function rails(flat,xs,z0,z1){
  for(const x of xs){
    flat(x-.62,x+.62,z0,z1,BED,M.CONCRETE,Y+.015,.05)
    flat(x-.06,x+.06,z0,z1,STEEL,M.METAL,Y+.08,.1)
  }
}
