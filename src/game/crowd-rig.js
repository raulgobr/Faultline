import {vec,quat,part,MAT} from './common.js'

// Finish read by the person shader: skin, hair, then three kinds of cloth.
export const SKIN=1,HAIR=2,COAT=3,CLOTH=4,SHOE=5
export const horizontal=vec(1,0,0)
const delta=vec()

// An oriented origin. Body, torso and head each have one, and every piece of
// clothing is placed in one of them with nine multiplications.
export class Frame{
  constructor(){
    this.p=vec()
    this.q=quat()
    this.size=1
    this.rx=1;this.ry=0;this.rz=0
    this.ux=0;this.uy=1;this.uz=0
    this.fx=0;this.fy=0;this.fz=1
  }
  turn(x,y,z,w){
    this.q.set(x,y,z,w)
    this.rx=1-2*(y*y+z*z);this.ry=2*(x*y+w*z);this.rz=2*(x*z-w*y)
    this.ux=2*(x*y-w*z);this.uy=1-2*(x*x+z*z);this.uz=2*(y*z+w*x)
    this.fx=2*(x*z+w*y);this.fy=2*(y*z-w*x);this.fz=1-2*(x*x+y*y)
    return this
  }
  copyTurn(q){return this.turn(q.x,q.y,q.z,q.w)}
  // Heading first, then a pitch around the shoulders. Angles are halved
  // through a series, which stays exact enough up to a quarter turn.
  heading(s,c,twist,pitch){
    // Half angle of the heading from its sine and cosine.
    let hc,hs
    if(c>-.5){hc=Math.sqrt((1+c)*.5);hs=s/(2*hc)}
    else{hs=Math.sqrt((1-c)*.5);hc=s/(2*hs)}
    if(twist){
      const t=twist*.5,t2=t*t,ts=t*(1-t2*.16667+t2*t2*.00833),tc=1-t2*.5+t2*t2*.04167
      const x=hs*tc+hc*ts
      hc=hc*tc-hs*ts;hs=x
    }
    const p=pitch*.5,p2=p*p,ps=p*(1-p2*.16667+p2*p2*.00833),pc=1-p2*.5+p2*p2*.04167
    const n=1/Math.sqrt((hs*hs+hc*hc)*(ps*ps+pc*pc))
    return this.turn(hc*ps*n,hs*pc*n,-hs*ps*n,hc*pc*n)
  }
  // World position of a point given in this frame, in unscaled metres.
  at(out,x,y,z){
    const k=this.size,{p}=this
    out.x=p.x+k*(this.rx*x+this.ux*y+this.fx*z)
    out.y=p.y+k*(this.ry*x+this.uy*y+this.fy*z)
    out.z=p.z+k*(this.rz*x+this.uz*y+this.fz*z)
    return out
  }
}

// Keep one reusable set of transforms for every visible part. No skeleton,
// materials or meshes need to be allocated in the steady-state render loop.
export class PartPool{
  constructor(){
    this.list=[]
    this.pool=[]
    this.count=0
    this.bodyPart=null
    // Runs of parts that move as one rigid body, see tracks.js. Only the rig
    // of the street crowd keeps them.
    this.marks=[]
    this.marked=0
    this.marking=false
  }
  begin(){this.count=this.marked=0}
  // The parts from number `from` on belong to this frame, or to one of the
  // smooth bodies in crowd-bones.js.
  mark(key,{p,q},from,row=-1){
    if(!this.marking)return
    const i=this.marked++,m=this.marks[i]??={key:null,p:vec(),q:quat(),from:0,to:0,row:-1}
    m.key=key
    m.p.copy(p)
    m.q.copy(q)
    m.from=from
    m.to=this.count
    m.row=row
  }
  // The list keeps its storage between frames and is cut to length on demand.
  get parts(){
    const {list,count}=this
    if(list.length!==count)list.length=count
    return list
  }
  take(shape,color,w,h,d,param,mat){
    const i=this.count++
    let m=this.pool[i]
    if(!m){
      m=this.pool[i]=part(0,0,0,1,1,1,0,0,quat())
      m.bodyPart=null
      m.coverage=1
    }
    this.list[i]=m
    m.s.x=w;m.s.y=h;m.s.z=d
    m.shape=shape
    m.color=color
    m.param=param
    m.mat=mat
    m.bodyPart=this.bodyPart
    m.coverage=1
    return m
  }
  // A piece fixed to a frame, sized in unscaled metres.
  put(frame,x,y,z,w,h,d,color,shape,param=0,mat=MAT.PERSON){
    const k=frame.size,m=this.take(shape,color,w*k,h*k,d*k,param,mat)
    frame.at(m.p,x,y,z)
    m.q.copy(frame.q)
    return m
  }
  // Stretch a limb between two joints of a frame. The mesh keeps its front
  // to the front: pitch turns the full circle, then a sideways lean of less
  // than a quarter turn follows. Neither can flip while an arm goes up.
  limb(frame,a,b,width,cap,color,shape,param){
    const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z,length=Math.sqrt(x*x+y*y+z*z)||1e-6
    const k=frame.size,m=this.take(shape,color,width*k,(length+cap*width)*k,width*k,param,MAT.PERSON)
    frame.at(m.p,(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5)
    align(m.q,frame.q,x/length,y/length,z/length)
    return m
  }
  // A plain bar in the world, for weapons and the hose.
  segment(a,b,width,color,shape='rod',mat=MAT.PLAIN){
    const length=delta.subVectors(b,a).length()
    if(length<.001)return null
    const m=this.take(shape,color,width,length+width*.29,width,0,mat)
    m.p.lerpVectors(a,b,.5)
    m.q.setFromUnitVectors(up,delta.multiplyScalar(1/length))
    return m
  }
}
const up=vec(0,1,0)
// The turn of a limb that points up along (x,y,z), a unit vector of frame q.
export function align(out,q,x,y,z){
  const level=Math.sqrt(y*y+z*z),c=level>1e-5?y/level:1
  const pc=Math.sqrt(Math.max(0,1+c)*.5),ps=z<0?-Math.sqrt(Math.max(0,1-c)*.5):Math.sqrt(Math.max(0,1-c)*.5)
  const lc=Math.sqrt((1+level)*.5),ls=-x/(2*lc)
  const a=ps*lc,b=-ps*ls,d=pc*ls,w=pc*lc,{x:qx,y:qy,z:qz,w:qw}=q
  out.set(qw*a+qx*w+qy*d-qz*b,qw*b-qx*d+qy*w+qz*a,qw*d+qx*b-qy*a+qz*w,qw*w-qx*a-qy*b-qz*d)
}
