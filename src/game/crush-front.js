import {H,clamp,vec,quat} from './common.js'
import {bayLoad} from './masonry.js'
import {gravity,weight} from './gravity.js'

// Contact between severed blocks and whatever is below or beside them. A
// column cannot push back harder than the load that buckles it, so a contact
// is an impulse with a ceiling. Below the ceiling the block comes to rest.
// Above it the bay folds, gives up a fixed amount of work, and is gone. The
// speed of a collapse, its lean and the storey where it stops all follow from
// that one rule. Units are metres, seconds, tonnes and kilonewtons.
// The gravity that the city was built for.
const BUILT=9.81
const passes=5
const roughness=.55
// Depth of a bay, as a fraction, at which nothing is left to compress.
export const SPENT=.93
// Upper floors carry little, but are never built for less than this many.
const leastStoreys=6
const maxSpin=1.5
// Nothing turns faster than a pole of its length that has fallen over.
const topple=s=>Math.min(maxSpin,Math.sqrt(3*gravity/Math.max(s.s.x,s.s.y,s.s.z)))

// Work done by a folding bay relative to its first yield. Columns peak at
// once, hinge in the middle, then the flattened storey stiffens again.
export function resistance(u){
  if(u<.15)return 1-3.6*u
  if(u<.3)return .46-1.2*(u-.15)
  if(u<.78)return .28
  return .28+1.6*(Math.min(u,1)-.78)
}

// A column spreads its load evenly at a damaged storey, then lets go.
const seamResistance=u=>1-.62*clamp(u/.55,0,1)

// Steady noise per member, so two runs of the same collapse agree.
export function grain(b,f,i,j,salt=0){
  let n=Math.imul(f*73856093^i*19349663^j*83492791^(b.index??0)*2654435761^salt*961748927,0x7feb352d)
  n=Math.imul(n^(n>>>15),0x846ca68b)
  return ((n^(n>>>16))>>>0)/4294967296
}

// The original strength of a tower does not change while it comes down.
export function design(b){
  if(b.design)return b.design
  let mass=0,bays=0,capacity=0
  for(const row of b.rows)for(const tile of row.tiles)if(tile.alive){
    mass+=bayLoad(b,tile).mass
    bays++
  }
  for(const tile of b.rows[0]?.tiles??[])capacity+=tile.strength
  return b.design={floors:b.floorsAtStart??b.rows.length,
    floorMass:mass/Math.max(1,bays)*b.nx*b.nz,capacity:Math.max(1,capacity)}
}

// Whoever changes the gravity of a city wants to see its towers fall all the same.
// So everything carries as much more or less as it weighs, and a collapse on the
// moon takes the same course in its own time.
export function columnStrength(b,f,tile){
  if(tile.yields)return tile.yields*weight
  const {floors,floorMass,capacity}=design(b)
  const storeys=Math.max(leastStoreys,floors-f)
  tile.yields=BUILT*floorMass*storeys*tile.strength/capacity*(.8+.4*grain(b,f,tile.i,tile.j))*favour(b,tile)
  return tile.yields*weight
}
// The load of a one-sided cut has been running down the columns on that side.
// They are the first to go in every storey below as well, so a building that
// starts to lean keeps leaning.
// On the far side they are rested, and serve as the hinge it topples over.
const tired=.9,rested=2.2
function favour(b,tile){
  if(!b.leaning)return 1
  const {dir,amount}=b.leaning
  const side=clamp(((tile.p.x-b.x)*dir.x+(tile.p.z-b.z)*dir.z)*2/b.w,-1,1)
  return 1-(side>0?tired:rested)*amount*side
}
// Walls and floor edges are far easier to punch in than to compress.
export const wallStrength=(b,f,tile)=>950*weight*(.55+.45*tile.strength)*(.75+.5*grain(b,f,tile.i,tile.j,1))

