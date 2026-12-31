import {vec,clamp} from '../common.js'

// A closed line through a list of points, walked by its length in metres. The
// wooden coaster is built along it and its train runs on it. Three points a
// metre are worked out once, so that a step of the train is a look into a table.
const FINE=3
const G=9.81

export class Line{
  constructor(points){
    const n=points.length,raw=[]
    for(let i=0;i<n;i++){
      const [a,b,c,d]=[-1,0,1,2].map(k=>points[(i+k+n)%n])
      const steps=Math.max(8,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2])*4))
      for(let k=0;k<steps;k++)raw.push(between(a,b,c,d,k/steps))
    }
    const at=[0]
    for(let i=1;i<=raw.length;i++)at.push(at[i-1]+raw[i-1].distanceTo(raw[i%raw.length]))
    this.length=at.at(-1)
    const count=this.count=Math.round(this.length*FINE)
    this.step=this.length/count
    // x y z of the rails, then x y z of the way ahead, then x y z of upwards.
    this.data=new Float32Array(count*9)
    let j=0
    const p=vec()
    for(let i=0;i<count;i++){
      const s=i*this.step
      while(at[j+1]<s)j++
      p.lerpVectors(raw[j],raw[(j+1)%raw.length],(s-at[j])/Math.max(1e-6,at[j+1]-at[j]))
      this.data.set([p.x,p.y,p.z],i*9)
    }
    this.lay()
  }
  // Directions, and the way that the track leans into its bends.
  lay(){
    const {data,count,step}=this,read=(i,out)=>{const o=(i+count)%count*9;return out.set(data[o],data[o+1],data[o+2])}
    const a=vec(),b=vec(),c=vec(),ahead=vec(),side=vec(),up=vec()
    for(let i=0;i<count;i++){
      read(i-5,a);read(i,b);read(i+5,c)
      ahead.subVectors(c,a).normalize()
      // How sharply it bends to the side, and how fast a train is there.
      const bend=a.add(c).addScaledVector(b,-2).multiplyScalar(1/(25*step*step))
      side.set(-ahead.z,0,ahead.x).normalize()
      const fast=2*G*Math.max(1,24-b.y)*.55,lean=clamp(bend.dot(side)*fast/G*.55,-.42,.42)
      up.set(0,1,0).addScaledVector(side,lean)
      up.addScaledVector(ahead,-up.dot(ahead)).normalize()
      data.set([ahead.x,ahead.y,ahead.z,up.x,up.y,up.z],i*9+3)
    }
  }
  index(s){
    const {length,count,step}=this
    return Math.floor(((s%length+length)%length)/step)%count
  }
  height(s){return this.data[this.index(s)*9+1]}
  slope(s){return this.data[this.index(s)*9+4]}
  // The place on the rails and the turn of something that looks ahead (-Z).
  place(s,p,q){
    const {data,length,count,step}=this,t=((s%length+length)%length)/step,i=Math.floor(t)%count,f=t-Math.floor(t)
    const a=i*9,b=(i+1)%count*9
    p.set(data[a]+(data[b]-data[a])*f,data[a+1]+(data[b+1]-data[a+1])*f,data[a+2]+(data[b+2]-data[a+2])*f)
    if(!q)return p
    ahead.set(data[a+3]+(data[b+3]-data[a+3])*f,data[a+4]+(data[b+4]-data[a+4])*f,data[a+5]+(data[b+5]-data[a+5])*f).normalize()
    up.set(data[a+6]+(data[b+6]-data[a+6])*f,data[a+7]+(data[b+7]-data[a+7])*f,data[a+8]+(data[b+8]-data[a+8])*f)
    side.crossVectors(ahead,up).normalize()
    up.crossVectors(side,ahead)
    // Columns: right, up, and backwards.
    return turnFrom(side,up,ahead.negate(),q),p
  }
}
const ahead=vec(),up=vec(),side=vec()
function turnFrom(x,y,z,q){
  const t=x.x+y.y+z.z
  if(t>0){
    const s=.5/Math.sqrt(t+1)
    return q.set((y.z-z.y)*s,(z.x-x.z)*s,(x.y-y.x)*s,.25/s)
  }
  if(x.x>y.y&&x.x>z.z){
    const s=2*Math.sqrt(1+x.x-y.y-z.z)
    return q.set(.25*s,(y.x+x.y)/s,(z.x+x.z)/s,(y.z-z.y)/s)
  }
  if(y.y>z.z){
    const s=2*Math.sqrt(1+y.y-x.x-z.z)
    return q.set((y.x+x.y)/s,.25*s,(z.y+y.z)/s,(z.x-x.z)/s)
  }
  const s=2*Math.sqrt(1+z.z-x.x-y.y)
  return q.set((z.x+x.z)/s,(z.y+y.z)/s,.25*s,(x.y-y.x)/s)
}
// Catmull-Rom with its knots at the square roots of the distances: no loops
// and no overshoot where a short leg meets a long one.
function between(a,b,c,d,t){
  const gap=(p,q)=>Math.max(1e-3,Math.sqrt(Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])))
  const t1=gap(a,b),t2=t1+gap(b,c),t3=t2+gap(c,d),u=t1+(t2-t1)*t,out=vec()
  const mix=(p,q,s,e)=>[0,1,2].map(k=>p[k]+(q[k]-p[k])*(u-s)/(e-s))
  const a1=mix(a,b,0,t1),a2=mix(b,c,t1,t2),a3=mix(c,d,t2,t3),b1=mix(a1,a2,0,t2),b2=mix(a2,a3,t1,t3)
  return out.set(...mix(b1,b2,t1,t2))
}
