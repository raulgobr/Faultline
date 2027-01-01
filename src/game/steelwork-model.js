import {ID,MAT,TAU,clamp,part,quat,rot,vec} from './common.js'

// A structure as the game knows it: the definition of its builder, turned into
// members with a place in the world, a weight, and links to what carries them.
// Everything about a member stays in the frame of its structure, also when it has
// come loose. A piece that falls is a list of members with one pose of its own.

const NAMES=['x','y','z']
export const AXES=[vec(1),vec(0,1),vec(0,0,1)]
const turn=quat(),arm=vec(),low=vec(),high=vec()

// Tonnes per cubic metre of a part as it is drawn. Beams, tubes and machine
// houses are hollow, so they weigh far less than their box.
const DENSITY={[MAT.METAL]:.62,[MAT.CONCRETE]:2.3,[MAT.WALL]:1.8,[MAT.BRICK]:1.8,[MAT.WOOD]:.6}
const LIGHTEST=.05
// What a member takes. An explosive bolt does 100 to what it hits.
const strengthOf=mass=>40+20*Math.sqrt(mass)
// What holds fuel is a shell, and one looks into it where it was torn.
const PLATE=.12,shell=a=>a.shape==='barrel'&&!a.cosmetic
const masonry=a=>a.mat===MAT.CONCRETE||a.mat===MAT.WALL||a.mat===MAT.BRICK

export const flat=a=>a.fine||a.cosmetic||a.detail
const volume=s=>s.x*s.y*s.z

// Half of the size of a box along a direction.
export function reachOf({s,q},n){
  let sum=0
  for(let i=0;i<3;i++)sum+=Math.abs(arm.copy(AXES[i]).applyQuaternion(q).dot(n))*s[NAMES[i]]
  return sum*.5
}

// One box around some boxes, in a frame turned by `q`.
export function boxAround(boxes,q=ID){
  low.set(Infinity,Infinity,Infinity)
  high.set(-Infinity,-Infinity,-Infinity)
  const inverse=q.clone().invert(),local={s:null,q:turn}
  for(const a of boxes){
    const p=a.p.clone().applyQuaternion(inverse)
    turn.multiplyQuaternions(inverse,a.q??ID)
    local.s=a.s
    for(let i=0;i<3;i++){
      const k=NAMES[i],r=reachOf(local,AXES[i])
      low[k]=Math.min(low[k],p[k]-r)
      high[k]=Math.max(high[k],p[k]+r)
    }
  }
  return {p:low.clone().lerp(high,.5).applyQuaternion(q),s:high.clone().sub(low),q:q.clone()}
}

// Without hulls of its own a member is one box around its parts. A slanting beam
// has the axes of its longest part, or the box would be half of the structure.
function hullsOf(def){
  if(def.hulls)return def.hulls.map(h=>({p:h.p,s:h.s,q:h.q??ID,round:!!h.round}))
  const solid=def.parts.filter(a=>!flat(a)),parts=solid.length?solid:def.parts
  if(!parts.length)return []
  const main=parts.reduce((a,b)=>Math.max(b.s.x,b.s.y,b.s.z)>Math.max(a.s.x,a.s.y,a.s.z)?b:a)
  return [boxAround(parts,main.q)]
}
const weigh=parts=>parts.reduce((sum,a)=>sum+(flat(a)?0:volume(a.s)*(DENSITY[a.mat]??.4)),0)

// The way from the end that is held to the free end, for the place of a cut.
function lengthOf(m,feet){
  const {s,q}=m.box,k=m.hulls.some(h=>h.round)?1:s.x>s.y?(s.x>s.z?0:2):s.y>s.z?1:2
  const axis=AXES[k].clone().applyQuaternion(q)
  if(axis.dot(arm.subVectors(m.c,feet))<0)axis.negate()
  m.axis=axis
  m.long=s[NAMES[k]]
}

