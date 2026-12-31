import {vec,clamp,MAT as M} from './common.js'
import {ROOM,dead} from './room-kinds.js'

// An open storey is kept as two lists, see indoors.js: `shell` for partitions
// and stairs, `goods` for all that the furnishing has put there. A piece in them
// is {bay,drawn,solid,wall,goods,thing,lamp}: a part to draw or a box to bump
// into, the bay of the tower that carries it, and what it belongs to. `wall`
// marks a partition, `goods` furniture, `thing` something loose, `lamp` a
// fitting. Blows from weapons get to know the piece they meet.
export const WALLS=1, GOODS=2, LOOSE=4, ALL=7   // collision meshes of a storey
const LIGHT=.06                 // tonnes a cubic metre, for furniture as a whole

export const bayAt=(b,p)=>clamp(Math.floor((p.x-b.x+b.w/2)/b.dx),0,b.nx-1)*b.nz+clamp(Math.floor((p.z-b.z+b.d/2)/b.dz),0,b.nz-1)
// Stairs and floors go with their bay, everything else breaks on its own.
export const breaks=piece=>!!piece&&!!(piece.wall||piece.goods||piece.lamp)
export const intact=(s,piece)=>!piece.gone&&!(piece.thing&&s.gone?.has(piece.thing))
// It has been furnished, and its tower still has it.
export const ready=s=>!!s?.goods&&s.b.rows[s.f]===s.row

// A body made of some of the parts that are drawn for a storey. Whatever flies
// has lost its plug.
export function bodyOf({p,s,q},parts){
  const back=q.clone().invert()
  return {kind:'rubble',p:p.clone(),s:s.clone(),q:q.clone(),rubble:true,active:true,mass:clamp(LIGHT*s.x*s.y*s.z,.008,.4),
    parts:parts.map(a=>({...a,param:dead(a),p:a.p.clone().sub(p).applyQuaternion(back),q:back.clone().multiply(a.q)}))}
}
export const runOf=({first,count},parts)=>parts.slice(first,first+count)

const shines=a=>a.mat===M.ROOM&&dead(a)!==a.param&&a.param%64!==ROOM.SCREEN
// Which pieces belong to something that can be thrown about, or hang from the
// ceiling. Nobody trips over a chair, but shots and the grab meet it, so each
// of them gets a box for that.
export function mark(goods,made,bayOf){
  for(const thing of made.loose){
    for(let i=thing.first;i<thing.first+thing.count;i++)goods[i].thing=thing
    goods.push({bay:bayOf(thing.p),drawn:null,solid:thing,thing,goods:true})
  }
  for(const lamp of made.lamps)if(!lamp.piece){
    const a=lamp.fitting
    if(!a||!shines(a))continue
    const box={p:a.p,s:vec(Math.max(.1,a.s.x),Math.max(.06,a.s.y),Math.max(.1,a.s.z)),q:a.q,color:a.color,mat:M.GLOW}
    goods.push({bay:bayOf(a.p),drawn:null,solid:box,lamp})
  }
  return goods
}
