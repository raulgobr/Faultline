import {vec,quat,clamp,H,UP} from './common.js'
import {ELBOW,KNEE,SHOULDER,HIP,ANKLE,WRIST,CHEST,HEAD,axes} from './ragdoll.js'
import {floorAt} from './fall-ground.js'
import {basis} from './crowd-fallen.js'

// Stains on the ground and on walls. A mark is written once and then only
// gets older: how far it has spread and dried follows from its age, so a
// hundred of them cost nothing between two pictures.
export const LIMIT=120,BLOOD=47
export const POOL=0,SPOTS=1,SMEAR=2,DROP=3,SPLASH=4
// The oldest marks fade while new ones arrive.
const FADING=14
// Marks indoors that see whether their floor is still there, in one picture.
const LOOKS=4
const SEEN=70
const WALL=3.4
const lift=.008
// Looks with which a splash finds the edge of its wall, in each direction.
const EDGE=4
const across=vec(),along=vec(),at=vec(),behind=vec(),flat=vec(),size=vec(1,1,1),beside=vec(),spot=vec()
const AHEAD=vec(0,0,1)
const chance=(a,b)=>{const x=Math.sin(a*12.9898+b*78.233)*43758.5453;return x-Math.floor(x)}

// How high boards, tiles or a rug lie on the slab of an open storey, at a point
// and `around` it. Below them nobody would see a stain.
const LAID=.05
function cover(storeys,b,level,p,around){
  let top=0
  if(storeys)for(const s of storeys){
    if(s.b!==b||!s.parts||Math.abs(s.b.base+s.f*H-level)>.2)continue
    for(const a of s.parts){
      const high=a.p.y+a.s.y*.5-level
      if(high<=top||high>LAID)continue
      at.subVectors(p,a.p).applyQuaternion(inverse.copy(a.q).conjugate())
      if(Math.abs(at.x)<a.s.x*.5+around&&Math.abs(at.z)<a.s.z*.5+around)top=high
    }
  }
  return top
}

class Mark{
  constructor(){
    this.p=vec();this.q=quat()
    // Width and length in metres when it has spread, and how long that takes.
    this.w=this.l=this.grow=0
    this.kind=POOL
    this.born=this.seed=0
    // The panel that it is on. It goes when that breaks.
    this.tile=this.indoor=null;this.level=0
  }
}

