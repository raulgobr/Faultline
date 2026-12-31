import {H,MAT as M,vec,clamp,part} from './common.js'
import {CLEAR,WALL} from './floor-plan.js'
import {carveBox} from './stairs.js'

// What a blow does inside an open storey before a whole bay gives way. A
// partition gets a hole that one can climb through, furniture that stands free
// is knocked over, and heavy pieces come off after a few rounds. Floors,
// stairs and the front break bay by bay as everywhere, see structure.js.
//
// A piece of a storey is {bay,drawn,solid,wall,thing,gone,wear}. The rounds of
// the 50 mm gun are the measure for `amount`.
const HOLE=.56, SCRATCH=.2      // half a hole for one round, and what leaves none
const TOUGH=2                   // rounds that a counter or a cupboard takes
const THROWN=9, BROKEN=6        // things and walls that one explosion moves
const BITS=3
const LIGHT=.06                 // tonnes a cubic metre, for furniture as a whole
const gap=vec(), way=vec(), spot=vec()

export const intact=(s,piece)=>!piece.gone&&!(piece.thing&&s.gone?.has(piece.thing))
const flat=a=>a.s.y<.03&&a.s.x*a.s.z>1   // floor coverings and ceilings

// Is p inside a box, grown by `m` metres?
function inBox({p:c,s,q},p,m=0,above=m){
  gap.subVectors(p,c)
  if(q)gap.applyQuaternion(q.clone().invert())
  return Math.abs(gap.x)<s.x/2+m&&Math.abs(gap.z)<s.z/2+m&&gap.y>-s.y/2-m&&gap.y<s.y/2+above
}

// A body made of some of the parts that are drawn for a storey.
export function bodyOf({p,s,q},parts){
  const back=q.clone().invert()
  return {kind:'rubble',p:p.clone(),s:s.clone(),q:q.clone(),rubble:true,active:true,mass:clamp(LIGHT*s.x*s.y*s.z,.008,.4),
    parts:parts.map(a=>({...a,p:a.p.clone().sub(p).applyQuaternion(back),q:back.clone().multiply(a.q)}))}
}
const runOf=({first,count},parts)=>parts.slice(first,first+count)

// Which pieces belong to something that can be thrown about. Nobody trips over
// a chair, but shots and the grab meet it, so each thing gets a box for them.
export function mark(goods,made,bayOf){
  for(const thing of made.loose){
    for(let i=thing.first;i<thing.first+thing.count;i++)goods[i].thing=thing
    goods.push({bay:bayOf(thing.p),drawn:null,solid:thing,thing,goods:true})
  }
  return goods
}

// Makes a body of a chair, or of a whole counter with what is on it. Null when
// it has already gone.
export function loosen(arena,s,piece,velocity=vec(),spin=true){
  const {thing,solid}=piece
  if(!intact(s,piece))return null
  s.stale=true
  if(thing){
    ;(s.gone??=new Set()).add(thing)
    const obj=bodyOf(thing,runOf(thing,s.made.parts))
    arena.addRubble(obj,velocity,spin)
    return obj
  }
  if(!solid)return null
  const mine=s.goods.filter(a=>a.drawn&&!a.wall&&!a.thing&&!a.gone&&!flat(a.drawn)&&inBox(solid,a.drawn.p,.07,.5))
  // What stands on it falls down on its own.
  for(const a of s.goods)if(a.solid&&a.thing&&intact(s,a)&&inBox(solid,a.solid.p,.05,.9))loosen(arena,s,a,vec(),false)
  piece.gone=true
  for(const a of mine)a.gone=true
  if(!mine.length)return null
  const obj=bodyOf({p:solid.p,s:solid.s,q:solid.q},mine.map(a=>a.drawn))
  arena.addRubble(obj,velocity,spin)
  return obj
}

// A ragged hole: three boxes that overlap, down to the floor when little would
// be left below them.
function holes(arena,s,p,wall,size){
  const along=wall.s.x>wall.s.z?'x':'z',across=along==='x'?'z':'x',floor=s.b.base+s.f*H,list=[]
  for(const share of [1,.72,.8]){
    const half=size*share*arena.range(.85,1.1),high=size*arena.range(1,1.35)/share
    const at=p[along]+(1-share)*size*arena.range(-2,2),y=p.y+(1-share)*size*arena.range(-1,1)
    const hole={y0:y-high<floor+.7?floor-.1:y-high,y1:y+high>floor+CLEAR-.4?floor+H:y+high}
    hole[along+0]=at-half
    hole[along+1]=at+half
    hole[across+0]=wall.p[across]-WALL
    hole[across+1]=wall.p[across]+WALL
    list.push(hole)
  }
  return {list,along,across}
}
const cut=(pieces,key,list,fits)=>pieces.flatMap(piece=>{
  if(piece.gone||!piece.wall||!piece[key]||!fits(piece[key]))return [piece]
  let left=[piece[key]],changed=false
  for(const hole of list)left=left.flatMap(a=>{
    const rest=carveBox(a,hole)
    changed||=!!rest
    return rest??[a]
  })
  if(!changed)return [piece]
  return left.filter(a=>a.s.y>.12&&Math.max(a.s.x,a.s.z)>.1).map(a=>({...piece,wear:0,[key]:a}))
})
// Cuts a hole into a partition around p, in what is drawn and what is solid.
export function breach(arena,s,p,wall,size,dir=null){
  if(!s.goods)return
  const {list,along,across}=holes(arena,s,p,wall,size)
  const fits=a=>a.s[along]>=a.s[across]-.01&&Math.abs(a.p[across]-wall.p[across])<.06
  s.shell=cut(s.shell,'solid',list,fits)
  s.goods=cut(s.goods,'drawn',list,fits)
  // Pictures and switches go with the plaster they hung on.
  for(const a of s.goods)if(a.drawn&&!a.wall&&!a.gone&&!flat(a.drawn)&&Math.abs(a.drawn.p[across]-wall.p[across])<.13&&
    list.some(h=>a.drawn.p[along]>h[along+0]&&a.drawn.p[along]<h[along+1]&&a.drawn.p.y>h.y0&&a.drawn.p.y<h.y1))a.gone=true
  s.stale=true
  for(let i=arena.rubble.size>150?BITS-1:0;i<BITS;i++){
    const bit=part(p.x,p.y,p.z,WALL,size*arena.range(.5,.9),size*arena.range(.6,1),0xcfc9bd,M.WALL)
    if(along==='x')bit.s.set(bit.s.z,bit.s.y,bit.s.x)
    bit.p[along]+=size*arena.range(-.7,.7)
    bit.p.y+=size*arena.range(-.7,.7)
    way.copy(dir??spot.set(0,0,0)).multiplyScalar(arena.range(2,6)).add(arena.scatter(1.6))
    arena.piece(bit,way.clone(),true)
  }
  arena.emit('dust',p.clone(),.8+size,dir)
}

