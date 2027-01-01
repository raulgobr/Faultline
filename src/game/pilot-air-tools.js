import {vec,clamp,lerp} from './common.js'
import {NATURE,ROOMS} from './world.js'
import {heightAt} from './terrain.js'
import {inCountry,skyLift} from './terrain-contact.js'
import {massOf} from './physics.js'

// What helicopter and jet share: the edges of the world and the things that they
// brush aside.
export const CEILING=450    // metres, more over the mountains
export const ceilingOver=z=>CEILING+skyLift(z)

export const PEAKS=520      // metres, higher than every mountain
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
  arena.emit('notice',craft.obj.p.clone(),1,null,high?{text:'Thin air',sub:'It cannot climb any higher here',tone:'info'}:
    {text:'Edge of the map',sub:'It cannot fly any farther out',tone:'info'})
}

// The steepest climb from which it can still level out below the ceiling.
export function steepest(y,radius,top=CEILING){
  const left=clamp((top-y)/radius,-.3,1)
  return left<0?left:Math.sqrt(1-(1-left)**2)
}
// Does the way of flight end in a mountain within the next seconds?
const AHEAD=3.2,CLEAR=9
export function mountainAhead(p,v){
  if(p.z+Math.min(0,v.z)*AHEAD>=NATURE.bottom||Math.hypot(v.x,v.z)<30)return false
  for(let t=.4;t<=AHEAD;t+=.4){
    const x=p.x+v.x*t,z=p.z+v.z*t
    if(inCountry(x,z)&&heightAt(x,z)+CLEAR>p.y+v.y*t)return true
  }
  return false
}
// Where the world ends on each side of `p`. It is made of rooms that overlap, and behind
// the west shore and around the new town there is only scenery: a box around everything
// would let an aircraft out there. Whoever is outside counts from the nearest place in it.
const sides={left:0,right:0,top:0,bottom:0}
export function sidesAt(p){
  const b=sides
  let x=p.x,z=p.z,least=Infinity
  for(const r of ROOMS){
    const inX=clamp(p.x,r.left,r.right),inZ=clamp(p.z,r.top,r.bottom),d=(inX-p.x)**2+(inZ-p.z)**2
    if(d<least){least=d;x=inX;z=inZ}
  }
  b.left=b.right=x
  b.top=b.bottom=z
  // One room leads to the next, in whatever order they are listed.
  for(let i=0;i<ROOMS.length;i++)for(const r of ROOMS){
    if(z>=r.top&&z<=r.bottom&&r.left<=b.right&&r.right>=b.left){b.left=Math.min(b.left,r.left);b.right=Math.max(b.right,r.right)}
    if(x>=r.left&&x<=r.right&&r.top<=b.bottom&&r.bottom>=b.top){b.top=Math.min(b.top,r.top);b.bottom=Math.max(b.bottom,r.bottom)}
  }
  return b
}
// Nobody stops at the edge of the world: the aircraft comes round. `dir` is where the
// pilot wants to go, `v` the way of flight and `radius` how much room the turn takes.
// The part of dir that points outwards shrinks with the distance that is left, until it
// points back in. Returns how much it was changed.
export function turnBack(p,v,dir,radius){
  const b=sidesAt(p),reach=radius*1.3+90,east=b.right-p.x<p.x-b.left?1:-1,south=b.bottom-p.z<p.z-b.top?1:-1
  const x=freedom((east>0?b.right-p.x:p.x-b.left)+SPARE,reach),z=freedom((south>0?b.bottom-p.z:p.z-b.top)+SPARE,reach)
  const outX=dir.x*east-x,outZ=dir.z*south-z
  if(outX<=0&&outZ<=0)return 0
  // In a corner the edge that is closer decides, and the other one has its say in it.
  if(outX>outZ)comeRound(dir,v,'x','z',east,south,x,z,p.y<PEAKS)
  else comeRound(dir,v,'z','x',south,east,z,x,false)
  return Math.max(outX,outZ)
}
const freedom=(left,reach)=>left>=reach?1:lerp(-.7,1,clamp(left/reach,0,1))
function comeRound(dir,v,axis,other,sign,across,allowed,free,low){
  const rest=Math.sqrt(Math.max(.04,1-allowed*allowed-dir.y*dir.y))
  // To the side where the pilot looks. Left to itself a low one comes round over the sea
  // in the south and not into the mountains, and any other goes on turning as it does.
  let way=Math.sign(Math.abs(dir[other])>.25?dir[other]:low?1:Math.abs(v[other])>2?v[other]:-across)
  if(way===across&&rest>free)way=-across
  // If it flies the other way it turns on the inside.
  const about=v[other]*way<-.3*v.length()
  dir[axis]=(about?Math.min(allowed,-.8):allowed)*sign
  dir[other]=way*rest
  dir.normalize()
}
// The same for something that can hover: the speed towards the edge fades out.
export function slowAtEdge(p,wish){
  const {x,z}=wish,b=sidesAt(p)
  wish.x=clamp(x,-room(p.x-b.left),room(b.right-p.x))
  wish.z=clamp(z,-room(p.z-b.top),room(b.bottom-p.z))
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