export function makeMember(structure,def){
  const hulls=hullsOf(def),box=boxAround(hulls.length?hulls:def.parts.length?def.parts:[{p:vec(),s:vec(.1,.1,.1)}],hulls.length===1?hulls[0].q:ID)
  const drawn=weigh(def.parts),mass=def.mass??Math.max(LIGHTEST,drawn),hp=def.hp??strengthOf(mass)
  // `rooms` are parts that are drawn only while somebody can look in (`open`), `solids`
  // the boxes of them for whoever is in there.
  // `lumps` are fewer and coarser boxes for the piece that it falls in with others.
  const m={kind:'structure',structure,id:def.id,parts:def.parts,shapes:hulls,lumps:def.lumps??null,rooms:def.rooms??null,solids:def.solids??null,open:false,box,c:box.p,s:box.s,mass,hp,maxHp:hp,
    names:def.on??[],on:[],holds:[],needs:def.needs??1,fuel:def.fuel??0,burst:def.burst??null,joint:def.joint==='weld'?2:def.joint??1,spin:def.spin??null,
    // Concrete and brick break in pieces, steel stays in one.
    brittle:def.brittle??weigh(def.parts.filter(masonry))>drawn*.5,hollow:def.hollow??(def.fuel&&def.parts.some(shell)?PLATE:0),whole:!!def.whole,crumbles:def.crumbles??false,inside:def.inside??null,standing:true,footed:true,cuts:0,wreck:null,marks:null,
    p:vec(),q:quat(),collider:null,colliders:null,body:null}
  m.hulls=hulls
  place(structure,m)
  return m
}
// Hulls of a member that stands are relative to the member, for the solver.
function place(structure,m){
  m.p.copy(m.c).applyQuaternion(structure.q).add(structure.p)
  m.q.copy(structure.q)
  m.hulls=m.shapes.map(h=>({p:h.p.clone().sub(m.c),s:h.s,q:h.q,round:h.round}))
}

// The row of the statistics that a category counts in.
const ROWS=new Map([['tank','tankfarm'],...['crane','tankfarm','train','aircraft','boss'].map(a=>[a,a])])
export const rowOf=category=>ROWS.get(category)??'structure'

export function buildStructure(def){
  const category=def.category??'structure'
  const s={kind:rowOf(category),category,name:def.name??'',area:def.area,def,p:vec(def.x??0,def.y??0,def.z??0),q:rot(0,def.yaw??0),
    members:[],ids:new Map(),down:false,mass:0,share:1,radius:0,height:0,revision:0,spins:false}
  for(const a of def.members){
    const m=makeMember(s,a)
    if(s.ids.has(m.id))throw Error(`${s.name}: two members are called ${m.id}`)
    s.ids.set(m.id,m)
    s.members.push(m)
    s.mass+=m.mass
    s.spins||=!!m.spin
  }
  for(const m of s.members){
    for(const id of m.names){
      const other=s.ids.get(id)
      if(!other)throw Error(`${s.name}: ${m.id} rests on ${id}, which does not exist`)
      m.on.push(other)
      other.holds.push(m)
    }
    m.needs=Math.min(m.needs,m.on.length)
    lengthOf(m,feetOf(m))
  }
  measure(s)
  return s
}
const feet=vec()
export function feetOf(m){
  if(!m.on.length)return feet.set(m.c.x,m.c.y-1e3,m.c.z)
  feet.set(0,0,0)
  for(const o of m.on)feet.add(o.c)
  return feet.divideScalar(m.on.length)
}
export function measure(s){
  s.radius=s.height=0
  for(const m of s.members){
    const half=m.s.length()*.5
    s.radius=Math.max(s.radius,Math.hypot(m.c.x,m.c.z)+half)
    s.height=Math.max(s.height,m.c.y+half)
  }
}

