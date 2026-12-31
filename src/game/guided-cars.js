import {vec,quat,ID} from './common.js'
import {WORLD} from './world.js'

// Hundreds of cars only ever follow their lane. The solver used to refit a
// moving mesh for each of them on every tick. Switch those bodies off, and
// switch one on before anything solid can reach it. Rays test the same hulls
// here, so aiming, cover and drifting chips still find every car.
const CELL=16,left=WORLD.left-CELL,top=WORLD.top-CELL
const columns=Math.ceil((WORLD.right-left)/CELL)+1,rows=Math.ceil((WORLD.bottom-top)/CELL)+1
// Bodies stay on for half a second after the last thing came close.
const hold=30
// Covers one tick of both movements and the solver's contact prediction.
const margin=3
// What lies still is looked at every two to five ticks. By then the fastest car
// has come this much closer, 24 m/s in a panic.
const LOOKS=2,SPREAD=3,approach=2
// The index is built at most once per tick, before or after the cars move.
const drift=.4
const column=x=>Math.max(0,Math.min(columns-1,Math.floor((x-left)/CELL)))
const row=z=>Math.max(0,Math.min(rows-1,Math.floor((z-top)/CELL)))

const axes=['x','y','z']
const inverse=quat(),turned=quat()
const center=vec(),heading=vec(),start=vec(),along=vec(),face=vec(),normal=vec()

// Nearest triangle of a hollow box, as on the collision mesh: the near face
// from outside, or the far one, seen from behind, for a ray that starts inside.
function boxHit(half,limit){
  let enter=-Infinity,exit=Infinity,near=null,far=null
  for(const k of axes){
    const o=start[k],d=along[k],h=half[k]*.5
    if(Math.abs(d)<1e-12){
      if(Math.abs(o)>h)return -1
      continue
    }
    const a=(-h-o)/d,b=(h-o)/d
    const first=Math.min(a,b),last=Math.max(a,b)
    if(first>enter){enter=first;near=k}
    if(last<exit){exit=last;far=k}
    if(enter>exit)return -1
  }
  const t=enter>=0?enter:exit,k=enter>=0?near:far
  if(t<0||t>limit||!k)return -1
  face.set(0,0,0)[k]=along[k]>0?-1:1
  return t
}

// Tail booms and signal arms reach past the nominal box of their owner.
function boundOf({s,hulls}){
  let r=hulls?.length?0:s.length()*.5
  if(hulls)for(const h of hulls)r=Math.max(r,h.p.length()+h.s.length()*.5)
  return r
}

