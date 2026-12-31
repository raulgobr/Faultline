import {vec,quat,clamp,UP,TAU} from './common.js'
import {newFoot,displayWalk} from './crowd-motion.js'
import {gait,measure,footfall} from './crowd-gait.js'
import {manner} from './crowd-manner.js'
import {attitude,glimpse,gesture,cough,chance,RIGHT,SQUAT,TILT,LEAN,TWIST,NOD,GAZE,SHRUG,KNEEL,FLOOR,PHONE,FACE,REST} from './crowd-attitude.js'
import {fright,frighten,compose} from './crowd-fright.js'
import {hinge,within,soften,draw} from './crowd-limbs.js'
import {outfit} from './crowd-outfit.js'
import {lower as takeCover} from './soldier-pose.js'
export {hinge,within}

// Where every joint of a standing, walking or running person is. Positions are
// in the frame of the hips' heading, in metres for a person of size 1. Drawing,
// hit tests and the line of sight of officers all read the same numbers.
// Every length here is one of the models in crowd-bones.js too.
const THIGH=.437,UPPER_ARM=.303,ANKLE=.091,HIP=.09
// The longest reach of a leg keeps a trace of a bend in the knee. Runners
// never stretch theirs that far.
const LEG=.8725,FOREARM=UPPER_ARM*.985,ARM=.604
export const clock={time:0}
const offset=vec(),localC=vec()

