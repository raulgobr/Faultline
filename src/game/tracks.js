import {vec,quat} from './common.js'

// The way of every moving body from the last picture into this one. The
// temporal filter follows it back to what it has already collected there.
// All parts of a body carry one number:
//   0  not in the last picture, or moved to another place since
//   1  at rest
//   from 2 on, a row of three vectors. They hold the rotation and the shift
//      from a point of the body in this picture to the same point in the last
export const TRACKS=256
// Instances carry the number above their material: material + TAG * number.
export const TAG=64
const LEAP=9     // squared metres between two pictures

const turn=quat()
export class Tracks{
  constructor(){
    this.rows=new Float32Array(TRACKS*12)
    this.last=new WeakMap()
    this.frame=1
    this.count=2
  }
  begin(){
    this.frame++
    this.count=2
  }
  // Once per picture for each body that is drawn.
  follow(body,p,q){
    const was=this.last.get(body)
    if(!was){
      this.last.set(body,{p:p.clone(),q:q.clone(),frame:this.frame})
      return 0
    }
    const number=was.frame===this.frame-1?this.number(was,p,q):0
    was.p.copy(p)
    was.q.copy(q)
    was.frame=this.frame
    return number
  }
  number(was,p,q){
    const way=was.p.distanceToSquared(p)
    if(!way&&was.q.equals(q))return 1
    if(way>LEAP||this.count>=TRACKS)return 0
    const {x,y,z,w}=turn.copy(q).conjugate().premultiply(was.q),n=this.count++,r=this.rows
    const row=(k,a,b,c,from)=>{
      const o=n*12+k*4
      r[o]=a;r[o+1]=b;r[o+2]=c
      r[o+3]=from-a*p.x-b*p.y-c*p.z
    }
    row(0,1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),was.p.x)
    row(1,2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),was.p.y)
    row(2,2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y),was.p.z)
    return n
  }
}
