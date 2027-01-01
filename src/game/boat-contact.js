import R from '@dimforge/rapier3d-simd-compat'
import {clamp,quat,vec} from './common.js'
import {DAMS,LANDS,NATURE,WATER} from './world.js'
import {heightAt} from './terrain.js'
import {gradient,inCountry} from './terrain-contact.js'
import {openings} from './areas/ways.js'
import {bridgeImpact} from './bridge-damage.js'
import {sideAt} from './hull-mesh.js'
import {strikeBoat} from './boat-damage.js'
import {blame} from './score.js'

// What a boat runs into once it has left its course. The solver lets kinematic
// bodies pass through walls and through each other, so the hull looks for itself:
// walls and piles are rectangles on the map, everything that can move or break is
// asked for in the physics world. Masses are tonnes, energies kilojoules.
const SILL=1.6            // metres that a sea wall stands out from its land
const BOUNCE=.06,SCRAPE=.16
const GENTLE=1.3          // m/s up to which fenders take the blow
const CRUSH=.36           // strength lost per root of a kilojoule, like boatImpact()
const ABSORB=9000         // most energy that one blow takes out of a ship
const PAUSE=.24           // seconds between two blows on the same thing
// A hull no higher than this above the sea goes through under the arches of a road.
const HEADROOM=2.9,PIER=2.5
// Metres of a hull below the water, m/s that sand takes without harm, and what it
// leaves of the speed in every step.
const KEEL={motorboat:.45,launch:.9},DRAUGHT=1.5,SOFT=5,GRIP=.96
const lands=LANDS
const solidKinds={bridge:true,boat:true,structure:true}

const at=vec(),n=vec(),lever=vec(),middle=vec(),turned=quat(),half=vec(),struck=vec(),found=[]
const cube=new R.Cuboid(1,1,1)

// --- the fixed shore ----------------------------------------------------------

// Every wall, pile and pontoon that crosses the water line, as [x, z, half
// length, half depth, cos, sin, arched]. Made when the first boat leaves its course.
const shores=new WeakMap()
const wallOf=({left,right,top,bottom},arched=false)=>
  [(left+right)*.5,(top+bottom)*.5,(right-left)*.5+SILL,(bottom-top)*.5+SILL,1,0,arched]
