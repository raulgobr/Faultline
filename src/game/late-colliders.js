// Rays read the broad phase of the solver, and that learns about a new collider
// only in the next step. An extra step of no length would bring it in at once,
// but it runs the whole solver again, which costs more than the wall itself.
// So the few colliders that came since the last step answer rays themselves.
const crowdedAt=240
const meets=(a,b)=>(a>>>16&b&0xffff)!==0&&(b>>>16&a&0xffff)!==0

export class LateColliders{
  constructor(){
    this.list=[]
  }
  get count(){return this.list.length}
  // Too many to ask one by one, as while a city is being built.
  get crowded(){return this.list.length>crowdedAt}
  // `colliders` lie within the given half sizes around a point.
  add(colliders,x,y,z,rx,ry=rx,rz=rx){
    this.list.push({colliders,body:colliders[0].parent(),x,y,z,rx,ry,rz})
  }
  // A mesh in world coordinates.
  addMesh(c,vertices){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let i=0;i<vertices.length;i+=3){
      const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
      if(x<x0)x0=x
      if(x>x1)x1=x
      if(y<y0)y0=y
      if(y>y1)y1=y
      if(z<z0)z0=z
      if(z>z1)z1=z
    }
    this.add([c],(x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5,(x1-x0)*.5,(y1-y0)*.5,(z1-z0)*.5)
  }
  // Gone before the solver ever heard of it.
  drop(c){
    const {list}=this
    for(let i=list.length-1;i>=0;i--)if(list[i].colliders.includes(c))list.splice(i,1)
  }
  clear(){this.list.length=0}
  near({x,y,z},r){
    for(const o of this.list){
      if(Math.abs(x-o.x)<=o.rx+r&&Math.abs(y-o.y)<=o.ry+r&&Math.abs(z-o.z)<=o.rz+r)return true
    }
    return false
  }
  // The nearer of `hit` and whatever the ray meets among the newcomers. The
  // rules of the query hold here too: groups, what is left out, and a filter.
  nearer(ray,hit,max,groups,skip,filter){
    let reach=hit?hit.timeOfImpact:max
    for(const o of this.list){
      const {body}=o
      if(!crosses(o,ray.origin,ray.dir,reach)||body&&(body===skip?.body||!body.isEnabled()))continue
      for(const c of o.colliders){
        if(c===skip?.collider||!meets(c.collisionGroups(),groups)||filter&&!filter(c))continue
        const own=c.castRayAndGetNormal(ray,reach,true)
        if(!own||hit&&own.timeOfImpact>=reach)continue
        reach=own.timeOfImpact
        hit={collider:c,timeOfImpact:reach,normal:own.normal}
      }
    }
    return hit
  }
}

// Does the ray come into the box within its reach? A hair wider than the box,
// because the solver keeps its corners in single precision.
const hair=.01
function crosses(o,p,d,reach){
  let from=0,to=reach
  let a=o.x-o.rx-hair-p.x,b=o.x+o.rx+hair-p.x
  if(Math.abs(d.x)<1e-9){if(a>0||b<0)return false}
  else{
    const s=1/d.x,t=a*s,u=b*s
    from=Math.max(from,Math.min(t,u));to=Math.min(to,Math.max(t,u))
    if(from>to)return false
  }
  a=o.y-o.ry-hair-p.y;b=o.y+o.ry+hair-p.y
  if(Math.abs(d.y)<1e-9){if(a>0||b<0)return false}
  else{
    const s=1/d.y,t=a*s,u=b*s
    from=Math.max(from,Math.min(t,u));to=Math.min(to,Math.max(t,u))
    if(from>to)return false
  }
  a=o.z-o.rz-hair-p.z;b=o.z+o.rz+hair-p.z
  if(Math.abs(d.z)<1e-9)return a<=0&&b>=0
  const s=1/d.z,t=a*s,u=b*s
  return Math.max(from,Math.min(t,u))<=Math.min(to,Math.max(t,u))
}
