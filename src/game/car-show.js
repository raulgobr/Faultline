import {vec,clamp,ID,MAT as M} from './common.js'
import {updateUnit} from './fleet.js'
import {SMOKE} from './effects-kinds.js'

// What one sees of a vehicle that the player drives: wheels that steer and follow
// the road, brake lamps, smoke of tyres and of a dying engine, marks on the road.

const p=vec(),drift=vec(),TRAVEL=.1

// Rubber on the road, as a ring of short strips: x, y, z, direction, length, width,
// strength. The newest replaces the oldest. GroundLight draws them.
export const MARK=7
const MARKS=320,EACH=.5
export class SkidMarks{
  constructor(){
    this.data=new Float32Array(MARKS*MARK)
    this.count=this.next=0
  }
  add(from,to,width,strength){
    const dx=to.x-from.x,dz=to.z-from.z,i=this.next*MARK,{data}=this
    data[i]=(from.x+to.x)*.5
    data[i+1]=(from.y+to.y)*.5
    data[i+2]=(from.z+to.z)*.5
    data[i+3]=Math.atan2(dx,dz)
    data[i+4]=Math.hypot(dx,dz)*1.35
    data[i+5]=width
    data[i+6]=strength
    this.next=(this.next+1)%MARKS
    this.count=Math.min(MARKS,this.count+1)
  }
}
// From where the wheel began to slide to where it is now.
function leaveMarks(arena,obj){
  const {tyres}=obj,width=obj.mass>6?.34:.24
  for(const a of tyres.wheels){
    if(!a.sliding||a.ground?.kind!=='ground'){a.from=null;continue}
    if(!a.from){a.from=a.at.clone();continue}
    const d2=a.from.distanceToSquared(a.at)
    if(d2<EACH*EACH)continue
    if(d2<9&&Math.abs(a.from.y-a.at.y)<.12)(arena.skids??=new SkidMarks()).add(a.from,a.at,width,.62)
    a.from.copy(a.at)
  }
}
const STOP=0xff4924

// The tyre, the rim and the spokes of each wheel.
function partsOf(obj,wheels){
  const rolling=obj.full.filter(a=>a.rolling)
  for(const a of wheels){
    a.parts=rolling.filter(b=>b.p.x*a.x>0&&Math.abs(b.p.z-a.z)<.3)
    a.tyre=a.parts.find(b=>b.mat===M.TIRE)
  }
}
function lampsOf(u){
  return u.full.filter(a=>a.mat===M.GLOW&&a.p.z>u.s.z*.42&&!u.strobes.some(s=>s.a===a)&&(a.color>>16&255)>2*(a.color>>8&255))
    .map(a=>({a,color:a.color}))
}
// `rest` puts everything back where the model has it.
export function moveWheels(arena,obj,dt,rest=false){
  const {tyres}=obj
  if(!tyres)return
  if(!obj.vehicle)return moveUnit(arena,obj,dt,rest)
  if(!tyres.wheels[0].parts)partsOf(obj,tyres.wheels)
  for(const a of tyres.wheels){
    // Shot through, see car-pellets.js. That corner sinks, and its wheel does not.
    if(a.tyre?.burst&&!a.flat)a.flat=a.r-a.tyre.s.x*.5
    const by=(rest?0:clamp(a.press,-TRAVEL,TRAVEL)+a.flat)-a.shown
    if(Math.abs(by)<.002&&!rest)continue
    a.shown+=by
    for(const b of a.parts)b.p.y+=by
  }
  // An angle of zero would leave the wheels where they were, see steerWheels().
  for(const wheel of obj.steering)wheel.angle=tyres.steer||1e-4
}
function moveUnit(arena,u,dt,rest){
  const {tyres}=u
  for(const a of tyres.wheels)if(a.steers)a.joint.shift.y=rest?0:clamp(a.press,-TRAVEL,TRAVEL)
  u.speed=rest?0:Math.abs(tyres.speed)
  u.reversing=tyres.speed<0
  u.viewDistance=0
  // The crew has left the rear doors open. They fall shut as it drives off.
  if(u.rear)for(const {rotation} of u.rear)if(Math.abs(rotation.y)>.004)rotation.slerp(ID,1-Math.exp(-dt*5))
  updateUnit(u,dt,arena.time,null)
  tyres.lamps??=lampsOf(u)
  for(const {a,color} of tyres.lamps)a.color=tyres.braking&&!rest?STOP:color
}

const LOOSE={ruin:true,section:true,falling:true}
// White smoke from a tyre that slides, dust from one that runs over rubble.
export function burnRubber(arena,craft,dt){
  const {fx}=arena,{tyres}=craft.obj
  leaveMarks(arena,craft.obj)
  craft.rub-=dt
  if(!fx?.puff||craft.rub>0)return
  craft.rub=.05
  const speed=Math.abs(tyres.speed)
  for(const a of tyres.wheels){
    if(!a.ground)continue
    const dusty=LOOSE[a.ground.kind]||a.ground.rubble
    if(dusty?speed<3||Math.random()>.4:!a.sliding)continue
    p.copy(a.at).y+=.12
    drift.copy(craft.v).multiplyScalar(.12).y=.5
    if(dusty)fx.puff(p,drift,.7+speed*.05,1.5,0x9d9384,SMOKE,.3)
    else fx.puff(p,drift,.55+Math.random()*.4,1.1+Math.random()*.6,0xc9c7c4,SMOKE,.26)
  }
}
export function smoulder(arena,craft,dt){
  const {fx}=arena,share=craft.hp/craft.maxHp
  if(share>.4||!fx?.puff)return
  craft.smoke-=dt
  if(craft.smoke>0)return
  craft.smoke=.07+share*.35
  const {obj}=craft
  p.set(0,obj.s.y*.12,-obj.s.z*.42).applyQuaternion(obj.q).add(obj.p)
  drift.copy(craft.v).multiplyScalar(.25).y=1.7
  const grey=share>.25?0xb4b2ae:0x3a3835
  fx.puff(p,drift,.7+(1-share)*.8,1.5+Math.random()*.8,grey,SMOKE,.25+.5*(.4-share))
}
