import {H,ID} from './common.js'
import {closeUps,triangles} from './close-ups.js'

// Which parts of an open storey are drawn as close-ups. A storey is packed
// once and stays on the card. So the choice is made for the place where the
// eye was, and made again when the eye has moved a step.
const REACH=[5,8,12]     // metres in the room where he is, at low, medium and high detail
const OTHER=5.5          // through doors he sees other rooms, through the stairwell other storeys
const STEP=1.5
// So many triangles a storey may have, all its parts together. The nearest
// things get their close-ups first. Between the full shelves of a shop the
// others have to wait until he comes closer. The plain parts alone take up to
// 275,000 on the ground floor of a large tower.
const LIMIT=[300000,350000,400000]

function distanceTo({b,f},eye){
  const dx=Math.max(0,Math.abs(eye.x-b.x)-b.w/2),dz=Math.max(0,Math.abs(eye.z-b.z)-b.d/2)
  const low=b.base+f*H,dy=Math.max(0,low-eye.y,eye.y-low-H)
  return Math.hypot(dx,dy,dz)
}
export class NearRooms{
  constructor(){this.packed=new WeakMap()}
  // Whether the storey has to be packed again for this eye.
  stale(storey,eye,detail){
    if(!closeUps.size)return false
    const old=this.packed.get(storey)
    if(!old||old.detail!==detail)return true
    if(old.eye.distanceToSquared(eye)<STEP*STEP)return false
    return old.near||distanceTo(storey,eye)<REACH[detail]
  }
  fill(batch,storey,eye,detail){
    const {parts}=storey,distance=closeUps.size?distanceTo(storey,eye):Infinity,near=distance<REACH[detail]
    this.packed.set(storey,{eye:eye.clone(),detail,near})
    sort(batch,parts,eye,near?REACH[detail]:0,distance?null:roomOf(storey,eye),LIMIT[detail])
    return batch
  }
}
const roomOf=({plan,f},eye)=>plan?.rooms(f).find(r=>eye.x>r.x0&&eye.x<r.x1&&eye.z>r.z0&&eye.z<r.z1)??null
// Its walls stand just outside a room.
const inside=({p},r)=>r&&p.x>r.x0-.2&&p.x<r.x1+.2&&p.z>r.z0-.2&&p.z<r.z1+.2
const gapTo=({p,s},eye)=>p.distanceTo(eye)-Math.max(s.x,s.z)/2
const within=(a,eye,reach)=>reach>0&&gapTo(a,eye)<reach
// Parts that belong to one big close-up, a flight of stairs, share the object
// `whole`: {count,part}. The close-up takes their place while all are there.
function wholes(parts,eye,reach){
  const seen=new Map(),taken=new Set()
  for(const {whole} of parts)if(whole)seen.set(whole,(seen.get(whole)??0)+1)
  for(const [whole,count] of seen)if(count===whole.count&&closeUps.has(whole.part.shape)&&within(whole.part,eye,reach))taken.add(whole)
  return taken
}
// What else a part can say about close views, names without the plus sign:
//   rich     a model that is drawn in its place, apart from the twin of its
//            shape: a case full of books for the box of a shelf
//   within   the model that contains it, which leaves it out
//   more     {at,parts,instead}: small things on it, a socket on a wall, or
//            with `instead` the lengths that a long duct consists of. Pieces
//            of a broken part are copies in other places, without its things
//   fine     too small to be seen from further away
const things=a=>a.more?.at===a.p?a.more:null
// The same choice as below in triangles: for a part from afar, and close by.
const plainCost=a=>a.fine?0:triangles.get(a.shape)??0
const closeCost=shape=>triangles.get(closeUps.get(shape)??shape)??0
function richCost(a){
  const more=things(a),model=closeUps.has(a.rich??a.within)
  const own=model?a.rich?closeCost(a.rich):0:more?.instead?0:closeCost(a.shape)
  return (more?.parts??[]).reduce((sum,part)=>sum+closeCost(part.shape),own)
}
// How far off each part is, or Infinity where it is too far for a close-up.
// The parts of one piece of furniture change together.
function gapsTo(parts,eye,reach,other,room){
  let piece=0,gap=Infinity
  return parts.map(a=>{
    if(a.piece&&a.piece===piece)return gap
    piece=a.piece
    return gap=within(a,eye,inside(a,room)?reach:other)?gapTo(a,eye):Infinity
  })
}
// The distance at which the storey has used up its triangles.
function spentAt(parts,gaps,taken,limit){
  const order=[],single=a=>!taken.has(a.whole)
  let left=limit
  for(const {part} of taken)left-=closeCost(part.shape)
  parts.forEach((a,k)=>{
    if(!single(a))return
    left-=plainCost(a)
    if(gaps[k]<Infinity)order.push(k)
  })
  order.sort((a,b)=>gaps[a]-gaps[b])
  for(const k of order)if((left-=richCost(parts[k])-plainCost(parts[k]))<0)return gaps[k]
  return Infinity
}
function sort(batch,parts,eye,reach,room,limit){
  const other=Math.min(OTHER,reach),taken=wholes(parts,eye,other),{close}=batch
  const gaps=gapsTo(parts,eye,reach,other,room),end=spentAt(parts,gaps,taken,limit)
  let list=null,from=0
  // Neighbours in the list mostly share their fate, so they go in runs.
  const flush=k=>{list?.parts(parts,null,ID,0,from,k);from=k}
  for(let k=0;k<parts.length;k++){
    const a=parts[k],near=gaps[k]<end
    const model=near&&closeUps.get(a.rich??a.within),more=near?things(a):null
    const into=model||more?.instead||!near&&a.fine||taken.has(a.whole)?null:near?close:batch
    if(into!==list){flush(k);list=into}
    if(model&&a.rich)batch.add(model,a.p,a.s,a.q,a.color,a.mat,a.param)
    if(more)close.parts(more.parts)
  }
  flush(parts.length)
  for(const {part} of taken)close.parts([part])
}