// Where the probe in hand is and which way it faces. A block has hundreds of
// them in every step, and numbers passed one by one would all become garbage.
const spot=new Float64Array(6)
const pool=[]
let used=0
function newContact(s,probe){
  if(used===pool.length)pool.push({at:vec(),normal:vec(),arm:vec(),far:vec()})
  const c=pool[used++]
  c.s=s
  c.probe=probe
  c.at.set(spot[0],spot[1],spot[2])
  c.normal.set(0,1,0)
  c.other=c.b=c.row=c.tile=c.cell=null
  c.f=c.i=c.j=0
  c.kind='ground'
  c.depth=c.limit=c.push=c.drag=c.closing=c.sink=0
  return c
}

const matrix=(R,{x,y,z,w})=>{
  R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-w*z);R[2]=2*(x*z+w*y)
  R[3]=2*(x*y+w*z);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-w*x)
  R[6]=2*(x*z-w*y);R[7]=2*(y*z+w*x);R[8]=1-2*(x*x+y*y)
}
export function readPose(s){
  s.motion??={R:new Float64Array(9),I:new Float64Array(6),com:vec(),arm:vec(),v:vec(),w:vec(),inv:0,mass:1}
  matrix(s.motion.R,s.q)
  return s.motion
}

// The contacts are reused from step to step and live as long as the program.
// Let go of the buildings in them, or a finished city could never be freed.
export function forgetContacts(){
  for(let n=0;n<used;n++){
    const c=pool[n]
    c.s=c.probe=c.other=c.b=c.row=c.tile=c.cell=null
  }
  used=contacts.length=0
}

// Velocity is stored at the middle of the assembly, where every reader
// expects it. Only the solver works about the actual centre of mass.
function begin(s,dt){
  const m=readPose(s),{R,I}=m
  const {x,y,z}=s.com
  m.arm.set(R[0]*x+R[1]*y+R[2]*z,R[3]*x+R[4]*y+R[5]*z,R[6]*x+R[7]*y+R[8]*z)
  m.com.addVectors(s.p,m.arm)
  if(s.hanging){
    m.v.set(0,0,0)
    m.w.set(0,0,0)
    m.inv=0
    I.fill(0)
    return
  }
  m.w.copy(s.axis).multiplyScalar(s.spin)
  m.v.crossVectors(m.w,m.arm).add(s.velocity)
  m.v.y-=gravity*dt
  m.mass=Math.max(.5,s.materialMass+s.load)
  m.inv=1/m.mass
  const a=m.inv/s.moment.x,b=m.inv/s.moment.y,c=m.inv/s.moment.z
  I[0]=a*R[0]*R[0]+b*R[1]*R[1]+c*R[2]*R[2]
  I[1]=a*R[0]*R[3]+b*R[1]*R[4]+c*R[2]*R[5]
  I[2]=a*R[0]*R[6]+b*R[1]*R[7]+c*R[2]*R[8]
  I[3]=a*R[3]*R[3]+b*R[4]*R[4]+c*R[5]*R[5]
  I[4]=a*R[3]*R[6]+b*R[4]*R[7]+c*R[5]*R[8]
  I[5]=a*R[6]*R[6]+b*R[7]*R[7]+c*R[8]*R[8]
}

const solid=(b,f,i,j)=>i>=0&&j>=0&&f>=0&&i<b.nx&&j<b.nz&&
  (!!b.rows[f]?.tiles[i*b.nz+j].alive||!!b.crushing?.has(f*1024+i*b.nz+j))

// Leave through the open face that takes the least movement against the
// surface of the block. A closed face is the last resort for a point that
// has already been carried deep into a wall.
let choice=0,least=0,deep=0
function consider(id,depth,facing,open){
  if(facing<.2)return
  const cost=depth/facing+(open?0:3)
  if(cost<least){least=cost;choice=id;deep=depth}
}

