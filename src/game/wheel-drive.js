import R from '@dimforge/rapier3d-simd-compat'
import {vec,quat,clamp,damp,UP} from './common.js'
import {styleOf} from './automotive-parts.js'
import {gravity} from './physics.js'
import {lowerHull,raiseHull} from './wheel-hull.js'
import {rampDrives} from './ramp-vehicles.js'
import {quarryDrives} from './areas/quarry-fleet.js'

// A road vehicle on springs and tyres. One ray per wheel finds the road, a spring
// and a damper carry the body, and the tyre holds until its grip is used up. The
// body leans, dives and slides because these forces act where the rubber is.
//
// Rapier brings a vehicle controller of its own. It cancels all sideways motion up
// to a limit and hides how far the body leans, so a slide would start and end like
// a switch.
//   top      m/s on a level street, launch  m/s² from rest, back  m/s in reverse
//   brake    m/s², grip  friction of the tyres
//   lock     angle of the front wheels at walking pace
//   gears    how many, shift  seconds without drive between two of them
//   pulls    wheels with drive: 1 the rear ones, 0 all
//   sag      metres that the springs give under the standing vehicle
//   lever    share of the height of the mass centre at which the tyres act. It
//            keeps a tall vehicle on its wheels and still lets it lean.
const light={top:45,launch:6.4,back:9,brake:9.6,grip:1.08,lock:.6,gears:5,shift:.15,pulls:1,sag:.09,lever:.36}
const heavy={top:27,launch:2.9,back:5,brake:6.6,grip:.86,lock:.58,gears:6,shift:.3,pulls:1,sag:.11,lever:.42}
export const drives={
  car:light,cab:light,
  suv:{...light,top:43,launch:6,grip:1.02,pulls:0,sag:.105,lever:.32},
  hatch:{...light,top:42,launch:5.7,pulls:0,sag:.085},
  van:{...light,top:38,launch:4.5,brake:8.6,grip:.94,sag:.11,lever:.42},
  tanker:{...heavy,top:25,launch:2.3},
  patrol:{...light,top:49,launch:7.4,grip:1.14,sag:.08},
  ambulance:{...light,top:40,launch:5,brake:8.8,grip:1,sag:.11,lever:.38},
  engine:{...heavy,top:28,launch:2.8,lever:.48},
  truck:{...heavy,top:28,launch:3.1,pulls:0,grip:.9},
  lorry:heavy,armytruck:{...heavy,top:28,launch:3.1,pulls:0,grip:.9},
  logger:{...heavy,top:24,launch:2.2},tipper:{...heavy,top:23,launch:2.1},straw:{...heavy,top:25,launch:2.6},
  bus:{...heavy,top:26,launch:2.7,lever:.4},
  camper:{...light,top:35,launch:3.9,brake:8.2,grip:.92,sag:.11,lever:.44},
  ...rampDrives(light,heavy),
  ...quarryDrives(heavy),
  tractor:{...heavy,top:14,launch:3.4,pulls:0,grip:1.05,lock:.72,lever:.34},
  combine:{...heavy,top:9.5,launch:2.2,pulls:0,grip:1,lock:.66,lever:.3},
  groomer:{...heavy,top:12,launch:3.6,back:5,brake:7.5,grip:1.1,lock:.66,gears:3,sag:.05,lever:.24,pulls:0}
}

// Everything that can carry a wheel. Only chips disappear under it.
const ROAD=(1<<16)|(1|2|4|16|128)
const HIGH=.9             // the ray starts this far above the hub, in radii
const PEAK=.14            // slip angle at which a tyre holds best
const SLIDE=.8            // share of the grip that is left when the wheel is locked
const MOST=3.6            // a spring carries this many times its load at rest
const STOP=.1             // metres of travel before the rubber stops
const SLICK=.6            // rear grip while the driver asks for a slide
const PULL=.3             // share of the top speed up to which the engine pulls fully
const HEAVE=.7            // more drive in first gear while something holds it up
const CLIMB=.8            // share of a slope that the lowest gears make up for
const ROLL=.22            // m/s² lost to rolling, COAST more with the foot off
const COAST=.55
const LIMP=.6              // grip of a tyre without air, and how it drags, as a share of its load
const DRAG=.16
const RATIO=[.17,.33,.52,.75,1]
// Off the road, in the open country: less grip, a softer ground that takes more the
// faster it goes, and turf that is never even.
const WILD=.8,SOFT=.4,BOG=.045
const LUMPS=.021
const lumps=(x,z)=>LUMPS*(Math.sin(x*1.9+z*.7)+Math.sin(z*2.3-x*1.1))

