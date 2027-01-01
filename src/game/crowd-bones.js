import {vec,quat} from './common.js'
import {align} from './crowd-rig.js'
import {KIT} from './crowd-outfit.js'

// People as smooth bodies. The graphics card bends one mesh per person, the
// processor only tells it where seventeen bones are. The pose code keeps
// calling the rig with joints, and the rig passes them on to this pool, which
// turns them into bones: a place in the world and a turn away from the rest
// pose, in which the person stands upright, faces +z and lets the arms hang.
// L is the left of that person, which is +x.
export const BONES=['pelvis','abdomen','chest','neck','head','upperArmL','foreArmL','handL','upperArmR','foreArmR','handR',
  'thighL','shinL','footL','thighR','shinR','footR']
export const BONE=Object.fromEntries(BONES.map((name,i)=>[name,i]))
const PELVIS=0,ABDOMEN=1,CHEST=2,NECK=3,HEAD=4
// First bone of an arm and of a leg, left then right.
const ARM=[5,8],LEG=[11,14]
export const sideOf=s=>s>0?0:1

// The joints in the rest pose for a person of size 1 and average width, in
// metres: somebody who stands still in crowd-pose.js. The trunk leans forward
// a little and the knees are not locked. A model may bring its own joints.
export function restJoints(width=.4){
  const {cos,sin,sqrt,hypot}=Math,HIP=.957,TILT=.05,LINK=.303,REACH=.437,ANKLE=.091
  const spine=(d,x=0)=>[x,HIP+d*cos(TILT),d*sin(TILT)],neck=spine(.53),out=[]
  out[PELVIS]=spine(0)
  out[ABDOMEN]=spine(.11)
  out[CHEST]=spine(.27)
  out[NECK]=neck
  out[HEAD]=[0,neck[1]+.176*cos(TILT*.45),neck[2]+.026+.176*sin(TILT*.45)]
  const bend=sqrt(REACH**2-(HIP-ANKLE)**2/4)/hypot(.12,1)
  for(const s of [1,-1]){
    const arm=ARM[sideOf(s)],leg=LEG[sideOf(s)],[x,y,z]=out[arm]=spine(.447,s*.462*width)
    const e=out[arm+1]=[x+LINK*s*.15,y-LINK*cos(.0325),z+LINK*sin(.0325)]
    out[arm+2]=[e[0]-LINK*s*.03,e[1]-LINK*cos(.2025)*.985,e[2]+LINK*sin(.2025)*.985]
    out[leg]=[s*.09,HIP,0]
    out[leg+1]=[s*(.09+.12*bend),(HIP+ANKLE)*.5,bend]
    out[leg+2]=[s*.09,ANKLE,0]
  }
  return out
}
// From the ankle to the middle of the foot, and from the wrist to the middle
// of the hand along the forearm, as the rig places those parts.
const SOLE=[0,-.028,.054],PALM=.062
// Share of the lean of the trunk that the hips of somebody on their feet do
// not take part in.
export const LEAN=.5

// One row of the bone texture per person, in texels of four floats:
//   0..33  per bone two texels: place xyz and one number about the person,
//          then the turn as a quaternion
//   34..36 one wound each: place on the rest pose, radius. No wound: radius 0
//   37     age of the three wounds in seconds, their bones packed in base 32
export const TEXELS=38
export const FLOATS=TEXELS*4
// What the fourth number of each bone's place says about the person.
// SHOULDERS, WAIST and LIMBS widen the model, the five colours are 0xRRGGBB,
// BEFORE is the row of the same person in the last picture, or -1. STRAP is
// one more than the colour of a bag, below zero when it hangs across, VEST one
// more than the colour of a vest, and KIT the bits of crowd-outfit.js with the
// number of the model above them.
export const ABOUT={SIZE:0,SHOULDERS:1,WAIST:2,LIMBS:3,SKIN:4,HAIR:5,COAT:6,LEGS:7,SHOES:8,SEED:9,DUST:10,COVERAGE:11,BEFORE:12,TRACK:13,STRAP:14,VEST:15,KIT:16}
const WOUNDS=3
// The straps that carry a bottle of air.
const HARNESS=1+0x1d1f21
export const REST=restJoints()
// The pose code gives the middle of the skull, in this place at rest.
const SKULL=REST[HEAD]