export function smooth(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}
// Accurate to a thousandth and several times quicker than Math.sin, which
// matters for a thousand people with four moving limbs each.
const ROUNDS=1/TAU
export function sine(x){
  x-=TAU*Math.round(x*ROUNDS)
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
//   hip, shift          height of the pelvis, and its place beside the root
//   hipYaw, hipRoll     its turn and tilt: positive is the right side forward
//                       and the left side up
//   twist, tilt, lean   the chest: turn to the left, bend forward, bend left
//   gaze, nod, cant     the head, against the heading of the hips
//   phone, hand         1 while a phone is held, and the side of that hand
//   bend, aside         how a soldier holds his back, and leans around a corner
const g={stride:0,run:0,wound:null,hurtSide:1,start:null,weight:0,guard:0,flinch:0,kneel:0,knee:1,limp:0,limpSide:1,squat:0,shift:0,
  jump:0,fling:0,cycle:0,speed:0,seated:0,brace:0,cower:0,still:0,hip:0,hipYaw:0,hipRoll:0,tilt:0,twist:0,lean:0,shrug:0,
  st:0,ct:1,sl:0,cl:1,sw:0,cw:1,neckX:0,neckY:0,neckZ:0,headX:0,headY:0,headZ:0,gaze:0,nod:0,cant:0,
  far:false,plain:false,reach:.5,beat:0,lag:0,floor:0,rise:0,jolt:0,turn:0,push:0,cough:0,phone:0,hand:-1,bend:0,aside:0,raised:false,now:0,q:null,who:null}
// The state of mind of somebody who is only seen from far away.
const CALM={fear:0,nod:0}
let mind=CALM

// Everything that has happened to this person: a wound, a landing, fear.
function condition(a){
  // Let the first impact fold into a brief flinch or a supported kneel.
  // The guard outlasts the pause and eases off over the last few strides.
  const wound=g.wound=a.injury||null,age=wound?wound.duration-wound.remaining:0
  g.hurtSide=wound?.side??1
  const start=g.start=a.reactionPose||null
  g.weight=start?1-smooth(age/.2):0
  const guard=g.guard=wound?smooth(age/.2)*smooth(wound.remaining/.43):0
  g.flinch=wound?smooth(age/.11)*smooth((.48-age)/.32):0
  const down=wound?.down&&!a.airborne?smooth(age/.41)*smooth(wound.pause/.56):0
  g.kneel=wound?down:g.q[KNEEL]
  g.knee=wound?g.hurtSide:g.who.hand
  g.limp=Math.max(wound?.bodyPart==='leg'?guard*(1-down):0,mind.limp)*g.stride
  g.limpSide=wound?g.hurtSide:a.limpSide||1
  // The arms fly up over the head, and come down again, without a jerk.
  const brace=g.brace=a.figure?smooth(a.figure.brace):0
  g.cower=brace*(1-g.stride)
  g.squat=wound?(wound.down?down:.32*g.flinch):Math.max(mind.give,g.cower*.92,g.q[SQUAT])
  g.jump=mind.air
  g.fling=mind.fling
  g.floor=fright.down
  g.rise=fright.up
  g.jolt=fright.jolt
  g.bend=g.aside=0
  if(a.soldier)takeCover(a,g)
}
// The body rises over the standing leg and dips in between. In a run it is
// the other way round. The hip above the lifted foot drops, and the leg that
// swings takes its side of the pelvis along.
function pelvis(){
  const {who,stride,run,cycle,wound,hurtSide,kneel,flinch,squat,limp,limpSide,seated,jump,start,weight}=g
  const calm=(1-stride)*(1-seated)*(1-jump),still=g.still=calm*(1-mind.fear)*(1-Math.min(1,squat+kneel))
  // Whoever stands rests on one leg and changes to the other now and then.
  const beat=still*who.idle?2.6*sine(g.now*.33*who.beat+who.seed):0
  const side=still*(beat>1?1:beat< -1?-1:beat*(1.5-.5*beat*beat))
  const over=cycle+Math.PI*gait.share,roll=cosine(over),swing=stride*(1-.45*run)*who.sway
  g.beat=cosine(cycle)
  g.lag=cosine(cycle-.55)
  const spare=limp?limp*(1+limpSide*sine(cycle)):0
  g.shift=(wound?-hurtSide*(.068*kneel+.054*flinch):0)-.02*swing*roll+.034*side-.012*limp*limpSide+.12*g.aside
  g.hipYaw=stride*(.075+.05*run)*who.sway*cosine(cycle-gait.swing)
  g.hipRoll=-.062*swing*cosine(over+.3)+.08*side*who.sway-.05*limp*limpSide
  let hip=.945+.012*calm-.06*run+stride*(2*roll*roll-1)*(.0165*who.bob*(1-run)-.037*run)-
    .37*squat-.12*jump-.385*seated-.082*kneel-.01*who.old-.026*spare-.13*g.jolt-.06*fright.stumble-.025*g.brace*stride
  if(start)hip+=weight*((start.points[0].y+start.points[6].y)*.5-hip)
  g.hip=hip+(.17+.32*g.rise-hip)*g.floor
  spine(roll,swing,side,spare)
}
// The shoulders turn against the hips. The trunk leans into a start and a
// bend, and curls up away from a bang.
function spine(roll,swing,side,spare){
  const {q,who,stride,run,squat,cower,guard,flinch,jolt,floor,turn,limp,limpSide}=g,{wind,fear}=mind
  const breath=g.far?0:who.idle*sine(g.now*1.7*who.beat+who.seed)*.3*(1-wind)+(wind?sine(g.now*5.3*who.beat)*wind:0)
  const tilt=.05+.018*stride+(.17+.06*fear)*run+.36*squat+.12*g.seated+.11*guard-.12*flinch+.34*cower-.1*g.jump+
    q[TILT]+.8*who.stoop+clamp(g.push*.03,-.14,.17)+(.2-.16*fright.ahead)*jolt+.34*fright.stumble+.02*breath+.09*g.cough+g.bend
  const lean=q[LEAN]+clamp(g.speed*turn*.09,-.2,.2)-.018*swing*roll+.055*side-.2*jolt*fright.side+.045*limpSide*spare+.26*g.aside
  const twist=(.085*who.swing+.045*run)*stride*g.beat*(1-.5*limp)+clamp(turn*.32,-.42,.42)+q[TWIST]+
    .3*fright.back-.2*jolt*fright.side
  g.tilt=tilt+(1.46-.26*g.rise+g.bend-tilt)*floor
  g.lean=lean*(1-floor)
  g.twist=twist*(1-floor)
  g.shrug=q[SHRUG]+.008*breath+.045*jolt+.018*fear+.03*g.brace
  g.st=sine(g.tilt);g.ct=cosine(g.tilt)
  g.sl=g.lean*(1-g.lean*g.lean*.1667);g.cl=1-g.sl*g.sl*.5
  g.sw=sine(g.twist);g.cw=cosine(g.twist)
}
// A point of the chest, counted from the pelvis along the bent spine.
function inChest(out,x,y,z){
  const {sl,cl,st,ct,sw,cw}=g,side=x*cl+y*sl,up=y*cl-x*sl,fore=up*st+z*ct
  out.x=side*cw+fore*sw
  out.y=g.hip+up*ct-z*st
  out.z=fore*cw-side*sw
  return out
}

// A point of the head, counted from the middle of the skull.
function inHead(out,x,y,z){
  const sin=sine(g.gaze),cos=cosine(g.gaze),down=sine(g.nod),level=cosine(g.nod),fore=z*level+y*down
  out.x=g.headX+x*cos+fore*sin
  out.y=g.headY+y*level-z*down
  out.z=g.headZ+fore*cos-x*sin
  return out
}

export const hipJoint=vec(),knee=vec(),ankle=vec(),shoulder=vec(),elbow=vec(),wrist=vec()
export const sole={pitch:0,turn:0}
const step=newFoot(),legs=[0,1].map(()=>({x:.5,y:.5,z:.5,pitch:.5,turn:.5,free:.5,top:.5}))
// The lower one of two heights, rounded off where they meet.
const under=(a,b,soft)=>.5*(a+b-Math.sqrt((a-b)*(a-b)+soft))
// Both ankles, and with them how high the pelvis can be. A leg that stands far
// ahead or behind, or down in the road beside the curb, pulls it down.
function ankles(pose){
  const {seated,squat,kneel,limp,limpSide,jump,floor,rise,who,stride}=g,{feet}=pose,effort=Math.min(1,g.speed*1.6)
  let {hip}=g
  // Rubble and curbs: the hips sink further while a foot still stands lower.
  let lowest=hip-.17
  if(feet)lowest+=Math.min(0,feet[0].height,feet[1].height)
  const full=g.reach=LEG+.0013*stride-.0115*g.run,reach=full*full,soft=.00005*stride+.0002*g.run
  for(let i=0;i<2;i++){
    const s=i?1:-1,l=legs[i],foot=feet?feet[i]:footfall(g.cycle+i*Math.PI,effort,step),rear=s===g.knee?kneel:0
    let x=(feet?foot.side:s*gait.width)+s*squat*.03,z=foot.along,pitch=foot.pitch,{lift}=foot
    let y=ANKLE+(feet?foot.height:0),turn=feet?foot.turn:s*who.splay
    if(limp&&s===limpSide){lift*=1-.7*limp;pitch*=1-.6*limp}
    if(seated){z+=(.4+.05*s-z)*seated;pitch*=1-seated}
    if(jump){y+=(.2+.1*s)*jump;z+=(.16*s-z)*jump;pitch+=(.5-pitch)*jump;lift*=1-jump}
    if(kneel){
      // Plant one shin behind the hips and keep the opposite foot forward.
      z+=((rear?-.47:.18)-z)*kneel
      y+=rear*.091
      pitch+=((rear?.88:0)-pitch)*kneel
    }
    // Roll over the heel at touchdown and over the ball when the foot leaves.
    // Both pivots stay where they are on the ground while the ankle moves.
    const p2=pitch*pitch,sin=pitch*(1-p2*(.1666-p2*.0083)),cos=1-p2*(.5-p2*.0417),pivot=pitch>0?.125:-.055
    const roll=(.088*sin+pivot*(1-cos))*(1-rear)
    y+=(.088*(cos-1)+pivot*sin)*(1-rear)+lift
    x+=roll*turn*(1-.1605*turn*turn)
    z+=roll*(1-turn*turn*(.5-.0405*turn*turn))
    if(floor){
      x+=(s*(.12-.02*rise)-x)*floor
      y+=(.085-y)*floor
      z+=(-.855+.435*rise-z)*floor
      pitch+=(1.35-pitch)*floor
      turn*=1-floor
    }
    l.x=x-=g.shift;l.y=y;l.z=z;l.pitch=pitch;l.turn=turn
    // Only a leg that carries holds the pelvis down. A knee near its full
    // stretch bends by ten degrees for a hair's breadth, so weight comes on
    // and goes off smoothly, and the limit is a soft one.
    const {t}=foot,load=foot.planted>=0?1:t<.25?smooth(1-4*t):t>.6?smooth(3*t-1.8):0
    const dx=x-HIP*s,dz=z+HIP*s*g.hipYaw,top=y+Math.sqrt(Math.max(.1,reach-dx*dx-dz*dz))-HIP*s*g.hipRoll+.2*(1-load)
    l.free=1-load
    hip=under(hip,top,soft)
    l.top=foot.planted>=0?top:9
  }
  // A foot that is still in the air draws the pelvis down in good time, but
  // only so fast. One on the ground does it at once.
  if(hip<mind.least)hip=Math.min(mind.least,under(under(g.hip,legs[0].top,soft),legs[1].top,soft))
  // Nobody shoots up the moment that a foot leaves the ground.
  if(hip>mind.most)hip=mind.most
  g.hip=hip>lowest?hip:lowest
  if(mind.m)mind.m.hip=g.hip
}

// Hundreds of people are only a few pixels high. Of somebody who just walks or
// runs over there, the stride and the lean are all that can be made out.
const ordinary=a=>!(a.injury||a.act||a.airborne||a.seated||a.escort||a.aiming||a.dead||a.down>0||a.recover>0||a.limp>0||a.jolt>0||a.crouch>.2||a.prone>0||a.figure?.brace>0)
function distant(pose,who){
  const {run,walk:stride}=gait,cycle=pose.phase,roll=cosine(cycle+Math.PI*gait.share),{feet}=pose
  g.beat=cosine(cycle)
  g.lag=cosine(cycle-.55)
  const hip=g.hip=.957-.012*stride-.06*run-.01*who.old+stride*(2*roll*roll-1)*(.0165-.0535*run)
  const tilt=g.tilt=.05+.018*stride+.2*run+.8*who.stoop,twist=g.twist=(.085+.045*run)*stride*g.beat
  g.st=tilt*(1-tilt*tilt*.1667);g.ct=1-tilt*tilt*.5
  g.sw=twist;g.cw=1
  g.sl=0;g.cl=1
  for(let i=0;i<2;i++){
    const l=legs[i],foot=feet?feet[i]:footfall(cycle+i*Math.PI,Math.min(1,pose.speed*1.6),step)
    l.x=feet?foot.side:(i?1:-1)*gait.width
    l.y=ANKLE+(feet?foot.height:0)+foot.lift+(foot.pitch>0?.1*foot.pitch:0)
    l.z=foot.along
    l.pitch=foot.pitch
    l.turn=feet?foot.turn:(i?1:-1)*who.splay
    l.free=0
  }
  g.neckX=g.headX=0
  g.neckY=hip+.53*g.ct
  g.neckZ=.53*g.st
  g.headY=g.neckY+.172
  g.headZ=g.neckZ+.045+.1*tilt
  if(!g.plain)clear()
  g.reach=LEG
  g.run=run
  g.stride=stride
  return g
}
// Everything else that a pose can be made of is at rest.
function clear(){
  g.plain=true
  mind=CALM
  compose()
  g.turn=g.cough=0
  g.wound=g.start=null
  g.q=REST
  g.raised=false
  g.weight=g.guard=g.flinch=g.kneel=g.limp=g.squat=g.shift=g.jump=g.fling=g.seated=g.brace=g.cower=g.still=
    g.hipYaw=g.hipRoll=g.lean=g.shrug=g.floor=g.rise=g.jolt=g.phone=g.bend=g.aside=0
}

export function stance(a,pose,look,far=false){
  const {style}=a,who=g.who=manner(style),now=g.now=a.clock?a.clock.now:clock.time
  g.far=far
  g.cycle=pose.phase
  g.speed=pose.speed
  measure(pose.speed,who)
  if(far&&ordinary(a))return distant(pose,who)
  g.plain=false
  g.stride=gait.walk
  g.run=gait.run
  g.turn=pose.turn||0
  g.push=pose.push||0
  g.seated=a.seated||0
  mind=far?glimpse(a,pose,who,now,true):attitude(a,pose,who,now)
  g.q=mind.q
  frighten(a,pose,who,now)
  condition(a)
  g.phone=g.q[PHONE]>.5?1:0
  // Hands above the chest are seen from far away.
  g.raised=g.q[0]>.5&&g.q[2]>.42||g.q[RIGHT]>.5&&g.q[RIGHT+2]>.42||g.floor>0||g.jolt>.2
  g.hand=who.hand
  g.cough=cough(who,now)
  pelvis()
  ankles(pose)
  // The neck straightens out most of the lean, so the eyes stay level.
  let bow=g.tilt*.45+.32*g.cower+.5*who.stoop
  bow+=(.5-bow)*g.floor
  inChest(offset,0,.53,0)
  g.neckX=offset.x
  g.neckY=offset.y
  g.neckZ=offset.z
  g.headX=g.neckX+.07*g.lean
  g.headY=g.neckY+.176*cosine(bow)
  g.headZ=g.neckZ+.026+.03*who.old+.176*sine(bow)
  // Until headTurn() says more, which nobody asks for from far away.
  g.gaze=g.nod=0
  return g
}
// Eyes rest on one thing for a while, then move on to the next.
function glance(now,who){
  const t=now*.37*who.beat+who.seed*3,n=Math.floor(t),f=t-n,at=k=>{const c=2*chance((n+k)*7919+who.seed*4096|0)-1;return c*c*c}
  const to=at(1)
  return f<.24?at(0)+(to-at(0))*smooth(f/.24):to
}
export function headTurn(a,look){
  const armed=a.role!=='civilian'&&a.aiming,{who,q,stride,run,jolt,floor,turn}=g
  const seen=a.figure&&a.figure.look>.001?a.figure:null,roam=(.14+.1*mind.fear+.75*g.still)*(1-.6*g.phone)*who.idle
  // Whoever has seen something forgets the phone in the hand for a moment.
  const spare=seen?1-seen.look:1
  const gaze=(a.gaze??(armed?0:glance(g.now,who)*roam*spare))+(seen?seen.look*seen.yaw:0)+
    (armed?0:clamp(turn*.8,-1.1,1.1)+q[GAZE]*spare+1.2*fright.back-.5*jolt*fright.side)
  const nod=armed?-.65*a.aim.y:mind.nod+.05*run+.02*stride*cosine(2*g.cycle)+.15*g.guard+(g.wound?.26*g.kneel:0)+.115*g.flinch+
    .62*g.cower+.2*g.brace-(seen?seen.look*seen.lift:0)+q[NOD]*spare+who.chin+.3*jolt+.1*fright.stumble+.16*g.cough
  g.gaze=clamp(gaze,-1.45,1.45)*(1-floor)
  g.nod=nod+(-.3-nod)*floor
  g.cant=-.45*g.lean
  return g
}
// Sideways, after the heading and the pitch of a frame.
function tip(frame,angle){
  if(angle<.002&&angle>-.002)return frame
  const h=angle*-.5,{x,y,z,w}=frame.q,c=1/Math.sqrt(1+h*h),s=h*c
  return frame.turn(x*c+y*s,y*c-x*s,w*s+z*c,w*c-z*s)
}
// Orientation of the chest and of the head for a body that faces (sin, cos).
export const turnChest=(frame,sin,cos)=>tip(frame.heading(sin,cos,g.twist,g.tilt),g.lean)
export const turnHead=(frame,sin,cos)=>tip(frame.heading(sin,cos,g.gaze,g.nod),g.cant)
const turned=quat(),recorded=vec(),latest={alpha:1}
export function pedestrianHead(a,target,field=null){
  const look=outfit(a.style,a.occupation??a.role),pose=displayWalk(a,latest,1,0,field)
  const {shift,headX,headY,headZ,start,weight}=stance(a,pose,look)
  turned.setFromAxisAngle(UP,Math.atan2(pose.face.x,pose.face.z)+(a.bodyYaw||0))
  target.set(shift+headX,headY,headZ).applyQuaternion(turned).multiplyScalar(a.style.size).add(pose.p)
  if(start)target.lerp(recorded.subVectors(start.head.p,start.root).add(pose.p),weight)
  return target
}

// A leg that swings slows down before it is stretched out.
const EASY=.8,GIVE=.066
// Far away a leg is drawn as one straight piece and needs no knee.
export function leg(s,pose,size,bent=true){
  const l=legs[s===1?1:0],{floor,rise}=g
  hipJoint.set(HIP*s,g.hip+HIP*s*g.hipRoll,-HIP*s*g.hipYaw)
  ankle.set(l.x,l.y,l.z)
  if(l.free)soften(ankle,hipJoint,EASY,GIVE,l.free)
  within(ankle,hipJoint,g.reach)
  sole.pitch=l.pitch
  sole.turn=l.turn
  if(!bent)return
  // The knee points where the foot does. On all fours it points at the ground.
  let px=s*(.12+.5*g.cower)+l.turn*.7,py=.1,pz=1
  if(floor){
    px+=(s*(1-rise)-px)*floor
    py+=(-.15-.75*rise-py)*floor
    pz+=(.1+.8*rise-pz)*floor
  }
  hinge(knee,hipJoint,ankle,THIGH,px,py,pz)
}

const reachFor=(p,weight,px,py,pz)=>draw(shoulder,elbow,wrist,p,weight,UPPER_ARM,ARM,px,py,pz)
// Arms swing against the legs from the shoulder, and the elbow follows a
// little later. Hands that hold, shield or lean on something are drawn away
// from that swing by a weight, one reason after the other.
export function arm(s,a,face,origin,size,width){
  const {q,who,run,stride}=g
  inChest(shoulder,s*.462*width,.447+g.shrug,0)
  if(a.role!=='civilian'&&a.aiming){
    // Solve both hand positions against the aimed weapon, even when
    // its target is a flying player high above the responder.
    const k=s===1?-.118:.068
    const gx=(a.nozzle.x+a.aim.x*k-origin.x)/size,gy=(a.nozzle.y+a.aim.y*k-origin.y)/size,gz=(a.nozzle.z+a.aim.z*k-origin.z)/size
    wrist.set(gx*face.z-gz*face.x+s*.033,gy-(s===1?.069:.034),gx*face.x+gz*face.z)
    hinge(elbow,shoulder,wrist,UPPER_ARM,s*.45,-.8,-.55)
    return
  }
  const beat=-s*g.beat,lag=-s*g.lag,free=who.swing*(s===1?who.left:who.right)
  const swing=stride*(.33*free*(1-run)+(.52+.1*free)*run)*beat+.03-.06*stride-.2*run+.05*g.tilt
  const flex=swing+who.elbow+.14*stride*free*(1+lag)+run*(1.22+.22*lag)
  const out=who.out+.08*run+.4*fright.stumble,fold=who.fold+.25*run*(.6+.4*beat)
  elbow.set(shoulder.x+s*UPPER_ARM*out,shoulder.y-UPPER_ARM*cosine(swing),shoulder.z+UPPER_ARM*sine(swing))
  wrist.set(elbow.x-s*UPPER_ARM*fold,elbow.y-FOREARM*cosine(flex),elbow.z+FOREARM*sine(flex))
  const base=s===1?0:RIGHT,busy=q[base]
  if(!busy&&!g.jolt&&!g.brace&&!g.guard&&!g.floor&&!g.seated&&!g.fling)return
  if(g.seated){
    // On a keyboard or a wheel, or in the lap of somebody who only sits there.
    const lap=a.lap||0
    reachFor(offset.set(s*(.165-.075*lap),g.neckY-.566+.294*g.seated-.115*lap,g.neckZ*.843+(.4-.075*lap)*g.seated),g.seated,s*.45,-.8,-.55)
  }
  if(busy){
    const x=s*q[base+1],y=q[base+2],z=q[base+3],down=q[FLOOR],near=q[base+FACE]
    inChest(offset,x,y,z)
    if(down)offset.lerp(localC.set(x,y,z),down)
    if(near)offset.lerp(inHead(localC,x,y,z),near)
    gesture(offset,s,a,who,g.now)
    reachFor(offset,busy,s*q[base+4],q[base+5],q[base+6])
  }
  react(s,a)
}
function react(s,a){
  const {fling,brace,guard,floor,hurtSide}=g,{hands}=fright
  if(fling)reachFor(offset.set(s*.442,g.headY+.13,g.headZ+.08),fling,s*.45,.1,-.9)
  if(hands){
    // The arm on the side of the bang comes up higher than the other one.
    const near=.5+.5*s*fright.side
    offset.set(g.headX+s*(.15-.05*near),g.headY-.13+.14*near,g.headZ+.17)
    reachFor(offset,Math.min(1,hands*(.55+.35*near)),s*.8,-.75,.35)
  }
  if(brace){
    // Both hands come over the head, elbows out in front of the face.
    reachFor(inHead(offset,s*.062,.128,-.012+s*.022),brace,s*1.05,.1,.95)
  }
  if(guard){
    // Cradle an injured arm across the coat. A leg hit shifts weight
    // onto the other thigh, with the free arm out for balance.
    const across=s===hurtSide,z=g.neckZ*.843
    if(g.wound.bodyPart==='arm')offset.set(hurtSide*(across?-.045:.085),g.neckY-(across?.292:.345),z+.146)
    else if(across)offset.set(s*.175,g.hip-.1,z+.03)
    else offset.set(s*(.29+.12*g.flinch-.15*g.kneel),g.neckY-.487+.18*g.flinch,z+.086)
    reachFor(offset,guard,s*.45,-.8,-.55)
  }
  if(floor){
    // Flat on the forearms at first, then up on both hands.
    offset.set(s*(.27-.07*g.rise),.055,shoulder.z+.22-.19*g.rise)
    reachFor(offset,floor,s,.15,-.35)
  }
}