// A road on arches: what stands on the bed, and the whole of it for hulls that are
// too high to go through.
function archedRoad(dam,runs){
  const along=dam.right-dam.left>dam.bottom-dam.top,[low,high]=along?[dam.left,dam.right]:[dam.top,dam.bottom]
  const cut=(a,b)=>along?{...dam,left:a,right:b}:{...dam,top:a,bottom:b}
  const list=[wallOf(dam,true)]
  let at=low
  for(const [a,b,count] of runs){
    if(a>at+.1)list.push(wallOf(cut(at,a)))
    for(let i=1;i<count;i++){
      const pier=a+(b-a)*i/count
      list.push(wallOf(cut(pier-PIER+SILL,pier+PIER-SILL)))
    }
    at=b
  }
  if(high>at+.1)list.push(wallOf(cut(at,high)))
  return list
}
function shoreOf(city){
  let list=shores.get(city)
  if(list)return list
  list=lands.flatMap(land=>{
    const runs=DAMS.includes(land)?openings(land):[]
    return runs.length?archedRoad(land,runs):[wallOf(land)]
  })
  for(const a of city.fixed){
    if(a.shape==='rod'||a.p.y+a.s.y*.5<WATER+.2||a.p.y-a.s.y*.5>WATER+.6||a.s.x>3000)continue
    lever.set(1,0,0).applyQuaternion(a.q)
    const run=Math.hypot(lever.x,lever.z)||1
    if(!lands.some(b=>a.p.x+a.s.x*.5<b.right+SILL&&a.p.x-a.s.x*.5>b.left-SILL&&a.p.z+a.s.z*.5<b.bottom+SILL&&a.p.z-a.s.z*.5>b.top-SILL))
      list.push([a.p.x,a.p.z,a.s.x*.5,a.s.z*.5,lever.x/run,-lever.z/run])
  }
  shores.set(city,list)
  return list
}
// Places along the outline of the hull, as shares of its length.
const stations=[-.5,-.4,-.25,-.1,.05,.18,.3,.4,.46,.5]
// The deepest point of the hull in one rectangle, or of a corner of the
// rectangle in the hull. Leaves the point in `at`, the way out in `n`.
function intrusion(boat,[x,z,hx,hz,c,s]){
  const {p,yaw,s:size,oval}=boat,cos=Math.cos(yaw),sin=Math.sin(yaw)
  let deepest=0
  const probe=(px,pz)=>{
    const dx=px-x,dz=pz-z,lx=dx*c-dz*s,lz=dx*s+dz*c,gx=hx-Math.abs(lx),gz=hz-Math.abs(lz)
    if(gx<=0||gz<=0)return
    const depth=Math.min(gx,gz)
    if(depth<=deepest)return
    deepest=depth
    at.set(px,WATER+1,pz)
    if(gx<gz)n.set(Math.sign(lx)*c,0,-Math.sign(lx)*s)
    else n.set(Math.sign(lz)*s,0,Math.sign(lz)*c)
  }
  for(const u of stations){
    const along=u*size.x,wide=sideAt(along*.998,size.x,size.z,oval)
    for(let i=-1;i<2;i+=2)probe(p.x+cos*along+sin*wide*i,p.z-sin*along+cos*wide*i)
  }
  for(let i=0;i<4;i++){
    const ex=i&1?hx:-hx,ez=i&2?hz:-hz,wx=x+ex*c+ez*s,wz=z-ex*s+ez*c
    const dx=wx-p.x,dz=wz-p.z,lx=dx*cos-dz*sin,lz=dx*sin+dz*cos
    const wide=sideAt(lx,size.x,size.z,oval)-Math.abs(lz)
    if(wide<=deepest||Math.abs(lx)>size.x*.5)continue
    deepest=wide
    at.set(wx,WATER+1,wz)
    // Out through the side of the hull, away from the corner.
    n.set(sin,0,cos).multiplyScalar(-Math.sign(lz)||1)
  }
  return deepest
}
function againstShore(arena,boat){
  const reach=boat.s.x*.5+1,streets=arena.flood?.banks?.(boat),low=boat.make.tall+(boat.raise||0)<HEADROOM
  if(!streets)againstBed(arena,boat)
  // Over flooded streets only the houses are in the way.
  for(const wall of streets??shoreOf(arena.city)){
    if(low&&wall[6])continue
    const dx=boat.p.x-wall[0],dz=boat.p.z-wall[1]
    if(Math.abs(dx*wall[4]-dz*wall[5])>wall[2]+reach||Math.abs(dx*wall[5]+dz*wall[4])>wall[3]+reach)continue
    const depth=intrusion(boat,wall)
    if(depth<=0)continue
    boat.p.addScaledVector(n,depth+.002)
    const {speed,energy}=meet(boat,1)
    if(speed>GENTLE&&ready(arena,boat,wall))crash(arena,boat,energy,1)
    else if(speed>.25)rub(arena,boat,speed)
  }
}

// In the open country no wall ends the water: the bed rises until the keel sits on it.
// The hull slides back down the slope, and only speed does it any harm.
const slope={x:0,z:0}
function againstBed(arena,boat){
  const {p,yaw,s:size,oval}=boat,cos=Math.cos(yaw),sin=Math.sin(yaw)
  if(p.z-size.x*.5>=NATURE.bottom)return
  const keel=WATER+(boat.raise||0)-(KEEL[boat.craft]??DRAUGHT)
  let deepest=0
  for(const u of stations){
    const along=u*size.x,wide=sideAt(along*.998,size.x,size.z,oval)
    for(let i=-1;i<2;i+=2){
      const x=p.x+cos*along+sin*wide*i,z=p.z-sin*along+cos*wide*i,depth=inCountry(x,z)?heightAt(x,z)-keel:0
      if(depth<=deepest)continue
      deepest=depth
      at.set(x,WATER+1,z)
    }
  }
  if(!deepest)return
  gradient(at.x,at.z,slope,4)
  const steep=Math.hypot(slope.x,slope.z)
  if(steep>.01)n.set(-slope.x/steep,0,-slope.z/steep)
  else n.set(p.x-at.x,0,p.z-at.z).normalize()
  p.addScaledVector(n,Math.min(1.5,deepest/Math.max(steep,.2)))
  const {speed,energy}=meet(boat,1)
  if(speed>SOFT&&ready(arena,boat,NATURE))crash(arena,boat,energy,.35)
  else if(speed>.25)rub(arena,boat,speed)
  // Sand holds the keel, whichever way the boat slides.
  boat.v.multiplyScalar(GRIP)
}

