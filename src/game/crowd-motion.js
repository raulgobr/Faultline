import {vec,clamp,TAU} from './common.js'
import {curbDistance} from './crowd-routing.js'
import {inCountry} from './crowd-streets.js'
import {heightAt} from './terrain.js'
import {gait,measure,smooth,swingFoot,stanceFoot,cadence} from './crowd-gait.js'
import {manner} from './crowd-manner.js'
export {strideLength,grounded} from './crowd-gait.js'

// How bodies get going, turn and stop, on the simulation clock, and the pose
// in between two decisions for the display. Legs can only push so hard: in
// m/s², and rad/s and rad/s² for turning round.
const CALM={push:4.4,brake:4.4,turn:2.7,twist:20},FEAR={push:13,brake:6,turn:5.8,twist:55},LEAP={push:30,brake:30,turn:5.8,twist:55}
// How fast the body leans into it, and how fast the head goes round.
const LEAN=50,ROUSE=4.5
const vigour=a=>a.dodge?LEAP:a.panic>0||a.role!=='civilian'?FEAR:CALM
export function propel(a,wish,dt){
  // Whoever comes out of a door may be moved again within the same instant.
  if(!(dt>0))return
  const {v}=a,limit=vigour(a),k=1-Math.exp(-dt*9),off=Math.abs(a.turn)
  // Whoever has to turn round slows down first, and sets off once they face
  // the new way. Nobody walks backwards into it.
  const ready=off>.6&&limit!==LEAP?Math.max(limit===FEAR?.45:.2,1.3-.5*off):1
  let x=wish.x*ready-v.x,z=wish.z*ready-v.z
  const d=Math.sqrt(x*x+z*z)*k,most=limit.push*dt,share=d>most?k*most/d:k
  x*=share
  z*=share
  // Feet push sideways and forward harder than they can brake.
  const on=v.x*v.x+v.z*v.z,back=on>.01?(x*v.x+z*v.z)/on+limit.brake*dt/Math.sqrt(on):0
  if(back<0){
    x-=v.x*back
    z-=v.z*back
  }
  // What the legs push forward with is what the body leans into.
  a.push+=clamp((x*a.face.x+z*a.face.z)/dt-a.push,-LEAN*dt,LEAN*dt)
  v.x+=x
  v.y+=(wish.y-v.y)*k
  v.z+=z
}
// At the start of a game the streets are not full of people who all set off at
// the same moment. They are on their way already.
export function underWay(a,haste=1){
  a.v.copy(a.face).multiplyScalar(a.pace*manner(a.style).pace*haste)
  a.speed=Math.sqrt(a.v.x*a.v.x+a.v.z*a.v.z)
}
// Turn towards a direction. The rate itself builds up and dies down, and what
// is left of the turn drives the head and the shoulders ahead of the hips.
export function turnTo(a,dir,dt){
  const {face}=a,limit=vigour(a)
  const off=dir.x*dir.x+dir.z*dir.z>.012?Math.atan2(face.z*dir.x-face.x*dir.z,face.x*dir.x+face.z*dir.z):0
  const most=limit.twist*dt
  let spin=a.spin+clamp(clamp(off*7,-limit.turn,limit.turn)-a.spin,-most,most)
  if(spin*off>0&&Math.abs(spin*dt)>Math.abs(off))spin=off/dt
  a.spin=spin
  const angle=spin*dt
  if(angle){
    const s=Math.sin(angle),c=Math.cos(angle),x=face.x*c+face.z*s
    face.z=face.z*c-face.x*s
    face.x=x
    if(face.y)face.setY(0)
    face.normalize()
  }
  a.turn+=clamp((off-a.turn)*(1-Math.exp(-dt*9)),-ROUSE*dt,ROUSE*dt)
}
// Through the air the legs have nothing to push against. The stride is still
// that of the last step, until somebody lands with the speed that is left.
export function coast(a,dt){
  a.push-=clamp(a.push,-LEAN*dt,LEAN*dt)
  a.spin=0
  if(!a.airborne)a.speed=Math.sqrt(a.v.x*a.v.x+a.v.z*a.v.z)
}
// Nobody stops in the middle of a stride. The foot in the air comes down and
// the other one is set beside it. Phases of rest lie a tenth of a step before
// a toe leaves the ground. `halt` runs ahead with every bit of ground that is
// covered or angle that is turned on the spot, and the feet follow in steps.
// Whoever pushes off hard or turns round takes short quick steps.
const SLOW=.24,REST=.1,PIVOT=2.3,SHORT=.1,ROUND=.13
export function stepOn(a,dt){
  const {speed,style}=a,beat=TAU*(cadence(speed,style.size,manner(style).reach)+Math.min(1.3,Math.max(0,a.push)*SHORT+Math.abs(a.spin)*ROUND))
  if(speed>SLOW){
    a.halt=0
    a.phase+=dt*beat
    return
  }
  if(!a.halt)a.halt=a.phase+Math.PI*1.4
  a.halt+=dt*(beat*speed/SLOW*.5+PIVOT*Math.abs(a.spin))
  const rest=(Math.floor(a.halt/Math.PI+REST)-REST)*Math.PI
  if(a.phase<rest)a.phase=Math.min(rest,a.phase+dt*(Math.max(beat,5.6)+Math.abs(a.spin)*1.6))
}

