import {vec,quat} from './common.js'

// Dents that shots and light knocks beat into a car. Each belongs to one car,
// in the frame of that car, and stays as long as the car does. The mesh keeps
// its shape: the paint bends the light instead, see materials/dents.js. Heavy
// blows still go through crumple() in traffic.js.
//
// car.dents holds {p,way,r,deep}: where it is, the way the metal was pushed,
// its radius and its depth in metres.
const MOST=8,DEEPEST=.12,WIDEST=.55
// Dents in one picture. The nearest ones count.
export const SHOWN=16

const turn=quat(),at=vec(),way=vec()

// p: a point on the coachwork, normal: out of the panel there, or against the
// blow. Both in the world.
export function dentCar(car,p,normal,radius,depth){
  const dents=car.dents??=[]
  turn.copy(car.q).invert()
  at.copy(p).sub(car.p).applyQuaternion(turn)
  way.copy(normal).applyQuaternion(turn).normalize().negate()
  // The metal beside an older dent gives way into it.
  const old=dents.find(d=>d.way.dot(way)>.6&&d.p.distanceTo(at)<d.r*.5)
  if(old){
    old.deep=Math.min(DEEPEST,old.deep+depth*.6)
    old.r=Math.min(WIDEST,Math.max(old.r,radius)*1.08)
    old.p.lerp(at,.3)
    return old
  }
  const dent={p:at.clone(),way:way.clone(),r:Math.min(WIDEST,radius),deep:Math.min(DEEPEST,depth)}
  if(dents.length<MOST)dents.push(dent)
  else{
    const least=dents.reduce((a,b)=>b.deep<a.deep?b:a)
    if(least.deep<depth)dents[dents.indexOf(least)]=dent
  }
  return dent
}

// What the shader gets: place and radius, way and depth, four numbers each.
export class DentList{
  constructor(){
    this.count=0
    this.at=new Float32Array(SHOWN*4)
    this.way=new Float32Array(SHOWN*4)
    this.far=new Float32Array(SHOWN)
  }
  clear(){this.count=0}
  // The dents of a car that is drawn at p with the turn q, this far away.
  add(dents,p,q,distance){
    for(const dent of dents){
      let i=this.count
      if(i<SHOWN)this.count++
      else{
        i=0
        for(let k=1;k<SHOWN;k++)if(this.far[k]>this.far[i])i=k
        if(this.far[i]<=distance)return
      }
      this.far[i]=distance
      at.copy(dent.p).applyQuaternion(q).add(p).toArray(this.at,i*4)
      way.copy(dent.way).applyQuaternion(q).toArray(this.way,i*4)
      this.at[i*4+3]=dent.r
      this.way[i*4+3]=dent.deep
    }
  }
}
