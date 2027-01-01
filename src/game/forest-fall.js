import R from '@dimforge/rapier3d-simd-compat'
import {clamp,vec} from './common.js'
import {gravity} from './gravity.js'
import {heightAt} from './terrain.js'
import {LANDS} from './world.js'
import {LEVEL} from './forest-models.js'
import {SNAP} from './forest-pieces.js'
import {blame} from './score.js'

// How a tree comes down. Near the player it is a body of the solver that turns
// about its stump until it is over, meets whatever is in the way and comes to rest.
// Then it is a part of the picture again, see forest-view.js. Trees that are far
// away, or one too many, only turn: a wave through a whole wood costs next to nothing.
const BODIES=22               // trees that the solver has at one time
const CLOSE=150               // metres from the player within which a tree gets a body
const FREE=Math.cos(1.2)      // from here on nothing holds it at the stump any more
const GENTLE=1                // m/s: a push below this does not say where the tree falls
const PACE=.24                // rad/s with which a tree begins to lean over
const FASTEST=2.2             // rad/s: no blast sends twenty metres of wood further
const HUNG=1.4                // seconds in the branches of another tree until it slips
const SLIGHT=.6               // share of its own width up to which it takes a neighbour with it
const TIRED=7,LATE=14         // seconds after which a tree that lies has to be at rest
const LYING=Math.cos(1.05)
const EVERY=.14               // seconds between two trees that are heard among many
const SMALL=45                // metres up to which its twigs are drawn while it falls
const BLOCKS=10                // trees that may lie across the roads at one time
const SOON=.4                  // seconds: whatever falls later than this stands until then
const DOWN=3,GONE=4
const BURNT={burnt:true}       // comes with the sound of a tree that had burnt, see wildfire-causes.js

// Drivers see what the arena calls active. So a tree across a road stays a body, which
// costs nothing while it sleeps.
const onRoad=({p,s,q})=>{
  for(const k of [-.4,-.2,0,.2,.4]){
    at.set(0,k*s.y,0).applyQuaternion(q).add(p)
    for(const a of LANDS)if(at.x>a.left&&at.x<a.right&&at.z>a.top&&at.z<a.bottom)return true
  }
  return false
}
// Still on its way: a storm or a blast has thrown it up.
const aloft=o=>o.speedBefore>2&&o.p.y-heightAt(o.p.x,o.p.z)>2.5
// Metres of air under its upper half. Much of it: another tree holds it up there. Hardly
// any: it is down, and on a steep hillside that happens while it is still half upright.
const airUnder=({p,q,s})=>{
  at.set(0,s.y*.3,0).applyQuaternion(q).add(p)
  return at.y-heightAt(at.x,at.z)
}
const hangs=o=>airUnder(o)>o.s.y*.2+1
const isOnSlope=o=>airUnder(o)<o.s.y*.1+.5
const v=vec(),w=vec(),axis=vec(),at=vec(),up=vec()

export class Falls{
  constructor(forest){
    this.forest=forest
    this.arena=forest.arena
    this.bodies=[]
    this.slow=[]
    this.later=[]             // {i, dx, dz, pace, share, at, unpaid}: still standing
    this.quiet=0
    this.ground=null
  }
  get busy(){return this.bodies.length+this.slow.length+this.later.length}