const p=vec(),q=quat(),com=vec(),v=vec(),w=vec()
const fwd=vec(),up=vec(),right=vec(),down=vec(),normal=vec(),along=vec(),across=vec()
const start=vec(),arm=vec(),slip=vec(),push=vec(),force=vec(),twist=vec(),hold=vec()
const ray=new R.Ray(start,down)

// Places of the hubs, from the body as it was built. A dent does not move them.
function hubsOf(obj){
  if(obj.wheels)return obj.wheels.map(j=>({x:j.origin.x,y:j.origin.y,z:j.origin.z,r:j.radius,steers:!!j.wheelbase,joint:j}))
  const style=styleOf(obj.kind),seen=new Map()
  for(const a of style.pieces.concat(style.trim)){
    if(!a.rolling)continue
    const key=Math.sign(a.p.x)+'|'+a.p.z.toFixed(2)
    if(!seen.has(key))seen.set(key,{x:a.p.x,y:style.roll-style.base,z:a.p.z,r:style.roll,
      steers:style.steering.some(w=>Math.abs(w.z-a.p.z)<.05)})
  }
  return [...seen.values()]
}

// Put a free body on its own springs. The record belongs to this vehicle until
// takeOff() and says how it stands:
//   wheels    {x,y,z,r,steers,drives,follows,share,press,flat,ground,sliding}: flat
//             is the height that a burst tyre has lost
//   steer     angle of the front wheels, positive to the left
//   gear, revs (0 to 1), throttle (-1 to 1), speed along the heading
//   grounded  share of the wheels on the road, wild  share of them off the road, in the
//             open country, sliding  0 to 1, braking
export function putOn(arena,obj){
  const spec=drives[obj.kind],{body}=obj,wheels=hubsOf(obj)
  raiseHull(arena,obj,wheels[0].r)
  // Loads at rest, so that the vehicle stands level whatever the axles are.
  const middle=body.localCom().z,n=wheels.length
  let sum=0,square=0
  for(const a of wheels){sum+=a.z;square+=a.z*a.z}
  const slope=(middle-sum/n)/(square-sum*sum/n),base=1/n-slope*sum/n
  // A long vehicle turns about the middle of its rear axles. The axles between them
  // and the front follow the curve, or they would fight each other.
  const rear=wheels.filter(a=>a.z>0),nose=Math.min(...wheels.map(a=>a.z))
  const pivot=rear.reduce((s,a)=>s+a.z,0)/rear.length
  let pulling=0
  for(const a of wheels){
    a.share=Math.max(.25/n,base+slope*a.z)
    a.follows=(a.z-pivot)/(nose-pivot)
    a.drives=!spec.pulls||a.z>0
    a.press=a.shown=a.flat=0
    a.ground=null
    a.sliding=false
    a.at=vec()
    if(a.drives)pulling+=a.share
  }
  for(const a of wheels)a.pull=a.drives?a.share/pulling:0
  body.setLinearDamping(0)
  body.setAngularDamping(.25)
  obj.resting=false
  obj.v=vec()
  return obj.tyres={spec,wheels,base:pivot-nose,steer:0,gear:1,shifting:0,revs:0,throttle:0,speed:0,
    pace:0,top:0,stuck:0,wild:0,grounded:1,gripping:1,sliding:0,braking:false,lying:0,struck:null,expected:vec().copy(body.linvel())}
}
// An ordinary object again, on its axle boxes.
export function takeOff(arena,obj){
  const {tyres}=obj
  if(!tyres)return
  obj.tyres=null
  obj.v=obj.military?obj.v:null
  if(!obj.body)return
  lowerHull(arena,obj)
  obj.body.setLinearDamping(.045)
  obj.body.setAngularDamping(.49)
}