// Keep the combat capsule on the simulation clock. Only the displayed
// root, heading and unwrapped gait phase move between the sampled poses.
class Motion{
  constructor(){
    this.p=vec()
    this.face=vec(0,0,1)
    this.span=this.phase=0
    this.speed=this.turn=this.push=.5
    this.feet=null
    // What the hands and the trunk are busy with, and how far the knees give,
    // the feet hang, a leg is spared and fear shows, and how high the hips are
    // and can be. See crowd-attitude.js.
    this.hip=this.most=this.least=this.eased=this.wind=this.give=this.air=this.fling=this.limp=this.fear=this.nod=.5
    this.id=this.last=0
    this.from=this.blend=null
    this.at=-1
  }
}
export function captureWalk(a,span){
  const m=a.motion??=new Motion()
  // A move into a closer update band can interrupt the last interval.
  // Start the new one at that displayed sample to keep the stride continuous.
  if(m.span>a.pending+1e-6&&a.pending>0){
    const t=a.pending/m.span
    m.p.lerp(a.p,t)
    m.face.lerp(a.face,t).normalize()
    m.speed+=(a.speed-m.speed)*t
    m.phase+=(a.phase-m.phase)*t
    m.turn+=((a.turn||0)-m.turn)*t
    m.push+=((a.push||0)-m.push)*t
  }else{
    m.p.copy(a.p)
    m.face.copy(a.face)
    m.speed=a.speed
    m.phase=a.phase
    m.turn=a.turn||0
    m.push=a.push||0
  }
  m.span=span
}

const pose={p:vec(),face:vec(),phase:0,speed:0,turn:0,push:0,feet:null}
function surface(x,z,field){
  const y=field?.heightAt(x,z)
  if(y!=null)return y
  if(inCountry(x,z))return heightAt(x,z)
  const edge=curbDistance(x,z)
  return edge<0?.02:edge<.39?.26:.22
}
// Contact in the world while the foot is down, and the point where it left the
// ground while it swings. Then (tx, tz) is where it is going to land, and ty
// the height of the ground there. The rest is where it is now, seen from the
// hips.
class Foot{
  constructor(){
    this.cycle=-1
    this.down=false
    this.x=this.y=this.z=this.tx=this.ty=this.tz=.5
    this.hx=0;this.hz=1
    this.side=this.along=this.height=this.lift=this.pitch=this.turn=.5
    this.planted=-1
    this.t=.5
  }
}
export const newFoot=()=>new Foot()
// A foot this far from the hips belongs to somebody who has been moved.
const LOST=1.6**2
const NEAR=.05,LEASH=.25
const ROUNDS=1/TAU
// Angle from the heading of the body to that of the foot.
function bearing(foot,face){
  const s=foot.hx*face.z-foot.hz*face.x,c=foot.hx*face.x+foot.hz*face.z
  return c>.6?s*(1+s*s*(.1667+s*s*.12)):Math.atan2(s,c)
}

