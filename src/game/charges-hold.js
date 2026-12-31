import {UP,quat,vec} from './common.js'

// Where a charge sits, and where that thing takes it. A house that stands never
// moves, so its charges cost one comparison a step. What shears off keeps its
// storeys and bays, see structure.js: the charge looks for the block they went
// into. Everything else has a pose, or lies still like the ground and a pile.
const zAxis=vec(0,0,1),yAxis=vec(0,1)
const turn=quat(),up=vec(),top=vec(),side=vec(),out=vec()
// Something still has to be there from OUT in front of the surface to DEEP
// behind it, in metres.
const OUT=.22,DEEP=.3
// The finish of a room lies this far in front of a bare column, see `columns` in
// furniture-walls.js. Rays only know the column.
const LINING=.016

export const normalOf=(c,to)=>to.copy(zAxis).applyQuaternion(c.q)

// The flat side lies on the surface. On a wall the charge stands upright, on a
// floor its upper edge points away from whoever laid it.
export function lay(q,normal,way){
  q.setFromUnitVectors(zAxis,normal)
  up.copy(Math.abs(normal.y)>.8?way:UP)
  up.addScaledVector(normal,-up.dot(normal))
  if(up.lengthSq()<1e-4)return q
  up.normalize()
  top.copy(yAxis).applyQuaternion(q)
  turn.setFromAxisAngle(normal,Math.atan2(side.crossVectors(top,up).dot(normal),top.dot(up)))
  return q.premultiply(turn)
}

// What a ray has met becomes the place of the charge `c`.
export function stick(c,hit,way){
  const {obj,tile=null}=hit,normal=hit.normal.lengthSq()>.1?hit.normal:way.clone().negate()
  const block=obj.kind==='falling'&&hit.row?obj:null,house=block?block.tower:obj.kind==='tower'?obj:null
  c.p.copy(hit.p)
  if(house&&hit.part?.pillar&&!tile.wall)c.p.addScaledVector(normal,LINING)
  lay(c.q,normal,way)
  const h=c.hold={obj,tile,row:house?hit.row:null,house,block,part:hit.part??null,p:c.p.clone(),q:c.q.clone()}
  const carrier=carrierOf(h)
  if(!carrier)return h
  turn.copy(carrier.q).invert()
  h.p.sub(carrier.p).applyQuaternion(turn)
  h.q.premultiply(turn)
  // Bays keep the coordinates of the house they were built in.
  if(block)h.p.add(block.center)
  return h
}
// What carries the charge along, or null for whatever stands still. A part of a
// crane or a tank goes down with the piece that broke off, see steelwork-fall.js.
export function carrierOf({obj,block,house}){
  if(block||house)return block
  if(obj.kind==='ground'||obj.kind==='ruin'||!obj.q)return null
  return pieceOf(obj)??obj
}
export const pieceOf=obj=>obj.kind==='structure'&&obj.wreck||null
// The place on a carrier, which may be one that is only shown, see motion.js.
export function poseOn(h,carrier,p,q){
  const piece=pieceOf(h.obj)
  p.copy(h.p)
  if(h.block)p.sub(h.block.center)
  else if(piece)p.add(h.obj.c).sub(piece.com)
  p.applyQuaternion(carrier.q).add(carrier.p)
  q.multiplyQuaternions(carrier.q,h.q)
}

function holds(s,tile){
  for(const layer of s.layers)if(layer.tiles.includes(tile))return true
  return false
}
function blockOf(arena,tile){
  for(const s of arena.falling)if(s.layers&&holds(s,tile))return s
  return null
}
// Moves the charge along. False once there is nothing left to stick to.
export function follow(arena,c,check){
  const h=c.hold,{obj,tile,row,house}=h
  if(tile&&!tile.alive)return false
  if(house){
    if(!h.block&&house.rows[row.f]===row)return true
    if(!h.block||!h.block.collider||!holds(h.block,tile))h.block=blockOf(arena,tile)
    if(!h.block)return false
  }else if(obj.kind!=='ground'&&!obj.collider&&!obj.body&&!pieceOf(obj)?.body&&!inherit(h))return false
  const carrier=carrierOf(h)
  if(carrier)poseOn(h,carrier,c.p,c.q)
  return !check||!crumbles.has(obj.kind)||touches(arena,c)
}
// A part that is cut in two goes on as a stump and a top, see `cutUp` in
// steelwork-fall.js. The charge stays on the one that it sits on.
function inherit(h){
  const {obj}=h
  if(obj.kind!=='structure'||!obj.structure)return false
  for(const next of [obj.stump,obj.structure.ids?.get(obj.id)]){
    if(!next||next===obj||!next.collider&&!next.wreck?.body)continue
    side.copy(h.p).add(obj.c).sub(next.c)
    if(Math.abs(side.dot(next.axis))>next.long*.5+.1)continue
    h.p.copy(side)
    h.obj=next
    return true
  }
  return false
}
// Its shape can change under the charge: a crater opens, a pile settles, a pier
// loses that part. Cars and ships only move, and faster than a ray can tell.
const crumbles=new Set(['ground','ruin','bridge'])
function touches(arena,c){
  normalOf(c,out)
  side.copy(c.p).addScaledVector(out,OUT)
  return !!arena.physics.ray(side,out.negate(),OUT+DEEP,null,true)
}