// How much of its grip a tyre uses at a slip angle: most of it soon, all at the
// peak, and a little less once it slides.
function grab(angle){
  const s=angle/PEAK
  return s<1?s*(1.5-.5*s*s):Math.max(SLIDE,1-(s-1)*.1)
}
// Drive in m/s² at this speed. Just enough is left at the top to beat the wind.
function pulling(t,v,dt){
  const {spec}=t,share=v/spec.top,last=RATIO.length-1
  const at=g=>g>=spec.gears?1:RATIO[Math.min(last,Math.round(g*RATIO.length/spec.gears)-1)]
  t.shifting=Math.max(0,t.shifting-dt)
  if(share>at(t.gear)*.97&&t.gear<spec.gears){t.gear++;t.shifting=spec.shift}
  else if(t.gear>1&&share<at(t.gear-1)*.78)t.gear--
  const low=t.gear>1?at(t.gear-1)*.7:0
  t.revs=damp(t.revs,clamp(.22+.78*(share-low)/(at(t.gear)-low),.12,1),14,dt)
  return t.shifting?0:spec.launch*Math.min(1,PULL/Math.max(.001,share))
}
const wind=(spec,v)=>v*v*(spec.launch*PULL-ROLL)/(spec.top*spec.top)

// What the driver wants, as a drive for the wheels and a share of the brakes.
const wish={drive:0,brake:0}
function pedals(t,{forward,power},dt){
  const {spec,speed}=t
  const back=forward<0&&speed<.8,on=forward>0&&speed>-.8
  wish.drive=wish.brake=0
  // Up a slope the low gears pull harder, or no car would get out of a crater.
  const steep=CLIMB*gravity*Math.max(0,fwd.y*forward)*clamp(1.5-Math.abs(speed)/8,0,1)
  if(on)wish.drive=forward*power*(pulling(t,Math.max(0,speed),dt)+steep)
  else if(back){
    t.gear=1
    t.revs=damp(t.revs,clamp(-speed/spec.back,.2,1),10,dt)
    wish.drive=forward*power*(spec.launch*.6+steep)*clamp((speed+spec.back)/1.5,0,1)
  }else if(forward)wish.brake=Math.abs(forward)
  else{
    if(speed>0)pulling(t,speed,dt)
    t.revs=damp(t.revs,Math.min(t.revs,.75),3,dt)
    // Left alone, it stands.
    if(Math.abs(speed)<.7)wish.brake=.5
  }
  t.throttle=damp(t.throttle,on||back?forward:0,9,dt)
  t.braking=wish.brake>0&&!!forward||false
}
// The wheels only turn as far as the road can take at this speed.
function steering(t,side,loose,dt){
  const {spec,base,speed}=t,v=Math.abs(speed)
  const most=Math.min(spec.lock,base*spec.grip*gravity/Math.max(1,v*v)+PEAK*.75)+(loose?.2:0)
  const wanted=-side*Math.min(spec.lock+.1,most)
  const rate=(3.4-2*Math.min(1,v/40))*(Math.abs(wanted)<Math.abs(t.steer)?1.7:1)
  t.steer+=clamp(wanted-t.steer,-rate*dt,rate*dt)
}

