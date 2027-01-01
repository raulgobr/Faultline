import {ID,MAT} from './common.js'
import {closeUps,nearParts} from './close-ups.js'

// Per-instance layout, the same for every render pass. Sixteen floats:
//   0 position xyz, material parameter    4 size xyz, material id
//   8 rotation xyzw                      12 sRGB colour 0..1, opacity or room
export const STRIDE=16
const MANY=1e9
const unit=Float64Array.from({length:256},(_,i)=>i/255)

export function facadeParam(a){
  return (a.suite?1024*a.suite+Math.floor(a.param):a.param)+128*(a.glassEdge||0)
}
export function partChannel(a){
  return a.fadeTrim?-30000-a.fadeTrim:a.releasedBay??a.cabin??a.room??a.coverage??1
}
// Broken concrete that moves keeps its texture fixed to the piece.
function partParam(a,moved){
  if(a.signal)return 60+a.param
  if(a.suite||a.glassEdge)return facadeParam(a)
  return moved&&(a.mat===MAT.CONCRETE||a.mat===MAT.ROOF)?1024+(a.param||0):a.param||0
}

// One growing array per shape. The first `fixed` instances survive reset().
// `dirty` asks for an upload. dirtyFrom is -1 when all of it changed, else
// only the instances dirtyFrom <= i < min(dirtyTo, count) have to be sent.
const NOTHING=new Float32Array(0)

export class Instances{
  constructor(capacity=64,shape=''){
    this.shape=shape
    this.batch=this.sink=null
    this.array=new Float32Array(STRIDE*capacity)
    this.count=this.fixed=0
    this.all()
  }
  all(){
    this.dirty=true
    this.dirtyFrom=this.dirtyTo=-1
  }
  mark(from,to){
    if(!this.dirty){
      this.dirty=true
      this.dirtyFrom=from
      this.dirtyTo=to
    }else if(this.dirtyFrom>=0){
      if(from<this.dirtyFrom)this.dirtyFrom=from
      if(to>this.dirtyTo)this.dirtyTo=to
    }
  }
  room(count){
    const old=this.array
    if(count*STRIDE<=old.length)return
    this.array=new Float32Array(Math.max(count*STRIDE,old.length*2))
    this.array.set(old)
  }
  // Append n unwritten instances and return the first float of the new run.
  extend(n){
    const at=this.count
    this.count=at+n
    if(this.count*STRIDE>this.array.length)this.room(this.count)
    if(!this.dirty||this.dirtyFrom>=0)this.mark(at,this.count)
    return at*STRIDE
  }
  push(p,s,q,color,material,param,alpha){
    const i=this.extend(1),a=this.array
    a[i]=p.x;a[i+1]=p.y;a[i+2]=p.z;a[i+3]=param
    a[i+4]=s.x;a[i+5]=s.y;a[i+6]=s.z;a[i+7]=material
    a[i+8]=q.x;a[i+9]=q.y;a[i+10]=q.z;a[i+11]=q.w
    a[i+12]=unit[color>>16&255];a[i+13]=unit[color>>8&255];a[i+14]=unit[color&255];a[i+15]=alpha
  }
  reset(){
    this.count=this.fixed
    if(this.fixed)this.mark(this.fixed,MANY)
    else this.all()
  }
}

const ORIGIN={x:0,y:0,z:0}
// The parts of a rigid body in its own space, for place().
export function bodyModel(parts){
  const model=new Batch(4)
  model.parts(parts,ORIGIN)
  return model
}

