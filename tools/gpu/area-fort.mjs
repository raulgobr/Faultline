// Fort Calder, the army base on the north-west shore, with the vehicles that stand
// there for the player.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const dress=`(async()=>{
  const {arena}=run,{stockGarage}=await import('/src/game/garage.js')
  stockGarage(arena)
  const here=arena.garage.filter(a=>a.p.x<-440&&a.p.z<-160).map(a=>a.kind)
  return {planned:arena.city.parked.length,here:here.join(' '),structures:arena.structures?.list.length,props:arena.city.props.length}
})()`
const views=[
  still('fort-air',[-470,210,-90],[-650,0,-345],62),
  still('fort-gate',[-478,8,-240],[-560,5,-254],66),
  still('fort-parade',[-624,9,-222],[-712,7,-262],66),
  still('fort-halls',[-618,6,-418],[-566,4,-458],70),
  still('fort-magazines',[-700,15,-402],[-742,1,-440],64),
  still('fort-pads',[-628,12,-352],[-664,2,-420],66),
  still('fort-quay-pads',[-451,14,-398],[-478,2,-456],64),
  still('fort-airstrip',[-776,9,-525],[-701,2,-526],66)
]
export const areaFort=[{eval:dress},{tick:4},...views]
areaFort.areas=['fort']
// The same places from the ground, for the details.
export const areaFortNear=[{eval:dress},{tick:4},
  still('fort-road',[-500,3.2,-318],[-560,6,-250],66),
  still('fort-avenue',[-526,2,-252],[-700,8,-252],60),
  still('fort-houses',[-613,3,-262],[-560,7,-292],70),
  still('fort-store',[-737,2.2,-432],[-733,3,-450],72),
  still('fort-net',[-548,2.4,-376],[-567,2,-392],70),
  still('fort-course',[-690,4,-184],[-650,1,-206],68),
  still('fort-signals',[-715,4,-190],[-750,20,-290],72),
  still('fort-battery',[-466,5,-272],[-484,2,-291],66),
  still('fort-quay',[-466,6,-352],[-486,1,-388],70),
  still('fort-cutter',[-434,5,-191],[-457,0,-208],64)
]
areaFortNear.areas=['fort']
