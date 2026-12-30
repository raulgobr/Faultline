import {vec,quat} from './common.js'
import {align} from './crowd-rig.js'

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
export const ABOUT={SIZE:0,TRUNK:1,LIMBS:2,BEFORE:3,TRACK:4,COVERAGE:5,SKIN:6,HAIR:7,COAT:8,LEGS:9,SHOES:10,GEAR:11,SEED:12,DUST:13}
const WOUNDS=3
export const REST=restJoints()
// The pose code gives the middle of the skull, in this place at rest.
const SKULL=REST[HEAD]

const r=new Float64Array(3)
const pelvis=quat(),abdomen=quat(),chest=quat(),neck=quat(),head=quat(),hand=quat()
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
function axes(out,ux,uy,uz,vx,vy,vz){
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
  // The trunk leans by the way from the hips to the chest.
  const half=Math.atan2(c[2]-p[2],c[1]-p[1])*.5
  pool.trunk.q.set(Math.sin(half),0,0,Math.cos(half))
  pool.skull.p.set(...joints[HEAD])
  pool.heading=upright.q
  pool.spine(joints,1,LEAN,joints[HEAD])
  ;[pelvis,abdomen,chest,neck,head].forEach((q,i)=>turns[i].copy(q))
  return turns
}

// A thing that the pose code may move after the rig has placed it, like the
// parts it used to get.
const loose=()=>({p:vec(),q:quat(),s:vec(1,1,1),was:vec()})