// Named shapes, each with its instance list. `lists` has the same lists in
// an array, which is faster to walk.
export class Batch{
  constructor(capacity=64){
    this.shapes=new Map()
    this.lists=[]
    this.capacity=capacity
  }
  list(shape){
    let list=this.shapes.get(shape)
    if(!list){
      this.shapes.set(shape,list=new Instances(this.capacity,shape))
      this.lists.push(list)
    }
    return list
  }
  // The same lists for things right in front of the camera: a shape that has
  // a close-up model goes to the list of that one.
  get close(){return this.nearby??=new CloseBatch(this)}
  add(shape,p,s,q=ID,color=0xffffff,mat=0,param=0,alpha=1){
    this.list(shape).push(p,s,q,color,mat,param,alpha)
  }
  // Parts of a model, in the space of a body at offset and q, or in the
  // world. Written without temporary objects: this is the hottest loop.
  // `tag` is added to the material, see tracks.js.
  parts(parts,offset=null,q=ID,tag=0,from=0,to=parts.length){
    let shape,list
    const {x,y,z,w}=q
    for(let k=from;k<to;k++){
      const a=parts[k],{p,s,q:r,color=0xffffff}=a
      if(a.shape!==shape){shape=a.shape;list=this.list(shape)}
      const i=list.extend(1),d=list.array
      if(offset){
        // Twice the cross product of the axis and the point, then again.
        const u=2*(y*p.z-z*p.y),v=2*(z*p.x-x*p.z),t=2*(x*p.y-y*p.x)
        d[i]=p.x+w*u+y*t-z*v+offset.x
        d[i+1]=p.y+w*v+z*u-x*t+offset.y
        d[i+2]=p.z+w*t+x*v-y*u+offset.z
        d[i+8]=x*r.w+w*r.x+y*r.z-z*r.y
        d[i+9]=y*r.w+w*r.y+z*r.x-x*r.z
        d[i+10]=z*r.w+w*r.z+x*r.y-y*r.x
        d[i+11]=w*r.w-x*r.x-y*r.y-z*r.z
      }else{
        d[i]=p.x;d[i+1]=p.y;d[i+2]=p.z
        d[i+8]=r.x;d[i+9]=r.y;d[i+10]=r.z;d[i+11]=r.w
      }
      d[i+3]=partParam(a,offset!==null)
      d[i+4]=s.x;d[i+5]=s.y;d[i+6]=s.z;d[i+7]=(a.mat||0)+tag
      d[i+12]=unit[color>>16&255];d[i+13]=unit[color>>8&255];d[i+14]=unit[color&255]
      d[i+15]=partChannel(a)
    }
  }
  // Another batch, already in world space.
  append(batch){
    for(const src of batch.lists)if(src.count){
      const list=this.list(src.shape),i=list.extend(src.count)
      list.array.set(src.array.subarray(0,src.count*STRIDE),i)
    }
  }
  // Another batch that holds a rigid body in its own space, now at p and q.
  place(batch,p,q,tag=0){
    const {x:px,y:py,z:pz}=p,{x,y,z,w}=q
    const xx=2*x*x,yy=2*y*y,zz=2*z*z,xy=2*x*y,xz=2*x*z,yz=2*y*z,wx=2*w*x,wy=2*w*y,wz=2*w*z
    for(const src of batch.lists)if(src.count){
      // A model is nearly always placed in the same batch: skip the lookup.
      if(src.batch!==this){src.batch=this;src.sink=this.list(src.shape)}
      const list=src.sink,from=src.array,end=src.count*STRIDE
      let i=list.extend(src.count)
      const to=list.array
      for(let j=0;j<end;j+=STRIDE,i+=STRIDE){
        const a=from[j],b=from[j+1],c=from[j+2],e=from[j+8],f=from[j+9],g=from[j+10],h=from[j+11]
        to[i]=px+a-(yy+zz)*a+(xy-wz)*b+(xz+wy)*c
        to[i+1]=py+b+(xy+wz)*a-(xx+zz)*b+(yz-wx)*c
        to[i+2]=pz+c+(xz-wy)*a+(yz+wx)*b-(xx+yy)*c
        to[i+3]=from[j+3]
        to[i+4]=from[j+4];to[i+5]=from[j+5];to[i+6]=from[j+6];to[i+7]=from[j+7]+tag
        to[i+8]=x*h+w*e+y*g-z*f
        to[i+9]=y*h+w*f+z*e-x*g
        to[i+10]=z*h+w*g+x*f-y*e
        to[i+11]=w*h-x*e-y*f-z*g
        to[i+12]=from[j+12];to[i+13]=from[j+13];to[i+14]=from[j+14];to[i+15]=from[j+15]
      }
    }
  }
  reset(){
    for(const list of this.lists)list.reset()
    return this
  }
  // Everything written so far stays until release(). reset() clears the rest.
  hold(){for(const list of this.lists)list.fixed=list.count}
  release(){
    for(const list of this.lists){list.fixed=0;list.reset()}
  }
  // For good. A cached model remembers the list it was last placed in, see place(), and
  // through it a scene that is over, with its whole city.
  drop(){
    for(const list of this.lists){
      list.array=NOTHING
      list.count=list.fixed=0
      list.batch=list.sink=null
    }
    this.lists.length=0
    this.shapes.clear()
  }
}
class CloseBatch extends Batch{
  constructor(batch){
    super()
    this.whole=batch
    this.shapes=batch.shapes
    this.lists=batch.lists
  }
  list(shape){return this.whole.list(closeUps.get(shape)??shape)}
  parts(parts,offset,q,tag,from,to){
    const near=nearParts(parts)
    if(near===parts)super.parts(parts,offset,q,tag,from,to)
    else super.parts(near,offset,q,tag)
  }
}
