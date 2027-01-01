import {MAT as M} from '../common.js'
import {pine} from './pinewood-models.js'

// The school bus and the harvester of the timber town are road vehicles like those
// of the apron, see ramp-vehicles.js: they can be dented, burnt, stolen and driven.
//   size    width, height, length: the box of the body
//   wheels  x of the hubs, radius, width and the places of the axles
//   solid   boxes for the solver [y,z,width,height,length,share of the mass]
export const MACHINES={
  schoolbus:{body:()=>pine('pineBus',0,0,0,-1,M.CAB),size:[2.5,3.05,10.4],
    wheels:{x:1.02,r:.5,w:.3,z:[-4.4,3]},mass:11,
    solid:[[.85,0,2.4,.8,10.2,55],[1.2,-4.3,2.2,1,1.6,15],[2.05,.8,2.4,1.7,8.6,30,'cabin']]},
  harvester:{body:()=>pine('pineHarvester',0,0,0,-1,M.CAB),size:[2.9,3.5,7.4],
    wheels:{x:1.14,r:.7,w:.6,z:[-2.55,-1,2.6]},mass:19,
    solid:[[1.3,2.1,2.3,1.6,2.9,40],[1.1,-1.5,2.2,.8,3.2,40],[2.6,-.7,1.7,1.5,1.8,15,'cabin'],[1.4,-6.2,1.1,1.6,1,5]]}
}
export const machineLooks={
  schoolbus:{name:'School bus',paint:0xffc21a,health:420},
  harvester:{name:'Timber harvester',paint:0xd9822b,health:620}
}
// On top of the figures for light and heavy vehicles of wheel-drive.js.
export const machineDrives=(light,heavy)=>({
  schoolbus:{...heavy,top:25,launch:2.6,sag:.1,lever:.44},
  // Slow, but all six wheels pull and hardly any ground stops them.
  harvester:{...heavy,top:10,launch:2.8,back:6,brake:7,grip:1.15,gears:3,pulls:0,sag:.05,lever:.3}
})