function towerContact(s,a,b){
  const u=(spot[0]-b.x)/b.dx+b.nx*.5,v=(spot[2]-b.z)/b.dz+b.nz*.5,h=(spot[1]-b.base)/H
  const i=Math.floor(u),j=Math.floor(v),f=Math.floor(h)
  if(i<0||j<0||f<0||i>=b.nx||j>=b.nz)return
  const cell=b.crushing?.get(f*1024+i*b.nz+j)??null
  const row=b.rows[f],tile=cell?.tile??row?.tiles[i*b.nz+j]
  if(!cell&&!tile?.alive)return
  const nx=spot[3],ny=spot[4],nz=spot[5]
  choice=0
  least=Infinity
  consider(1,(f+1-h)*H,-ny,!solid(b,f+1,i,j))
  consider(2,(i+1-u)*b.dx,-nx,!solid(b,f,i+1,j))
  consider(3,(u-i)*b.dx,nx,!solid(b,f,i-1,j))
  consider(4,(j+1-v)*b.dz,-nz,!solid(b,f,i,j+1))
  consider(5,(v-j)*b.dz,nz,!solid(b,f,i,j-1))
  if(!choice)return
  const c=newContact(s,a)
  if(choice>1)c.normal.set(choice===2?1:choice===3?-1:0,0,choice===4?1:choice===5?-1:0)
  c.kind=choice===1?'storey':'wall'
  c.b=b
  c.row=cell?.row??row
  c.tile=tile
  c.cell=cell
  c.f=f
  c.i=i
  c.j=j
  c.depth=deep
}

// The same test inside another moving block, in the frame of its own bays.
const at=vec(),out=vec(),turn=vec()
const isLive=(o,b,k,i,j)=>i>=0&&j>=0&&k>=0&&i<b.nx&&j<b.nz&&k<o.layers.length&&o.layers[k].tiles[i*b.nz+j].alive
function blockContact(s,a,o){
  const R=o.motion.R,b=o.tower
  at.set(spot[0]-o.p.x,spot[1]-o.p.y,spot[2]-o.p.z)
  const px=R[0]*at.x+R[3]*at.y+R[6]*at.z+o.center.x
  const py=R[1]*at.x+R[4]*at.y+R[7]*at.z+o.center.y
  const pz=R[2]*at.x+R[5]*at.y+R[8]*at.z+o.center.z
  const u=(px-b.x)/b.dx+b.nx*.5,v=(pz-b.z)/b.dz+b.nz*.5,h=(py-o.base)/H
  const i=Math.floor(u),j=Math.floor(v),k=Math.floor(h)
  if(!isLive(o,b,k,i,j))return
  const nx=spot[3],ny=spot[4],nz=spot[5]
  out.set(R[0]*nx+R[3]*ny+R[6]*nz,R[1]*nx+R[4]*ny+R[7]*nz,R[2]*nx+R[5]*ny+R[8]*nz)
  choice=0
  least=Infinity
  consider(1,(k+1-h)*H,-out.y,!isLive(o,b,k+1,i,j))
  consider(6,(h-k)*H,out.y,!isLive(o,b,k-1,i,j))
  consider(2,(i+1-u)*b.dx,-out.x,!isLive(o,b,k,i+1,j))
  consider(3,(u-i)*b.dx,out.x,!isLive(o,b,k,i-1,j))
  consider(4,(j+1-v)*b.dz,-out.z,!isLive(o,b,k,i,j+1))
  consider(5,(v-j)*b.dz,out.z,!isLive(o,b,k,i,j-1))
  if(!choice)return
  const e=choice===1||choice===6?1:choice<4?0:2,g=choice===1||choice===2||choice===4?1:-1
  const c=newContact(s,a)
  c.normal.set(g*R[e],g*R[3+e],g*R[6+e])
  c.kind='block'
  c.other=o
  c.b=b
  c.row=o.layers[k]
  c.tile=o.layers[k].tiles[i*b.nz+j]
  c.f=c.row.f
  c.i=i
  c.j=j
  c.upright=e===1
  c.depth=deep
}

const apart=(s,o,k,margin)=>{
  const d=s.p[k]-o.p[k]
  return d+s.frame.low[k]>o.frame.high[k]+margin||d+s.frame.high[k]<o.frame.low[k]-margin
}
const boundsMeet=(s,o,margin)=>!apart(s,o,'x',margin)&&!apart(s,o,'y',margin)&&!apart(s,o,'z',margin)

