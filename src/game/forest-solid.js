import R from '@dimforge/rapier3d-simd-compat'
import {ID,TAU,UP,quat,rot,vec} from './common.js'
import {CELL,CELLS,DEEP,WIDE,cellAt,cellOf} from './forest-place.js'
import {KINDS} from './forest-models.js'
import {LOW,SNAP,STAYS} from './forest-pieces.js'
import {NATURE} from './world.js'

// The trunks for everybody who can run into them. Eleven thousand colliders would
// cost the solver something in every step, so a trunk is solid only while somebody
// is near, and a ray asks the list itself. Whoever hits a tree gets an owner of
// kind 'tree' like any other of the city: blades, shells and hulls know what to do.
const HOLD=4              // seconds that a trunk stays solid after the last visit
const FEET=13             // metres around the player
const SPARE=1.6           // metres around anything else that moves
const LOOKS=3             // owners that are looked at in one step
const REST=48             // steps between two visits of a body that lies still
const SOLID=(1<<16)|0xffff
const SOFT=8              // seconds that a trunk lets another tree slip past
const TAPER=.8            // what the trunk loses in width up to its top
const DOWN=3
const BUTT=1               // metres at the lower end that no shape covers
const NOW=.05              // seconds: a ray this fresh belongs to whoever breaks the tree
const LEAST=.3,MOST=.62    // metres from the ground and share of the height where a tree can be cut
const CURB=.5              // metres: nobody steps over a stump that is higher
const ROOTED=.35           // tonnes of ground that a tree holds on to, however thin it is
const TURN=rot(0,TAU/8)

