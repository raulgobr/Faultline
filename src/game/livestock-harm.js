import {vec,quat,clamp,ID} from './common.js'
import {bonesOf,newPose,newStance,pose} from './livestock-rig.js'

// What throws an animal off its feet: a car, a blast, debris, a storm. Then it is a
// loose body like any other, as heavy as it is in life, so a cow stops a car. If
// the blow was not too hard it gets up again, shaken, and runs. There are no points
// for any of this and nothing to see but an animal that lies still.
const DEADLY=10.5        // metres a second at once that no animal survives
const CALM=1.1           // seconds without moving until it tries to get up
const MOST=14            // that lie about before the oldest are taken away
const UNSEEN=120         // metres from the player at which the farmer comes for them
const upright=new Set(['fore','shin','hind','shank','foot','tail','tuft'])
const limp=newPose(),slack=newStance(),spin=quat(),up=vec()

// The boxes that carry the weight: trunk, neck with head, and a pair of legs each.
function hullsOf(a){
  const r=a.rig,k=a.size,[,high]=r.body,box=(x,y,z,w,h,d,weight)=>({p:vec(x*k,y*k,z*k),s:vec(w*k,h*k,d*k),q:ID,weight})
  const legs=high-r.wide*.45,list=[box(0,0,0,r.wide*.86,r.bird?high*.7:high*.66,r.long*.62,8),
    box(0,r.neck[1]+r.head[1]*.7,r.neck[2]+r.head[2]*.8-r.muzzle*.2,r.wide*.3,Math.max(.05,r.head[1]*.9),Math.max(.06,r.muzzle*.7-r.head[2]*.4),1)]
  for(const l of [r.fore,r.hind])if(l)list.push(box(0,-legs*.62,l.at[2],r.wide*.5,legs*.72,r.wide*.2,.8))
  return list
}
// The pieces of the model in the pose that it falls with, around its trunk.
function partsOf(a){
  Object.assign(slack,a.stance,{down:0,lie:0,sit:0,nod:.35,look:.2,lift:.05,slope:0,chew:0})
  const bones=pose(a.kind,slack,limp),k=a.size,[body]=bones
  return bonesOf(a.kind).map((name,i)=>{
    const {p,q}=bones[i]
    return {shape:a.kind+'-'+name,p:vec((p.x-body.p.x)*k,(p.y-body.p.y)*k,(p.z-body.p.z)*k),q:quat(q.x,q.y,q.z,q.w),s:vec(k,k,k),color:a.color,mat:0,param:900+a.row+(upright.has(name)?50:0)}
  })
}

