import {PITCH,vec} from './common.js'
import {streetNear} from './street-net.js'
import {pavement} from './crowd-routing.js'
import * as roads from './dispatch.js'
import {LANE} from './corridor.js'
import {above} from './terrain-contact.js'

// Where an ambulance stops, and how it gets away again.

// Metres that it keeps from flames, and from a building that is about to fall.
const HEAT=15,FALL=34,PATIENCE=30
function keepOff(out,p,r){
  const dx=out.x-p.x,dz=out.z-p.z,d=Math.sqrt(dx*dx+dz*dz)
  if(d>=r)return
  if(d<.1){out.x=p.x+r;return}
  out.x=p.x+dx/d*r
  out.z=p.z+dz/d*r
}
// The place to drive to for whoever lies at `p`, or null while it is too early.
export function berth(arena,site,p,out){
  const t=arena.time,zones=arena.crowd?.danger?.zones??[],fires=arena.fx?.fires??[]
  out.copy(p)
  for(let round=0;round<3;round++){
    for(const zone of zones){
      if(zone.leanUntil<=t||!zone.contains(out.x,out.z)&&zone.away(out)>zone.half+FALL)continue
      if(t<site.since+PATIENCE)return null
      keepOff(out,zone.p,zone.half+FALL+4)
    }
    for(const f of fires)if(f.life>0&&above(f.p)<12)keepOff(out,f.p,f.r+HEAT)
  }
  return out
}

// Out of the city over a bridge, if the road planner knows a way.
export function goOut(arena,u){
  if(roads.homeward?.(arena,u)){
    u.leaving=true
    return true
  }
  return goOn(arena,u)
}

// Straight on along this street, from the bay into the lane. The next leg
// starts where this one ends. False at the end of the street.
const LEG=150,LEAST=24,MERGE=26
const CRUISE=14,ACCEL=3.6,BRAKE=7.5
export function goOn(arena,u){
  if(u.dislodged)return false
  const {x,y,z,w}=u.q,hx=-2*(x*z+w*y),hz=2*(x*x+y*y)-1
  const f=Math.abs(hx)>Math.abs(hz)?{x:Math.sign(hx),z:0}:{x:0,z:Math.sign(hz)}
  if(hx*f.x+hz*f.z<.97)return false
  const {low,high}=streetNear(f.x?1:0,u.p.x,u.p.z,arena.areas??[]),far=(f.x+f.z>0?high:-low)+5
  const length=Math.min(LEG,far-u.p.x*f.x-u.p.z*f.z)
  if(length<LEAST)return false
  const middle=v=>Math.round(v/PITCH)*PITCH
  const shift=LANE-(f.x?(u.p.z-middle(u.p.z))*f.x:(middle(u.p.x)-u.p.x)*f.z)
  const start={x:u.p.x,z:u.p.z},end={x:start.x+f.x*length,z:start.z+f.z*length}
  const goal={x:end.x-f.z*shift,z:end.z+f.x*shift}
  u.route={first:f,last:f,start,end,goal,target:goal,enter:0,exit:0,radius:1,length,shift,
    merge:Math.abs(shift)>.05?MERGE:0,mergeAt:.5,half:u.s.z*.5,width:u.s.x*.5,
    travel:0,cruise:CRUISE,accel:ACCEL,brake:BRAKE,cooldown:0,waiting:0}
  u.stopped=u.reversing=false
  return true
}

// Out of a vehicle that lies on its side or its roof: two places beside it
// where there is room to stand, or null for now.
export function exits(crowd,u){
  const axis=vec(0,0,1).applyQuaternion(u.q).setY(0),reach=Math.max(u.s.x,u.s.y)*.5+.6,free=[]
  if(axis.lengthSq()<.1)axis.set(1,0,0)
  axis.normalize()
  for(const along of [-1.9,0,1.9])for(const side of [-1,1]){
    const p=vec(u.p.x+axis.x*along+axis.z*side*reach,0,u.p.z+axis.z*along-axis.x*side*reach)
    p.y=pavement(p.x,p.z,crowd.arena.craters)
    if(crowd.exitBlocked(p,.52,u))continue
    free.push(p)
    if(free.length===2)return free
  }
  return null
}