export class GuidedCars{
  constructor(physics,cars){
    this.physics=physics
    this.cars=cars
    this.tick=0
    this.heads=new Int32Array(columns*rows)
    this.next=new Int32Array(cars.length*4)
    this.owner=new Int32Array(cars.length*4)
    this.stale=true
    this.count=0
    this.floor=Infinity
    this.ceiling=-Infinity
    this.scan=0
    this.turn=0
    for(const car of cars){
      car.bound=boundOf(car)
      this.park(car)
    }
  }
  // A car that has come into the city after the start.
  adopt(car){
    car.bound=boundOf(car)
    this.park(car)
    if(this.cars.length*4<=this.next.length)return
    this.next=new Int32Array((this.cars.length+64)*4)
    this.owner=new Int32Array(this.next.length)
    this.stale=true
  }
  park(car){
    car.parked=true
    car.body.setEnabled(false)
  }
  // Continue from the pose of the last tick, so the first guided step gives
  // the solver the car's real speed.
  embody(car){
    const {body,p,q}=car
    body.setTranslation(p,false)
    body.setRotation(q,false)
    body.setEnabled(true)
    car.parked=false
    car.solidAt=this.physics.steps
  }
  // The solver's queries see a new body only after its next step.
  hidden(car){
    return car.parked||car.solidAt===this.physics.steps
  }
  touch(car){
    car.needed=this.tick+hold
    if(car.parked)this.embody(car)
  }
  index(){
    const {cars,heads,next,owner}=this
    if(!this.stale&&this.count===cars.length)return
    this.stale=false
    this.count=cars.length
    heads.fill(-1)
    let n=0,floor=Infinity,ceiling=-Infinity
    for(let i=0;i<cars.length;i++){
      const car=cars[i]
      if(car.active||!car.body)continue
      const {x,y,z}=car.p,r=car.bound+drift
      if(y-r<floor)floor=y-r
      if(y+r>ceiling)ceiling=y+r
      const x1=column(x+r),z1=row(z+r)
      for(let a=column(x-r);a<=x1;a++)for(let b=row(z-r);b<=z1;b++){
        const cell=a*rows+b
        owner[n]=i
        next[n]=heads[cell]
        heads[cell]=n++
      }
    }
    this.floor=floor
    this.ceiling=ceiling
  }
  // Wake every car whose bounds come within the given box around a point.
  reach(x,y,z,rx,ry,rz){
    this.index()
    if(y-ry>this.ceiling||y+ry<this.floor)return false
    const {cars,heads,next,owner}=this
    const x1=column(x+rx),z1=row(z+rz)
    let fresh=false
    for(let a=column(x-rx);a<=x1;a++)for(let b=row(z-rz);b<=z1;b++){
      for(let n=heads[a*rows+b];n>=0;n=next[n]){
        const car=cars[owner[n]]
        if(!car||car.active||!car.body)continue
        const {p,bound}=car
        if(Math.abs(p.x-x)>rx+bound||Math.abs(p.z-z)>rz+bound||Math.abs(p.y-y)>ry+bound)continue
        this.touch(car)
        if(this.hidden(car))fresh=true
      }
    }
    return fresh
  }
  // For shape queries (walking, standing room, the release path of a throw).
  near(p,r){
    if(this.reach(p.x,p.y,p.z,r,r,r))this.physics.dirty=true
  }
  // The recorded speed is one tick old. A fresh kick or throw covers less
  // than the margin in the tick that nobody knows about yet.
  sweep(obj,dt){
    const {p}=obj,v=obj.beforeV
    const r=(obj.bound??=boundOf(obj))+margin+(v?2*dt*Math.hypot(v.x,v.y,v.z):0)
    this.reach(p.x,p.y,p.z,r,r,r)
  }
  // Only the cars move past something that lies still. The turns differ, or
  // hundreds of pieces of one collapse would all come up in the same tick.
  pass(obj){
    if(this.tick<obj.passedAt)return
    obj.passedAt=this.tick+LOOKS+(this.turn=(this.turn+1)&SPREAD)
    const {p}=obj,r=(obj.bound??=boundOf(obj))+margin+approach
    this.reach(p.x,p.y,p.z,r,r,r)
  }
  // Decide before the cars move which of them can be touched this tick.
  update(arena,dt){
    this.tick++
    this.stale=true
    for(const obj of arena.active){
      if(!obj.body)continue
      if(obj.resting&&!obj.beforeV)this.pass(obj)
      else this.sweep(obj,dt)
    }
    for(const s of arena.falling){
      if(!s.body)continue
      const reach=.5*Math.hypot(s.s.x,s.s.y,s.s.z)+margin
      if(s.p.y-reach<20)this.fallen(s,dt)
    }
    for(const b of arena.bridges??[]){
      if(b.drops?.size)for(const u of b.drops)if(u.body)this.sweep(u,dt)
      // A guide on a sagging panel hands its measured descent to the solver.
      if(b.moving?.size)for(const car of this.cars){
        if(car.bridge===b&&(car.span||car.deck)&&!car.active&&car.body)this.touch(car)
      }
    }
    for(const car of this.cars){
      if(!car.parked&&!car.active&&car.body&&car.needed<this.tick)this.park(car)
    }
  }
  // A toppling block is far larger than its surroundings. Fit the box of its
  // actual orientation instead of a sphere.
  fallen({p,q,s,velocity:v,spin=0},dt){
    const {x,y,z,w}=q
    const run=margin+2*dt*((v?Math.hypot(v.x,v.y,v.z):30)+Math.abs(spin)*s.y)
    const rx=Math.abs(.5-y*y-z*z)*s.x+Math.abs(x*y-z*w)*s.y+Math.abs(x*z+y*w)*s.z+run
    const ry=Math.abs(x*y+z*w)*s.x+Math.abs(.5-x*x-z*z)*s.y+Math.abs(y*z-x*w)*s.z+run
    const rz=Math.abs(x*z-y*w)*s.x+Math.abs(y*z+x*w)*s.y+Math.abs(.5-x*x-y*y)*s.z+run
    this.reach(p.x,p.y,p.z,rx,ry,rz)
  }
  strike(car,origin,dir,limit){
    const {p,q,bound}=car
    center.subVectors(origin,p)
    const a=dir.x*dir.x+dir.y*dir.y+dir.z*dir.z
    const b=center.dot(dir),c=center.lengthSq()-bound*bound
    if(c>0&&(b>0||b*b<a*c))return null
    inverse.copy(q).conjugate()
    center.applyQuaternion(inverse)
    heading.copy(dir).applyQuaternion(inverse)
    let found=false
    for(const h of car.hulls){
      start.copy(center).sub(h.p)
      along.copy(heading)
      const tilted=h.q&&h.q!==ID
      if(tilted){
        turned.copy(h.q).conjugate()
        start.applyQuaternion(turned)
        along.applyQuaternion(turned)
      }
      const t=boxHit(h.s,limit)
      if(t<0)continue
      limit=t
      found=true
      normal.copy(face)
      if(tilted)normal.applyQuaternion(h.q)
    }
    return found?{p:null,normal:normal.clone().applyQuaternion(q),dist:limit,obj:car}:null
  }
  // Walk the cells under the part of the ray that is low enough to matter.
  cast(origin,dir,max,skip=null){
    this.index()
    let from=0,to=max
    if(Math.abs(dir.y)<1e-9){
      if(origin.y>this.ceiling||origin.y<this.floor)return null
    }else{
      const a=(this.floor-origin.y)/dir.y,b=(this.ceiling-origin.y)/dir.y
      from=Math.max(0,Math.min(a,b))
      to=Math.min(max,Math.max(a,b))
      if(from>to)return null
    }
    const {cars,heads,next,owner}=this
    const px=origin.x+dir.x*from-left,pz=origin.z+dir.z*from-top
    let x=Math.floor(px/CELL),z=Math.floor(pz/CELL)
    const sx=Math.sign(dir.x),sz=Math.sign(dir.z)
    const dx=sx?CELL/Math.abs(dir.x):Infinity,dz=sz?CELL/Math.abs(dir.z):Infinity
    let tx=sx?from+((x+(sx>0?1:0))*CELL-px)/dir.x:Infinity
    let tz=sz?from+((z+(sz>0?1:0))*CELL-pz)/dir.z:Infinity
    const scan=++this.scan
    let best=null,enter=from
    while(enter<=to){
      if(x>=0&&x<columns&&z>=0&&z<rows){
        for(let n=heads[x*rows+z];n>=0;n=next[n]){
          const car=cars[owner[n]]
          if(!car||car.seen===scan)continue
          car.seen=scan
          if(car===skip||car.active||!car.body||!this.hidden(car))continue
          const hit=this.strike(car,origin,dir,to)
          if(hit){best=hit;to=hit.dist}
        }
      }else if((x<0&&sx<=0)||(x>=columns&&sx>=0)||(z<0&&sz<=0)||(z>=rows&&sz>=0))break
      if(tx<tz){enter=tx;tx+=dx;x+=sx}
      else{enter=tz;tz+=dz;z+=sz}
    }
    if(best)best.p=origin.clone().addScaledVector(dir,best.dist)
    return best
  }
}