export class Blood{
  constructor(crowd){
    this.crowd=crowd
    this.marks=[]
    this.next=this.looks=0
    this.made=0
    this.dug=0
  }
  // A stain on a surface with normal `nx,ny,nz`. Its length runs along `dir`.
  add(kind,p,normal,dir,w,l,grow=0,tile=null){
    let m
    if(this.marks.length<LIMIT)this.marks.push(m=new Mark())
    else{m=this.marks[this.next];this.next=(this.next+1)%LIMIT}
    m.kind=kind
    m.w=w;m.l=l;m.grow=grow
    m.born=this.crowd.time
    m.seed=chance(++this.made,p.x+p.z)
    m.tile=tile
    m.indoor=null
    m.level=p.y
    // A little apart from each other, or two stains would flicker.
    m.p.copy(p).addScaledVector(normal,lift+(this.made%16)*.0009)
    along.copy(dir).addScaledVector(normal,-dir.dot(normal))
    if(along.lengthSq()<1e-6)along.set(normal.y,normal.z,normal.x).addScaledVector(normal,-normal.x*normal.y-normal.y*normal.z-normal.z*normal.x)
    along.normalize()
    across.crossVectors(along,normal)
    // The quad lies in x and y and faces z.
    basis(m.q,across.x,across.y,across.z,along.x,along.y,along.z,normal.x,normal.y,normal.z)
    return m
  }
  // On the street or the floor below a point, near person `a`.
  ground(kind,a,x,y,z,dx,dz,w,l,grow=0){
    at.set(x,floorAt(this.crowd,a.indoor,x,y,z),z)
    if(y-at.y>6)return null
    flat.set(dx,0,dz)
    const m=this.add(kind,at,UP,flat,w,l,grow)
    m.indoor=a.indoor||null
    if(m.indoor)m.p.y+=cover(this.crowd.arena.storeys,m.indoor,m.level,m.p,Math.max(w,l)*.35)
    return m
  }
  // What a hit leaves behind: a spray along the shot, spots on the wall or on
  // the ground behind, and the wound itself.
  hit(a,p,direction,power,weapon){
    const {crowd}=this,{arena,time}=crowd
    if(p.distanceToSquared(crowd.eye)>SEEN**2*1.6)return
    behind.copy(direction)
    if(behind.lengthSq()<1e-6)behind.copy(a.face)
    behind.normalize()
    const much=clamp(weapon==='shotgun'?1.7:power/3.8,.5,1.8),r=chance(a.id,time)
    arena.emit?.('blood',p.clone(),much,behind.clone(),a)
    const hit=arena.physics?.ray?.(at.copy(p).addScaledVector(behind,.3),behind,WALL,null,false,true)
    if(hit?.normal&&Math.abs(hit.normal.y)<.6&&!hit.obj?.vehicle){
      const near=1-hit.dist/WALL,d=(.42+.75*near*much)*(.8+.4*r)
      this.splash(hit,d)
      return
    }
    // Drops fly on and come down one or two metres further on.
    const reach=.7+much*(.5+r*.7),d=.45+.35*much
    this.ground(SPOTS,a,p.x+behind.x*reach,p.y,p.z+behind.z*reach,behind.x,behind.z,d*.8,d*(1.15+.5*much))
  }
  // On a pillar, beside a door or on a low wall a stain ends with the wall.
  splash({p,normal,tile},d){
    beside.crossVectors(UP,normal).normalize()
    const right=this.wall(p,normal,beside,d*.5),left=this.wall(p,normal,beside.negate(),d*.5),top=this.wall(p,normal,UP,d*.625)
    const w=Math.max(.14,left+right),l=Math.min(d*.625+top,w*2)
    // `beside` points to the left now.
    spot.copy(p).addScaledVector(beside,(left-right)*.5).addScaledVector(UP,Math.min(0,top-l*.5))
    this.add(SPLASH,spot,normal,UP,w,l,0,tile??null)
  }
  // How far the wall goes on from a point, up to `far` metres.
  wall(p,normal,way,far){
    const {physics}=this.crowd.arena
    let reach=0
    for(let k=1;k<=EDGE;k++){
      at.copy(p).addScaledVector(way,far*k/EDGE).addScaledVector(normal,.12)
      if(!physics.ray(at,behind.copy(normal).negate(),.3,null,false,true))break
      reach=far*k/EDGE
    }
    return reach
  }
  // A body that lies still bleeds into a pool under its wound.
  pool(a,share=1){
    const f=a.ragdoll
    if(!f||!a.wounds?.length||a.pooled)return
    a.pooled=true
    const {p}=f.body,w=a.wounds[a.wounds.length-1],[i,j]=SPAN[w.bone],r=chance(a.id,3)
    const x=(p[i*3]+p[j*3])*.5,y=(p[i*3+1]+p[j*3+1])*.5,z=(p[i*3+2]+p[j*3+2])*.5
    const d=(.62+.5*r)*share*(i===HEAD?.85:1)
    this.ground(POOL,a,x,y+.2,z,axes[0]||1,axes[2],d*(.85+.3*chance(a.id,4)),d,14+10*r)
  }
  // Between two places over which somebody bleeding was dragged or crawled.
  trace(a,x0,z0,x1,z1,y,width){
    const dx=x1-x0,dz=z1-z0,d=Math.hypot(dx,dz)
    if(d<.05)return
    this.ground(SMEAR,a,(x0+x1)*.5,y+.3,(z0+z1)*.5,dx,dz,width,d*1.7)
  }
  drop(a,x,y,z,share){
    const r=chance(x*7,z*3),d=.05+.07*share+.05*r
    this.ground(DROP,a,x+(r-.5)*.16,y+.3,z+(chance(z,x)-.5)*.16,1,0,d,d)
  }
  // The street has changed its shape below some of them, or the storey on which
  // they are has broken. Nobody tells about that, so a few have a look each time.
  sweep(){
    const {crowd,marks}=this,dug=crowd.arena.craters?.revision??0,all=dug!==this.dug
    this.dug=dug
    for(let i=all?marks.length:Math.min(LOOKS,marks.length);i>0;i--){
      const m=marks[this.looks=(this.looks+1)%marks.length]
      if(!m.w||m.tile||m.kind===SPLASH||!all&&!m.indoor)continue
      if(Math.abs(floorAt(crowd,m.indoor,m.p.x,m.level+.2,m.p.z)-m.level)>.04)m.w=0
    }
  }
  draw(batch,eye){
    const {marks,crowd}=this,{time}=crowd,count=marks.length
    if(!count)return
    this.sweep()
    for(let i=0;i<count;i++){
      const m=marks[i]
      if(!m.w||m.tile&&!m.tile.alive){m.w=0;continue}
      const x=m.p.x-eye.x,y=m.p.y-eye.y,z=m.p.z-eye.z,d2=x*x+y*y+z*z,reach=m.w>.3?SEEN:SEEN*.4
      if(d2>reach*reach)continue
      const age=time-m.born,spread=m.grow?.3+.7*(1-Math.exp(-age*2.6/m.grow)):1
      // Position in the queue: the next one to be written over is the oldest.
      const rank=count<LIMIT?LIMIT:(i-this.next+LIMIT)%LIMIT
      const wet=clamp(1-(age-(m.kind===POOL?30:9))/(m.kind===POOL?80:30),0,1),alpha=clamp((rank+1)/FADING,.05,1)
      size.set(m.w*spread,m.l*spread,1)
      batch.add('billboard',m.p,size,m.q,m.kind*32+16<<16|Math.round(wet*255)<<8|Math.round(alpha*255),BLOOD,m.seed*97,1)
    }
  }
  clear(){this.marks.length=this.next=this.looks=0}
}
// Joints whose middle lies over each bone, see SKIN's list of seventeen.
const SPAN=[[HIP,HIP+1],[HIP,CHEST],[CHEST,CHEST],[SHOULDER,SHOULDER+1],[HEAD,HEAD],
  [SHOULDER+1,ELBOW+1],[ELBOW+1,WRIST+1],[WRIST+1,WRIST+1],[SHOULDER,ELBOW],[ELBOW,WRIST],[WRIST,WRIST],
  [HIP+1,KNEE+1],[KNEE+1,ANKLE+1],[ANKLE+1,ANKLE+1],[HIP,KNEE],[KNEE,ANKLE],[ANKLE,ANKLE]]