export class BodyPool{
  constructor(){
    this.library=null
    this.rows=new Float32Array(FLOATS*32)
    this.count=0
    // Rows with the same model and level of detail follow each other.
    this.groups=[]
    this.used=0
    this.serial=0
    this.open=false
    this.people=[]
    this.numbers=[]
    this.trunks=[]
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
  group(model,lod){
    const g=this.groups[this.used]??=(this.groups[this.used]={model:0,lod:0,from:0,count:0})
    this.used++
    g.model=model
    g.lod=lod
    g.from=this.count
    g.count=0
  }
  // The next row, for somebody who is drawn in this picture.
  start(person){
    const row=this.count++
    if(this.count*FLOATS>this.rows.length){
      const more=new Float32Array(this.rows.length*2)
      more.set(this.rows)
      this.rows=more
    }
    this.groups[this.used-1].count++
    this.row=row
    this.people[row]=person
    this.model=this.library.models[this.groups[this.used-1].model]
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
  // Writes the finished person. `lean` is LEAN for people on their feet and
  // 0 for everybody else.
  finish(person,style,look,lean){
    if(!this.posed)return this.drop()
    this.open=false
    const {rows,joints,turns,trunk,skull,model}=this,rest=model.joints,size=style.size,o=this.row*FLOATS
    this.spine(rest,size,lean)
    const write=(bone,p,q)=>{
      const i=o+bone*8,t=model.turns[bone]
      rows[i]=p.x;rows[i+1]=p.y;rows[i+2]=p.z
      // The turn away from the rest pose: q times the inverse of t.
      rows[i+4]=q.x*t.w-q.w*t.x-q.y*t.z+q.z*t.y
      rows[i+5]=q.y*t.w-q.w*t.y-q.z*t.x+q.x*t.z
      rows[i+6]=q.z*t.w-q.w*t.z-q.x*t.y+q.y*t.x
      rows[i+7]=q.w*t.w+q.x*t.x+q.y*t.y+q.z*t.z
    }
    write(PELVIS,joints[PELVIS],pelvis)
    write(ABDOMEN,joints[ABDOMEN],abdomen)
    write(CHEST,joints[CHEST],chest)
    write(NECK,joints[NECK],neck)
    write(HEAD,joints[HEAD],head)
    for(let k=0;k<2;k++){
      const arm=ARM[k],leg=LEG[k],foot=this.feet[k],palm=this.palms[k]
      write(arm,joints[arm],turns[arm])
      write(arm+1,joints[arm+1],turns[arm+1])
      // The pose code may lift a hand off the ground, or lay a foot down.
      write(arm+2,a.copy(joints[arm+2]).add(palm.p).sub(palm.was),hand.copy(palm.q))
      write(leg,joints[leg],turns[leg])
      write(leg+1,joints[leg+1],turns[leg+1])
      rotate(foot.q,SOLE[0]*size,SOLE[1]*size,SOLE[2]*size)
      write(leg+2,b.set(foot.p.x-r[0],foot.p.y-r[1],foot.p.z-r[2]),foot.q)
    }
    this.describe(person,style,look,o)
    const kept=this.trunks[this.row]??=(this.trunks[this.row]={p:vec(),q:quat()})
    kept.p.copy(trunk.p)
    kept.q.copy(trunk.q)
  }
  // The spine from the two frames of the pose code: hips and shoulders stay
  // exactly on their joints, the belly bends in between.
  spine(rest,size,lean,middle=SKULL){
    const {joints,trunk,skull}=this,hl=joints[LEG[0]],hr=joints[LEG[1]],sl=joints[ARM[0]],sr=joints[ARM[1]]
    const place=(bone,q,from,at)=>{
      rotate(q,(rest[bone][0]-rest[from][0])*size,(rest[bone][1]-rest[from][1])*size,(rest[bone][2]-rest[from][2])*size)
      return joints[bone].set(at.x+r[0],at.y+r[1],at.z+r[2])
    }
    const q=trunk.q,up=this.heading&&lean>0?lean:0
    chest.copy(q)
    rotate(q,0,1,0)
    axes(pelvis,hl.x-hr.x,hl.y-hr.y,hl.z-hr.z,r[0]*(1-up),r[1]*(1-up)+up,r[2]*(1-up))
    joints[PELVIS].addVectors(hl,hr).multiplyScalar(.5)
    // Middle of the shoulders, then down the chest to its joint.
    c.addVectors(sl,sr).multiplyScalar(.5)
    const s=rest[ARM[0]],t=rest[ARM[1]],g=rest[CHEST]
    rotate(chest,(g[0]-(s[0]+t[0])*.5)*size,(g[1]-(s[1]+t[1])*.5)*size,(g[2]-(s[2]+t[2])*.5)*size)
    joints[CHEST].set(c.x+r[0],c.y+r[1],c.z+r[2])
    between(abdomen,pelvis,chest,.5)
    place(ABDOMEN,pelvis,PELVIS,joints[PELVIS])
    a.copy(joints[ABDOMEN])
    place(ABDOMEN,chest,CHEST,joints[CHEST]).add(a).multiplyScalar(.5)
    place(NECK,chest,CHEST,joints[CHEST])
    head.copy(skull.q)
    const h=rest[HEAD],m=rest[NECK]
    rotate(head,(h[0]-middle[0])*size,(h[1]-middle[1])*size,(h[2]-middle[2])*size)
    joints[HEAD].set(skull.p.x+r[0],skull.p.y+r[1],skull.p.z+r[2])
    // The neck leans to wherever the head is.
    between(neck,chest,head,.5)
    let x=h[0]-m[0],y=h[1]-m[1],z=h[2]-m[2],n=1/(Math.sqrt(x*x+y*y+z*z)||1)
    rotate(neck,x*n,y*n,z*n)
    const ux=r[0],uy=r[1],uz=r[2]
    a.subVectors(joints[HEAD],joints[NECK])
    n=1/(a.length()||1)
    swing(neck,neck,ux,uy,uz,a.x*n,a.y*n,a.z*n)
  }
  describe(person,style,look,o){
    const {rows}=this,figure=person.figure
    const about=(k,v)=>{rows[o+k*8+3]=v}
    about(ABOUT.SIZE,style.size)
    about(ABOUT.TRUNK,look.waist*(.55+.45*style.width/.4))
    about(ABOUT.LIMBS,look.limbs)
    about(ABOUT.BEFORE,figure&&figure.serial===this.serial-1?figure.row:-1)
    if(figure){
      figure.serial=this.serial
      figure.row=this.row
    }
    about(ABOUT.TRACK,0)
    about(ABOUT.COVERAGE,person.coverage??1)
    about(ABOUT.SKIN,style.skin)
    about(ABOUT.HAIR,style.hair)
    about(ABOUT.COAT,look.vest||style.coat)
    about(ABOUT.LEGS,look.bareShins&&look.skirt?look.skirt:style.pants)
    about(ABOUT.SHOES,style.shoe)
    about(ABOUT.GEAR,look.hatColor||0x23272b)
    about(ABOUT.SEED,look.seed)
    about(ABOUT.DUST,figure?.dust??0)
    this.hurt(person.wounds,o+34*4)
  }
  hurt(wounds,o){
    const {rows,model}=this,n=wounds?Math.min(WOUNDS,wounds.length):0
    let bones=0
    for(let i=0;i<WOUNDS;i++){
      const j=o+i*4
      if(i>=n){
        rows[j]=rows[j+1]=rows[j+2]=rows[j+3]=rows[o+12+i]=0
        continue
      }
      // The latest wounds count when there are more than the row can hold.
      const w=wounds[wounds.length-1-i],rest=model.joints[w.bone]??model.joints[CHEST]
      rows[j]=rest[0]+w.x
      rows[j+1]=rest[1]+w.y
      rows[j+2]=rest[2]+w.z
      rows[j+3]=w.r
      rows[o+12+i]=Math.max(0,this.time-w.at)
      bones+=w.bone*32**i
    }
    rows[o+15]=bones
  }
  // Each body is one entry in the list of moving things. Its bags and tools
  // carry the same number.
  follow(tracks){
    const {rows,numbers,people,trunks}=this
    for(let i=0;i<this.count;i++)
      rows[i*FLOATS+ABOUT.TRACK*8+3]=numbers[i]=tracks.follow(people[i],trunks[i].p,trunks[i].q)
  }
}