const r=new Float64Array(3),high=new Float64Array(3)
const pelvis=quat(),abdomen=quat(),chest=quat(),neck=quat(),head=quat(),undo=quat()
const a=vec(),b=vec(),c=vec()
function rotate(q,x,y,z){
  const u=2*(q.y*z-q.z*y),v=2*(q.z*x-q.x*z),t=2*(q.x*y-q.y*x)
  r[0]=x+q.w*u+q.y*t-q.z*v
  r[1]=y+q.w*v+q.z*u-q.x*t
  r[2]=z+q.w*t+q.x*v-q.y*u
}
// The part of the way from one turn to the other. The two are never far apart.
function between(out,p,q,t){
  const k=p.x*q.x+p.y*q.y+p.z*q.z+p.w*q.w<0?-t:t,m=1-t
  const x=p.x*m+q.x*k,y=p.y*m+q.y*k,z=p.z*m+q.z*k,w=p.w*m+q.w*k,n=1/Math.sqrt(x*x+y*y+z*z+w*w)
  return out.set(x*n,y*n,z*n,w*n)
}
// The turn whose x axis is u and whose y axis lies as close to v as it can.
export function axes(out,ux,uy,uz,vx,vy,vz){
  let n=1/(Math.sqrt(ux*ux+uy*uy+uz*uz)||1)
  ux*=n;uy*=n;uz*=n
  const d=vx*ux+vy*uy+vz*uz
  vx-=d*ux;vy-=d*uy;vz-=d*uz
  n=1/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1)
  vx*=n;vy*=n;vz*=n
  const wx=uy*vz-uz*vy,wy=uz*vx-ux*vz,wz=ux*vy-uy*vx,trace=ux+vy+wz
  let x,y,z,w
  if(trace>0){const s=.5/Math.sqrt(trace+1);w=.25/s;x=(vz-wy)*s;y=(wx-uz)*s;z=(uy-vx)*s}
  else if(ux>vy&&ux>wz){const s=2*Math.sqrt(1+ux-vy-wz);w=(vz-wy)/s;x=.25*s;y=(vx+uy)/s;z=(wx+uz)/s}
  else if(vy>wz){const s=2*Math.sqrt(1+vy-ux-wz);w=(wx-uz)/s;x=(vx+uy)/s;y=.25*s;z=(wy+vz)/s}
  else{const s=2*Math.sqrt(1+wz-ux-vy);w=(uy-vx)/s;x=(wx+uz)/s;y=(wy+vz)/s;z=.25*s}
  return out.set(x,y,z,w)
}
// The shortest turn that brings direction u to direction v, before q.
function swing(out,q,ux,uy,uz,vx,vy,vz){
  let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,w=1+ux*vx+uy*vy+uz*vz
  const n=1/Math.sqrt(x*x+y*y+z*z+w*w||1)
  x*=n;y*=n;z*=n;w*=n
  return out.set(w*q.x+x*q.w+y*q.z-z*q.y,w*q.y-x*q.z+y*q.w+z*q.x,w*q.z+x*q.y-y*q.x+z*q.w,w*q.w-x*q.x-y*q.y-z*q.z)
}
// A forearm takes half of the roll of its hand, as real ones do, or the skin
// of the wrist would be wrung. Both joints lie on that axis and stay. Only
// from close by can anybody see it.
function pronate(fore,hand){
  let y=fore.w*hand.y+fore.x*hand.z-fore.y*hand.w-fore.z*hand.x,w=fore.w*hand.w+fore.x*hand.x+fore.y*hand.y+fore.z*hand.z
  if(w<0){y=-y;w=-w}
  w+=Math.sqrt(y*y+w*w)
  const n=1/Math.sqrt(y*y+w*w||1)
  y*=n;w*=n
  fore.set(fore.x*w-fore.z*y,fore.y*w+fore.w*y,fore.z*w+fore.x*y,fore.w*w-fore.y*y)
}
// Writes a bone: its place, and q times the inverse of its turn at rest.
function write(rows,i,p,q,t){
  rows[i]=p.x;rows[i+1]=p.y;rows[i+2]=p.z
  rows[i+4]=q.x*t.w-q.w*t.x-q.y*t.z+q.z*t.y
  rows[i+5]=q.y*t.w-q.w*t.y-q.z*t.x+q.x*t.z
  rows[i+6]=q.z*t.w-q.w*t.z-q.x*t.y+q.y*t.x
  rows[i+7]=q.w*t.w+q.x*t.x+q.y*t.y+q.z*t.z
}
// Notes a new place and turn, and how far they have come since the last ones
// in 1/k seconds. The same turn may be written with either sign.
function learn(at,pace,i,k,x,y,z,qx,qy,qz,qw){
  const s=qx*at[i+4]+qy*at[i+5]+qz*at[i+6]+qw*at[i+7]<0?-k:k
  pace[i]=(x-at[i])*k
  pace[i+1]=(y-at[i+1])*k
  pace[i+2]=(z-at[i+2])*k
  pace[i+4]=qx*k-at[i+4]*s
  pace[i+5]=qy*k-at[i+5]*s
  pace[i+6]=qz*k-at[i+6]*s
  pace[i+7]=qw*k-at[i+7]*s
  at[i]=x
  at[i+1]=y
  at[i+2]=z
  at[i+4]=qx
  at[i+5]=qy
  at[i+6]=qz
  at[i+7]=qw
}
// The same for a bone whose turn is already counted from the rest pose.
function lay(rows,i,p,q){
  rows[i]=p.x;rows[i+1]=p.y;rows[i+2]=p.z
  rows[i+4]=q.x;rows[i+5]=q.y;rows[i+6]=q.z;rows[i+7]=q.w
}
// Where the turn q takes the way from one joint of the rest pose to another.
function reach(out,q,from,to,size,at){
  rotate(q,(to[0]-from[0])*size,(to[1]-from[1])*size,(to[2]-from[2])*size)
  return out.set(at.x+r[0],at.y+r[1],at.z+r[2])
}
// How each bone is turned when the joints are where the rest pose has them, by
// the very rules that a pose goes through. A person who stands like the model
// then shows the model exactly as it was made.
export function restTurns(joints){
  const pool=new BodyPool(),{turns}=pool,upright={size:1,q:quat(),at:(out,x,y,z)=>out.set(x,y,z)},[p,c]=[joints[PELVIS],joints[CHEST]]
  const limb=bone=>pool.limb(upright,bone,...[0,1,2].map(k=>vec(...joints[bone+k])))
  for(const k of [0,1]){
    limb(ARM[k])
    limb(LEG[k])
    turns[ARM[k]+2].copy(turns[ARM[k]+1])
  }
  // The trunk leans by the way from the hips to the chest. Belly, neck and
  // head follow from their neighbours and are upright at rest.
  const half=Math.atan2(c[2]-p[2],c[1]-p[1])*.5
  pool.hips(turns[PELVIS],turns[CHEST].set(Math.sin(half),0,0,Math.cos(half)),LEAN)
  return turns
}