// --- one blow -----------------------------------------------------------------

// Velocity of the hull at a point of it.
function pointSpeed(boat,out){
  const {helm:{turn},v,p,push}=boat
  return out.set(v.x+push.x+turn*(at.z-p.z),0,v.z+push.z-turn*(at.x-p.x))
}
// How much the hull resists a push at `at` along `n`, per tonne.
function give(boat){
  const {p,s,mass}=boat,arm=(at.z-p.z)*n.x-(at.x-p.x)*n.z
  return [1/mass+arm*arm*12/(mass*(s.x*s.x+s.z*s.z)),arm]
}
// The impulse that stops the hull at `at`, or only takes `most` out of its
// energy. `other` can be another hull that is pushed away.
function meet(boat,most=1,other=null,limit=Infinity){
  const speed=pointSpeed(boat,half),[own,arm]=give(boat)
  if(other){
    const v=other.v
    speed.x-=v.x+(other.push?.x??0)
    speed.z-=v.z+(other.push?.z??0)
  }
  const closing=-(speed.x*n.x+speed.z*n.z)
  if(closing<=0)return {speed:0,energy:0,left:0}
  const k=own+(other?1/other.mass:0),energy=.5*closing*closing/k
  // The rest of the speed stays when the obstacle gives way.
  const after=energy>limit?-Math.sqrt(2*k*(energy-limit)):closing*BOUNCE
  const impulse=(closing+after)/k*most,{helm,mass,s,v}=boat
  v.x+=n.x*impulse/mass
  v.z+=n.z*impulse/mass
  helm.turn+=arm*impulse*12/(mass*(s.x*s.x+s.z*s.z))
  // Paint and steel along the wall.
  const tx=-n.z,tz=n.x,slide=speed.x*tx+speed.z*tz,drag=clamp(-slide,-SCRAPE*impulse/mass,SCRAPE*impulse/mass)
  v.x+=tx*drag
  v.z+=tz*drag
  if(other){
    other.loose=true
    other.push?.addScaledVector(n,-impulse/other.mass)
  }
  return {speed:closing,energy:Math.min(energy,limit),left:Math.max(0,energy-limit)}
}
// One thing is hit once and then not again for a moment.
function ready(arena,boat,thing){
  const {hits}=boat.helm,now=arena.time
  if(hits.get(thing)?.until>now)return false
  hits.set(thing,{until:now+PAUSE,surplus:false})
  return true
}
// The bow is stiffer than the side.
const softness=boat=>{
  const along=(at.x-boat.p.x)*Math.cos(boat.yaw)-(at.z-boat.p.z)*Math.sin(boat.yaw)
  return Math.abs(along)>boat.s.x*.42?.8:1
}
function crash(arena,boat,energy,weight){
  const loss=Math.sqrt(energy)*CRUSH*weight*softness(boat)
  if(loss<boat.maxHp*.004)return
  const heavy=loss>9||loss>boat.maxHp*.3
  arena.emit('crumple',struck.copy(at).clone(),clamp(Math.sqrt(energy)*.05,1,7),n.clone())
  // Nobody is paid for the ship under their own feet.
  const own=arena.physics.driven===boat
  const work=()=>strikeBoat(arena,boat,at.clone(),n.clone(),loss,heavy?clamp(loss*.3,4,14):0,loss>boat.maxHp*.9)
  if(own)blame(arena,true,work)
  else work()
}
// Fenders and plating along a wall.
function rub(arena,boat,speed){
  const {helm}=boat
  if(helm.rubbed>arena.time)return
  helm.rubbed=arena.time+.7
  arena.emit('creak',at.clone(),clamp(1+speed*2,1,4),n.clone(),boat)
}

