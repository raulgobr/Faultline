import {vec,quat,clamp} from './common.js'
import {pavement} from './crowd-routing.js'

// This small positional solver runs only during a close strike. Its joints
// have no colliders in the main physics world and cannot hit another actor.
// The same two substeps run per game tick regardless of display refresh.
const h=1/120
const offset=vec(),axis=vec(),pole=vec(),target=vec(),omega=vec()
const traceStart=vec(),travel=vec(),wallNormal=vec()
// Sweep a padded torso path against the same world solids as the round.
// The projected height follows the falling upper body. Terrain and tower
// footprints still use Crowd.support and Crowd.constrain.
export function slideBody(a,physics,dt){
  const {p,v,style}=a
  const length=Math.hypot(v.x,v.z)*dt
  if(length<.0001||!physics?.ray){
    p.addScaledVector(v,dt)
    return
  }
  travel.set(v.x,0,v.z).normalize()
  const radius=.30*style.size
  const height=Math.max(.24,1.04-1.6*a.deathAge)*style.size
  traceStart.copy(p)
  traceStart.y+=height
  const hit=physics.ray(traceStart,travel,length+radius,null,true)
  if(!hit?.normal||Math.abs(hit.normal.y)>.76){
    p.addScaledVector(v,dt)
    return
  }
  wallNormal.copy(hit.normal).setY(0).normalize()
  const fraction=clamp((hit.dist-radius)/length,0,1)
  p.addScaledVector(v,dt*fraction)
  v.addScaledVector(wallNormal,-Math.min(0,v.dot(wallNormal)))
  p.addScaledVector(v,dt*(1-fraction))
  // Turn along the surface so the scripted torso stays on the near side.
  if(a.fallDir.dot(wallNormal)<-.08){
    const side=a.fallDir.x*wallNormal.z-a.fallDir.z*wallNormal.x
    a.fallDir.set(wallNormal.z,0,-wallNormal.x).multiplyScalar(side<0?-1:1)
  }
}
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
function link(a,b,length){
  return {a,b,length,share:a.weight/(a.weight+b.weight)}
}
function project({a,b,length,share,limit}){
  const d=offset.subVectors(b.p,a.p).length()
  if(d<1e-6||limit&&d>=length)return
  offset.multiplyScalar(1-length/d)
  a.p.addScaledVector(offset,share)
  b.p.addScaledVector(offset,share-1)
}
function clearWall(n,wall){
  const {p,radius}=n
  const x=p.x-wall.x,z=p.z-wall.z
  const dx=wall.w*.5+radius-Math.abs(x),dz=wall.d*.5+radius-Math.abs(z)
  if(dx<=0||dz<=0||p.y>wall.top+radius)return
  if(dx<dz)p.x+=dx*(Math.sign(x)||1)
  else p.z+=dz*(Math.sign(z)||1)
}

// Guide the free hinge on the circle where its two links meet. A soft
// pole lets the elbow yield against pavement without bending backwards.
function hinge(a,b,c,span,forward,right,side,arm,effort){
  const d=axis.subVectors(c.p,a.p).length()
  if(d<.001||d>=2*span)return
  axis.multiplyScalar(1/d)
  pole.copy(forward).multiplyScalar(arm?-1:1).addScaledVector(right,side*(arm?.75:.38))
  pole.addScaledVector(axis,-pole.dot(axis))
  if(pole.lengthSq()<.001)return
  target.lerpVectors(a.p,c.p,.5).add(pole.setLength(Math.sqrt(span*span-d*d*.25)))
  target.y=Math.max(target.y,b.base)
  // Use torque with damping here. Hard position corrections at the knee
  // can feed energy back into the hips when the shin touches the ground.
  offset.lerpVectors(a.v,c.v,.5).sub(b.v)
  b.v.addScaledVector(target.sub(b.p),h*effort*(arm?123:192)).addScaledVector(offset,h*13)
}

