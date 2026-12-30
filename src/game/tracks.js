import {vec,quat} from './common.js'

// The way of every moving body from the last picture into this one. The
// temporal filter follows it back to what it has already collected there.
// All parts of a body carry one number:
//   0  not in the last picture, or moved to another place since
//   1  at rest
//   from 2 on, a row of three vectors. They hold the rotation and the shift
//      from a point of the body in this picture to the same point in the last
// The sun's shadows are not drawn for every picture. A second set of rows
// leads to where the body was when they were.
export const TRACKS=256
// Instances carry the number above their material: material + TAG * number.
export const TAG=64
// Squared metres between two pictures. At 200 m/s a missile flies 7 m in the
// thirtieth part of a second, and a jet nearly as far.
const LEAP=9,FLIGHT=400
const reach=body=>body.kind==='missile'||body.kind==='fighter'?FLIGHT:LEAP

const turn=quat()
export class Tracks{
  constructor(){
    this.rows=new Float32Array(TRACKS*12)
    this.shaded=new Float32Array(TRACKS*12)
    this.fresh=true
    this.last=new WeakMap()
    this.frame=1
    this.count=2
  }
  // `fresh`: this picture comes with new shadows.
  begin(fresh=true){
    this.fresh=fresh
    this.frame++
    this.count=2
  }
  // Once per picture for each body that is drawn.
  follow(body,p,q){
    const was=this.last.get(body),leap=reach(body)
    if(!was){
      this.last.set(body,{p:p.clone(),q:q.clone(),frame:this.frame,cast:{p:p.clone(),q:q.clone()}})
      return 0
    }
    // Out of sight in between, or moved to another place.
    if(this.fresh||was.frame<this.frame-1||was.cast.p.distanceToSquared(p)>leap){
      was.cast.p.copy(p)
      was.cast.q.copy(q)
    }
    const number=was.frame===this.frame-1?this.number(was,p,q,leap):0
    was.p.copy(p)
    was.q.copy(q)
    was.frame=this.frame
    return number
  }
  number(was,p,q,leap){
    const way=was.p.distanceToSquared(p)
    if(!way&&was.q.equals(q))return 1
    if(way>leap||this.count>=TRACKS)return 0
    const n=this.count++
    lead(this.rows,n*12,was,p,q)
    lead(this.shaded,n*12,was.cast,p,q)
    return n
  }
}
// Rotation and shift from a body at p and q back to where it was.
function lead(r,o,was,p,q){
  const {x,y,z,w}=turn.copy(q).conjugate().premultiply(was.q)
  const row=(k,a,b,c,from)=>{
    r[o+k]=a;r[o+k+1]=b;r[o+k+2]=c
    r[o+k+3]=from-a*p.x-b*p.y-c*p.z
  }
  row(0,1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),was.p.x)
  row(4,2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),was.p.y)
  row(8,2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y),was.p.z)
}
