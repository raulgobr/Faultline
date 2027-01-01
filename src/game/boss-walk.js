import {Euler,Matrix4} from 'three'
import {vec,quat,clamp} from './common.js'
import {THIGH,SHIN,ANKLE,HIPS} from './boss-mesh.js'
import {poseRam} from './boss-model.js'
import {groundAt as streetAt,onLand} from './world.js'

// How Goliath walks. The feet stand still on whatever is under them, one pair across
// the corners swings while the other carries, and the hull follows its feet like a
// heavy load on springs. Nothing here waits for the solver, so it never gets stuck.
export const BED=-9               // the floor of the harbour under its feet
export const RIDE=12.5            // from the ground to the middle of the hull
export const PACE=4.4
const SIDE=7.4,LENGTH=8.6         // a foot at rest, from the middle of the hull
const SWING=1.28,LIFT=2.7         // seconds and metres of one step
const TURN=.3,EASE=.34            // rad/s, and how fast that builds up
const GAIN=1.5                    // m/s²
export const REACH=(THIGH+SHIN)*.985
const APART=5.5                   // between the middles of two feet
const HALT=.12                    // seconds on the ground at least
const LEAD=1.72,STAGGER=.34       // how far ahead a foot comes down, and when the next one lifts
const LATE=2.6,EARLY=5.5          // metres behind and ahead of where it belongs
// Springs of the hull: stiffness and damping for height, tilt and sway.
const HEAVE=[5.6,3.5],TILT=[7,3.6],SWAY=[4.4,3.2]
const corner=i=>[i&1?1:-1,i&2?1:-1]
const POLES=HIPS.map((_,i)=>{const [x,z]=corner(i);return vec(x*.6,.46,z*.62).normalize()})

const spot=vec(),speed=vec(),hip=vec(),bone=vec(),aside=vec(),across=vec(),outer=vec(),before=vec()
const turned=new Euler(0,0,0,'YXZ'),basis=new Matrix4()
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))

// Where a foot wants to be under the hull, on the plane of the street.
function home(w,i,out){
  const [sx,sz]=corner(i),x=sx*SIDE,z=sz*LENGTH,c=Math.cos(w.yaw),s=Math.sin(w.yaw)
  return out.set(w.at.x+x*c+z*s,0,w.at.z-x*s+z*c)
}
// How fast that place moves over the ground.
function drift(w,p,out){
  return out.set(-Math.sin(w.yaw)*w.speed+w.spin*(p.z-w.at.z),0,-Math.cos(w.yaw)*w.speed-w.spin*(p.x-w.at.x))
}

// What a foot can stand on. Towers and tracks are not part of it, those give way.
const FIRM={ground:true,ruin:true,bridge:true}
const STATIC=(1<<16)|1,SKY=26,down=vec(0,-1,0),high=vec()
let owners=null
const firm=c=>!!FIRM[owners.get(c.handle)?.kind]
export function groundAt(arena,x,z){
  const {physics}=arena,sky=SKY+Math.max(0,streetAt(x,z))
  high.set(x,sky,z)
  if(!physics?.first)return onLand(x,z)?arena.streetHeight?.(high)??0:BED
  owners=physics.targets
  const hit=physics.first(high,down,sky-BED,STATIC,null,firm,true)
  owners=null
  return hit?sky-hit.timeOfImpact:onLand(x,z)?arena.streetHeight(high):BED
}

// The edge of a quay carries nobody.
const steady=(x,z)=>onLand(x,z)?onLand(x,z,2.1):!(onLand(x+2,z)||onLand(x-2,z)||onLand(x,z+2)||onLand(x,z-2))
const inTower=(towers,x,z,margin)=>{
  for(const b of towers)if(b.rows.length&&Math.abs(x-b.x)<b.w*.5+margin&&Math.abs(z-b.z)<b.d*.5+margin)return true
  return false
}
const offsets=[[0,0],[0,-2.3],[0,2.3],[-2,0],[2,0],[0,-4.3],[0,4.3],[-2,-2.3],[2,-2.3]]
// The place next to the wanted one where the foot stands best. `sx` turns the first
// offset towards the middle of the street.
function foothold(boss,i,p){
  const {walk:w,model}=boss,c=Math.cos(w.yaw),s=Math.sin(w.yaw),[sx]=corner(i)
  const {x,z}=p
  for(const [a,b] of offsets){
    const u=x+a*sx*c+b*s,v=z-a*sx*s+b*c
    if(!steady(u,v)||inTower(boss.towers,u,v,2.7))continue
    if(model.legs.some((leg,k)=>k!==i&&Math.hypot(leg.ground.x-u,leg.ground.z-v)<APART))continue
    if(boss.occupied?.(u,v))continue
    return p.set(u,0,v)
  }
  return p
}

