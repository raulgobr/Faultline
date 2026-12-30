import {MAT, UP, clamp, vec} from './common.js'

// Two falling structures are kinematic to Rapier. Resolve their mutual
// contacts here using the same concrete, steel and curtain wall shapes that
// were attached to the live bays when the assembly was cut loose.
const axes=[vec(1),UP,vec(0,0,1)]
const treeCache=new WeakMap()
const projection=(n,b)=>vec(Math.abs(n.dot(b[0])),Math.abs(n.dot(b[1])),Math.abs(n.dot(b[2])))

function separatingAxes(a,b){
  const tests=[]
  const add=n=>{
    if(n.lengthSq()<1e-8)return
    n.normalize()
    if(tests.some(t=>Math.abs(t.n.dot(n))>.9999999))return
    tests.push({n,left:projection(n,a),right:projection(n,b)})
  }
  for(const n of a)add(n.clone())
  for(const n of b)add(n.clone())
  for(const u of a)for(const v of b)add(vec().crossVectors(u,v))
  return tests
}

function leaf(part){
  const {p,q,s}=part
  const basis=axes.map(n=>n.clone().applyQuaternion(q))
  const half=s.clone().multiplyScalar(.5)
  // Quarter turns are very common on the opposite sides of the same
  // facade. Only an oblique member needs its own set of separating axes.
  const size=vec(...axes.map(n=>projection(n,basis).dot(half)))
  const oblique=basis.some(n=>Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z))<.9999999)
  return {p,size,half:oblique?half:size,oblique,part}
}

function branch(cells){
  if(cells.length===1)return cells[0]
  const min=vec(Infinity,Infinity,Infinity),max=vec(-Infinity,-Infinity,-Infinity)
  for(const {p,size} of cells){
    min.x=Math.min(min.x,p.x-size.x)
    min.y=Math.min(min.y,p.y-size.y)
    min.z=Math.min(min.z,p.z-size.z)
    max.x=Math.max(max.x,p.x+size.x)
    max.y=Math.max(max.y,p.y+size.y)
    max.z=Math.max(max.z,p.z+size.z)
  }
  const p=min.clone().lerp(max,.5),size=max.sub(p)
  const k=size.x>size.z ? size.x>size.y?'x':'y' : size.z>size.y?'z':'y'
  cells.sort((a,b)=>a.p[k]-b.p[k])
  const m=cells.length>>1
  return {p,size,lo:branch(cells.slice(0,m)),hi:branch(cells.slice(m))}
}

// Construct this local tree lazily for a pair that actually gets close.
// chipSection replaces the parts array and thus invalidates the old tree.
function members(s){
  const parts=s.parts?.length?s.parts:s.hulls
  let tree=treeCache.get(parts)
  if(tree)return tree
  const live=parts.filter(a=>!a.cosmetic&&!a.detail&&(
    a.pillar||a.structural||a.mat===undefined||a.mat===MAT.CONCRETE||
    a.mat>=MAT.FACADE&&a.mat<=MAT.ROOF||
    a.mat===MAT.METAL&&Math.min(a.s.x,a.s.y,a.s.z)>.1&&a.s.lengthSq()>3||
    a.mat===MAT.BRICK||a.mat===MAT.WALL))
  if(!live.length)return
  tree=branch(live.map(leaf))
  treeCache.set(parts,tree)
  return tree
}

function center(s,node){
  if(node.frame!==s.frame){
    node.frame=s.frame
    node.offset??=vec()
    node.offset.copy(node.p).applyQuaternion(s.q)
    if(node.oblique)node.basis=axes.map(n=>n.clone().applyQuaternion(node.part.q).applyQuaternion(s.q))
  }
  return node.offset
}

function nearest(c,half,basis,p){
  const out=c.clone(),arm=p.clone().sub(c)
  for(let i=0;i<3;i++){
    const r=half.getComponent(i)
    out.addScaledVector(basis[i],clamp(arm.dot(basis[i]),-r,r))
  }
  return out
}

export function pointVelocity(s,at){
  return vec().crossVectors(s.axis,at.clone().sub(s.p)).multiplyScalar(s.spin).add(s.velocity)
}

function liveBoundsMeet(s,o){
  const a=s.frame,b=o.frame
  if(!a||!b)return false
  // The concrete ribs extend outside their bays. The padded test only
  // schedules narrow phase work and cannot itself cause any damage.
  const sweep=body=>(body.motionStep||0)*(body.velocity.length()+Math.abs(body.spin)*body.s.length()*.5)
  const margin=2+sweep(s)+sweep(o)
  for(const k of ['x','y','z']){
    const d=s.p[k]-o.p[k]
    if(d+a.low[k]>b.high[k]+margin || d+a.high[k]<b.low[k]-margin)return false
  }
  return true
}

