import {layers} from './airport-ground.js'
import {CHALK,SIDES,YELLOW} from './airport-parts.js'
import {HALL,HALLS,HANGARS} from './cargo-plan.js'

// What is painted on the ground of Cargo City. The ground itself is the level layer of
// the airfield: APRONS in airfield-plan.js says where it is concrete, and its shader
// paints the lanes, the stands and the roads of the field.
const PAINT=.27

export function cargoGround(kit){
  const {paint,line}=layers(kit)
  for(const h of HALLS){
    const x1=h.x0+h.bays*HALL.bay
    // Where the lorries stand, and where nobody may.
    for(let x=h.x0+2.5+2.5;x<x1;x+=5)for(const s of [-1.75,1.75])paint(x+s-.06,x+s+.06,634,HALL.z0-3,CHALK,PAINT)
    paint(h.x0,x1,633.7,633.95,YELLOW,PAINT)
    // Lanes for the forklifts inside.
    for(const z of [660,689])for(const o of [-1.9,1.9])paint(h.x0+1,x1-1,z+o-.06,z+o+.06,YELLOW,PAINT)
  }
  // The way of a wide airliner into each hangar. Inside a green way along the walls for
  // whoever walks, and a red line around the plane.
  for(const {x,z} of HANGARS){
    line([x,z-32],[x,745],.3)
    for(const s of SIDES){
      paint(x+s*37.6-.7,x+s*37.6+.7,z-35,z+37,0x3f7a52,PAINT)
      for(const o of [-.76,.76])paint(x+s*37.6+o-.05,x+s*37.6+o+.05,z-35,z+37,CHALK,PAINT)
      paint(x+s*33-.09,x+s*33+.09,z-34,z+35,0xa8362a,PAINT)
    }
    for(const v of [-34,35])paint(x-33,x+33,z+v-.09,z+v+.09,0xa8362a,PAINT)
  }
}