function step(boss,i){
  const {walk:w,model,arena}=boss,leg=model.legs[i]
  home(w,i,spot)
  drift(w,spot,speed)
  const time=SWING*(leg.broken?1.4:1),lead=time*LEAD
  spot.addScaledVector(speed,lead)
  const {x,z}=spot
  foothold(boss,i,spot)
  leg.slack=Math.hypot(spot.x-x,spot.z-z)
  leg.from.copy(leg.ground)
  leg.to.copy(spot).setY(groundAt(arena,spot.x,spot.z))
  const climb=Math.abs(leg.to.y-leg.from.y)
  leg.time=time*(1+Math.min(.7,climb*.06))
  leg.lift=(leg.broken?.8:LIFT)+Math.min(1.4,climb*.12)
  leg.turnFrom=leg.yaw
  leg.t=0
  leg.planted=leg.pressed=leg.stamp=false
}
// Lifts a foot high and brings it down as hard as it can, see boss-shots.js.
export const STAMP=1.7,FALLS=.8   // seconds, and the share of them until it comes down
export function stampAt(boss,i,p){
  const leg=boss.model.legs[i]
  leg.from.copy(leg.ground)
  leg.to.copy(foothold(boss,i,spot.copy(p)))
  leg.to.y=groundAt(boss.arena,leg.to.x,leg.to.z)
  Object.assign(leg,{time:STAMP,lift:6.2,turnFrom:leg.yaw,t:0,planted:false,pressed:false,stamp:true})
}
// How far a foot is behind the place under the hull that it belongs to, 1 when it is
// time to lift it. One that has just been set down in front of that has time.
function lag(w,leg,i,moving){
  home(w,i,spot)
  drift(w,spot,speed)
  const x=leg.ground.x-spot.x,z=leg.ground.z-spot.z,v=Math.hypot(speed.x,speed.z)
  if(!moving||v<.3)return Math.max(0,Math.hypot(x,z)-leg.slack)/.9
  const along=(x*speed.x+z*speed.z)/v,aside=(x*speed.z-z*speed.x)/v
  return Math.max(0,Math.hypot(aside,along<0?along:Math.max(0,along-EARLY))-leg.slack*.7)/LATE
}
// The next foot to lift: the one that is furthest behind, as long as both of its
// neighbours carry and the one across the corner is well on its way. A neighbour that
// is even later goes first, or two feet would keep the other two waiting for ever.
function gait(boss,dt){
  const {walk:w,model:{legs}}=boss,moving=Math.abs(w.speed)>.3||Math.abs(w.spin)>.03
  if(w.kneeling)return
  for(let i=0;i<4;i++)legs[i].late=legs[i].planted?lag(w,legs[i],i,moving):0
  let best=-1,most=1
  for(let i=0;i<4;i++){
    const leg=legs[i],a=legs[i^1],b=legs[i^2],across=legs[i^3]
    if(!leg.planted)continue
    leg.rest-=dt
    if(leg.rest>0||leg.late<=most||!a.planted||!b.planted||!across.planted&&across.t<STAGGER)continue
    if(a.late>leg.late+.15||b.late>leg.late+.15)continue
    most=leg.late
    best=i
  }
  if(best>=0)step(boss,best)
}
// Slowly up, across, and down with all its weight.
function swing(boss,i,dt){
  const {walk:w}=boss,leg=boss.model.legs[i]
  leg.t=Math.min(1,leg.t+dt/leg.time)
  if(leg.t>.86&&!leg.pressed){leg.pressed=true;boss.press?.(leg)}
  const {t,from,to}=leg,along=smooth((t-.1)/.8),up=to.y>from.y?smooth(t/.55):smooth((t-.42)/.55)
  const u=Math.pow(t,.8),high=leg.stamp?t<FALLS?smooth(t/.6):1-((t-FALLS)/(1-FALLS))**2:4*u*(1-u)
  leg.ground.lerpVectors(from,to,along).setY(from.y+(to.y-from.y)*up+leg.lift*high)
  leg.yaw=leg.turnFrom+wrap(w.yaw-leg.turnFrom)*along
  leg.tip=(leg.broken?.1:.26)*Math.sin(Math.PI*Math.min(1,t*1.15))
  if(t<1)return
  leg.ground.copy(to)
  leg.planted=true
  leg.tip=0
  leg.rest=HALT
  // The hull drops onto the leg that has just taken the load.
  const [sx,sz]=corner(i)
  w.vy-=.42
  w.vroll-=sx*.028
  w.vpitch+=sz*.02
  if(leg.stamp){w.vy-=1.4;w.vpitch+=sz*.08}
  boss.tread?.(leg,i)
  leg.stamp=false
}

