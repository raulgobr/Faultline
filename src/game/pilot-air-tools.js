import {vec,clamp,lerp} from './common.js'
import {HARBOR} from './world.js'
import {massOf} from './physics.js'

// What helicopter and jet share: the edges of the world and the things that they
// brush aside.
export const CEILING=450    // metres

const SPARE=130             // an aircraft may go this far out over the open water
const NOTICE=9              // seconds between two notices
const HEAVY=11              // tonnes. What weighs more than this is a wall
const KNOCK=3.2

const slot=vec()
// Tells once in a while why the aircraft turns by itself.
export function tellEdge(arena,craft,high=false){
  const {flight:s}=craft
  if(arena.time<(s.told??0))return
  s.told=arena.time+NOTICE
  arena.emit('notice',craft.obj.p.clone(),1,null,high?{text:'Ceiling',sub:'The air is too thin up here',tone:'info'}:
    {text:'Edge of the city',sub:'Turning back',tone:'info'})
}

// The steepest climb from which it can still level out below the ceiling.
export function steepest(y,radius){
  const left=clamp((CEILING-y)/radius,-.3,1)
  return left<0?left:Math.sqrt(1-(1-left)**2)
}
// Nobody stops at the edge of the world: the aircraft comes round. `dir` is where the
// pilot wants to go, `v` the way of flight and `radius` how much room the turn takes.
// The part of dir that points outwards shrinks with the distance that is left, until it
// points back in. Returns how much it was changed.
export function turnBack(p,v,dir,radius){
  const reach=radius*1.3+90,east=p.x>(HARBOR.left+HARBOR.right)*.5?1:-1,south=p.z>(HARBOR.top+HARBOR.bottom)*.5?1:-1
  const x=freedom((east>0?HARBOR.right-p.x:p.x-HARBOR.left)+SPARE,reach),z=freedom((south>0?HARBOR.bottom-p.z:p.z-HARBOR.top)+SPARE,reach)
  const outX=dir.x*east-x,outZ=dir.z*south-z
  if(outX<=0&&outZ<=0)return 0
  // In a corner the edge that is closer decides, and the other one has its say in it.
  if(outX>outZ)comeRound(dir,v,'x','z',east,south,x,z)
  else comeRound(dir,v,'z','x',south,east,z,x)
  return Math.max(outX,outZ)
}
const freedom=(left,reach)=>left>=reach?1:lerp(-.7,1,clamp(left/reach,0,1))
function comeRound(dir,v,axis,other,sign,across,allowed,free){
  const rest=Math.sqrt(Math.max(.04,1-allowed*allowed-dir.y*dir.y))
  // To the side where the pilot looks, or else to where it is turning already.
  let way=Math.sign(Math.abs(dir[other])>.25?dir[other]:Math.abs(v[other])>2?v[other]:-across)
  if(way===across&&rest>free)way=-across
  // If it flies the other way it turns on the inside.
  const about=v[other]*way<-.3*v.length()
  dir[axis]=(about?Math.min(allowed,-.8):allowed)*sign
  dir[other]=way*rest
  dir.normalize()
}
// The same for something that can hover: the speed towards the edge fades out.
export function slowAtEdge(p,wish){
  const {x,z}=wish
  wish.x=clamp(x,-room(p.x-HARBOR.left),room(HARBOR.right-p.x))
  wish.z=clamp(z,-room(p.z-HARBOR.top),room(HARBOR.bottom-p.z))
  return Math.abs(x-wish.x)+Math.abs(z-wish.z)
}
const room=left=>Math.max(-14,(left+20)*.42)

const walls={tower:true,ground:true,ruin:true,bridge:true,falling:true,section:true,boat:true,structure:true,slip:true}
// The feet and the head of Goliath weigh less than a truck, but three hundred tonnes
// hold them, for as long as it lives.
export const isSolid=o=>walls[o.kind]===true||o.kind==='boss'&&o.military||massOf(o)>HEAVY
// Lamp posts, trees, cars and the like fly out of the way. Returns what that costs.
export function knock(arena,o,p,v,share=1){
  const mass=massOf(o),speed=v.length()
  arena.emit('impact',p.clone(),clamp(1.4+Math.sqrt(mass)*1.6,1.6,5),slot.copy(v).normalize().negate().clone(),o)
  arena.activate(o)
  if(o.body){
    const push=slot.copy(v).clampLength(0,38).multiplyScalar(mass*share)
    push.y+=mass*KNOCK
    arena.kick(o,push,p)
    if(o.vehicle)arena.damageVehicle(o,p,slot.copy(v).normalize().negate().clone(),clamp(speed*.008,.1,.4))
    else if(o.military&&o.hp>0)arena.response?.damage(o,p,speed*2,slot.copy(v).normalize().clone())
  }
  return clamp(4+mass*speed*.45,4,80)
}