const holds=({p,frame:{low,high}})=>spot[0]>p.x+low.x&&spot[0]<p.x+high.x&&spot[1]>p.y+low.y&&spot[1]<p.y+high.y&&
  spot[2]>p.z+low.z&&spot[2]<p.z+high.z

const contacts=[]
function gather(s,world,blocks){
  const {p,frame}=s,{R}=s.motion
  const reach=(b,k,half)=>p[k]+frame.high[k]>b[k]-half&&p[k]+frame.low[k]<b[k]+half
  const towers=world.towers.filter(b=>(b.rows.length||b.crushing?.size)&&reach(b,'x',b.w*.5)&&reach(b,'z',b.d*.5)&&
    p.y+frame.low.y<b.base+H*(b.rows.length+1)+1)
  const others=blocks.filter(o=>o!==s&&o.probes.length&&boundsMeet(s,o,.4))
  const low=p.y+frame.low.y<world.crest+1
  if(!towers.length&&!others.length&&!low)return
  for(const a of s.probes){
    if(!a.tile.alive)continue
    const e=a.face>>1,g=a.face&1?-1:1,y=p.y+R[3]*a.x+R[4]*a.y+R[5]*a.z
    spot[0]=p.x+R[0]*a.x+R[1]*a.y+R[2]*a.z
    spot[1]=y
    spot[2]=p.z+R[6]*a.x+R[7]*a.y+R[8]*a.z
    spot[3]=g*R[e]
    spot[4]=g*R[3+e]
    spot[5]=g*R[6+e]
    for(let n=0;n<towers.length;n++)towerContact(s,a,towers[n])
    for(let n=0;n<others.length;n++)if(holds(others[n]))blockContact(s,a,others[n])
    if(!low||y>world.crest||spot[4]>-.25)continue
    const level=world.level(spot[0],spot[2])
    if(level===null||y>=level)continue
    newContact(s,a).depth=level-y
  }
}

// The lesser of the two members sets the ceiling. A column that no longer
// stands on another one punches through the floor between them.
function strength(c){
  const {s,probe,tile,b,f,cell}=c
  const own=columnStrength(s.tower,probe.row.f,probe.tile)
  const u=c.depth/H
  if(c.kind==='ground')return own*resistance(u)
  if(c.kind==='storey'){
    const dx=Math.abs((c.at.x-b.x)/b.dx+b.nx*.5-c.i-.5),dz=Math.abs((c.at.z-b.z)/b.dz+b.nz*.5-c.j-.5)
    const aligned=1-.55*clamp(Math.max(dx,dz)*2.6-.3,0,1)
    if(cell?.seam)return cell.seam*seamResistance(u)*aligned
    return (probe.tile.folding?own:cell?.yields??columnStrength(b,f,tile))*resistance(u)*aligned
  }
  const wall=Math.min(wallStrength(b,f,tile),wallStrength(s.tower,probe.row.f,probe.tile))
  if(c.kind==='block'&&c.upright)return Math.min(own,columnStrength(b,f,tile))*resistance(u)*.7
  return wall*(1-.45*clamp(c.depth/3,0,1))
}

const cross=vec()
// Movement produced along `n` by a unit impulse at `r`.
function yieldTo(m,r,n){
  if(!m.inv)return 0
  const {I}=m
  cross.crossVectors(r,n)
  const x=I[0]*cross.x+I[1]*cross.y+I[2]*cross.z
  const y=I[1]*cross.x+I[3]*cross.y+I[4]*cross.z
  const z=I[2]*cross.x+I[4]*cross.y+I[5]*cross.z
  return m.inv+x*cross.x+y*cross.y+z*cross.z
}
function strike(m,r,n,amount){
  if(!m.inv)return
  const {I}=m
  m.v.addScaledVector(n,amount*m.inv)
  cross.crossVectors(r,n).multiplyScalar(amount)
  m.w.x+=I[0]*cross.x+I[1]*cross.y+I[2]*cross.z
  m.w.y+=I[1]*cross.x+I[3]*cross.y+I[4]*cross.z
  m.w.z+=I[2]*cross.x+I[4]*cross.y+I[5]*cross.z
}
const speed=(m,r,to)=>to.crossVectors(m.w,r).add(m.v)
const relative=vec(),theirs=vec()
function slip(c){
  speed(c.s.motion,c.arm,relative)
  if(c.other)relative.sub(speed(c.other.motion,c.far,theirs))
  return relative
}