const spring=(x,v,goal,[k,c],dt)=>v+(k*(goal-x)-c*v)*dt
function carry(boss,dt){
  const {walk:w,model:{legs}}=boss
  let low=Infinity,top=-Infinity,sum=0,front=0,right=0,x=0,z=0,n=0,sagX=0,sagZ=0
  for(let i=0;i<4;i++){
    const leg=legs[i],[sx,sz]=corner(i),y=leg.planted?leg.ground.y:leg.t>.3?leg.to.y:leg.from.y
    low=Math.min(low,y);top=Math.max(top,y)
    sum+=y;front-=y*sz;right+=y*sx
    if(leg.planted){x+=leg.ground.x;z+=leg.ground.z;n++}
    if(leg.broken){sagX+=sx;sagZ+=sz}
  }
  // Never so low that a knee folds up completely, never so high that a leg hangs.
  const goal=clamp(sum*.25+w.ride,top+Math.min(8.2,w.ride-1),low+17.5)
  w.vy=spring(w.y,w.vy,goal,HEAVE,dt)
  w.y+=w.vy*dt
  const [leanX,leanZ]=w.lean,pitch=Math.atan(front*.5/(LENGTH*2))*.5+sagZ*.05-w.push*.012+leanZ,
    roll=Math.atan(right*.5/(SIDE*2))*.5-sagX*.055-leanX
  w.vpitch=spring(w.pitch,w.vpitch,pitch,TILT,dt)
  w.vroll=spring(w.roll,w.vroll,roll,TILT,dt)
  w.pitch+=w.vpitch*dt
  w.roll+=w.vroll*dt
  const gx=n?clamp((x/n-w.at.x)*.24,-.9,.9):0,gz=n?clamp((z/n-w.at.z)*.24,-.9,.9):0
  w.vsx=spring(w.sx,w.vsx,gx,SWAY,dt)
  w.vsz=spring(w.sz,w.vsz,gz,SWAY,dt)
  w.sx+=w.vsx*dt
  w.sz+=w.vsz*dt
}

// The knee between a hip and an ankle, bent towards the pole.
function bend(leg,pole){
  bone.subVectors(leg.ankle,hip)
  const d=clamp(bone.length(),SHIN-THIGH+.05,REACH)
  bone.normalize()
  aside.copy(pole).addScaledVector(bone,-pole.dot(bone)).normalize()
  const c=(THIGH*THIGH+d*d-SHIN*SHIN)/(2*THIGH*d),s=Math.sqrt(Math.max(0,1-c*c))
  leg.knee.copy(hip).addScaledVector(bone,THIGH*c).addScaledVector(aside,THIGH*s)
}
// A limb hangs down from `top`. Its x axis stands across the plane of the leg.
function limb(o,top,end){
  bone.subVectors(top,end).normalize()
  across.crossVectors(bone,aside).normalize()
  outer.crossVectors(across,bone)
  o.q.setFromRotationMatrix(basis.makeBasis(across,bone,outer))
  o.p.copy(top)
}
export function poseLegs(boss){
  const {hull,legs}=boss.model,w=boss.walk
  for(let i=0;i<4;i++){
    const leg=legs[i]
    hip.copy(leg.hip).applyQuaternion(hull.q).add(hull.p)
    leg.ankle.copy(leg.ground).y+=ANKLE-w.sunk
    bend(leg,outer.copy(POLES[i]).applyQuaternion(w.upright??hull.q))
    limb(leg.thigh,hip,leg.knee)
    limb(leg.shin,leg.knee,leg.ankle)
    // The ankle gives a little when the pole of the knee is out of reach.
    leg.ankle.copy(bone.set(0,-SHIN,0).applyQuaternion(leg.shin.q)).add(leg.knee)
    leg.foot.p.copy(leg.planted?leg.ground:leg.ankle)
    if(leg.planted)leg.foot.p.y+=ANKLE-w.sunk
    leg.foot.q.setFromEuler(turned.set(-leg.tip,leg.yaw,0))
    const cos=clamp(across.set(0,1,0).applyQuaternion(leg.thigh.q).dot(outer.set(0,1,0).applyQuaternion(leg.shin.q)),-1,1)
    poseRam(leg.thigh,THIGH,Math.acos(cos))
  }
}