  // Fells tree i towards (dx,dz). `delay` in seconds is for a wave that is on its
  // way, `share` the place at which it breaks: 0 when it comes out with its roots.
  fell(i,dx,dz,pace=PACE,delay=0,share=SNAP/this.forest.trees.size[i]){
    const {trees,trunks}=this.forest
    if(trees.state[i]>=DOWN)return null
    const long=Math.hypot(dx,dz)
    if(long<1e-4){dx=Math.sin(i);dz=Math.cos(i)}else{dx/=long;dz/=long}
    if(delay>SOON){
      this.later.push({i,dx,dz,pace,share,at:this.arena.time+delay,unpaid:!!this.arena.unpaid})
      return null
    }
    const eye=this.arena.viewer,far=eye?(eye.x-trees.x[i])**2+(eye.z-trees.z[i])**2:0
    if(far>CLOSE*CLOSE||this.bodies.length>=BODIES&&!this.makeRoom())return this.turn(i,dx,dz,pace,delay,share)
    const o=trunks.owner(i)
    o.share=share
    this.arena.activate(o)
    o.hit=true                // whoever fells it has been paid by the one who called
    const f=this.bodies.at(-1)
    if(f?.o===o)Object.assign(f,{dx,dz,pace})
    return o
  }
  // The one that has been lying longest makes place for another.
  makeRoom(){
    const free=blocks=>this.bodies.findIndex(f=>f.landed&&f.o!==this.arena.held&&!f.blocks!==blocks&&!aloft(f.o))
    let k=free(false)
    if(k<0)k=free(true)
    if(k<0)return false
    this.rest(this.bodies[k])
    this.bodies.splice(k,1)
    return true
  }