// The slice of a box between two planes across `n`, or null. Boxes that lie along
// `n` are cut to length, others go to the side where their middle is.
function clip(a,n,from,to){
  const middle=a.p.dot(n),reach=reachOf(a,n)
  if(middle-reach>=from&&middle+reach<=to)return a
  if(middle+reach<=from||middle-reach>=to)return null
  let along=0,best=0
  for(let i=0;i<3;i++){
    const c=Math.abs(arm.copy(AXES[i]).applyQuaternion(a.q).dot(n))
    if(c>best){best=c;along=i}
  }
  const lo=Math.max(from,middle-reach),hi=Math.min(to,middle+reach)
  if(best<.93)return middle>from&&middle<to?a:null
  if(hi-lo<.06)return null
  const s=a.s.clone(),k=NAMES[along]
  s[k]*=(hi-lo)/(2*reach)
  return {...a,...a.raw&&{shape:a.raw},s,p:a.p.clone().addScaledVector(n,(lo+hi)*.5-middle)}
}
const between=(list,n,from,to)=>list.map(a=>clip(a,n,from,to)).filter(Boolean)
// A close-up model shows a member in one piece. What is left of a broken one is drawn
// from its plain parts again, see areas/airport-rich.js.
const plain=parts=>parts.some(a=>a.whole)?parts.filter(a=>!a.whole).map(a=>a.far?{...a,shape:a.far}:a):parts
// A piece of a member as a definition of its own, measured from its held end.
export function sliceOf(member,from,to){
  const m={...member,parts:plain(member.parts)},start=m.c.dot(m.axis)-m.long*.5
  const hulls=between(m.shapes,m.axis,start+from,start+to)
  if(!hulls.length)return null
  const parts=between(m.parts.concat(m.marks??[]),m.axis,start+from,start+to),share=clamp((to-from)/m.long,.05,1)
  if(from>.01)parts.push(...tornEnd(m,start+from,-1))
  if(to<m.long-.01)parts.push(...tornEnd(m,start+to,1))
  return {id:m.id+'~',parts,hulls,mass:m.mass*share,hp:m.maxHp*.7,brittle:m.brittle,joint:m.joint,hollow:m.hollow}
}
// Where a shell was cut one looks into it, and concrete leaves a jagged edge with the
// ends of its bars.
function tornEnd(m,at,side){
  const shell=m.hollow&&m.parts.find(a=>a.shape==='barrel'&&!a.cosmetic)
  if(!shell)return []
  const {axis}=m,r=shell.s.x*.5,q=shell.q,mid=shell.p.clone().addScaledVector(axis,at-shell.p.dot(axis)),list=[]
  const trim=a=>list.push(Object.assign(a,{cosmetic:true}))
  const inner=(r-m.hollow)*2,hole=mid.clone().addScaledVector(axis,side*.004)
  trim(part(hole.x,hole.y,hole.z,inner,.05,inner,0x191614,MAT.WALL,q,'barrel'))
  const n=clamp(Math.round(r*5),7,22)
  for(let i=0;i<n;i++){
    // Uneven, but the same for the same place.
    const a=i/n*TAU,k=Math.abs(Math.sin(i*12.9+at*7.3)),h=m.brittle?.25+k*r*.42:.12+k*.4
    const p=vec(Math.cos(a)*(r-m.hollow*.5),0,Math.sin(a)*(r-m.hollow*.5)).applyQuaternion(q).add(mid).addScaledVector(axis,side*h*.45)
    const roll=q.clone().multiply(rot((k-.5)*.3,-a,(k-.5)*.4))
    trim(part(p.x,p.y,p.z,m.hollow,h,TAU*r/n*(.7+.5*k),shell.color,shell.mat,roll,m.brittle?i%2?'slabA':'slabB':'box'))
    if(m.brittle&&i%2)trim(part(p.x+axis.x*h*.5*side,p.y+axis.y*h*.5*side,p.z+axis.z*h*.5*side,.05,h*.9+.35,.05,0x4a3a30,MAT.METAL,roll,'rod'))
  }
  return list
}