// A thing that the pose code may move after the rig has placed it, like the
// parts it used to get.
const loose=()=>({p:vec(),q:quat(),s:vec(1,1,1),was:vec()})

// Memory of the display alone: the level last drawn, how far the arms are over
// the head, where the eyes are drawn to and how far a weapon is raised.
// Everything eases, nothing pops.
// From dust on, which is the powder that a cloud has left on the clothes, it
// belongs to the smooth bodies: the square of the distance as it looks, the row
// in the last picture and the number of that picture. Then the last pose: when
// it was taken, how long it may serve, the pose itself and how fast it changes.
// `near` is how far the close-up has come in place of the first level.
export const memory=()=>({lod:-1,mesh:-1,shown:0,brace:0,look:0,yaw:0,lift:0,raise:0,dust:0,gap:0,near:0,row:-1,serial:-1,posed:-9,hold:0,at:null,pace:null})
// A pose is kept like a row, but counted from where the person is shown. Eight
// more numbers tell about the trunk that a bag hangs on.
const TURNS=17*8

export class BodyPool{
  constructor(){
    this.library=null
    this.time=0
    this.rows=new Float32Array(FLOATS*32)
    this.count=0
    // Rows with the same model and level of detail follow each other.
    this.groups=[]
    this.used=0
    this.serial=0
    this.open=false
    this.people=[]
    // The row whose copy a row is, or -1.
    this.echoes=[]
    this.numbers=[]
    this.trunks=[]
    this.luck=1
    this.trunk={p:vec(),q:quat()}
    this.skull={p:vec(),q:quat()}
    this.heading=null
    this.joints=Array.from({length:17},vec)
    this.turns=Array.from({length:17},quat)
    this.feet=[loose(),loose()]
    this.palms=[loose(),loose()]
    this.shins=[0,1].map(k=>({p:this.joints[LEG[k]+1],q:this.turns[LEG[k]+1]}))
  }
  begin(library,time){
    this.library=library
    this.time=time
    this.count=this.used=0
    this.serial++
    this.open=false
  }
  group(model,lod,close=false){
    const g=this.groups[this.used++]??={model:0,lod:0,close:false,from:0,count:0}
    g.model=model
    g.lod=lod
    g.close=close
    g.from=this.count
    g.count=0
  }
  // The next row, for somebody who is drawn in this picture.
  row(person){
    const row=this.count++
    if(this.count*FLOATS>this.rows.length){
      const more=new Float32Array(this.rows.length*2)
      more.set(this.rows)
      this.rows=more
    }
    this.groups[this.used-1].count++
    this.people[row]=person
    this.echoes[row]=-1
    return row
  }
  // Somebody who was just drawn, once more in the group at hand: while one mesh
  // takes the place of another both are there, and every pixel shows one of
  // them. Below zero, a coverage takes the pixels that the other one leaves.
  echo(person,shown,rest){
    const first=person.figure.row,row=this.row(person),{rows}=this
    rows.copyWithin(row*FLOATS,first*FLOATS,(first+1)*FLOATS)
    rows[first*FLOATS+ABOUT.COVERAGE*8+3]=shown
    rows[row*FLOATS+ABOUT.COVERAGE*8+3]=rest
    this.echoes[row]=first
    const kept=this.trunks[row]??={p:vec(),q:quat()}
    kept.p.copy(this.trunks[first].p)
    kept.q.copy(this.trunks[first].q)
  }
  // Further away a pose serves for a few pictures. In between every joint goes
  // on at its last speed around p, where the person is shown now. That costs a
  // tenth of a new pose. `figure` is the memory of crowd-figure.js.
  serves({figure:f}){return !!f&&f.serial===this.serial-1&&this.time-f.posed<f.hold}
  again(person,p){
    if(!this.serves(person))return false
    const f=person.figure,t=this.time-f.posed,row=this.row(person),o=row*FLOATS,{rows,trunk}=this,{at,pace}=f
    for(let i=0;i<TURNS;i+=8){
      const k=o+i
      rows[k]=p.x+at[i]+pace[i]*t
      rows[k+1]=p.y+at[i+1]+pace[i+1]*t
      rows[k+2]=p.z+at[i+2]+pace[i+2]*t
      rows[k+3]=at[i+3]
      rows[k+4]=at[i+4]+pace[i+4]*t
      rows[k+5]=at[i+5]+pace[i+5]*t
      rows[k+6]=at[i+6]+pace[i+6]*t
      rows[k+7]=at[i+7]+pace[i+7]*t
    }
    for(let i=TURNS;i<FLOATS;i++)rows[o+i]=at[i]
    const i=FLOATS
    trunk.p.set(p.x+at[i]+pace[i]*t,p.y+at[i+1]+pace[i+1]*t,p.z+at[i+2]+pace[i+2]*t)
    trunk.q.set(at[i+4]+pace[i+4]*t,at[i+5]+pace[i+5]*t,at[i+6]+pace[i+6]*t,at[i+7]+pace[i+7]*t).normalize()
    this.settle(row)
    rows[o+ABOUT.COVERAGE*8+3]=person.coverage??1
    rows[o+ABOUT.BEFORE*8+3]=f.row
    rows[o+ABOUT.TRACK*8+3]=0
    f.serial=this.serial
    f.row=row
    return true
  }
  // Lets the pose that was just finished serve for about so many seconds.
  keep(person,p,wait){
    const f=person.figure,{rows,trunk,time}=this,o=this.at*FLOATS,since=time-f.posed
    const {at,pace}=f.at?f:Object.assign(f,{at:new Float32Array(FLOATS+8),pace:new Float32Array(FLOATS+8)})
    // Without a pose shortly before there is no speed to go on with.
    const k=since>0&&since<.2?1/since:0
    for(let i=0;i<TURNS;i+=8){
      learn(at,pace,i,k,rows[o+i]-p.x,rows[o+i+1]-p.y,rows[o+i+2]-p.z,rows[o+i+4],rows[o+i+5],rows[o+i+6],rows[o+i+7])
      at[i+3]=rows[o+i+3]
    }
    for(let i=TURNS;i<FLOATS;i++)at[i]=rows[o+i]
    const {p:m,q}=trunk
    learn(at,pace,FLOATS,k,m.x-p.x,m.y-p.y,m.z-p.z,q.x,q.y,q.z,q.w)
    f.posed=time
    // Not all at once: everybody waits a little longer or shorter each time.
    this.luck=this.luck*16807%2147483647
    f.hold=k?wait*(.7+.6*this.luck/2147483647):0
  }
  start(person){
    const row=this.at=this.row(person),{model,lod}=this.groups[this.used-1]
    this.model=this.library.models[model]
    this.kind=model
    // Whether the body needs gear for the work of this person, and whether
    // that is drawn as things of its own or only as colours.
    this.plain=this.model.role==='civilian'
    this.fine=lod<2
    this.heading=null
    this.posed=false
    this.open=true
    return row
  }
  // Nobody was posed after all, like somebody who has lain there too long.
  drop(){
    this.open=false
    this.count--
    this.groups[this.used-1].count--
  }
  trunkAt({p,q}){
    this.trunk.p.copy(p)
    this.trunk.q.copy(q)
    this.posed=true
  }
  skullAt({p,q}){
    this.skull.p.copy(p)
    this.skull.q.copy(q)
  }
  leg(frame,hip,knee,ankle,s){
    this.limb(frame,LEG[sideOf(s)],hip,knee,ankle)
    return this.shins[sideOf(s)]
  }
  arm(frame,shoulder,elbow,wrist,s){
    const k=sideOf(s),palm=this.palms[k]
    this.limb(frame,ARM[k],shoulder,elbow,wrist)
    const end=this.joints[ARM[k]+2],from=this.joints[ARM[k]+1],n=PALM*frame.size/(end.distanceTo(from)||1)
    palm.p.set(end.x+(end.x-from.x)*n,end.y+(end.y-from.y)*n,end.z+(end.z-from.z)*n)
    palm.was.copy(palm.p)
    palm.q.copy(this.turns[ARM[k]+1])
    return palm
  }
  // Three joints of a frame. The mesh keeps its front to the front.
  limb(frame,bone,from,mid,end){
    const {joints,turns}=this
    frame.at(joints[bone],from.x,from.y,from.z)
    frame.at(joints[bone+1],mid.x,mid.y,mid.z)
    frame.at(joints[bone+2],end.x,end.y,end.z)
    let x=from.x-mid.x,y=from.y-mid.y,z=from.z-mid.z,n=1/(Math.sqrt(x*x+y*y+z*z)||1)
    align(turns[bone],frame.q,x*n,y*n,z*n)
    x=mid.x-end.x;y=mid.y-end.y;z=mid.z-end.z;n=1/(Math.sqrt(x*x+y*y+z*z)||1)
    align(turns[bone+1],frame.q,x*n,y*n,z*n)
  }
  foot(s){return this.feet[sideOf(s)]}
  // A leg or arm that the pose code draws in one piece, without its knee.
  straight(frame,part,from,to){
    const s=from.x>=0?1:-1,k=sideOf(s)
    a.lerpVectors(from,to,.5)
    if(part==='arm')return this.arm(frame,from,a,to,s)
    this.leg(frame,from,a,to,s)
    const foot=this.feet[k],end=this.joints[LEG[k]+2]
    foot.q.copy(frame.q)
    rotate(foot.q,SOLE[0]*frame.size,SOLE[1]*frame.size,SOLE[2]*frame.size)
    foot.p.set(end.x+r[0],end.y+r[1],end.z+r[2])
    return this.shins[k]
  }
  // Where the trunk of this row is, for everything that moves along with it.
  settle(row){
    const kept=this.trunks[row]??={p:vec(),q:quat()}
    kept.p.copy(this.trunk.p)
    kept.q.copy(this.trunk.q)
  }
  // Writes the finished person. `lean` is LEAN for people on their feet and
  // 0 for everybody else.
  finish(person,style,look,lean){
    if(!this.posed)return this.drop()
    this.open=false
    const {rows,joints,turns,model}=this,{size}=style,rest=model.turns,o=this.at*FLOATS,{figure}=person
    const near=!this.groups[this.used-1].lod
    this.spine(model.joints,rest,size,lean)
    lay(rows,o,joints[PELVIS],pelvis)
    lay(rows,o+ABDOMEN*8,joints[ABDOMEN],abdomen)
    lay(rows,o+CHEST*8,joints[CHEST],chest)
    lay(rows,o+NECK*8,joints[NECK],neck)
    lay(rows,o+HEAD*8,joints[HEAD],head)
    for(let k=0;k<2;k++){
      const arm=ARM[k],leg=LEG[k],foot=this.feet[k],palm=this.palms[k]
      if(near)pronate(turns[arm+1],palm.q)
      write(rows,o+arm*8,joints[arm],turns[arm],rest[arm])
      write(rows,o+arm*8+8,joints[arm+1],turns[arm+1],rest[arm+1])
      // The pose code may lift a hand off the ground, or lay a foot down.
      write(rows,o+arm*8+16,a.copy(joints[arm+2]).add(palm.p).sub(palm.was),palm.q,rest[arm+2])
      write(rows,o+leg*8,joints[leg],turns[leg],rest[leg])
      write(rows,o+leg*8+8,joints[leg+1],turns[leg+1],rest[leg+1])
      rotate(foot.q,SOLE[0]*size,SOLE[1]*size,SOLE[2]*size)
      write(rows,o+leg*8+16,b.set(foot.p.x-r[0],foot.p.y-r[1],foot.p.z-r[2]),foot.q,rest[leg+2])
    }
    this.describe(person,style,look,o+3)
    this.hurt(person.wounds,o+34*4)
    this.settle(this.at)
    if(!figure)return
    figure.serial=this.serial
    figure.row=this.at
    figure.hold=0
  }
  // The hips lie across the line between the two hip joints. They follow the
  // trunk, except for the share `up` in which they stay upright.
  hips(out,trunk,up){
    const l=this.joints[LEG[0]],m=this.joints[LEG[1]]
    rotate(trunk,0,1,0)
    return axes(out,l.x-m.x,l.y-m.y,l.z-m.z,r[0]*(1-up),r[1]*(1-up)+up,r[2]*(1-up))
  }
  // The spine from the two frames of the pose code: hips and shoulders stay
  // exactly on their joints, the belly bends in between. All five turns are
  // counted from the rest pose.
  spine(rest,turns,size,lean){
    const {joints,trunk,skull}=this,sl=rest[ARM[0]],sr=rest[ARM[1]]
    this.hips(pelvis,trunk.q,this.heading?lean:0).multiply(undo.copy(turns[PELVIS]).conjugate())
    chest.copy(trunk.q).multiply(undo.copy(turns[CHEST]).conjugate())
    joints[PELVIS].addVectors(joints[LEG[0]],joints[LEG[1]]).multiplyScalar(.5)
    // From the middle of the shoulders down the chest to its joint.
    c.addVectors(joints[ARM[0]],joints[ARM[1]]).multiplyScalar(.5)
    high[0]=(sl[0]+sr[0])*.5;high[1]=(sl[1]+sr[1])*.5;high[2]=(sl[2]+sr[2])*.5
    reach(joints[CHEST],chest,high,rest[CHEST],size,c)
    between(abdomen,pelvis,chest,.5)
    reach(a,pelvis,rest[PELVIS],rest[ABDOMEN],size,joints[PELVIS])
    reach(joints[ABDOMEN],chest,rest[CHEST],rest[ABDOMEN],size,joints[CHEST]).add(a).multiplyScalar(.5)
    reach(joints[NECK],chest,rest[CHEST],rest[NECK],size,joints[CHEST])
    head.copy(skull.q)
    reach(joints[HEAD],head,SKULL,rest[HEAD],size,skull.p)
    // The neck leans to wherever the head is.
    between(neck,chest,head,.5)
    const h=rest[HEAD],m=rest[NECK],x=h[0]-m[0],y=h[1]-m[1],z=h[2]-m[2],n=1/(Math.sqrt(x*x+y*y+z*z)||1)
    rotate(neck,x*n,y*n,z*n)
    a.subVectors(joints[HEAD],joints[NECK])
    a.multiplyScalar(1/(a.length()||1))
    swing(neck,neck,r[0],r[1],r[2],a.x,a.y,a.z)
  }
  // `o` is the number beside the place of the first bone.
  describe(person,style,look,o){
    const {rows,model}=this,{figure}=person,{wear}=model
    rows[o+ABOUT.SIZE*8]=style.size
    rows[o+ABOUT.SHOULDERS*8]=style.width/model.width
    rows[o+ABOUT.WAIST*8]=look.waist
    rows[o+ABOUT.LIMBS*8]=look.limbs
    rows[o+ABOUT.SKIN*8]=look.complexion
    // A hat too far away for a thing of its own.
    rows[o+ABOUT.HAIR*8]=this.plain&&!this.fine&&look.hat&&look.hat!=='muffs'?look.hatColor:style.hair
    rows[o+ABOUT.COAT*8]=wear?wear.coat:style.coat
    rows[o+ABOUT.LEGS*8]=wear?wear.legs:look.bareShins&&look.skirt?look.skirt:style.pants
    rows[o+ABOUT.SHOES*8]=wear?wear.shoes:style.shoe
    rows[o+ABOUT.SEED*8]=look.seed
    rows[o+ABOUT.DUST*8]=figure?.dust??0
    rows[o+ABOUT.COVERAGE*8]=person.coverage??1
    rows[o+ABOUT.BEFORE*8]=figure&&figure.serial===this.serial-1?figure.row:-1
    rows[o+ABOUT.TRACK*8]=0
    rows[o+ABOUT.STRAP*8]=look.civilian?style.bag&&!look.carries?look.satchel?-1-style.bag:1+style.bag:0:this.plain&&look.tank?HARNESS:0
    rows[o+ABOUT.VEST*8]=this.plain&&look.vest?1+look.vest:0
    // Above the bits of the gear lies the number of the model.
    rows[o+ABOUT.KIT*8]=(this.plain?look.kit|(look.hat&&look.hat!=='muffs'&&this.fine?KIT.HAT:0):0)+this.kind*256
  }
  // The latest wounds count when there are more than the row can hold.
  hurt(wounds,o){
    const {rows,model}=this,n=wounds?Math.min(WOUNDS,wounds.length):0
    let bones=0
    for(let i=0;i<WOUNDS;i++){
      const j=o+i*4,w=i<n?wounds[wounds.length-1-i]:null
      if(!w){
        rows[j]=rows[j+1]=rows[j+2]=rows[j+3]=rows[o+12+i]=0
        continue
      }
      const at=model.joints[w.bone]
      rows[j]=at[0]+w.x
      rows[j+1]=at[1]+w.y
      rows[j+2]=at[2]+w.z
      rows[j+3]=w.r
      rows[o+12+i]=Math.max(0,this.time-w.at)
      bones+=w.bone*32**i
    }
    rows[o+15]=bones
  }
  // Each body is one entry in the list of moving things. Its bags and tools
  // carry the same number. The list is short, so far people stay out of it.
  follow(tracks){
    const {rows,numbers,people,trunks,echoes}=this
    for(let g=0;g<this.used;g++){
      const {from,count,lod}=this.groups[g]
      for(let i=from;i<from+count;i++)
        rows[i*FLOATS+ABOUT.TRACK*8+3]=numbers[i]=echoes[i]>=0?numbers[echoes[i]]:lod<2?tracks.follow(people[i],trunks[i].p,trunks[i].q):0
    }
  }
}
