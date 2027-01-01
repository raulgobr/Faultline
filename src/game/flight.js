import {NATURE} from './world.js'
import {heightAt} from './terrain.js'
import {inCountry} from './terrain-contact.js'

// Metres above a mountain that keep it clear of the trees, and between two looks at it.
const TREES=24,LOOKS=9

// Count distinct obstructed sectors of the orbit. A passing vehicle or
// one short occlusion cannot repeatedly push an aircraft off its patrol.
export function adjustOrbit(u,dt,target,blocked){
  const sweep=u.sweep??={radius:u.radius,turn:u.turn,goal:u.radius,rate:u.turn,
    elapsed:0,blind:0,separation:Math.PI,passes:0,center:target.clone()}
  const gain=1-Math.exp(-dt*.68)
  u.radius+=(sweep.goal-u.radius)*gain
  u.turn+=(sweep.rate-u.turn)*gain
  sweep.elapsed+=dt
  if(sweep.elapsed<.42)return
  const arc=Math.abs(u.turn)*sweep.elapsed
  sweep.elapsed=0
  if(sweep.center.distanceToSquared(target)>48**2){
    sweep.center.copy(target)
    sweep.blind=sweep.passes=0
  }
  sweep.separation+=arc
  sweep.blind=blocked()?sweep.blind+arc:0
  if(sweep.blind<.24||sweep.separation<1.65)return
  sweep.separation=sweep.blind=0
  if(++sweep.passes<2)return
  sweep.passes=0
  sweep.wide=!sweep.wide
  // Keep the original direction and stay within the assigned 10 m lane.
  sweep.goal=sweep.radius+(sweep.wide?3.7:-3.7)
  sweep.rate=sweep.turn*(sweep.wide?.89:1.13)
}

// The higher orbit yields vertically where adjacent paths are about to
// cross. Predict closest approach from actual velocities, including turns.
export function separationFloor(u,units){
  let floor=0
  for(const a of units){
    if(a.kind!=='helicopter'||a.hp<=0||a.failing||!(a.band<u.band))continue
    const x=a.p.x-u.p.x,z=a.p.z-u.p.z,vx=a.v.x-u.v.x,vz=a.v.z-u.v.z
    const t=Math.max(0,Math.min(1.65,-(x*vx+z*vz)/Math.max(.01,vx*vx+vz*vz)))
    if((x+t*vx)**2+(z+t*vz)**2<20**2)floor=Math.max(floor,a.p.y+9+Math.max(0,a.v.y)*t)
  }
  return floor
}

// Distance to entry along a horizontal course, with a swept clearance
// envelope wide enough for a banked rotor, tail and a little braking margin.
function entry(x,z,dx,dz,bx,bz,hx,hz){
  const ax=bx-x, az=bz-z
  let start=0,end=Infinity
  if(Math.abs(dx)<1e-6){
    if(Math.abs(ax)>hx)return Infinity
  }else{
    const tx=ax/dx,rx=hx/Math.abs(dx)
    start=Math.max(start,tx-rx)
    end=tx+rx
  }
  if(Math.abs(dz)<1e-6){
    if(Math.abs(az)>hz)return Infinity
  }else{
    const tz=az/dz,rz=hz/Math.abs(dz)
    start=Math.max(start,tz-rz)
    end=Math.min(end,tz+rz)
  }
  return start<=end?start:Infinity
}

// Track the nearest unsafe crossing separately from the tallest roof.
// While descending, allow for the height the aircraft will still lose as
// the climb controller arrests its downward velocity.
export function flightEnvelope(arena,x,z,dx=0,dz=0,distance=0,altitude=Infinity){
  let floor=16,speed=Infinity,stop=Infinity
  const clear=(gap,height)=>{
    floor=Math.max(floor,height)
    if(height<=altitude)return
    const room=Math.max(0,gap-.72)
    const climbTime=(height-altitude)/21+.58
    speed=Math.min(speed,room/climbTime)
    stop=Math.min(stop,Math.sqrt(2*10*room))
  }
  const roof=(bx,bz,hx,hz,height)=>{
    const gap=entry(x,z,dx,dz,bx,bz,hx+9.5,hz+9.5)
    if(gap<=distance)clear(gap,height)
  }
  // The mountains of the north, with the trees on them.
  if(z-distance<NATURE.bottom)for(let d=0;d<=distance;d+=LOOKS){
    const u=x+dx*d,w=z+dz*d
    if(inCountry(u,w))clear(Math.max(0,d-9.5),heightAt(u,w)+TREES)
  }
  for(const b of arena.city.towers){
    if(!b.rows.length||Math.abs(x-b.x)>distance+b.w*.5+14||Math.abs(z-b.z)>distance+b.d*.5+14)continue
    roof(b.x,b.z,b.w*.5,b.d*.5,b.top+7.5)
    for(const {p,s,cosmetic} of b.crown||[]){
      if(!cosmetic)roof(p.x,p.z,s.x*.5,s.z*.5,p.y+s.y*.5+5)
    }
  }
  for(const r of arena.ruins||[])if(r.elevated){
    roof(r.p.x,r.p.z,r.s.x*.5,r.s.z*.5,r.p.y+r.s.y+6)
  }
  for(const bridge of arena.bridges||[]){
    const eastWest=bridge.k%2===1
    for(const tower of bridge.pylons){
      let top=0
      for(const leg of tower.legs)if(leg.standing)top=Math.max(top,leg.top)
      if(!top)continue
      const {x,z}=tower.footing.rest
      // Include the cable fan on both sides. A severed leg ceases to be
      // an approach obstacle once it drops, just as a lost floor does.
      roof(x,z,eastWest?54:11,eastWest?11:54,top+7)
    }
  }
  return {floor,speed,stop}
}