export class ImpactBody{
  constructor(a){
    const size=this.size=a.style.size
    this.time=this.pending=this.quiet=this.nextProbe=0
    this.points=[]
    const point=(m,r)=>{
      const joint={p:vec(),v:vec(),before:vec(),weight:1/m,radius:r*size,base:0}
      this.points.push(joint)
      return joint
    }
    this.limbs=[-1,1].map(side=>({
      side,hip:point(8,.133),knee:point(4,.091),ankle:point(2,.075),
      shoulder:point(6,.121),elbow:point(2,.075),wrist:point(1,.068)
    }))
    this.chest=point(13,.143)
    this.head=point(5,.135)
    this.gaze=quat()
    this.hips=vec()
    this.shoulders=vec()
    this.up=vec(0,1)
    this.right=vec(1)
    this.forward=a.face.clone()
    this.yaw=Math.atan2(a.face.x,a.face.z)
  }
  // Capture the existing animation, including a lifted foot or raised arm.
  record(side,leg,start,mid,end,q,origin){
    const l=this.limbs[side===1?1:0]
    ;(leg?l.hip:l.shoulder).p.copy(start).applyQuaternion(q).multiplyScalar(this.size).add(origin)
    ;(leg?l.knee:l.elbow).p.copy(mid).applyQuaternion(q).multiplyScalar(this.size).add(origin)
    ;(leg?l.ankle:l.wrist).p.copy(end).applyQuaternion(q).multiplyScalar(this.size).add(origin)
  }
  basis(){
    const [left,right]=this.limbs
    this.hips.lerpVectors(left.hip.p,right.hip.p,.5)
    this.shoulders.lerpVectors(left.shoulder.p,right.shoulder.p,.5)
    this.up.subVectors(this.shoulders,this.hips).normalize()
    this.right.subVectors(right.shoulder.p,left.shoulder.p).normalize()
    this.forward.crossVectors(this.right,this.up).normalize()
    this.right.crossVectors(this.up,this.forward)
  }
  launch(a,direction,power,impact,towers){
    this.basis()
    const {size,limbs,hips,shoulders}=this
    const [left,right]=limbs
    this.chest.p.lerpVectors(hips,shoulders,.53)
    const links=this.links=[]
    const join=(x,y,d=x.p.distanceTo(y.p))=>links.push(link(x,y,d))
    for(const l of limbs){
      join(l.hip,l.knee,.433*size)
      join(l.knee,l.ankle,.433*size)
      join(l.shoulder,l.elbow,.303*size)
      join(l.elbow,l.wrist,.303*size)
      join(l.hip,l.shoulder)
      join(l.hip,this.chest)
      join(l.shoulder,this.chest)
      join(l.shoulder,this.head)
      l.anchor=l.ankle.p.clone()
    }
    join(left.hip,right.hip)
    join(left.shoulder,right.shoulder)
    join(left.hip,right.shoulder)
    join(right.hip,left.shoulder)
    // Unilateral separation keeps a tucked limb clear of the trunk.
    // Only the neighbouring pairs are needed, with no all-pairs pass.
    this.limits=[]
    const gap=(a,b,length)=>this.limits.push({...link(a,b,length*size),limit:true})
    for(const l of limbs){
      gap(l.shoulder,l.wrist,.219)
      gap(l.shoulder,l.knee,.43)
      gap(l.shoulder,l.ankle,.68)
      gap(this.head,l.ankle,.92)
      gap(this.chest,l.wrist,.243)
      gap(this.chest,l.elbow,.266)
      gap(this.head,l.wrist,.212)
    }
    gap(left.knee,right.knee,.176)
    gap(left.ankle,right.ankle,.155)
    gap(this.chest,this.head,.397)
    const point=impact.point||this.chest.p
    const force=clamp(power,0,5)
    const heavy=impact.variant==='heavy'||impact.weapon==='axe'
    this.push=impact.variant==='thrust'||impact.weapon==='chainsaw'
    const sweep=impact.variant==='reverse'?-1:impact.variant==='slash'?1:0
    // Keep limbs outside the same street-front footprint as the root.
    // Resolve only the immediate facade, with no rays or collider searches.
    if(!a.indoor)this.wall=towers?.find(b=>b.rows.length&&
      Math.abs(b.x-a.p.x)<b.w*.5+3&&Math.abs(b.z-a.p.z)<b.d*.5+3)
    this.direction=direction.clone().setY(0)
    if(this.direction.lengthSq()<.01)this.direction.copy(a.face)
    this.direction.normalize()
    this.side=Math.sign(offset.subVectors(point,hips).dot(this.right))||sweep||1
    const support=left.anchor.y<right.anchor.y?left:right
    for(const l of limbs){
      l.hold=l===support?(heavy?.1:.155):.048
      if(l.anchor.y-a.p.y>.18*size)l.hold=0
    }
    // Apply translation at the contact and torque about the trunk.
    // An off-centre cut twists the shoulders. A lower hit sweeps the leg.
    const pivot=target.lerpVectors(hips,shoulders,.38)
    omega.crossVectors(offset.subVectors(point,pivot),direction).multiplyScalar(force*1.13)
    omega.y+=sweep*.73
    omega.clampLength(0,3.8)
    for(const n of this.points){
      const local=Math.exp(-n.p.distanceToSquared(point)/(.174*size*size))
      n.v.copy(a.v).multiplyScalar(.59)
        .addScaledVector(direction,force*(.31+.85*local))
        .addScaledVector(this.direction,.26)
      axis.subVectors(n.p,pivot)
      n.v.add(offset.crossVectors(omega,axis))
      n.v.y=clamp(n.v.y-(heavy?.46:.12),-4.8,.47)
      n.v.clampLength(0,5.6)
    }
  }
  solve(field,indoor){
    this.time+=h
    const {time,limbs,size}=this
    const yieldLeg=smooth(time/.115)*(1-smooth((time-.165)/.24))
    const brace=smooth((time-.058)/.16)*(1-smooth((time-.34)/.24))
    const forward=this.direction.dot(this.forward)
    // When the pelvis lands first a symmetric folded pose can balance
    // on two hands. Let one elbow yield and the shoulder roll off it.
    const tip=smooth((time-.48)/.25)*smooth((Math.abs(this.up.y)-.13)/.37)
    // Transfer weight over the planted shoe. Let the opposite knee give
    // way first and reach across the fall with the nearer palm.
    for(const l of limbs){
      const struck=l.side===this.side
      l.hip.v.y-=h*yieldLeg*(struck?5.3:2.4)
      l.knee.v.addScaledVector(this.forward,h*yieldLeg*(struck?6.2:3.7))
      l.shoulder.v.addScaledVector(this.direction,h*yieldLeg*(this.push?6.6:4.7))
      if(tip){
        l.shoulder.v.addScaledVector(this.right,h*tip*this.side*12)
          .addScaledVector(this.direction,h*tip*6)
        if(struck)l.elbow.v.addScaledVector(this.right,h*tip*this.side*7)
      }
      target.copy(l.shoulder.p).addScaledVector(this.direction,(forward>0?.29:.11)*size)
        .addScaledVector(this.right,l.side*(struck?.227:.117)*size)
      target.y-=size*(struck?.41:.52)
      l.wrist.v.addScaledVector(target.sub(l.wrist.p),h*brace*93).multiplyScalar(1-h*brace*7.7)
    }
    const exertion=1-smooth((time-.42)/.51)
    target.copy(this.shoulders).addScaledVector(this.up,.248*size)
    offset.lerpVectors(limbs[0].shoulder.v,limbs[1].shoulder.v,.5).sub(this.head.v)
    this.head.v.addScaledVector(target.sub(this.head.p),h*(126+102*exertion)).addScaledVector(offset,h*14)
    for(const l of limbs){
      hinge(l.hip,l.knee,l.ankle,.433*size,this.forward,this.right,l.side,false,exertion)
      hinge(l.shoulder,l.elbow,l.wrist,.303*size,this.forward,this.right,l.side,true,exertion)
    }
    const drag=Math.exp(-h*(.85+smooth((time-.64)/.63)*7))
    for(const n of this.points){
      n.before.copy(n.p)
      n.v.y-=9.81*h
      n.p.addScaledVector(n.v.multiplyScalar(drag),h)
      n.base=(indoor??pavement(n.p.x,n.p.z,field))+n.radius
    }
    const wall=this.wall?.rows.length?this.wall:null
    for(let i=0;i<5;i++){
      for(const rule of this.limits)project(rule)
      for(const rule of this.links)project(rule)
      for(const l of limbs)if(time<l.hold)l.ankle.p.lerp(l.anchor,smooth((l.hold-time)/.045)*.78)
      for(const n of this.points){
        if(wall)clearWall(n,wall)
        const stop=this.obstacle
        if(stop){
          const gap=offset.subVectors(n.p,stop.p).dot(stop.normal)-n.radius
          if(gap<0)n.p.addScaledVector(stop.normal,-gap)
        }
        if(i===4)n.base=(indoor??pavement(n.p.x,n.p.z,field))+n.radius
        n.p.y=Math.max(n.p.y,n.base)
      }
    }
    let motion=0
    for(const n of this.points){
      const down=n.v.y
      n.v.subVectors(n.p,n.before).multiplyScalar(1/h).clampLength(0,6.1)
      if(n.p.y<=n.base+.0005){
        n.v.x*=.63
        n.v.z*=.63
        n.v.y=down< -1.15?-down*.08:0
      }
      motion=Math.max(motion,n.v.lengthSq())
    }
    this.basis()
    this.quiet=motion<.009?this.quiet+h:0
  }
  advance(a,crowd,dt){
    const field=crowd.arena.craters
    if(a.airborne)return false
    if(a.settled&&!a.indoor&&this.revision===field?.revision)return true
    const floor=crowd.support(a)
    if(floor<a.p.y-.34)return false
    if(a.settled&&this.revision===field?.revision)return true
    this.revision=field?.revision
    // At most eight active close-contact solvers. Sample the wall plane
    // ahead of the chest at 15 Hz rather than raycasting individual joints.
    const physics=crowd.arena.physics
    if(physics?.ray&&this.time>=this.nextProbe){
      this.nextProbe=this.time+1/15
      const hit=physics.ray(this.chest.p,this.direction,.81,null,true)
      this.obstacle=hit?.p&&hit.normal&&Math.abs(hit.normal.y)<.66&&hit.dist>.001?
        {p:hit.p,normal:hit.normal}:null
    }
    this.pending=Math.min(this.pending+dt,.067)
    while(this.pending+1e-9>=h){
      this.solve(field,a.indoor?floor:null)
      this.pending-=h
    }
    a.v.subVectors(this.hips,a.p).setY(0).multiplyScalar(1/Math.max(dt,h))
    a.p.x=this.hips.x
    a.p.z=this.hips.z
    crowd.constrain(a)
    offset.subVectors(a.p,this.hips).setY(0)
    if(offset.lengthSq()>1e-10){
      for(const n of this.points)n.p.add(offset)
      this.basis()
    }
    const support=crowd.support(a)
    if(support<a.p.y-.34)return false
    a.p.y=support
    if(a.settled||this.time>2.12||this.time>.61&&this.quiet>.125){
      a.settled=true
      a.v.set(0,0,0)
      for(const n of this.points)n.v.set(0,0,0)
    }
    return true
  }
}