// The spring over one wheel. Returns its load, or 0 in the air, and leaves the
// place and the direction of the road in `start` and `normal`.
function carry(scene,targets,obj,a,t,dt){
  const {body,mass}=obj,{sag}=t.spec,length=a.r*(1+HIGH)-a.flat
  start.set(a.x,a.y+a.r*HIGH,a.z).applyQuaternion(q).add(p)
  const hit=scene.castRayAndGetNormal(ray,length+sag,true,undefined,ROAD,undefined,body)
  const rest=a.share*mass*gravity
  a.ground=hit?targets.get(hit.collider.handle):null
  if(!hit||hit.timeOfImpact<.02){
    a.press=-sag
    // Deep in a heap, the wheel digs itself out. Inside anything else it has no
    // road, and the body rests on what is there.
    if(a.ground?.kind!=='ruin'){a.ground=null;return 0}
    normal.copy(UP)
    arm.subVectors(start,com)
    slip.crossVectors(w,arm).add(v)
    return MOST*rest*clamp(1-slip.y*.4,0,1)
  }
  normal.copy(hit.normal)
  if(normal.y<.4)normal.copy(up)
  // A round tyre climbs a kerb, it does not jump on it.
  const climb=(.6+.7*Math.abs(t.speed))*dt
  start.addScaledVector(down,hit.timeOfImpact)
  const lump=a.ground?.country?lumps(start.x,start.z)*Math.min(1,Math.abs(t.speed)*.3):0
  a.press=Math.min(length-hit.timeOfImpact+lump,a.press+climb)
  arm.subVectors(start,com)
  slip.crossVectors(w,arm).add(v)
  // The deck of a ship takes along whatever stands on it.
  if(a.ground?.kind==='boat'&&a.ground.v)slip.sub(a.ground.v)
  const closing=-slip.dot(normal)
  const stiff=1+a.press/sag+Math.max(0,a.press-STOP)*6/sag
  const soft=2*(closing>0?.34:.52)*a.share*mass*Math.sqrt(gravity/sag)
  return clamp(rest*stiff+soft*closing,0,MOST*rest)
}
// The tyre under it: forces along and across the wheel, never more than its grip.
function rub(obj,a,t,load,grip,locked,dt){
  const lock=t.steer*a.follows,cos=Math.cos(lock),sin=Math.sin(lock)
  along.copy(fwd).multiplyScalar(cos).addScaledVector(right,-sin)
  along.addScaledVector(normal,-along.dot(normal)).normalize()
  across.crossVectors(along,normal)
  const ahead=slip.dot(along),aside=slip.dot(across),most=load*grip
  // Enough to stop the mass on this wheel within one step. More would shake it.
  const still=load/gravity/dt
  if(locked){
    const speed=Math.hypot(ahead,aside),drag=Math.min(most*SLIDE,speed*still*.6)
    a.sliding=speed>1.5
    if(speed<1e-4)return
    force.addScaledVector(along,-drag*ahead/speed).addScaledVector(across,-drag*aside/speed)
    return
  }
  const angle=Math.atan2(Math.abs(aside),Math.abs(ahead)+.8)
  const stop=Math.min((wish.brake*t.spec.brake/gravity+(a.flat?DRAG:0))*load,Math.abs(ahead)*still*.6)
  const wanted=a.pull/t.gripping*wish.drive*obj.mass-Math.sign(ahead)*stop
  const pull=clamp(wanted,-most*.95,most*.95)
  const left=Math.sqrt(1-(pull/Math.max(1e-6,most))**2)
  const side=Math.min(most*grab(angle)*Math.max(.3,left),Math.abs(aside)*still*.7)
  a.sliding=angle>PEAK*1.5&&Math.abs(aside)>1.4||Math.abs(wanted)>most*1.08
  force.addScaledVector(along,pull).addScaledVector(across,-Math.sign(aside)*side)
}

