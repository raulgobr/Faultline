// Fort Calder, the army base on the north-west shore.
// Until the structures, the parked vehicles and the cleared shore are part of
// the world, `dress` draws the first two into the ground and takes the painted
// skyline away that still stands there.
const still=(name,eye,target,fov=63,extra={})=>({shot:name,eye,target,fov,...extra})
const dress=`(async()=>{
  const {arena}=run,{placed,rot,MAT}=await import('/src/game/common.js'),{buildUnit}=await import('/src/game/fleet.js')
  const city=arena.city,out=[],old=a=>a.p.x<-440&&a.p.x>-800&&a.p.z>-520&&a.p.z<-150&&[MAT.FAR,MAT.BARK,MAT.TREE].includes(a.mat)
  const left=city.fixed.filter(a=>!old(a))
  city.fixed.length=0
  for(const a of left)city.fixed.push(a)
  if(!arena.objects.some(o=>o.kind==='structure'))for(const s of city.structures)
    for(const m of s.members)out.push(...placed(m.parts,vec(s.x,s.y||0,s.z),rot(0,s.yaw||0)))
  for(const v of city.parked)if(!arena.objects.some(o=>Math.hypot(o.p.x-v.x,o.p.z-v.z)<1.5)){
    const u=buildUnit(v.kind)
    out.push(...placed(u.parts,vec(v.x,u.s.y*.5+.26,v.z),rot(0,v.yaw||0)))
  }
  for(const a of out)city.fixed.push(a)
  return out.length
})()`
const views=[
  still('fort-air',[-470,210,-90],[-650,0,-345],62),
  still('fort-gate',[-478,8,-240],[-560,5,-254],66),
  still('fort-parade',[-624,9,-222],[-712,7,-262],66),
  still('fort-halls',[-618,6,-418],[-566,4,-458],70),
  still('fort-magazines',[-700,15,-402],[-742,1,-440],64),
  still('fort-pads',[-628,12,-352],[-664,2,-420],66)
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
  still('fort-battery',[-466,5,-272],[-484,2,-291],66)
]
areaFortNear.areas=['fort']
