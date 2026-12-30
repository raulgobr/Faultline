import {vec,quat,clamp,UP,TAU} from './common.js'
import {footfall,grounded,newFoot} from './crowd-motion.js'
import {outfit} from './crowd-outfit.js'
import {lower} from './soldier-pose.js'

// Where every joint of a standing, walking or running person is. Positions are
// in the frame of the hips' heading, in metres for a person of size 1. Drawing,
// hit tests and the line of sight of officers all read the same numbers.
const THIGH=.437,UPPER_ARM=.303,ANKLE=.091
export const clock={time:0}
const offset=vec(),localC=vec()

export function smooth(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
// Accurate to a thousandth and several times quicker than Math.sin, which
// matters for a thousand people with four moving limbs each.
export function sine(x){
  x-=TAU*Math.round(x/TAU)
  const y=1.27323954*x-.405284735*x*Math.abs(x)
  return y*(.775+.225*Math.abs(y))
}
export const cosine=x=>sine(x+Math.PI*.5)

// Ranged hits, airborne falls and contacts beyond the joint solver budget
// retain just one short-lived sample. Keep it relative to the moving root.
export class FallPose{
  constructor(a){
    this.root=a.p.clone()
    this.size=a.style.size
    this.head={p:vec()}
    this.gaze=quat()
    this.coat=quat()
    this.points=[]
    this.pitch=[0,0]
  }
  record(side,leg,start,mid,end,q,origin){
    const index=(side<0?0:6)+(leg?0:3)
    offset.subVectors(origin,this.root).multiplyScalar(1/this.size)
    this.points[index]=start.clone().applyQuaternion(q).add(offset)
    this.points[index+1]=mid.clone().applyQuaternion(q).add(offset)
    this.points[index+2]=end.clone().applyQuaternion(q).add(offset)
  }
  // unwind turns the stored world directions back into the current heading.
  blend(index,base,middle,end,weight,unwind,shift=0){
    localC.set(shift,0,0)
    base.lerp(offset.copy(this.points[index]).applyQuaternion(unwind).add(localC),weight)
    middle.lerp(offset.copy(this.points[index+1]).applyQuaternion(unwind).add(localC),weight)
    end.lerp(offset.copy(this.points[index+2]).applyQuaternion(unwind).add(localC),weight)
  }
}

// Fixed-size scratch shared by drawing, hit queries and the officer's
// sight origin. Read the values before requesting another pose.
const g={stride:0,run:0,wound:null,hurtSide:1,start:null,weight:0,guard:0,flinch:0,kneel:0,limp:0,squat:0,shift:0,
  panic:false,jump:false,cycle:0,speed:0,seated:0,brace:0,cower:0,still:0,hip:0,tilt:0,twist:0,shoulderY:0,shoulderZ:0,
  neckY:0,neckZ:0,headY:0,headZ:0,gaze:0,nod:0,prone:0}
export function stance(a,pose,look){
  const speed=pose.speed,cycle=pose.phase
  const stride=clamp(speed/1.26,0,1),run=clamp((speed-1.9)/2.3,0,1)
  // Let the first impact fold into a brief flinch or a supported kneel.
  // The guard outlasts the pause and eases off over the last few strides.
  const wound=a.injury||null,hurtSide=wound?.side??1
  const age=wound?wound.duration-wound.remaining:0
  const start=a.reactionPose||null,weight=start?1-smooth(age/.2):0
  const guard=wound?smooth(age/.2)*smooth(wound.remaining/.43):0
  const flinch=wound?smooth(age/.11)*smooth((.48-age)/.32):0
  const kneel=wound?.down&&!a.airborne?smooth(age/.41)*smooth(wound.pause/.56):0
  const limp=wound?.bodyPart==='leg'?guard*(1-kneel)*stride:0
  const figure=a.figure,seated=a.seated||0,panic=a.panic>0,jump=!!a.airborne
  const brace=figure?figure.brace:0,cower=brace*(1-stride)
  const squat=wound?(wound.down?kneel:.32*flinch):Math.max(clamp((a.recover||0)/.48,0,1),cower*.92)
  // Standing people shift their weight from one leg to the other.
  const calm=1-stride,still=calm*(1-seated)*(panic||jump?0:1)
  const sway=sine(clock.time*.46+look.seed*7)
  const share=grounded(speed),roll=cosine(cycle+Math.PI*share)
  const bounce=stride*cosine(2*cycle+TAU*share)*(.016-.058*run)
  const shift=(wound?-hurtSide*(.068*kneel+.054*flinch+.026*limp):0)-.021*stride*(1-.6*run)*roll+.024*still*sway
  let hip=.945+.012*calm*(1-seated)-.052*run+bounce-.37*squat-(jump?.12:0)-seated*.385-.082*kneel-.009*still*sway*sway-
    (limp?limp*.026*(1+hurtSide*sine(cycle)):0)
  if(start)hip+=weight*(start.points[0].y-hip)
  const tilt=.05+.022*stride+.2*run+(panic&&!jump?.05:0)+.36*squat+.12*seated+.11*guard-.12*flinch+.34*cower-(jump?.1:0)
  const s=sine(tilt),c=cosine(tilt)
  g.stride=stride;g.run=run;g.wound=wound;g.hurtSide=hurtSide;g.start=start;g.weight=weight
  g.guard=guard;g.flinch=flinch;g.kneel=kneel;g.limp=limp;g.squat=squat;g.shift=shift
  g.panic=panic;g.jump=jump;g.cycle=cycle;g.speed=speed;g.seated=seated;g.brace=brace;g.cower=cower;g.still=still
  g.hip=hip
  g.tilt=tilt
  g.twist=(.085+.05*run)*stride*cosine(cycle)
  g.shoulderY=hip+.447*c
  g.shoulderZ=.447*s
  g.neckY=hip+.53*c
  g.neckZ=.53*s
  // The neck straightens out most of the lean, so the eyes stay level.
  const bow=tilt*.45+.32*cower
  g.headY=g.neckY+.176*cosine(bow)
  g.headZ=g.neckZ+.026+.176*sine(bow)
  g.prone=0
  if(a.soldier)lower(a,g)
  return g
}
export function headTurn(a,look){
  const armed=a.role!=='civilian'&&a.aiming
  const glance=figure=>figure&&figure.look>.001?figure:null
  const seen=glance(a.figure),idle=sine(clock.time*.23+look.seed*11)
  g.gaze=(a.gaze??(armed?0:sine(g.cycle*.21+look.seed)*(g.panic?.3:.1)+g.still*.42*idle*idle*idle))+(seen?seen.look*seen.yaw:0)
  g.nod=armed?-.65*a.aim.y:(a.nod||0)+.05*g.run+.02*g.stride*cosine(2*g.cycle)+.15*g.guard+.26*g.kneel+.115*g.flinch+
    .62*g.cower+.2*g.brace-(seen?seen.look*seen.lift:0)
  return g
}
const turned=quat(),recorded=vec()
export function pedestrianHead(a,target){
  const look=outfit(a.style,a.occupation??a.role)
  const {shift,headY,headZ,start,weight}=stance(a,a,look)
  turned.setFromAxisAngle(UP,Math.atan2(a.face.x,a.face.z)+(a.bodyYaw||0))
  target.set(shift,headY,headZ).applyQuaternion(turned).multiplyScalar(a.style.size).add(a.p)
  if(start)target.lerp(recorded.subVectors(start.head.p,start.root).add(a.p),weight)
  return target
}

// Two links of equal length. The middle joint leaves the straight line
// towards the pole, so knees and elbows only ever bend the natural way.
function hinge(out,a,b,length,px,py,pz){
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d2=Math.max(.0004,x*x+y*y+z*z)
  const along=(px*x+py*y+pz*z)/d2
  px-=along*x;py-=along*y;pz-=along*z
  const k=Math.sqrt(Math.max(0,length*length-d2*.25)/Math.max(1e-6,px*px+py*py+pz*pz))
  out.x=(a.x+b.x)*.5+px*k
  out.y=(a.y+b.y)*.5+py*k
  out.z=(a.z+b.z)*.5+pz*k
  return out
}

export const hipJoint=vec(),knee=vec(),ankle=vec(),shoulder=vec(),elbow=vec(),wrist=vec()
export const sole={pitch:0}
const step=newFoot()
// Far away a leg is drawn as one straight piece and needs no knee.
export function leg(s,pose,size,bent=true){
  const foot=pose.feet?pose.feet[s===1?1:0]:footfall(g.cycle+(s===1?Math.PI:0),g.speed,step)
  const planted=!!pose.feet,free=1-g.seated
  let pitch=foot.pitch*free,lift=foot.lift
  hipJoint.set(.09*s,g.hip,.02*s*g.stride*cosine(g.cycle))
  let x=planted?foot.side:.09*s,z=(planted?foot.along:foot.along/size)*free,y=ANKLE+(planted?foot.height:0)
  const rear=s===g.hurtSide?g.kneel:0
  if(g.limp&&s===g.hurtSide){lift*=1-.7*g.limp;pitch*=1-.75*g.limp}
  x+=s*g.squat*.03
  if(g.jump){y+=.2+.1*s;z=.16*s;pitch=.5;lift=0}
  if(g.seated)z+=g.seated*(.4+.05*s)
  if(g.kneel){
    // Plant one shin behind the hips and keep the opposite foot forward.
    z+=(s===g.hurtSide?-.47-z:.18-z)*g.kneel
    y+=rear*.091
    pitch=pitch*(1-g.kneel)+rear*.88
  }
  if(g.prone){
    x+=.13*s*g.prone
    y+=(.07-y)*g.prone
    z+=(-.83-z)*g.prone
    pitch+=(1.3-pitch)*g.prone
  }
  // Roll over the heel at touchdown and over the ball when the foot leaves.
  // Both pivots stay where they are on the ground while the ankle moves.
  const p2=pitch*pitch,sin=pitch*(1-p2*.1666+p2*p2*.0083),cos=1-p2*.5+p2*p2*.0417
  const pivot=pitch>0?.125:-.055
  if(!rear&&!g.prone){
    y+=.088*(cos-1)+pivot*sin
    z+=.088*sin+pivot*(1-cos)
  }
  ankle.set(x-g.shift,y+lift,z)
  sole.pitch=pitch
  if(bent)hinge(knee,hipJoint,ankle,THIGH,s*(.12+.5*g.cower),.1,1)
}

// Arms swing against the legs from the shoulder. Poses that hold or shield
// something move the wrist to a target and let the elbow follow.
export function arm(s,a,face,origin,size,width){
  const side=.462*width,{shift,brace,guard}=g
  const st=sine(g.twist)
  shoulder.set(s*side,g.shoulderY,g.shoulderZ-s*side*st)
  const phase=g.cycle+(s===1?Math.PI:0),beat=cosine(phase),{run,stride}=g
  const swing=stride*(.40+.34*run)*beat+.03-.16*run+.05*g.tilt
  const flex=.17+.13*stride*(1+beat)+1.35*run
  const out=.1+.09*run+.05*g.still,fold=.03+.3*run*(.6+.4*beat)
  const su=sine(swing),cu=cosine(swing),sf=sine(swing+flex),cf=cosine(swing+flex)
  elbow.set(shoulder.x+s*UPPER_ARM*out,shoulder.y-UPPER_ARM*cu,shoulder.z+UPPER_ARM*su)
  wrist.set(elbow.x-s*UPPER_ARM*fold,elbow.y-UPPER_ARM*cf*.985,elbow.z+UPPER_ARM*sf*.985)
  let bent=false,px=s*.45,py=-.8,pz=-.55
  if(a.role!=='civilian'&&a.aiming){
    // Solve both hand positions against the aimed weapon, even when
    // its target is a flying player high above the responder.
    const k=s===1?-.118:.068
    const gx=(a.nozzle.x+a.aim.x*k-origin.x)/size,gy=(a.nozzle.y+a.aim.y*k-origin.y)/size,gz=(a.nozzle.z+a.aim.z*k-origin.z)/size
    wrist.set(gx*face.z-gz*face.x+s*.033,gy-(s===1?.069:.034),gx*face.x+gz*face.z)
    bent=true
  }else if(a.phone&&s===1){
    wrist.set(.128,g.headY-.075,g.headZ+.035)
    bent=true
  }else if(a.talking&&s===-1){
    const speech=a.speech??1
    wrist.set(-.196+.032*speech,g.neckY-.546+speech*(.306+.091*sine(a.gesture*3.1)),
      g.shoulderZ+.113+speech*(.216+.085*sine(a.gesture*2.7)))
    bent=true
  }else if(g.seated){
    wrist.set(s*.165,g.neckY-.566+.294*g.seated,g.shoulderZ+.40*g.seated)
    bent=true
  }else if(g.jump){
    wrist.set(s*.442,g.headY+.13,g.headZ+.08)
    bent=true;py=.1;pz=-.9
  }
  if(brace>.001&&!bent){
    // Both hands come over the head, elbows out in front of the face.
    wrist.x+=(s*.062-wrist.x)*brace
    wrist.y+=(g.headY+.128-wrist.y)*brace
    wrist.z+=(g.headZ-.012+s*.022-wrist.z)*brace
    px=s*(.45+.6*brace);py=-.8+.9*brace;pz=-.55+1.5*brace
    bent=true
  }
  if(guard&&!(a.role!=='civilian'&&a.aiming)&&!g.jump){
    // Cradle an injured arm across the coat. A leg hit shifts weight
    // onto the other thigh, with the free arm out for balance.
    const across=s===g.hurtSide
    if(g.wound.bodyPart==='arm')offset.set(g.hurtSide*(across?-.045:.085),g.neckY-(across?.292:.345),g.shoulderZ+.146)
    else if(across)offset.set(s*.175,g.hip-.10,g.shoulderZ+.03)
    else offset.set(s*(.29+.12*g.flinch-.15*g.kneel),g.neckY-.487+.18*g.flinch,g.shoulderZ+.086)
    wrist.lerp(offset,guard)
    bent=true
  }
  if(bent)hinge(elbow,shoulder,wrist,UPPER_ARM,px,py,pz)
}