export function poseHull(boss){
  const w=boss.walk,{hull}=boss.model
  hull.p.set(w.at.x+w.sx,w.y-w.sunk,w.at.z+w.sz)
  hull.q.setFromEuler(turned.set(w.pitch,w.yaw,w.roll))
  poseLegs(boss)
}
// `at` is the place between its feet, `sunk` how far it is still under the harbour.
export function createWalk(){
  return {at:vec(),yaw:0,spin:0,speed:0,push:0,y:RIDE,vy:0,ride:RIDE,pitch:0,vpitch:0,roll:0,vroll:0,sx:0,vsx:0,sz:0,vsz:0,kneeling:false,lean:[0,0],upright:null,way:0,sunk:0}
}
// Puts it down somewhere, on all four feet.
export function standAt(boss,x,z,yaw,y=null){
  const w=boss.walk=Object.assign(createWalk(),{yaw})
  w.at.set(x,0,z)
  boss.model.legs.forEach((leg,i)=>{
    Object.assign(leg,{ground:vec(),from:vec(),to:vec(),t:1,time:1,lift:0,rest:0,tip:0,slack:0,late:0,yaw,turnFrom:yaw,planted:true,broken:false})
    home(w,i,leg.ground)
    leg.ground.y=groundAt(boss.arena,leg.ground.x,leg.ground.z)
  })
  const sum=boss.model.legs.reduce((s,leg)=>s+leg.ground.y,0)
  w.y=y??sum*.25+RIDE
  poseHull(boss)
}

// One step of the walk. `heading` is the direction it wants to face, `pace` in m/s.
export function advanceWalk(boss,dt,heading,pace){
  const w=boss.walk,{legs}=boss.model
  if(w.kneeling)pace=heading=0
  const off=w.kneeling?0:wrap(heading-w.yaw),crippled=legs.some(a=>a.broken)
  const turn=clamp(off*.9,-TURN,TURN)*(crippled?.6:1)
  w.spin+=clamp(turn-w.spin,-EASE*dt,EASE*dt)
  // It does not walk off before it faces the right way, nor away from a foot.
  let tight=0
  for(const leg of legs)if(leg.planted)tight=Math.max(tight,hip.copy(leg.hip).applyQuaternion(boss.model.hull.q).add(boss.model.hull.p).distanceTo(leg.ankle))
  const free=clamp((REACH+.1-tight)/1.1,0,1)
  const goal=pace*clamp(Math.cos(off)*1.5-.5,0,1)*(crippled?.5:1)*free
  w.push=clamp((goal-w.speed)*2,-GAIN*1.6,GAIN)
  w.speed+=w.push*dt
  w.yaw=wrap(w.yaw+w.spin*dt*Math.max(.35,free))
  w.at.x-=Math.sin(w.yaw)*w.speed*dt
  w.at.z-=Math.cos(w.yaw)*w.speed*dt
  w.way+=Math.abs(w.speed)*dt
  gait(boss,dt)
  for(let i=0;i<4;i++)if(!legs[i].planted)swing(boss,i,dt)
  carry(boss,dt)
  poseHull(boss)
}

// Hands the new places to the solver, which moves the bodies there in its next step.
export function follow(boss,dt){
  for(const o of boss.model.bodies){
    if(!o.body)continue
    before.copy(o.body.translation())
    o.v.subVectors(o.p,before).divideScalar(dt)
    o.body.setNextKinematicTranslation(o.p)
    o.body.setNextKinematicRotation(o.q)
  }
}
export const hang=(parent,joint,out)=>out.copy(joint).applyQuaternion(parent.q).add(parent.p)
