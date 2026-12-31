import R from '@dimforge/rapier3d-simd-compat'
import {vec} from './common.js'
import {isTruck} from './automotive-parts.js'

// A wreck or an abandoned car right across the way does not stop a siren for
// good. Whoever has waited behind one and finds no room beside it puts the
// bumper against it and pushes it on at walking pace, until it slides away to
// one side. A tanker or the rubble of a house is left alone, and so is somebody
// still at the wheel, unless he has held the siren up for too long: two drivers
// who turned round nose to nose never get out of each other's way.
//
// Seconds until a driver tries that, its speed, how much faster than the car he
// may be, and how deep the bumper may press into the coachwork. With the car
// jammed against something it gets no deeper than that, and he has to stop: a
// guided vehicle would squeeze it through any wall.
const PATIENCE=1.4,SLOW=3,STRONG=3.8,EASE=1.1,PAST=2.6,BITE=.035
// Squeezed between a bumper and another wreck a car would jump out like a stone
// from under a wheel. It gets no faster than this.
const LOOSE=4.4
// A patrol car moves any car. Beyond that a share of the own weight.
const LIGHT=2.1,SHARE=.35,HEAVY=9
const REACH=2.5,CLOSE=.3
// Seconds after which a driver counts as helpless. On a bridge nobody is pushed.
const HELPLESS=7
const helpless=(a,u)=>u.route?.waiting>HELPLESS&&a.speed>0&&!(a.velocity>.1)&&!a.quay&&!a.span
const axis=[{x:0,z:0},{x:0,z:0},{x:0,z:0},{x:0,z:0}]
const long=vec(),wide=vec(),tall=vec()
const push={speed:0,room:Infinity,car:null,others:[]}

export function releaseShove(){
  push.car=null
  push.others.length=0
}

// Can this unit move that? The search for a way counts it as lost time only.
export const pushable=(a,u)=>a.vehicle&&!isTruck(a)&&!!a.body&&(a.active||a.abandoned||helpless(a,u))&&a.fuse==null&&!a.tyres&&
  a.mass<=Math.max(LIGHT,u.mass*SHARE)

function frame(q){
  wide.set(1,0,0).applyQuaternion(q)
  tall.set(0,1,0).applyQuaternion(q)
  long.set(0,0,1).applyQuaternion(q)
}
function unitAxes(fx,fz){
  axis[0].x=fx;axis[0].z=fz
  axis[1].x=-fz;axis[1].z=fx
  // The car may lie on its side: then its length still points somewhere.
  const lies=Math.hypot(long.x,long.z)>.3?long:wide,n=Math.hypot(lies.x,lies.z)
  axis[2].x=lies.x/n;axis[2].z=lies.z/n
  axis[3].x=-axis[2].z;axis[3].z=axis[2].x
}
const extent=(n,s)=>(Math.abs(wide.x*n.x+wide.z*n.z)*s.x+Math.abs(tall.x*n.x+tall.z*n.z)*s.y+
  Math.abs(long.x*n.x+long.z*n.z)*s.z)*.5

// Metres that a vehicle can go straight on until its box meets that of a car.
// Infinity when it gets past.
export function roomTo(u,fx,fz,half,width,a){
  frame(a.q)
  unitAxes(fx,fz)
  let enter=-Infinity,leave=Infinity
  for(const n of axis){
    const along=fx*n.x+fz*n.z,d=(a.p.x-u.p.x)*n.x+(a.p.z-u.p.z)*n.z
    const reach=extent(n,a.s)+Math.abs(along)*half+Math.abs(fz*n.x-fx*n.z)*width
    if(Math.abs(along)<1e-3){
      if(Math.abs(d)>=reach)return Infinity
      continue
    }
    const one=(d-reach)/along,two=(d+reach)/along
    enter=Math.max(enter,Math.min(one,two))
    leave=Math.min(leave,Math.max(one,two))
  }
  return enter>=leave||leave<=0?Infinity:enter
}

// How deep the real hulls are in each other after the last step, in the way that
// the unit is going. Whatever scrapes along its side does not hold it up.
const near=[],FACING=.45
function pressed(physics,u,a,p){
  const {narrowPhase:narrow,bodies}=physics.scene
  let deep=0
  for(const {handle} of a.colliders){
    near.length=0
    narrow.contactPairsWith(handle,h=>near.push(h))
    for(const h of near)if(physics.targets.get(h)===u)narrow.contactPair(handle,h,bodies,m=>{
      const n=m.normal()
      if(Math.abs(n.x*p.fx+n.z*p.fz)>FACING)for(let i=0;i<m.numContacts();i++)deep=Math.max(deep,-m.contactDist(i))
    })
  }
  return deep
}

// Nothing holds a car to the bumper that pushes it. Otherwise it wedges itself
// between that and a railing, and no force gets it out again. Knocked loose, a unit
// gets new colliders, so this never makes it slide.
function polish(u){
  for(const c of u.colliders??[]){
    c.setFriction(0)
    c.setFrictionCombineRule(R.CoefficientCombineRule.Min)
  }
}

function calm(body,{x,y,z}){
  const fast=Math.hypot(x,z)
  if(fast>LOOSE)body.setLinvel(tall.set(x*LOOSE/fast,Math.min(y,1),z*LOOSE/fast),true)
}

// Takes the cars that are pushed out of `near`, the list of obstacles. Returns
// the speed and the room for this step, the car against the bumper and the others
// that could be pushed, or null when nothing is.
export function shove(arena,u,r,list,p,dt){
  if(r.travel>=r.lead||r.skid)return null
  if(!(r.travel<r.shove)){
    const a=r.block?.a
    if(!(r.waiting>PATIENCE||r.pressing)||!a||!pushable(a,u))return null
    r.shove=r.travel+2*r.half+REACH+2*r.block.x+2*r.block.z
    polish(u)
    // From here on he is no longer driving, or he would count as one again as
    // soon as the unit moves.
    if(!a.active&&!a.abandoned)arena.activate(a)
  }
  r.pressing=false
  push.speed=u.mass>HEAVY?STRONG:SLOW
  push.room=Infinity
  releaseShove()
  let kept=0
  for(const h of list){
    const {a}=h
    if(!pushable(a,u)){list[kept++]=h;continue}
    const room=roomTo(u,p.fx,p.fz,r.half,r.width,a)
    if(room<CLOSE&&room>-CLOSE){
      r.pressing=true
      push.car=h
    }else push.others.push(h)
    // What the front has passed no longer matters.
    if(room>REACH||(a.p.x-u.p.x)*p.fx+(a.p.z-u.p.z)*p.fz<0)continue
    if(room<CLOSE&&!a.active)arena.activate(a)
    const v=a.active?a.body.linvel():null,pace=v?Math.max(0,v.x*p.fx+v.z*p.fz):0
    if(v)calm(a.body,v)
    const deep=room>CLOSE?0:pressed(arena.physics,u,a,p)
    push.speed=Math.min(push.speed,pace+(room<-CLOSE&&!deep?PAST:EASE))
    push.room=Math.min(push.room,Math.max(0,pace*dt+(room>CLOSE?room:BITE-deep)))
  }
  list.length=kept
  return push
}
