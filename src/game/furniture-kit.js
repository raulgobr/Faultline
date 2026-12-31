import {vec,quat,rot,MAT as M,TAU} from './common.js'
import {ROOM,finish} from './room-kinds.js'
import {roomBox} from './furniture-shapes.js'

// Quarter turns that all furniture against a wall shares.
const QUARTER=[0,1,2,3].map(k=>rot(0,k*TAU/4))
const mix=quat(),spot=vec()
const quarterOf=turn=>{
  const k=turn/(TAU/4),near=Math.round(k)
  return Math.abs(k-near)<1e-6?QUARTER[(near%4+4)%4]:null
}

// Collects one storey. A model works in its own frame, metres with the front
// toward +z, and every part is written straight in world coordinates.
export class Kit{
  constructor(y){
    this.y=y
    this.parts=[]
    this.solids=[]
    this.lamps=[]
    this.loose=[]
    this.seats=[]
    this.count=this.piece=0
    this.at(0,0)
  }
  at(x,z,turn=0,y=0){
    this.ox=x;this.oy=this.y+y;this.oz=z
    this.turn=turn
    this.c=Math.cos(turn);this.s=Math.sin(turn)
    this.q=quarterOf(turn)??rot(0,turn)
    return this
  }
  // Whatever `draw` adds is one piece of furniture and breaks as a whole. What
  // belongs to no piece is part of the building.
  whole(draw){
    const around=this.piece
    this.piece=++this.count
    draw(this)
    this.piece=around
  }
  place(x,y,z){return vec(this.ox+x*this.c+z*this.s,this.oy+y,this.oz-x*this.s+z*this.c)}
  put(shape,x,y,z,w,h,d,color,mat,param,q){
    const a={p:this.place(x,y,z),s:vec(w,h,d),q:q?this.q.clone().multiply(q):this.q,color,mat,shape,param,piece:this.piece}
    this.parts.push(a)
    return a
  }
  // A box with one of the finishes of room-kinds.js.
  box(kind,x,y,z,w,h,d,color,variant=0,q=null){return this.put('box',x,y,z,w,h,d,color,M.ROOM,finish(kind,variant),q)}
  soft(kind,x,y,z,w,h,d,color,variant=0,q=null){return this.put('trim',x,y,z,w,h,d,color,M.ROOM,finish(kind,variant),q)}
  drum(kind,x,y,z,w,h,d,color,variant=0,q=null){return this.put('drum',x,y,z,w,h,d,color,M.ROOM,finish(kind,variant),q)}
  // The part `a` has a close-up of its own, or is contained in one and left out
  // when that is drawn. See room-close.js.
  near(name,a){
    if(name)a.rich=name
    return a
  }
  inside(name,a){
    a.within=name
    return a
  }
  // A baked model that stands at x, y, z, with an extra turn of its own.
  model(name,x,y,z,color,{variant=0,turn=0,wide=1,high=1,deep=1}={}){
    const {p,s}=roomBox(name),c=Math.cos(turn),k=Math.sin(turn),px=p.x*wide,pz=p.z*deep
    return this.put(name,x+px*c+pz*k,y+p.y*high,z-px*k+pz*c,s.x*wide,s.y*high,s.z*deep,color,M.ROOM,
      finish(ROOM.MODEL,variant),turn?mix.setFromAxisAngle(spot.set(0,1,0),turn):null)
  }
  solid(x,y,z,w,h,d){
    this.solids.push({p:this.place(x,y,z),s:vec(w,h,d),q:this.q,piece:this.piece})
  }
  // `power` is the light on a white wall one metre away. `reach` in metres. The
  // part that was put down last is its fitting.
  lamp(x,y,z,color,power,{reach=7,down=1}={}){
    const lamp={p:this.place(x,y,z),color,power,reach,down,piece:this.piece,fitting:this.parts.at(-1)}
    this.lamps.push(lamp)
    return lamp
  }
  // Room for one person here, who looks along +z. `on` is the height of the
  // seat, or 0 for somebody who stands.
  person(x,z,on=.46,busy=true){this.seats.push({p:this.place(x,0,z),yaw:this.turn,on,busy})}
  // What `draw` adds can be thrown about: one body per call. It keeps its
  // place when the desk behind it breaks, but not when it stood `on` that desk.
  free(w,h,d,draw){
    const first=this.parts.length,p=this.place(0,h/2,0),on=this.piece
    this.piece=0
    draw()
    this.piece=on
    this.loose.push({first,count:this.parts.length-first,p,s:vec(w,h,d),q:this.q,on:p.y-h/2>this.y+.2?on:0})
  }
  // The same for a single part that has just been put down.
  toss(a){
    a.piece=0
    this.loose.push({first:this.parts.length-1,count:1,p:a.p,s:a.s,q:a.q,on:this.piece})
  }
}
