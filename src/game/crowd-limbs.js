import {vec} from './common.js'

// Arms and legs as two links with a hinge in between.

// The middle joint leaves the straight line towards the pole, so knees and
// elbows only ever bend the natural way. Both links have the same length.
export function hinge(out,a,b,length,px,py,pz){
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d2=Math.max(.0004,x*x+y*y+z*z)
  const along=(px*x+py*y+pz*z)/d2
  px-=along*x;py-=along*y;pz-=along*z
  const k=Math.sqrt(Math.max(0,length*length-d2*.25)/Math.max(1e-6,px*px+py*py+pz*pz))
  out.x=(a.x+b.x)*.5+px*k
  out.y=(a.y+b.y)*.5+py*k
  out.z=(a.z+b.z)*.5+pz*k
  return out
}
// What is out of reach stays out of reach. Bones do not stretch.
export function within(p,from,most){
  const x=p.x-from.x,y=p.y-from.y,z=p.z-from.z,d2=x*x+y*y+z*z
  if(d2<=most*most)return
  const k=most/Math.sqrt(d2)
  p.set(from.x+x*k,from.y+y*k,from.z+z*k)
}
// A limb that swings freely slows down before it is stretched out.
export function soften(p,from,easy,give,share){
  const x=p.x-from.x,y=p.y-from.y,z=p.z-from.z,d=Math.sqrt(x*x+y*y+z*z),over=d-easy
  if(over<=0)return
  const k=1-share*over*over/((over+give)*d)
  p.set(from.x+x*k,from.y+y*k,from.z+z*k)
}

// One pose of an arm: directions of both links, the bend between them and the
// side to which the forearm leaves the line of the upper arm.
class Bend{
  constructor(){
    this.u=vec();this.f=vec();this.n=vec()
    this.upper=this.fore=this.angle=.5
  }
  read(shoulder,elbow,wrist){
    const {u,f,n}=this
    this.upper=u.subVectors(elbow,shoulder).length()
    this.fore=f.subVectors(wrist,elbow).length()
    u.multiplyScalar(1/this.upper)
    f.multiplyScalar(1/this.fore)
    const cos=u.x*f.x+u.y*f.y+u.z*f.z
    this.angle=cos>=1?0:cos<=-1?Math.PI:Math.acos(cos)
    n.set(f.x-u.x*cos,f.y-u.y*cos,f.z-u.z*cos)
    n.multiplyScalar(1/Math.max(1e-6,n.length()))
    return this
  }
  // Carry that side along while the upper arm turns towards `to`.
  carry(to){
    const {u,n}=this,k=(n.x*to.x+n.y*to.y+n.z*to.z)/Math.max(.02,1+u.x*to.x+u.y*to.y+u.z*to.z)
    n.set(n.x-k*(u.x+to.x),n.y-k*(u.y+to.y),n.z-k*(u.z+to.z))
    return n
  }
}
// An even turn from one direction to another. A straight blend would race
// through the middle of a wide turn, like that of an arm on its way up over
// the head. Close to opposite directions it has to do.
function between(out,u,v,share){
  const cos=Math.max(-.98,u.x*v.x+u.y*v.y+u.z*v.z)
  let a=1-share,b=share
  if(cos<.8){
    const angle=Math.acos(cos)
    a=Math.sin(a*angle)
    b=Math.sin(b*angle)
  }
  out.set(u.x*a+v.x*b,u.y*a+v.y*b,u.z*a+v.z*b)
  return out.multiplyScalar(1/Math.max(1e-6,out.length()))
}
const now=new Bend(),then=new Bend(),mid=vec(),line=vec(),side=vec()
// Draws a hand towards a place by a weight. Joints turn, they do not travel in
// straight lines: a blend of places would snap the elbow from behind the back
// to the front in a tenth of a second.
export function draw(shoulder,elbow,wrist,place,weight,length,most,px,py,pz){
  if(weight<=0)return
  within(place,shoulder,most)
  hinge(mid,shoulder,place,length,px,py,pz)
  if(weight>=1){
    elbow.copy(mid)
    wrist.copy(place)
    return
  }
  now.read(shoulder,elbow,wrist)
  then.read(shoulder,mid,place)
  between(line,now.u,then.u,weight)
  between(side,now.carry(line),then.carry(line),weight)
  const angle=now.angle+(then.angle-now.angle)*weight,upper=now.upper+(then.upper-now.upper)*weight
  const fore=now.fore+(then.fore-now.fore)*weight,c=fore*Math.cos(angle),s=fore*Math.sin(angle)
  elbow.set(shoulder.x+line.x*upper,shoulder.y+line.y*upper,shoulder.z+line.z*upper)
  wrist.set(elbow.x+line.x*c+side.x*s,elbow.y+line.y*c+side.y*s,elbow.z+line.z*c+side.z*s)
}