export class Harm{
  constructor(system){
    this.system=system
    this.loose=[]
    this.lying=[]
  }
  // `v` is the speed it gets at once, `blow` how hard it was hit.
  knock(a,v,blow=v.length(),roll=1){
    if(a.loose)return a.loose
    const {arena,luck}=this.system,k=a.size,trunk=a.rig.body[1]*k
    a.dead||=blow>DEADLY
    a.fear=1
    // Once it is up again it runs on, away from where the blow came from.
    a.sx=a.p.x-v.x
    a.sz=a.p.z-v.z
    if(a.high!=null)a.high=null
    const obj={kind:'animal',species:a.species,animal:a,p:vec(a.p.x,a.p.y+trunk+.06,a.p.z),q:a.q.clone(),s:vec(a.rig.wide*k,a.rig.height*k*.8,a.rig.long*k*.8),
      mass:a.nature.mass*k**3,parts:partsOf(a),hulls:hullsOf(a),wide:a.rig.long*k,hit:true,active:true,cosmetic:false}
    arena.objects.push(obj)
    arena.active.add(obj)
    const body=arena.physics.attach(obj)
    body.setLinvel(v,true)
    // It is thrown over towards the side that it is pushed to.
    body.setAngvel(vec(v.z,luck.range(-1,1),-v.x).multiplyScalar(roll*clamp(.5/a.rig.height,.3,1.6)*.55),true)
    body.setAngularDamping(1.5)
    a.loose=obj
    a.still=0
    a.fell=arena.time
    this.loose.push(a)
    return obj
  }
  step(dt){
    const {arena}=this.system
    for(let i=this.loose.length-1;i>=0;i--){
      const a=this.loose[i],o=a.loose
      if(!o.body){this.gone(a,i);continue}
      a.p.copy(o.p)
      const speed=o.speedBefore||0
      // A second hard landing, a wall, a car on top of it.
      const lost=(a.pace??speed)-speed
      if(lost>DEADLY)a.dead=true
      a.pace=speed
      a.still=speed<.5?a.still+dt:0
      if(!a.dead&&a.still>CALM&&arena.time-a.fell>2.4&&!o.submerged)this.rise(a,i)
      else if(a.dead&&a.still>3){
        this.loose.splice(i,1)
        this.lying.push(a)
        if(this.lying.length>MOST)this.clear(this.lying.shift())
      }
    }
  }
  gone(a,i){
    this.loose.splice(i,1)
    a.dead=true
  }
  // No dead animal blocks a road for ever: it is gone as soon as nobody sees it.
  tidy({x,z}){
    for(let i=this.lying.length-1;i>=0;i--)if(this.lying[i].away(x,z)>UNSEEN)this.clear(this.lying.splice(i,1)[0])
  }
  clear(a){
    if(a.loose?.body)this.system.arena.remove(a.loose)
  }
  // Back on its feet: it stands up like one that was lying.
  rise(a,i){
    const {arena,luck}=this.system,o=a.loose
    this.loose.splice(i,1)
    up.set(0,0,-1).applyQuaternion(spin.copy(o.q))
    arena.remove(o)
    a.loose=null
    a.yaw=a.heading=Math.atan2(-up.x,-up.z)
    a.p.y=this.system.ground(a.p.x,a.p.z)
    a.v=a.want=0
    a.stance.lie=1
    a.lie=0
    a.fear=.75
    a.freeze=luck.range(1.2,2.4)
    a.state='flee'
    a.limps=true
    // Whoever was thrown over the fence comes back through the gate.
    if(a.pasture&&!a.pasture.holds(a.p.x,a.p.z)){
      a.out=true
      a.gap??=a.pasture.entrance()
    }
  }
  // A blast throws those nearby and frightens the others, see scare().
  blast(p,size,animals){
    const reach=size*1.05
    for(const a of animals){
      if(a.loose||a.dead)continue
      const x=a.p.x-p.x,y=a.p.y+a.rig.body[1]-p.y,z=a.p.z-p.z,d=Math.hypot(x,y,z)
      if(d>reach)continue
      const push=(1-d/reach)*(7+size*.55)*(1.25-.45*Math.min(1,a.nature.mass)),k=push/Math.max(d,.4)
      if(push<1.6)continue
      this.knock(a,vec(x*k,Math.abs(y*k)*.5+push*.42,z*k),push*1.05)
    }
  }
  // A vehicle that is about to hit an animal finds a body of the solver in its way.
  meet(car,a,velocity,speed){
    const {arena}=this.system,dx=a.p.x-car.p.x,dz=a.p.z-car.p.z
    spin.copy(car.q).conjugate()
    up.set(dx,0,dz).applyQuaternion(spin)
    const lead=speed*.05+.12
    if(Math.abs(up.x)>car.s.x*.5+a.rig.wide*.5+lead||Math.abs(up.z)>car.s.z*.5+a.rig.long*.3+lead||a.p.y>car.p.y+2.2)return false
    const heavy=a.nature.mass*a.size**3
    this.knock(a,vec(velocity.x,0,velocity.z).multiplyScalar(heavy>.3?.12:.45).setY(heavy>.3?.4:1.6),speed*(heavy>.3?.72:1),.6)
    arena.emit('contact',a.p.clone())
    return true
  }
}