// Rest places of the bones, from the contract with the body mesh.
const REST=[[0,.957,0],[0,1.075,-.004],[0,1.215,-.012],[0,1.487,0],[0,1.663,.026],
  [.185,1.404,0],[.23,1.101,.009],[.221,.808,.068],[-.185,1.404,0],[-.23,1.101,.009],[-.221,.808,.068],
  [.09,.957,0],[.09,.52,.018],[.09,.091,0],[-.09,.957,0],[-.09,.52,.018],[-.09,.091,0]]
const inverse=quat(),local=vec()
// Remember on the clothes where somebody was hit. The point is known in the
// world, so it is taken back into the frame of a standing person first. That
// is exact enough for the trunk, and a limb only needs its height.
export function wound(crowd,a,p,part,r=.05){
  const {size}=a.style,list=a.wounds??=[]
  inverse.setFromUnitVectors(AHEAD,flat.copy(a.face).setY(0).normalize()).conjugate()
  local.subVectors(p,a.p).applyQuaternion(inverse).multiplyScalar(1/size)
  // Somebody on a chair, or down behind it, is not as high as a standing one.
  const low=a.tenant&&!a.ragdoll&&part!=='leg'?a.tenant.pose:null
  if(low)local.y+=.4*low.seated+.43*low.figure.brace
  const side=local.x>0,y=local.y
  let bone
  if(part==='head')bone=y>1.52?4:3
  else if(part==='arm')bone=side?(y>1.1?5:y>.83?6:7):y>1.1?8:y>.83?9:10
  else if(part==='leg')bone=side?(y>.52?11:y>.1?12:13):y>.52?14:y>.1?15:16
  else bone=y>1.2?2:y>1.06?1:0
  const [bx,by,bz]=REST[bone],thick=part==='torso'?.12:part==='head'?.09:part==='arm'?.05:bone===11||bone===14?.08:.055
  let x=local.x-bx,z=local.z-bz
  // On the skin, and not inside or in front of it.
  const d=Math.hypot(x,z)||1,wide=part==='torso'?.15:thick
  x*=Math.min(1,wide/d);z=z/d*thick*(part==='torso'?Math.sqrt(Math.max(.1,1-(x/.16)**2)):1)
  if(list.length>=4)list.shift()
  list.push({bone,x,y:clamp(y-by,-.42,.2),z,r,at:crowd.time})
}