// How far the body will get in the time for which it would cover `way` at its
// present speed. Less if it brakes, more if it is setting off.
function coming(way){
  const {speed,push}=pose
  if(way<=0||push>-.5&&push<.5)return way
  const time=way/(speed+.2)
  return time*push<-speed?speed*speed*-.5/push:way+.5*push*time*time
}
// The part of it that concerns a foot in the air: where it is going to land,
// and whether it does by now. `x` is its distance from the middle.
function step(foot,x,cycle,angle,size,toe,field,flat){
  const {p,face}=pose,{swing,length,front}=gait,ahead=front*size+coming((swing-angle)/TAU*length*size)
  const lx=p.x+x*face.z+ahead*face.x,lz=p.z-x*face.x+ahead*face.z
  if(foot.cycle<cycle||foot.cycle>cycle+1){
    if(foot.cycle!==cycle-1||!foot.down||(foot.x-p.x)**2+(foot.z-p.z)**2>LOST*size*size){
      // Take up the stride as if it had been going on all the time.
      const back=(front-gait.travel-angle/TAU*length)*size
      foot.x=p.x+x*face.z+back*face.x
      foot.z=p.z-x*face.x+back*face.z
      foot.y=flat?p.y:surface(foot.x,foot.z,field)
      aim(foot,face,toe)
    }
    foot.cycle=cycle
    foot.down=false
    foot.tx=lx
    foot.tz=lz
    foot.ty=surface(lx,lz,field)
  }
  if(foot.cycle!==cycle)return
  // Who brakes or turns corrects the step that is under way, once the foot
  // would come down too far from where the body needs it.
  const dx=lx-foot.tx,dz=lz-foot.tz,d=Math.sqrt(dx*dx+dz*dz),slack=(NEAR+LEASH*Math.max(0,1-angle/swing))*size
  if(d>slack){
    foot.tx+=dx*(1-slack/d)
    foot.tz+=dz*(1-slack/d)
    foot.ty=surface(foot.tx,foot.tz,field)
  }
  if(angle<swing)return
  foot.down=true
  foot.x=foot.tx
  foot.y=foot.ty
  foot.z=foot.tz
  aim(foot,face,toe)
}
// During stance the contact is a point in the world. During swing the foot
// goes from there to the predicted landing, wherever the body has got to in
// the meantime, and to the height of the ground there, curb lips included.
function plant(foot,side,phase,size,splay,field,flat){
  const {p,face}=pose,{swing}=gait,unit=1/size
  const cycle=Math.floor(phase*ROUNDS),angle=phase-cycle*TAU,effort=clamp(pose.speed*1.6,0,1)
  const toe=side*splay+clamp(pose.turn,-.8,.8)*.5
  if(!foot.down||foot.cycle<cycle||foot.cycle>cycle+1)step(foot,side*gait.width*size,cycle,angle,size,toe,field,flat)
  let dx,dz,ground
  // A hit test may have been a moment ahead of the picture. The foot stays.
  if(foot.down||foot.cycle>cycle){
    stanceFoot(foot,clamp((angle-swing)/(TAU-swing),0,1),effort)
    dx=foot.x-p.x
    dz=foot.z-p.z
    // The street does not move under a foot, unless something digs it up.
    if(flat)foot.y=p.y
    else if(field)foot.y=surface(foot.x,foot.z,field)
    ground=foot.y
    foot.turn=clamp(bearing(foot,face),-1.25,1.25)
  }else{
    const t=foot.t=angle/swing,s=smooth(t),wx=foot.tx-foot.x,wz=foot.tz-foot.z,from=clamp(bearing(foot,face),-1.25,1.25)
    swingFoot(foot,t,effort,Math.min(1,Math.max(effort,(Math.abs(wx)+Math.abs(wz)+Math.abs(toe-from)*.2)*3)))
    dx=foot.x+wx*s-p.x
    dz=foot.z+wz*s-p.z
    foot.turn=from+(toe-from)*s
    const start=flat?p.y:foot.y,end=flat?p.y:field?surface(foot.tx,foot.tz,field):foot.ty
    ground=start+(end-start)*smooth(clamp(t*1.35-(start>end?.35:0),0,1))+Math.abs(end-start)*4*t*(1-t)*.36
  }
  foot.side=(face.z*dx-face.x*dz)*unit
  foot.along=(face.x*dx+face.z*dz)*unit
  foot.height=clamp((ground-p.y)*unit,-.39,.42)
}
function aim(foot,face,toe){
  const s=toe*(1-toe*toe*.1667),c=1-toe*toe*.5
  foot.hx=face.x*c+face.z*s
  foot.hz=face.z*c-face.x*s
}