// --- what can move or break -----------------------------------------------------

// A few boxes for the whole ship: its hull, and what stands on deck, joined
// wherever that leaves no large gaps.
function fenders(boat){
  if(boat.helm.outline===boat.hulls)return boat.helm.fenders
  boat.helm.outline=boat.hulls
  const boxes=boat.hulls.filter(({s})=>s.x>1&&s.z>1).map(({p,s})=>({lo:p.clone().addScaledVector(s,-.5),hi:p.clone().addScaledVector(s,.5)}))
  const volume=b=>(b.hi.x-b.lo.x)*(b.hi.y-b.lo.y)*(b.hi.z-b.lo.z)
  for(let i=0;i<boxes.length;i++)for(let k=i+1;k<boxes.length;k++){
    const a=boxes[i],b=boxes[k],both={lo:a.lo.clone().min(b.lo),hi:a.hi.clone().max(b.hi)}
    if(volume(both)>1.12*(volume(a)+volume(b)))continue
    boxes[i]=both
    boxes.splice(k,1)
    k=i
  }
  return boat.helm.fenders=boxes.map(({lo,hi})=>({p:lo.clone().add(hi).multiplyScalar(.5),s:hi.clone().sub(lo).multiplyScalar(.5)}))
}
function candidates(arena,boat){
  const {physics}=arena,{s,make,yaw,p}=boat
  const cos=Math.abs(Math.cos(yaw)),sin=Math.abs(Math.sin(yaw))
  middle.set(p.x,WATER+(boat.raise||0)+make.tall*.5,p.z)
  half.set((s.x*cos+s.z*sin)*.5+1,make.tall*.5+1.5,(s.x*sin+s.z*cos)*.5+1)
  found.length=0
  physics.scene.collidersWithAabbIntersectingAabb(middle,half,c=>{
    const owner=physics.targets.get(c.handle)
    if(owner&&owner!==boat&&(solidKinds[owner.kind]&&!owner.rubble||owner.military&&owner.body)&&!owner.under)found.push(c)
    return true
  })
  // The solver finds them in an order that depends on everything else in the world. How
  // much way a ship loses in a bridge must not: first come those that were built first.
  return found.length>1?found.sort(byAge):found
}
const byAge=(a,b)=>a.handle-b.handle
function againstThings(arena,boat){
  const {physics}=arena
  physics.sync()
  for(const c of candidates(arena,boat)){
    const owner=physics.targets.get(c.handle)
    if(!owner)continue
    let deepest=0
    for(const {p,s} of fenders(boat)){
      cube.halfExtents.x=s.x;cube.halfExtents.y=s.y;cube.halfExtents.z=s.z
      middle.copy(p).applyQuaternion(boat.q).add(boat.p)
      const hit=c.contactShape(cube,middle,boat.q,0)
      if(!hit||hit.distance>=deepest)continue
      deepest=hit.distance
      at.copy(hit.point1)
      n.copy(hit.normal1)
    }
    if(deepest<0)contact(arena,boat,owner,c,-deepest)
  }
}
function contact(arena,boat,owner,collider,depth){
  // A deck above and a deck below push up or down. The way out is back.
  const flat=Math.hypot(n.x,n.z)
  if(flat>.4)n.set(n.x/flat,0,n.z/flat)
  else{
    pointSpeed(boat,n)
    if(n.lengthSq()<1e-4)n.set(boat.p.x-at.x,0,boat.p.z-at.z)
    else n.negate()
    n.normalize()
    depth=Math.min(depth,.3)
  }
  if(owner.kind==='bridge'||owner.kind==='structure')return againstBridge(arena,boat,owner,collider,depth)
  // The ramp of a landing craft is a body of its own, and shows its own holes.
  const skin=owner
  if(owner.ship)owner=owner.ship
  const rec=boat.helm.hits.get(owner)
  boat.p.addScaledVector(n,depth*(owner.mass>boat.mass*4?1:owner.mass/(owner.mass+boat.mass)))
  const {speed,energy}=meet(boat,1,owner.mass?owner:null)
  if(speed<GENTLE||rec?.until>arena.time)return speed>.3&&rub(arena,boat,speed)
  ready(arena,boat,owner)
  crash(arena,boat,energy,.6)
  if(owner.kind==='boat')return ramBoat(arena,owner,energy,skin)
  // Everything else that floats or drives has points of its own.
  arena.response?.damage?.(owner,at.clone(),Math.sqrt(energy)*3,n.clone().negate())
}
function ramBoat(arena,other,energy,skin){
  if(!other.afloat)return
  const loss=Math.sqrt(energy)*CRUSH
  other.spin.x+=Math.sign((at.x-other.p.x)*Math.sin(other.yaw)+(at.z-other.p.z)*Math.cos(other.yaw))*.12*Math.min(1,loss/other.maxHp)
  strikeBoat(arena,other,at.clone(),n.clone().negate(),loss,loss>9?clamp(loss*.3,4,14):0,loss>other.maxHp,skin)
}
// A bridge takes what a hull can give, blow after blow. A ship with more than that
// goes on through what it broke, and grinds to a halt at what still stands.
function againstBridge(arena,boat,u,collider,depth){
  const {helm}=boat,rec=helm.hits.get(u),stands=u.standing
  if(!stands)return
  if(rec?.until>arena.time){
    if(rec.surplus)return
    boat.p.addScaledVector(n,depth)
    return meet(boat)
  }
  const speed=-pointSpeed(boat,half).dot(n),[k]=give(boat),energy=speed>0?.5*speed*speed/k:0
  if(speed<GENTLE*.6||energy<3){
    boat.p.addScaledVector(n,depth)
    meet(boat)
    return
  }
  const ram=helm.ram??={kind:'boat',active:true,mass:0},pace=Math.max(3.6,speed),blow=at.clone(),out=n.clone()
  ram.mass=2*energy/(pace*pace)
  if(u.kind==='structure')arena.structures?.ram(u,ram,blow,out,pace)
  else bridgeImpact(arena,u,ram,blow,out,pace)
  at.copy(blow)
  n.copy(out)
  const broke=!arena.physics.targets.has(collider.handle)||!u.standing
  const {energy:spent,left}=meet(boat,1,null,ABSORB)
  helm.hits.set(u,{until:arena.time+PAUSE,surplus:broke||left>ABSORB*.05})
  if(!broke&&!left)boat.p.addScaledVector(n,depth)
  crash(arena,boat,spent,broke?.18:.28)
}

// Rafts, swimmers and planks go round the hull with the bow wave.
function partFlotsam(arena,boat){
  const {p,s,yaw,v,oval}=boat,cos=Math.cos(yaw),sin=Math.sin(yaw)
  for(const o of arena.flotsam){
    if(o.waiting||o.lift>.5)continue
    const dx=o.p.x-p.x,dz=o.p.z-p.z
    if(Math.abs(dx)+Math.abs(dz)>s.x+8)continue
    const lx=dx*cos-dz*sin,lz=dx*sin+dz*cos,gap=sideAt(clamp(lx,-s.x*.499,s.x*.499),s.x,s.z,oval)+o.radius*.8-Math.abs(lz)
    if(gap<=0||Math.abs(lx)>s.x*.5+o.radius)continue
    const side=Math.sign(lz)||1
    o.p.x+=sin*side*gap*.35
    o.p.z+=cos*side*gap*.35
    o.v.x=v.x*.45+sin*side*1.6
    o.v.z=v.z*.45+cos*side*1.6
  }
}

export function touch(arena,boat){
  if(!boat.body)return
  againstShore(arena,boat)
  againstThings(arena,boat)
  if(arena.flotsam?.length)partFlotsam(arena,boat)
}