  // --- bodies ---------------------------------------------------------------------
  // Whoever knocked it over has just called arena.activate(): it is a body now.
  loosen(o){
    const {forest,arena}=this,{trees,pieces,trunks}=forest,tree=o.tree,lay=o.lying
    trunks.leave(o)
    // A saw and an axe leave a clean stump, everything else splinters.
    const share=o.share??SNAP/trees.size[tree]
    const i=o.tree=lay?tree:forest.split(tree,share,o.kerf>=1&&!o.shot)
    if(lay)forest.raise(i)
    forest.lose(i)
    o.parts=this.partsOf(o)
    arena.objects.push(o)
    o.body.setAngularDamping(.1)
    o.body.setLinearDamping(.02)
    this.bodies.push({o,i,joint:lay||!share?null:this.hinge(o,pieces.cut[i]?pieces.from(i)*trees.size[i]:.3),
      fresh:!lay,born:arena.time,landed:lay,hung:0,dx:0,dz:0,pace:0})
    o.lying=true
  }
  hinge(o,height){
    const {scene}=this.arena.physics,h=height-o.mid
    this.ground??=scene.createRigidBody(R.RigidBodyDesc.fixed())
    at.set(0,h,0).applyQuaternion(o.q).add(o.p)
    return scene.createImpulseJoint(R.JointData.spherical(at.clone(),vec(0,h,0)),this.ground,o.body,true)
  }
  free(f){
    if(f.joint)this.arena.physics.scene.removeImpulseJoint(f.joint,true)
    f.joint=null
  }
  // Its model, in the space of the body.
  partsOf({p,tree,mid}){
    const {forest,arena}=this,high=forest.trees.size[tree],eye=arena.viewer
    const level=!eye||eye.distanceToSquared(p)<SMALL*SMALL?LEVEL.NEAR:LEVEL.MIDDLE
    return forest.pieces.parts(tree,level,forest.look(tree)).map(a=>({...a,
      p:a.p.clone().multiplyScalar(high).setY(a.p.y*high-mid),s:a.s.clone().multiplyScalar(high)}))
  }
  // The blow has been dealt. A tree does not fly off like a dustbin: it leans over.
  start(f){
    const {o}=f,{body}=o
    f.fresh=false
    v.copy(body.linvel())
    if(f.dx||f.dz)axis.set(f.dz,0,-f.dx)
    else{
      // A saw cuts at the height of the hinge, which swallows its push: what is left
      // would let the tree fall on whoever holds it. It falls the way the blade went.
      if((o.struckX||o.struckZ)&&v.x*v.x+v.z*v.z<GENTLE*GENTLE)v.set(o.struckX,0,o.struckZ)
      if(v.x*v.x+v.z*v.z<1e-8)v.subVectors(o.p,this.arena.viewer??o.p).setY(0)
      if(v.x*v.x+v.z*v.z<1e-8)v.set(Math.sin(f.i),0,Math.cos(f.i))
      axis.set(v.z,0,-v.x)
    }
    axis.normalize()
    const lever=Math.max(1,o.s.y*.38),pace=clamp(Math.max(f.pace||PACE,Math.hypot(v.x,v.z)/lever*.5),PACE,FASTEST)
    body.setAngvel(w.copy(axis).multiplyScalar(pace),true)
    body.setLinvel(v.crossVectors(w,up.set(0,lever,0).applyQuaternion(o.q)),true)
  }
  follow(f){
    const {o}=f,{body}=o,{arena}=this,age=arena.time-f.born
    if(!body){
      // The arena has taken it away: it lies at the bottom of the sea.
      this.forest.trees.state[f.i]=GONE
      return false
    }
    if(o===arena.held){
      this.free(f)
      f.landed=true
      f.born=arena.time
      return true
    }
    if(f.fresh)this.start(f)
    const {x,z}=o.q,lean=1-2*(x*x+z*z)       // the cosine of its angle to a standing tree
    if(f.joint&&lean<FREE)this.free(f)
    if(!f.landed)this.watch(f,lean,age)
    else if(!f.blocks&&(body.isSleeping()||age>LATE&&!aloft(o)||age>TIRED&&o.speedBefore<.25)){
      if(!onRoad(o)||this.bodies.filter(b=>b.blocks).length>=BLOCKS)return this.rest(f)
      f.blocks=true
    }
    return true
  }
  // Has it hit the ground? Then it turns much slower than a moment ago.
  watch(f,lean,age){
    const {o}=f,{body}=o,b=o.beforeW,before=b?Math.hypot(b.x,b.y,b.z):0
    w.copy(body.angvel())
    const now=w.length(),isDown=lean<LYING?(before>.25&&now<before*.74||now<.12)&&!hangs(o):isOnSlope(o)
    if(isDown||age>LATE*.7)return this.land(f,before)
    // It leans against another tree, or lies on top of it.
    f.hung=lean<.985&&now<.1?f.hung+1/60:0
    if(f.hung<HUNG)return
    f.hung=0
    this.free(f)
    axis.set(0,1,0).applyQuaternion(o.q)
    this.drag(f,axis.x,axis.z)
    this.forest.trunks.soften(o)
    this.start(Object.assign(f,{dx:axis.x,dz:axis.z,pace:PACE*1.6}))
  }
  // Past a strong tree it slips. The thin ones that it leans on go down with it.
  drag({o,i},dx,dz){
    const {forest}=this,unpaid=!!o.unpaid,{trees}=forest,long=Math.hypot(dx,dz)
    if(long<1e-3)return
    forest.near(o.p.x,o.p.z,o.s.y*.5,k=>{
      const u=trees.x[k]-o.p.x,t=trees.z[k]-o.p.z
      if(k===i||trees.state[k]>=DOWN||Math.abs(u*dz-t*dx)>1.5*long||forest.trunkOf(k)>forest.trunkOf(i)*SLIGHT)return
      this.later.push({i:k,dx,dz,pace:PACE*1.6,share:SNAP/trees.size[k],at:0,unpaid})
    })
  }
  land(f,turned){
    const {o}=f,bare=this.forest.look(f.i)===2
    this.free(f)
    f.landed=true
    f.born=this.arena.time
    // A trunk without branches rolls on where the land is steep.
    o.body.setAngularDamping(bare?.25:2.2)
    o.body.setLinearDamping(bare?.04:.3)
    this.thud(f.i,at.set(0,o.s.y*.12,0).applyQuaternion(o.q).add(o.p),turned,axis.set(0,1,0).applyQuaternion(o.q).setY(0),o.unpaid)
  }
  // Whoever felled it has torn up the ground there as well, see felled() in wildfire.js.
  thud(i,p,turned,dir,unpaid){
    const {arena,forest}=this,high=forest.trees.size[i]
    if(arena.time<this.quiet)return
    this.quiet=arena.time+EVERY
    blame(arena,unpaid,()=>arena.emit('treeFall',p.clone(),clamp(Math.cbrt(forest.massOf(i))*(1.4+turned*high*.11),1,8),dir.clone().normalize(),forest.burnt(i)?BURNT:null))
  }
  // From now on it is a thing in the landscape.
  rest(f){
    const {o,i}=f,{forest}=this
    this.free(f)
    at.set(0,-o.mid,0).applyQuaternion(o.q).add(o.p)
    const {x,y,z,w:c}=o.q
    this.arena.remove(o)
    forest.place(i,[at.x,at.y,at.z,x,y,z,c])
    return false
  }