const lift=t=>smooth(clamp(t,0,1))
// Whoever stands higher than this does not stand on a pavement, and if the ground that has
// been dug up lies this far below them, they stand on a floor above it.
const DECK=.27,BELOW=1
// Through the air nobody strides on. The feet stay under the body where they
// left the ground, from there the legs begin to hang, and after the landing
// they are set down afresh.
function aloft(a,{feet,air}){
  pose.p.copy(a.p)
  pose.face.copy(a.face)
  pose.phase=a.phase
  pose.speed=a.speed*(1-air)
  pose.turn=a.turn||0
  pose.push=0
  pose.feet=feet
  if(feet)feet[0].cycle=feet[1].cycle=-9
  return pose
}
// `placed` asks for the place alone, for a body whose last pose serves again.
// Feet take up their stride with the next pose.
export function displayWalk(a,view,dt,lod,field,placed=false){
  const m=a.motion
  if(!m||a.dead)return a
  if(a.airborne)return aloft(a,m)
  const t=m.span&&!view.resetMotion?clamp((a.pending+(view.alpha??1)*dt)/m.span,0,1):1
  pose.p.lerpVectors(m.p,a.p,t)
  // Rubble, boards and the floors of a hall carry the feet at the height of the body.
  // The rim of a crater is as high, but there every foot finds its own height.
  const {x,z}=pose.p,hill=inCountry(x,z),dug=lod<2&&field?field.heightAt(x,z)??null:null
  const flat=!!a.indoor||!!a.onRubble||!hill&&a.p.y>DECK&&(dug===null||a.p.y-dug>BELOW)
  if(lod<2&&!flat)pose.p.y=dug??(hill?heightAt(x,z):.02+.2*lift(.5+curbDistance(x,z)/.96))
  if(placed)return pose
  pose.face.lerpVectors(m.face,a.face,t).normalize()
  if(pose.face.lengthSq()<.5)pose.face.copy(a.face)
  pose.phase=m.phase+(a.phase-m.phase)*t
  pose.speed=m.speed+(a.speed-m.speed)*t
  pose.turn=m.turn+((a.turn||0)-m.turn)*t
  pose.push=m.push+((a.push||0)-m.push)*t
  pose.feet=null
  if(view.resetMotion)m.at=-1
  if(lod===2)return pose
  const {size}=a.style,who=manner(a.style),feet=pose.feet=m.feet??=[newFoot(),newFoot()]
  if(view.resetMotion)feet[0].cycle=feet[1].cycle=-9
  measure(pose.speed,who)
  const splay=who.splay*(1-.6*gait.run)
  plant(feet[0],-1,pose.phase,size,splay,field,flat)
  plant(feet[1],1,pose.phase+Math.PI,size,splay,field,flat)
  return pose
}