// One step of 60 Hz. `controls` is {side,forward,power,hand,loose}: power is what
// the engine has left, hand the brake on the rear wheels, loose a wanted slide.
export function rollOn(arena,obj,controls,dt){
  const {body,mass,tyres:t}=obj,{spec}=t,{scene,targets}=arena.physics
  p.copy(body.translation());q.copy(body.rotation());com.copy(body.worldCom())
  v.copy(body.linvel());w.copy(body.angvel())
  fwd.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q)
  right.crossVectors(fwd,up)
  down.copy(up).negate()
  t.speed=v.dot(fwd)
  pedals(t,controls,dt)
  t.stuck=clamp(t.stuck+(wish.drive&&Math.abs(t.speed)<1.5?1.4:-3)*dt,0,1)
  wish.drive*=1+HEAVE*t.stuck
  steering(t,controls.side,controls.loose||controls.hand,dt)
  push.set(0,0,0);twist.set(0,0,0)
  let touching=0,sliding=0,gripping=0,wild=0
  t.top=-Infinity
  for(const a of t.wheels){
    a.sliding=false
    t.top=Math.max(t.top,p.y+a.x*right.y+a.y*up.y-a.z*fwd.y)
    const load=carry(scene,targets,obj,a,t,dt)
    if(!load)continue
    touching++
    gripping+=a.pull
    a.at.copy(start)
    force.set(0,0,0)
    const rear=a.z>0,off=a.ground?.country
    if(off)wild++
    rub(obj,a,t,load,spec.grip*(rear?controls.loose?SLICK:1.07:1)*(a.flat?LIMP:1)*(off?WILD:1),rear&&controls.hand,dt)
    if(a.sliding)sliding++
    push.addScaledVector(normal,load)
    twist.add(hold.crossVectors(arm,normal).multiplyScalar(load))
    // The tyres pull a little higher than the road, see `lever`.
    arm.addScaledVector(up,-arm.dot(up)*spec.lever)
    push.add(force)
    twist.add(hold.crossVectors(arm,force))
  }
  t.grounded=touching/t.wheels.length
  // A wheel in the air leaves its drive to the others.
  t.gripping=Math.max(.34,gripping)
  t.sliding=damp(t.sliding,sliding/t.wheels.length,12,dt)
  t.wild=wild/t.wheels.length
  const pace=t.pace=v.length()
  if(pace>.01){
    const coast=touching?ROLL+(controls.forward?0:COAST*Math.min(1,pace/3))+t.wild*(SOFT*Math.min(1,pace)+BOG*pace):0
    push.addScaledVector(v,-mass*Math.min((wind(spec,pace)+coast)/pace,1/dt))
  }
  steady(t,controls,obj)
  body.applyImpulse(push.multiplyScalar(dt),true)
  body.applyTorqueImpulse(twist.multiplyScalar(dt),true)
  t.expected.copy(v).addScaledVector(push,1/mass).y-=gravity*dt
  return t
}
// A slide stays in the hands of the driver: the further the tail comes round, the
// more it is held. In the air the vehicle levels itself slowly.
function steady(t,controls,obj){
  const inertia=obj.mass*(obj.s.x**2+obj.s.z**2)/12
  if(t.grounded>.4){
    const spin=w.dot(up),flat=Math.hypot(v.dot(fwd),v.dot(right))
    if(flat<4)return
    const angle=Math.atan2(v.dot(right),Math.abs(v.dot(fwd)))
    const over=Math.max(0,Math.abs(angle)-(controls.loose||controls.hand?.55:.2))
    const wide=Math.sign(angle)===Math.sign(spin)
    twist.addScaledVector(up,-inertia*(spin*(controls.loose?.9:.35)+(wide?spin*Math.min(1,over*2.4)*7:0)))
  }else if(!t.grounded){
    hold.crossVectors(up,UP)
    twist.addScaledVector(hold,inertia*2.6).addScaledVector(w,-inertia*.9)
  }
}
// How hard something stopped it since the last step, in m/s. Only a hit does that:
// everything the tyres and the springs do is known.
export function jolt(obj){
  return hold.copy(obj.body.linvel()).sub(obj.tyres.expected).length()
}

// On its side or on its roof, it rolls back on its wheels when the driver tries to
// go on.
export function turnOver(obj,trying,dt){
  const {body,tyres:t}=obj
  up.set(0,1,0).applyQuaternion(obj.q)
  t.lying=up.y<.4&&trying?t.lying+dt:0
  if(t.lying<.7)return false
  arm.crossVectors(up,UP)
  if(arm.lengthSq()<1e-3)arm.set(0,0,-1).applyQuaternion(obj.q)
  v.copy(body.linvel())
  body.setAngvel(arm.normalize().multiplyScalar(2.3),true)
  body.setLinvel(v.setY(Math.max(v.y,Math.min(3,obj.s.x))),true)
  if(up.y>.2)t.lying=0
  return true
}