export class Trunks{
  constructor(forest){
    this.forest=forest
    this.arena=forest.arena
    this.owners=[]                              // everybody has seen one of these lately
    this.of=new Map()                           // number of the tree -> its owner
    this.head=new Int32Array(CELLS).fill(-1)    // trees that lie, by the cells they touch
    this.next=new Int32Array(forest.pieces.room*3).fill(-1)
    this.cursor=0
    this.turn=0
    this.best=-1
    this.reach=this.from=this.to=0
  }
  // What the rest of the game sees of tree i.
  owner(i){
    let o=this.of.get(i)
    if(!o){
      o=this.make(i)
      this.of.set(i,o)
      this.owners.push(o)
    }
    o.seen=this.arena.time
    return o
  }
  make(i){
    const {forest}=this,{trees,pieces}=forest,high=trees.size[i],r=forest.trunkOf(i),pose=forest.poses.get(i)
    const q=pose?quat().set(pose[3],pose[4],pose[5],pose[6]):rot(0,trees.yaw[i])
    const o={kind:'tree',wild:true,tree:i,p:vec(),q,s:vec(r*2,high,r*2),parts:[],mid:0,mass:1,hold:holdOf(r),wide:high*.62,
      seen:0,soft:0,struck:0,struckAt:-1,struckX:0,struckZ:0,kerf:isStump(pieces,i,high)?-Infinity:0,
      rooted:pose?0:ROOTED,lying:!!pose,hit:!!pose,collider:null,colliders:[],hulls:null}
    const foot=pose?vec(pose[0],pose[1],pose[2]):vec(trees.x[i],trees.y[i],trees.z[i])
    this.shape(o,foot,pieces.from(i),pieces.to(i))
    o.spill=forest.struck
    o.uprooted=forest.loosened
    o.nick=forest.nicked
    return o
  }
  // The part of the trunk between two shares of its height. `mid` is the way from the
  // foot of the whole tree to the middle of this piece.
  shape(o,foot,from,to){
    const {forest}=this,i=o.tree,high=forest.trees.size[i],share=to-from
    o.mid=(from+to)*.5*high
    o.s.y=share*high
    o.p.set(0,o.mid,0).applyQuaternion(o.q).add(foot)
    o.mass=forest.massOf(i)*Math.max(.12,share*(1.25-.25*share)*(from>0?1-from*.5:1))
    o.hulls=hullsOf(KINDS[forest.kindOf(i)],high,o.s.x*.5,forest.look(i)===2||to<1,from,to)
  }
  // Just before it becomes a body. Whatever cuts or shoots it breaks it where it hits.
  // `o.share` is set by those who know better, see fell() in forest-fall.js.
  part(o){
    const {trees,pieces}=this.forest,i=o.tree,high=trees.size[i],isFresh=this.arena.time-o.struckAt<NOW
    if(!isFresh)o.struckX=o.struckZ=0
    if(o.lying||pieces.cut[i])return
    o.share??=isFresh?Math.min(MOST,Math.max(LEAST/high,o.struck)):SNAP/high
    // A body that began below the break would be stuck in its own stump.
    if(o.share>0)this.shape(o,vec(trees.x[i],trees.y[i],trees.z[i]),pieces.partsAt(i,o.share),1)
  }
  // Nothing of it is in the way any more.
  isLow(i){
    const {trees:{state,size},pieces,torn}=this.forest
    return state[i]>=DOWN&&(pieces.piece[i]!==STAYS||torn.has(i)||pieces.to(i)*size[i]<CURB)
  }
  solidify(i){
    const o=this.owner(i)
    if(o.collider||o.active||o.soft>this.arena.time)return
    const {scene,targets,late}=this.arena.physics,r=o.s.x*.5
    // Standing it is as high as anybody jumps. Lying it is the whole trunk.
    const long=o.lying?o.s.y:Math.min(o.s.y*(o.s.y>9?.7:1),16),p=vec(0,(long-o.s.y)*.5,0).applyQuaternion(o.q).add(o.p)
    const c=o.collider=scene.createCollider(R.ColliderDesc.cylinder(long*.5,r*(o.lying?.75:.92))
      .setTranslation(p.x,p.y,p.z).setRotation(o.q).setFriction(.7).setCollisionGroups(SOLID))
    o.colliders.push(c)
    targets.set(c.handle,o)
    late.add(o.colliders,p.x,p.y,p.z,o.lying?long*.5:r,long*.5,o.lying?long*.5:r)
  }
  // Everything within `r` metres of a place becomes solid.
  near(p,r){
    if(p.z-r>NATURE.bottom)return
    const {first,x,y,z,size}=this.forest.trees
    const i0=Math.max(0,Math.floor((p.x-r-NATURE.left)/CELL)),i1=Math.min(WIDE-1,Math.floor((p.x+r-NATURE.left)/CELL))
    const j0=Math.max(0,Math.floor((p.z-r-NATURE.top)/CELL)),j1=Math.min(DEEP-1,Math.floor((p.z+r-NATURE.top)/CELL))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const c=cellAt(i,j)
      for(let n=first[c],to=first[c+1];n<to;n++){
        if((x[n]-p.x)**2+(z[n]-p.z)**2>r*r||y[n]>p.y+r||y[n]+size[n]<p.y-r||this.isLow(n))continue
        this.solidify(n)
      }
      for(let k=this.head[c];k>=0;k=this.next[k]){
        const n=k/3|0
        if(Math.abs(y[n]-p.y)<r+20)this.solidify(n)
      }
    }
  }
  // Once a step: those who move, and trunks that nobody needs any more.
  step(){
    const {arena,forest}=this,{player}=forest,turn=this.turn=(this.turn+1)%REST
    if(player?.eye&&turn%6===0){
      const {craft,eye}=player
      if(!craft)this.near(eye,FEET)
    }
    for(const o of arena.active){
      if(o.p.z>NATURE.bottom+20||!o.body||o===player?.craft?.obj)continue
      if(o.resting){if((turn+o.s.x*97|0)%REST===0)this.near(o.p,o.s.y*.5+SPARE)}
      else this.visit(o,o.beforeV)
    }
    const own=player?.craft?.obj
    if(own&&own.p.z<NATURE.bottom+20)this.visit(own,own.v??own.beforeV)
    this.forget()
  }
  visit(o,v){
    const {s}=o,pace=v?Math.hypot(v.x,v.y,v.z):0
    this.near(o.p,Math.max(s.x,s.y,s.z)*.5+SPARE+pace*.06)
  }
  // Another tree hangs in the branches here. It gets past the trunks that hold it.
  soften({p,s},seconds=SOFT){
    const {owners,arena}=this
    for(const o of owners)if(!o.lying&&(o.p.x-p.x)**2+(o.p.z-p.z)**2<s.y*s.y){
      this.melt(o)
      o.soft=arena.time+seconds
    }
  }
  melt(o){
    if(!o.collider||o.active)return
    this.arena.physics.release(o.collider)
    o.collider=null
    o.colliders=[]
  }
  forget(){
    const {owners,arena}=this
    for(let k=0;k<LOOKS&&owners.length;k++){
      const at=this.cursor=(this.cursor+1)%owners.length,o=owners[at]
      if(o.active||arena.time-o.seen<HOLD)continue
      this.drop(o)
    }
  }
  drop(o){
    this.melt(o)
    this.leave(o)
  }

  // It is a body from now on. Nobody else gets this owner.
  leave(o){
    const at=this.owners.indexOf(o)
    this.of.delete(o.tree)
    if(at<0)return
    this.owners[at]=this.owners.at(-1)
    this.owners.pop()
  }

  // --- trees that lie ---
  lay(i){
    const {trees,pieces}=this.forest,[x,y,z,a,b,c,d]=this.forest.poses.get(i),high=trees.size[i],from=pieces.from(i),to=pieces.to(i)
    trees.y[i]=y
    // A tree keeps the place where it grew, by which it is found. A log is where it lies.
    if(i>=trees.count){trees.x[i]=x;trees.z[i]=z}
    for(let k=0;k<3;k++){
      const h=high*(from+(to-from)*k*.48),cell=cellOf(x+2*(a*b-d*c)*h,z+2*(b*c+d*a)*h)
      this.next[i*3+k]=this.head[cell]
      this.head[cell]=i*3+k
    }
  }
  lift(i){
    const {head,next}=this
    const {trees,pieces}=this.forest,[x,,z,a,b,c,d]=this.forest.poses.get(i),high=trees.size[i],from=pieces.from(i),to=pieces.to(i)
    for(let k=0;k<3;k++){
      const h=high*(from+(to-from)*k*.48),cell=cellOf(x+2*(a*b-d*c)*h,z+2*(b*c+d*a)*h),me=i*3+k
      if(head[cell]===me){head[cell]=next[me];continue}
      for(let n=head[cell];n>=0;n=next[n])if(next[n]===me){next[n]=next[me];break}
    }
  }

  // --- rays ---
  // The first standing trunk on the way, nearer than `max`. Every trunk is inside
  // of its cell, so the cells that the ray crosses are all there is to ask.
  cast(o,d,max){
    if(o.z>=NATURE.bottom&&d.z>=0)return null         // nearly every ray of the city
    const flat=d.x*d.x+d.z*d.z
    if(flat<1e-6||!this.clip(o.z,d.z,NATURE.top,NATURE.bottom,0,max)||!this.clip(o.x,d.x,NATURE.left,NATURE.right,this.from,this.to))return null
    const {from}=this,sx=d.x>0?1:-1,sz=d.z>0?1:-1,x=o.x+d.x*(from+1e-5)-NATURE.left,z=o.z+d.z*(from+1e-5)-NATURE.top
    let i=Math.floor(x/CELL),j=Math.floor(z/CELL)
    const dx=d.x?CELL/Math.abs(d.x):Infinity,dz=d.z?CELL/Math.abs(d.z):Infinity
    let tx=d.x?from+((i+(sx>0?1:0))*CELL-x)/d.x:Infinity,tz=d.z?from+((j+(sz>0?1:0))*CELL-z)/d.z:Infinity
    this.best=-1
    this.reach=this.to
    for(let at=from;at<this.reach&&i>=0&&j>=0&&i<WIDE&&j<DEEP;){
      this.ask(cellAt(i,j),o,d,flat)
      if(tx<tz){at=tx;tx+=dx;i+=sx}
      else{at=tz;tz+=dz;j+=sz}
    }
    if(this.best<0)return null
    const p=vec(o.x+d.x*this.reach,o.y+d.y*this.reach,o.z+d.z*this.reach),{trees}=this.forest
    const normal=vec(p.x-trees.x[this.best],0,p.z-trees.z[this.best]).normalize(),obj=this.owner(this.best)
    obj.struck=(p.y-trees.y[this.best])/trees.size[this.best]
    obj.struckAt=this.arena.time
    obj.struckX=d.x
    obj.struckZ=d.z
    return {p,normal,dist:this.reach,obj}
  }
  // The part of the way a+t*b that is between two walls.
  clip(a,b,low,high,from,to){
    if(Math.abs(b)<1e-9){
      this.from=from
      this.to=to
      return a>low&&a<high
    }
    const u=(low-a)/b,v=(high-a)/b
    this.from=Math.max(from,Math.min(u,v))
    this.to=Math.min(to,Math.max(u,v))
    return this.from<this.to
  }
  ask(cell,o,d,flat){
    const {trees,pieces:{piece}}=this.forest,{first,x,y,z,size}=trees
    for(let i=first[cell],to=first[cell+1];i<to;i++){
      const u=x[i]-o.x,w=z[i]-o.z,along=(u*d.x+w*d.z)/flat
      if(along<0||along>this.reach+1)continue
      const h=(o.y+d.y*along-y[i])/size[i]
      if(h<0||h>.96||piece[i]&&h>this.forest.pieces.to(i))continue
      const r=this.forest.trunkOf(i)*(1-TAPER*h),off=u*u+w*w-along*along*flat
      if(off>r*r||this.isLow(i))continue
      const t=along-Math.sqrt((r*r-off)/flat)
      if(t<0||t>=this.reach)continue
      this.reach=t
      this.best=i
    }
  }
  dispose(){
    this.owners.length=0
    this.of.clear()
  }
}