// A round, a beam or an axe that ends in a partition or a piece of furniture.
// Returns whether it is dealt with. Stairs and floors are left to the bay.
export function strikeInside(arena,hit,dir,amount){
  const {fitting:piece,storey:s,p}=hit
  if(!s?.goods||!piece.wall&&!piece.goods)return false
  if(!intact(s,piece))return true
  piece.wear=(piece.wear??0)+amount
  if(piece.wall){
    if(piece.wear>=SCRATCH){
      breach(arena,s,p,piece.solid,HOLE*Math.sqrt(Math.min(3,Math.max(piece.wear,amount))),dir)
      arena.award(p,20,'structure')
    }
  }else if(piece.thing||piece.wear>=TOUGH){
    const push=dir.clone().multiplyScalar(3+3*amount)
    push.y+=1.5
    const obj=loosen(arena,s,piece,push)
    if(obj)arena.award(p,10,'structure')
  }else arena.emit('shatter',p.clone(),.7,dir,{glazing:0,brick:false})
  return true
}

// What a grab pulls off: the thing itself, or a slab of the partition.
export function takeInside(arena,{fitting:piece,storey:s,p,normal},dir){
  if(!s?.goods||!piece.wall&&!piece.goods||!intact(s,piece))return null
  if(!piece.wall)return loosen(arena,s,piece,vec(),false)
  const {solid}=piece,thin=solid.s.x<solid.s.z
  breach(arena,s,p,solid,HOLE,null)
  const slab=part(p.x,p.y,p.z,thin?WALL:1,1.1,thin?1:WALL,0xcfc9bd,M.WALL)
  slab.p.addScaledVector(normal.lengthSq()>.1?normal:dir.clone().negate(),.8)
  return arena.piece(slab,vec(),true)
}

const reachOf=(a,p)=>Math.hypot(Math.max(0,Math.abs(p.x-a.p.x)-a.s.x/2),Math.max(0,Math.abs(p.y-a.p.y)-a.s.y/2),Math.max(0,Math.abs(p.z-a.p.z)-a.s.z/2))
const nearest=(list,most)=>list.sort((a,b)=>a.far-b.far).slice(0,most)
// An explosion in or at an open storey tears partitions open and throws the
// furniture away from it. A whole floor in between shields a storey.
export function blastInside(arena,s,p,reach,strength){
  const {b,f,row}=s,y=b.base+f*H
  if(!s.goods||Math.abs(p.x-b.x)>b.w/2+reach||Math.abs(p.z-b.z)>b.d/2+reach)return
  const bay=clamp(Math.floor((p.x-b.x+b.w/2)/b.dx),0,b.nx-1)*b.nz+clamp(Math.floor((p.z-b.z+b.d/2)/b.dz),0,b.nz-1)
  if(p.y>y+H&&(p.y>y+2*H||row.tiles[bay].alive)||p.y<y-.2&&(p.y<y-H||b.rows[f-1]?.tiles[bay].alive))return
  const near=(list,key)=>list.filter(a=>a[key]&&intact(s,a)).map(piece=>({piece,far:reachOf(piece[key],p)})).filter(a=>a.far<reach)
  const walls=nearest(near(s.shell.filter(a=>a.wall),'solid').filter(a=>a.far<reach*.6),BROKEN)
  for(const {piece:{solid},far} of walls){
    // The point of the wall that is closest to it.
    spot.copy(p)
    for(const k of ['x','y','z'])spot[k]=clamp(p[k],solid.p[k]-solid.s[k]/2,solid.p[k]+solid.s[k]/2)
    breach(arena,s,spot.clone(),solid,clamp((reach-far)*.3,.5,1.7),vec().subVectors(spot,p).normalize())
  }
  const moved=new Set()
  for(const {piece,far} of nearest(near(s.goods,'solid').filter(a=>a.piece.thing||a.far<reach*.45),THROWN*3)){
    if(moved.size>=THROWN)break
    if(moved.has(piece.thing??piece))continue
    moved.add(piece.thing??piece)
    way.subVectors(piece.solid.p,p).setY(0).normalize().multiplyScalar(strength*(1-far/reach))
    way.y=1+2*(1-far/reach)
    loosen(arena,s,piece,way.clone())
  }
}
