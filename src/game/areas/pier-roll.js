import {vec,quat,clamp} from '../common.js'
import {gravity} from '../gravity.js'

// The motion of a big wheel that has come off its axle, as one rigid body: a
// hoop with two rims. It drops, rolls, rocks from one rim to the other, turns
// towards the side it leans to, and falls over like a coin. Nothing in here
// knows about the city. Metres, seconds and tonnes, so energy is in kJ.
// Moments of inertia in units of mass times radius squared. Most of the mass
// is in the rims, so both are close to those of a hoop (1 and 1/2).
const AXLE=.8,ACROSS=.42
// Rolling resistance of steel on asphalt, and the push while it runs down the
// ramp of its own station.
const DRAG=.16,SLOPE=1.35
// What each blow of a rim on the street leaves of the rocking.
const CLACK=.55
// Below this speed nothing keeps it upright any more.
const SLOW=2.7
// The most that it turns on its way along a street, in radians a second.
const STEER=.034
export const FLAT=1.51            // radians of lean at which a rim lies on the ground
const X={x:1,y:0,z:0},Y={x:0,y:1,z:0},AHEAD={x:0,y:0,z:-1}
const lean=quat(),spin=quat()

export class Roll{
  // `heading` is a yaw: 0 rolls towards -z. `side` is +1 when it leans to the
  // right of that and -1 when it leans to the left.
  constructor({radius,half,mass,p,heading=0,angle=0,turning=0,ramp=0}){
    Object.assign(this,{radius,half,mass,heading,angle,ramp})
    this.wanted=heading         // the course that it is steered to
    this.phase='drop'
    this.p=p.clone()
    this.q=quat()
    this.frame=quat()           // the same without the turn about the axle: so a gondola hangs
    this.was={p:p.clone(),q:quat(),dt:0}
    this.foot=vec(p.x,0,p.z)    // the ground below its middle
    this.spinning=turning       // radians a second about the axle, while it hangs or falls
    this.fall=0                 // m/s downwards
    this.speed=0                // m/s along the heading
    this.lean=0
    this.rate=0
    this.turn=0
    this.way=0                  // metres rolled
    this.base=0
    this.steady=70              // metres on which small knocks cannot tip it over
    this.clack=0                // how hard a rim has just come down
    this.critical=Math.atan(half/radius)
    this.pose()
    this.was.q.copy(this.q)
  }
  // kJ in the way it rolls, and in the way it falls over.
  get rolling(){return .5*this.mass*(1+AXLE)*this.speed**2}
  get toppling(){return .5*this.mass*this.radius**2*(1+ACROSS)*this.rate**2}
  // Takes work out of either motion. True when nothing is left of it.
  brake(work){
    this.speed=Math.sqrt(Math.max(0,this.speed**2-2*work/(this.mass*(1+AXLE))))
    return this.speed<.05
  }
  resist(work){
    const left=Math.max(0,this.rate**2-2*work/(this.mass*this.radius**2*(1+ACROSS)))
    this.rate=Math.sign(this.rate)*Math.sqrt(left)
    return left<1e-4
  }
  // Something under one rim, or a wall that it brushes, tips it to `side`.
  knock(side,rate){this.rate+=side*rate}

  // The height of the ground below it is given by whoever knows the city.
  step(dt,ground=0){
    this.clack=0
    this.was.p.copy(this.p)
    this.was.q.copy(this.q)
    this.was.dt=dt
    if(this.phase==='down'||this.phase==='rest')return
    if(this.phase==='drop')this.drop(dt,ground)
    else{
      this.base+=clamp(ground-this.base,-9*dt,2.2*dt)
      this.advance(dt)
      this.rock(dt)
    }
    this.pose()
  }
  drop(dt,ground){
    this.fall+=gravity*dt
    this.p.y-=this.fall*dt
    this.angle+=this.spinning*dt
    this.lean+=this.rate*dt
    if(this.p.y>ground+this.height())return
    this.base=ground
    this.phase='roll'
    this.clack=this.fall
    // A turning hoop that touches down keeps half of its rim speed.
    this.speed=Math.abs(this.spinning)*this.radius*.5
  }
  height(){
    const a=Math.abs(this.lean)
    return this.radius*Math.cos(a)+this.half*Math.sin(a)
  }
  advance(dt){
    const {radius}=this
    if(this.ramp>0){this.speed+=SLOPE*dt;this.ramp-=this.speed*dt}
    else this.speed=Math.max(0,this.speed-(this.phase==='topple'?.5:DRAG)*dt)
    const way=this.speed*dt
    this.way+=way
    this.angle-=way/radius
    // A leaning hoop turns to the side that it leans to, the more the faster it
    // rolls. On its way it is held on course by leans too small to be seen.
    const rolls=this.speed/radius
    if(this.phase==='topple')this.turn=-1.9*rolls*Math.sin(this.lean)
    else this.turn=clamp((this.wanted-this.heading)*.35,-STEER,STEER)*Math.min(1,this.speed/4)-.25*rolls*this.lean
    this.heading+=this.turn*dt
    this.foot.x-=Math.sin(this.heading)*way
    this.foot.z-=Math.cos(this.heading)*way
  }
  rock(dt){
    const {radius:r,half:b,speed}=this,a=Math.abs(this.lean),side=Math.sign(this.lean)||Math.sign(this.rate)||1
    const inertia=r*r*(1+ACROSS)+b*b,rolls=speed/r
    // Up to the critical angle its weight brings it back onto both rims.
    let pull=gravity*(r*Math.sin(a)-b*Math.cos(a))/inertia
    if(this.phase==='topple')pull-=2.4*rolls*rolls*Math.sin(a)
    else if(speed<SLOW)pull+=.075*(1-speed/SLOW)+.012
    // While it has way on it, a knock makes it stagger but not fall.
    else if(this.way<this.steady&&a>this.critical*.62&&side*this.rate>0)this.rate*=1-Math.min(1,4*dt)
    this.rate+=side*pull*dt
    const next=this.lean+this.rate*dt
    if(this.phase==='roll'&&next*this.lean<0){
      this.clack=Math.abs(this.rate)*r
      this.rate*=CLACK
    }
    this.lean=clamp(next,-FLAT,FLAT)
    if(this.phase==='roll'&&Math.abs(this.lean)>this.critical*1.04&&this.lean*this.rate>0)this.phase='topple'
    if(Math.abs(this.lean)>=FLAT)this.phase='down'
  }
  // From the ground below it, its heading, its lean and its turn to a pose.
  pose(){
    const {radius:r,half:b,heading,lean:tilt}=this,a=Math.abs(tilt),side=Math.sign(tilt)
    if(this.phase!=='drop'){
      const out=side*(b*(1-Math.cos(a))+r*Math.sin(a))
      this.p.set(this.foot.x+Math.cos(heading)*out,this.base+this.height(),this.foot.z-Math.sin(heading)*out)
    }
    this.frame.setFromAxisAngle(Y,heading).multiply(lean.setFromAxisAngle(AHEAD,tilt))
    this.q.copy(this.frame).multiply(spin.setFromAxisAngle(X,this.angle))
  }
  // Speed of a point that moves with the wheel, from where it was a step ago.
  // `at` and `out` may be the same.
  velocity(at,out){
    const {x,y,z}=at
    out.subVectors(at,this.p).applyQuaternion(lean.copy(this.q).invert()).applyQuaternion(this.was.q).add(this.was.p)
    return out.set(x-out.x,y-out.y,z-out.z).multiplyScalar(1/(this.was.dt||1/60))
  }
}