export function sectionContact(s,o){
  if(!liveBoundsMeet(s,o))return null
  const a=members(s),b=members(o)
  if(!a||!b)return null
  const left=s.frame.basis,right=o.frame.basis
  const tests=separatingAxes(left,right)
  const delta=s.p.clone().sub(o.p),d=vec()
  const dx=vec(),dy=vec()
  const sx=s.motionStep||0,sy=o.motionStep||0
  let best=null,contacts=0
  // Visit the nearer child first. A broad face can overlap hundreds of
  // coplanar sheets. The first few positive pairs suffice to distinguish
  // a shallow edge crossing from the load-bearing contact underneath it.
  function walk(x,y){
    if(contacts>=12)return
    const xc=center(s,x),yc=center(o,y)
    d.copy(delta).add(xc).sub(yc)
    const pair=x.part&&y.part
    const lx=x.basis||left,ry=y.basis||right
    const normals=pair&&(x.oblique||y.oblique)?separatingAxes(lx,ry):tests
    const xh=pair?x.half:x.size,yh=pair?y.half:y.size
    // Sweep each centre over this solver step. A projecting metal flange
    // can be narrower than the distance a rotating roof tip travels in
    // 1/60 s. Only parent bounds get additional angular padding.
    dx.crossVectors(s.axis,xc).multiplyScalar(s.spin).add(s.velocity).multiplyScalar(sx)
    dy.crossVectors(o.axis,yc).multiplyScalar(o.spin).add(o.velocity).multiplyScalar(sy)
    const pad=pair?0:Math.abs(s.spin*sx)*xh.length()+Math.abs(o.spin*sy)*yh.length()
    let depth=Infinity,normal,side
    let enter=0,exit=1,face,sign
    for(const axis of normals){
      const gap=d.dot(axis.n)
      const travel=dx.dot(axis.n)-dy.dot(axis.n)
      const reach=xh.dot(axis.left)+yh.dot(axis.right)+pad
      const overlap=reach-Math.abs(gap)
      if(Math.abs(travel)<1e-8){
        if(overlap<0)return
      }else{
        const from=gap-travel
        const start=(-Math.sign(travel)*reach-from)/travel
        const end=(Math.sign(travel)*reach-from)/travel
        if(start>enter){enter=start;face=axis.n;sign=-Math.sign(travel)}
        exit=Math.min(exit,end)
        if(exit<enter)return
      }
      if(overlap<depth){depth=overlap;normal=axis.n;side=gap<0?-1:1}
    }
    if(!pair){
      const splitX=!x.part&&(y.part||x.size.lengthSq()>=y.size.lengthSq())
      const node=splitX?x:y,body=splitX?s:o
      const target=splitX?yc.clone().sub(delta):xc.clone().add(delta)
      const low=center(body,node.lo).distanceToSquared(target)<=center(body,node.hi).distanceToSquared(target)
      const first=low?node.lo:node.hi,second=low?node.hi:node.lo
      if(splitX){walk(first,y);walk(second,y)}
      else {walk(x,first);walk(x,second)}
      return
    }
    if(enter===0&&depth<0)return
    if(enter>0){normal=face;side=sign}
    depth=Math.max(0,depth)
    contacts++
    if(best&&depth<=best.depth)return
    const xp=xc.clone().add(s.p),yp=yc.clone().add(o.p)
    if(enter>0){
      xp.addScaledVector(dx,enter-1)
      yp.addScaledVector(dy,enter-1)
    }
    let px=nearest(xp,xh,lx,yp),py=nearest(yp,yh,ry,px)
    px=nearest(xp,xh,lx,py)
    const at=px.lerp(py,.5)
    const n=normal.clone().multiplyScalar(side)
    const relative=pointVelocity(s,at).sub(pointVelocity(o,at))
    const closing=Math.max(0,-relative.dot(n))
    best={at,normal:n,other:o,depth,closing,scrape:closing<4.6,
      slide:relative.addScaledVector(n,-relative.dot(n)).length(),member:x.part,opposite:y.part}
  }
  walk(a,b)
  return best
}

// An anchored foot resists translation, a lodged bridge can resist both
// degrees of freedom. Include the angular velocity at the actual member,
// so the fast tip of a slowly translating tower can still crush its peer.
function response(s,p,n){
  if(s.hanging)return {linear:0,turn:0,effective:0}
  const pivot=s.foot?.at||s.p
  const arm=vec().crossVectors(s.axis,p.clone().sub(pivot)).dot(n)
  const mass=Math.max(1,s.materialMass??s.liveVolume)
  const linear=s.foot?0:1/mass
  const turn=arm/(mass*(s.inertia+s.p.distanceToSquared(pivot)))
  return {linear,turn,effective:linear+turn*arm}
}

export function scrapeSections(s,contact){
  const {other,at,normal,closing,depth}=contact
  const a=response(s,at,normal),b=response(other,at,normal)
  const impulse=closing/Math.max(1e-9,a.effective+b.effective)
  const push=Math.min(.18,Math.max(0,depth-.008)*.75)/Math.max(1e-9,a.linear+b.linear)
  function apply(body,r,sign){
    if(body.hanging)return
    // Before the first bearing is reached, a lateral contact displaces
    // the section from its scripted roll. Carry the corrected velocity
    // until it actually finds a pivot, without adding the roll speed twice.
    if(!body.free&&r.linear&&(impulse||push)&&Math.abs(normal.y)<.999999)body.deflected=true
    body.velocity.addScaledVector(normal,sign*r.linear*impulse)
    body.p.addScaledVector(normal,sign*r.linear*push)
    body.spin=clamp(body.spin+sign*clamp(r.turn*impulse,-.16,.16),body.free?-1.4:0,1.4)
  }
  apply(s,a,1)
  apply(other,b,-1)
}