  // --- trees that only turn --------------------------------------------------------
  turn(tree,dx,dz,pace,delay,share){
    const {forest}=this,{trees,poses,pieces}=forest,high=trees.size[tree],i=forest.split(tree,share,false),{x:{[tree]:x},y:{[tree]:y},z:{[tree]:z}}=trees
    // Where the ground stops it: with most of the trunk down, held up by its crown.
    const from=pieces.from(i)*high,reach=(high-from)*.7,rise=heightAt(x+dx*(reach+from*.35),z+dz*(reach+from*.35))+.6-y
    forest.lose(i,true)
    poses.set(i,[x,y,z,0,Math.sin(trees.yaw[i]*.5),0,Math.cos(trees.yaw[i]*.5)])
    this.slow.push({i,x,y,z,dx,dz,pace,delay,from,long:high-from,angle:.01,end:Math.PI/2-Math.atan2(rise,reach),again:false,unpaid:!!this.arena.unpaid})
    return null
  }
  advance(r,dt){
    if(r.delay>0){r.delay-=dt;return true}
    r.pace+=(1.35*gravity/r.long*Math.sin(r.angle)-r.pace*Math.abs(r.pace)*.3)*dt
    r.angle+=r.pace*dt
    const over=r.angle>=r.end
    if(over){
      r.angle=r.end
      if(!r.again)this.thud(r.i,at.set(r.x+r.dx*r.long*.6,r.y+1,r.z+r.dz*r.long*.6),r.pace,axis.set(r.dx,0,r.dz),r.unpaid)
    }
    this.pose(r)
    if(!over)return true
    if(r.again||r.pace<.3){
      this.forest.place(r.i,this.forest.poses.get(r.i))
      blame(this.arena,r.unpaid,()=>this.block(r.i))
      return false
    }
    // It springs back from its branches once.
    r.again=true
    r.pace*=-.13
    return true
  }
  // One that only turned lies across a road: it becomes the body that drivers look for.
  block(i){
    const o=this.forest.trunks.owner(i)
    if(this.bodies.length<BODIES&&onRoad(o))this.arena.activate(o)
  }
  // First turned around its trunk and then over, about the place where it broke. That
  // end slides off the stump and comes down as well.
  pose({i,x,y,z,dx,dz,angle,from}){
    const a=this.forest.poses.get(i),yaw=this.forest.trees.yaw[i]*.5,s=Math.sin(angle*.5),c=Math.cos(angle*.5),n=Math.sin(yaw),m=Math.cos(yaw)
    const qx=dz*s,qz=-dx*s,sin=Math.sin(angle),cos=Math.cos(angle),off=sin*sin
    a[0]=x+dx*from*(.35*off-sin)
    a[1]=y+from*(1-off-cos)
    a[2]=z+dz*from*(.35*off-sin)
    a[3]=qx*m-qz*n
    a[4]=c*n
    a[5]=qz*m+qx*n
    a[6]=c*m
  }

  step(dt){
    const {bodies,slow,later}=this
    for(let k=later.length-1;k>=0;k--){
      const a=later[k]
      if(a.at>this.arena.time)continue
      later[k]=later.at(-1)
      later.pop()
      // What it hits is the doing of whoever felled it, however long ago that was.
      blame(this.arena,a.unpaid,()=>this.fell(a.i,a.dx,a.dz,a.pace,0,a.share))
    }
    for(let k=bodies.length-1;k>=0;k--)if(!this.follow(bodies[k]))bodies.splice(k,1)
    // Trees knock each other over without asking whether there is room.
    if(bodies.length>BODIES)this.makeRoom()
    for(let k=slow.length-1;k>=0;k--)if(!this.advance(slow[k],dt)){
      slow[k]=slow.at(-1)
      slow.pop()
    }
  }
  dispose(){this.bodies.length=this.slow.length=this.later.length=0}
}
