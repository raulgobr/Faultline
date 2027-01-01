import {vec,ID,UP,MAT,clamp,toVec} from './common.js'
import {detachPanels} from './traffic.js'
import {driverImpact} from './drivers.js'
import {blame,deedOf} from './score.js'
import {CHARRED} from './finishes.js'

// Whoever hit or moved a vehicle last is credited with its loss, unless that
// was one of the city's own missiles. Whoever drives into the water or gets under
// the rubble while a disaster rages has fled from that.
const nobodysLoss=(arena,car)=>car.unpaid??(car!==arena.physics.driven&&arena.disasters?.upsets)
export function writeOff(arena,car){
  if(arena.unpaid||nobodysLoss(arena,car))return
  arena.score.destroy(car)
  arena.award(car.p,car.kind==='tanker'||car.kind==='fueller'?3000:750,'vehicle',deedOf(arena,car))
}

// Nothing is left of its colours and lights.
export function charShell(obj){
  for (const part of obj.full) {
    part.color = part.mat===MAT.GLASS ? 0x13181e : part.mat===MAT.METAL?0x55514d:0x393631
    part.coverage=CHARRED
    if (part.mat===MAT.GLASS) part.cabin=undefined
    else if (part.mat===MAT.GLOW||part.cabin) part.mat=MAT.PLAIN
  }
}

// The tank goes up. What the explosion breaks belongs to the same cause.
export function explodeCar(arena,obj){
  if(obj.wrecked||!obj.body)return
  blame(arena,nobodysLoss(arena,obj),()=>explode(arena,obj),deedOf(arena,obj))
}
function explode(arena,obj){
  arena.activate(obj)
  obj.wrecked=true
  obj.fuse=undefined
  driverImpact(arena,obj,true)
  const tanker=obj.kind==='tanker'||obj.kind==='fueller'
  // Vent the fuel tank off-centre. Loose parts start with v + omega x r
  // and the remaining chassis receives their opposite ejection impulses.
  const charge=vec(0,tanker?.2:-.23,tanker?.87:1.04).applyQuaternion(obj.q).add(obj.p)
  const velocity=toVec(obj.body.linvel()), omega=toVec(obj.body.angvel())
  const com=toVec(obj.body.worldCom())
  const panels=detachPanels(obj)
  const panelMass=tanker?.055:.023
  arena.physics.shedMass(obj,panelMass*panels.length)
  charShell(obj)
  // The ground reflects pressure back into a low vehicle. A car already in
  // flight retains its trajectory instead of jumping upwards a second time.
  const road=arena.physics.ray(obj.p,vec(0,-1,0),obj.s.y*.5+3,obj)
  if(road){
    const reflection=clamp(1-(road.dist-obj.s.y*.5)/3,0,1)
    arena.kick(obj,UP.clone().multiplyScalar(obj.mass*reflection*(tanker?8.6:6.1)),charge)
  }
  writeOff(arena,obj)
  arena.emit('fire',obj.p.clone(),tanker?4.8:2.1,null,obj)
  arena.blast(charge,tanker?17.5:5.5,null,null,obj)
  for(const panel of panels) {
    const local=panel.p.clone()
    if(local.y>0)local.y+=.21
    else local.z+=Math.sign(local.z)*.18
    const centre=local.applyQuaternion(obj.q).add(obj.p)
    const arm=centre.clone().sub(com)
    const ejection=centre.clone().sub(charge).normalize().addScaledVector(UP,.7)
      .add(arena.scatter(.39)).setLength(arena.range(8,19))
    const q=obj.q.clone().multiply(panel.q), size=panel.s.clone()
    size.y=Math.max(.08,size.y)
    const fragment={p:centre,q,s:size,kind:'panel',active:true,rubble:true,
      mass:panelMass,parts:[{...panel,p:vec(),q:ID,color:0x62584d,mat:MAT.METAL,coverage:CHARRED}]}
    const v=vec().crossVectors(omega,arm).add(velocity).add(ejection)
    arena.addRubble(fragment,v)
    arena.kick(obj,v.clone().sub(velocity).multiplyScalar(-fragment.mass),centre)
  }
}
