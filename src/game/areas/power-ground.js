import {rot,TAU,MAT as M} from '../common.js'
import {YARD} from './power-lines.js'
import {basin} from './power-cooling.js'

// Surfaces of Dynamo Flats: service roads, gravel, lawns and the floors under the domes.
// Nothing here stands high: what does is a structure, which a blast can take away. The
// yard of a lot lies at .24 m, see ground.js.
const Y=.255,ASPHALT=0x5d5f62,GRAVEL=0x8f8a7e,LINE=0xd6a43c,WHITE=0xd8d5cd,LAWN=0x6f8048,SLAB=0xa29d92,EPOXY=0x6f8478
// Numbers of the materials in render/materials/plant.js, for a box and for a
// round patch in it. Their edges fray over the ground below.
const STONES=[292,296]
// The middles of the two domes, the store, the diesels, the pumps and the stack.
export const REACTORS=[[584,-459.6],[584,-406.2]],FUEL=[628,-469],DIESELS=[[626,-404],[626,-391]],PUMPS=[[472,-281],[472,-257]],VENT_AT=[609,-433]
// Where the casks with old fuel stand in rows, and the way in through both fences.
export const PAD={x:586,z:-302,w:44,d:26},GATE_X=600
// Two basins in which the water of the canal clears.
export const CLEAR=[[628,-365],[644,-365]]
// The outer fence. The inner one runs 3.4 m behind it.
export const RING={x0:558,x1:660,z0:-494,z1:-346.6}
export const COOLING=[-460,-393,-326].map(z=>[728,z])

export function layYards(kit){
  const flat=(x0,x1,z0,z1,color,mat=M.ROAD,y=Y,high=.03)=>kit.box((x0+x1)/2,y,(z0+z1)/2,x1-x0,high,z1-z0,color,mat)
  const strew=(x0,x1,z0,z1,color,code,y=Y)=>{flat(x0,x1,z0,z1,color,M.CONCRETE,y).param=code[0]}
  const patch=(x,z,w,d,color,code,y=Y,turn=0)=>{kit.box(x,y,z,w,.03,d,color,M.CONCRETE,rot(0,turn)).param=code[1]}
  // Power block: the road between halls and reactors, one behind the domes,
  // and three that join them.
  flat(546.4,555.2,-490,-350,ASPHALT)
  flat(646,653,-490,-376,ASPHALT)
  for(const [a,b] of [[-436.6,-429.4],[-489,-482.6],[-383,-376]])flat(555.2,646,a,b,ASPHALT)
  flat(517,546.4,-382.6,-368.4,ASPHALT)
  for(let i=0;i<=8;i++)flat(518.6+i*3.2,518.72+i*3.2,-382,-377,WHITE,M.MARK,Y+.02,.012)
  // Around the domes, and what is inside of them.
  flat(562,612,-481,-438,SLAB,M.CONCRETE,Y+.004)
  flat(562,612,-428,-384.6,SLAB,M.CONCRETE,Y+.004)
  // The lane between the fences is raked gravel, so that every step shows. The way
  // in crosses it.
  const {x0,x1,z0,z1}=RING
  for(const x of [x0,x1-3.4])strew(x,x+3.4,z0,z1,GRAVEL,STONES,Y+.024)
  for(const z of [z0,z1-3.4])strew(x0+3.4,x1-3.4,z,z+3.4,GRAVEL,STONES,Y+.024)
  flat(GATE_X-4.5,GATE_X+4.5,-376,-343.5,ASPHALT,M.ROAD,Y+.04)
  flat(555.2,563,-436.6,-429.4,ASPHALT,M.ROAD,Y+.04)
  for(const s of [-1,1])flat(GATE_X+s*4.2-.07,GATE_X+s*4.2+.07,-376,-343.5,LINE,M.MARK,Y+.062,.012)
  for(const [x,z] of REACTORS)kit.box(x,Y+.03,z,38,.05,38,EPOXY,M.CONCRETE,undefined,'barrel')
  // The south: a slab for the casks, gravel for what waits, lawns for the visitors.
  // No grass grows under the visitor centre.
  for(const [a,b,c,d] of [[517,558,-326,-314.4],[517,527.4,-314.4,-297.6],[554.6,558,-314.4,-297.6],[517,558,-297.6,-268]])flat(a,b,c,d,LAWN,M.GRASS)
  flat(521,555,-294,-280,0xb0a898,M.PAVING,Y+.02)
  flat(521,527,-326,-294,0xb0a898,M.PAVING,Y+.02)
  flat(520,583,-256,-240,ASPHALT)
  for(let i=0;i<=9;i++)flat(524+i*4.4,524.12+i*4.4,-255.4,-249,WHITE,M.MARK,Y+.02,.012)
  flat(PAD.x-PAD.w/2,PAD.x+PAD.w/2,PAD.z-PAD.d/2,PAD.z+PAD.d/2,SLAB,M.CONCRETE)
  strew(620,659,-327,-261,GRAVEL,STONES)
  strew(526,592,-204,-177,GRAVEL,STONES)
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
  for(const [x,z] of PUMPS)flat(x-7,x+8,z-7,z+7,SLAB,M.CONCRETE)
  for(const [x,z] of COOLING)kit.fixed(...basin(x,z))
  // Oil pans below the transformers, full of stones.
  for(const i of [-1.5,-.5,.5,1.5])strew(YARD.x+i*YARD.bay-5.4,YARD.x+i*YARD.bay+5.4,-215,-207,0x6d6a62,STONES,Y+.02)
}