function relax(c,dt){
  const {normal,other}=c,m=c.s.motion
  const v=slip(c)
  const closing=v.dot(normal)
  const next=clamp(c.push-closing*c.stiff,0,c.limit)
  const j=next-c.push
  c.push=next
  if(j){
    strike(m,c.arm,normal,j)
    if(other)strike(other.motion,c.far,normal,-j)
  }
  // Rubble grinds between the faces. It can stop a slide, never drive one.
  const w=slip(c)
  turn.copy(w).addScaledVector(normal,-w.dot(normal))
  const rate=turn.length()
  if(rate<1e-4)return
  const grip=Math.min(rate*c.stiff*.7,Math.max(0,roughness*c.push-c.drag))
  if(grip<=0)return
  c.drag+=grip
  turn.divideScalar(rate)
  strike(m,c.arm,turn,-grip)
  if(other)strike(other.motion,c.far,turn,grip)
}

const step=vec(),turnBy=quat()
function finish(s,dt){
  const m=s.motion
  if(s.hanging)return
  // Grinding floors soak up spin that the few probes of a small piece miss.
  const spin=Math.min(topple(s),m.w.length())
  if(spin>1e-6)s.axis.copy(m.w).normalize()
  s.spin=spin
  m.w.copy(s.axis).multiplyScalar(spin)
  if(spin>1e-6){
    const half=spin*dt*.5,k=Math.sin(half)
    turnBy.set(s.axis.x*k,s.axis.y*k,s.axis.z*k,Math.cos(half))
    s.q.premultiply(turnBy).normalize()
  }
  m.com.addScaledVector(m.v,dt)
  matrix(m.R,s.q)
  const {R}=m,{x,y,z}=s.com
  m.arm.set(R[0]*x+R[1]*y+R[2]*z,R[3]*x+R[4]*y+R[5]*z,R[6]*x+R[7]*y+R[8]*z)
  s.p.subVectors(m.com,m.arm)
  s.velocity.copy(m.v).sub(step.crossVectors(m.w,m.arm))
  s.angle=Math.acos(clamp(R[4],-1,1))
  const lean=Math.hypot(R[1],R[7])
  if(lean>.02)s.dir.set(R[1]/lean,0,R[7]/lean)
}

// Advance every block by one step. Contacts are only valid until the next call.
export function advanceBlocks(blocks,world,dt){
  used=0
  for(const s of blocks)begin(s,dt)
  for(const s of blocks)if(!s.hanging)gather(s,world,blocks)
  contacts.length=0
  for(let n=0;n<used;n++)contacts.push(pool[n])
  for(const c of contacts){
    const m=c.s.motion
    c.arm.subVectors(c.at,m.com)
    let give=yieldTo(m,c.arm,c.normal)
    if(c.other){
      c.far.subVectors(c.at,c.other.motion.com)
      give+=yieldTo(c.other.motion,c.far,c.normal)
    }
    c.stiff=1/Math.max(1e-9,give)
    c.limit=strength(c)*dt
    c.closing=Math.max(0,-slip(c).dot(c.normal))
  }
  for(let n=0;n<passes;n++)for(const c of contacts)relax(c,dt)
  for(const c of contacts)c.sink=-slip(c).dot(c.normal)
  for(const s of blocks)finish(s,dt)
  return contacts
}

// True when the member under this contact is being crushed, not just loaded.
// A column at its limit still stands as long as its neighbours take the rest.
const giving=.04
export const isYielding=c=>c.push>=c.limit*.96&&c.sink>giving