// Whoever keeps the saw running after the tree has gone leaves its stump alone.
const isStump=(pieces,i,high)=>pieces.piece[i]===STAYS&&pieces.to(i)*high<LOW
// Energy in kilojoules that a trunk takes before it breaks: it grows with the
// third power of its width. A car stops at an old spruce, a lorry does not.
const holdOf=r=>14+17000*r**3

// The solver's idea of a tree that falls: a trunk that can roll, thinner above, and a
// crown that keeps it off the ground. `from` and `to` are shares of its height.
function hullsOf(kind,high,r,bare,from,to){
  // It starts above the break, or its edge would stem itself against the ground.
  const mid=(from+to)*.5*high,bottom=from*high+Math.min(BUTT,(to-from)*high*.2),top=to*high,hulls=[]
  const half=Math.min(top,Math.max(bottom+1,high*.55)),stem=(a,b,wide,q,weight)=>hulls.push({p:vec(0,(a+b)*.5-mid,0),q,s:vec(wide,b-a,wide),weight})
  const thick=r*2*(1-TAPER*(bottom+half)*.5/high)*.92
  stem(bottom,half,thick,ID,.29)
  stem(bottom,half,thick,TURN,.29)
  if(top-half>1)stem(half,top-.2,r*.9,ID,.2)
  const low=Math.max(kind.bare+.04,.16,from+.03)*high,long=(top-low)*.62
  if(!bare&&long>1){
    const wide=kind.crown*high/kind.tall*.5
    stem(low,low+long,wide,TURN,.22)
  }
  return hulls
}
