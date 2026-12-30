import {H,ID,MAT,UP,clamp,vec} from './common.js'
import {onLand} from './world.js'
import {gravity,halfExtent} from './physics.js'
import {crushGroup} from './crush.js'
import {grain} from './crush-front.js'
import {deposit,heap} from './ruins.js'

// What a crushed bay turns into. A few recognisable pieces are thrown out
// through the facade. Everything else is spoil that ends up in the pile.
const perStep=5
const waiting=60
const isPane=a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF

// A standing tower seen as an assembly that has not moved.
export const standing=(b,chain)=>({tower:b,center:vec(),p:vec(),q:ID,chain,layers:b.rows,axis:UP,spin:0,velocity:vec()})

// Shattered floors are squeezed sideways out of the closing gap. The nearest
// facade is the way out.
function wayOut(b,tile,luck){
  const x=Math.sign(tile.p.x-b.x)*(tile.i===0||tile.i===b.nx-1)
  const z=Math.sign(tile.p.z-b.z)*(tile.j===0||tile.j===b.nz-1)
  if(!x&&!z)return null
  return x&&(!z||luck<.5)?vec(x):vec(0,0,z)
}

export function spill(arena,source,tile,shift,s,volume){
  const b=source.tower,f=Math.round((tile.p.y-b.base)/H-.5)
  const r=grain(b,f,tile.i,tile.j,57),out=wayOut(b,tile,grain(b,f,tile.i,tile.j,59))
  const queue=arena.debris??=[]
  if(out&&queue.length<waiting){
    const push=out.clone().applyQuaternion(source.q).setY(0).normalize()
    // Air and rubble are squeezed out faster the faster the floors close.
    // Most pieces drop beside the wall, a few cross the street.
    const luck=grain(b,f,tile.i,tile.j,58),toward=push.dot(s.dir)
    const speed=Math.min(24,(2.4+Math.abs(s.velocity.y)*.5)*(.45+1.7*luck*luck)*(1+.35*toward))
    if(r<.42||luck>.86){
      const piece={...tile,alive:true,p:tile.p.clone().add(shift),slab:{...tile.slab,p:tile.slab.p.clone().add(shift)}}
      const [obj]=crushGroup(source,{tiles:[piece],roof:[]},f+61)
      // It starts right outside the wall, clear of the storeys below.
      const wall=piece.p.clone().addScaledVector(out,b.dx*.5).sub(source.center).applyQuaternion(source.q).add(source.p)
      obj.p.addScaledVector(push,Math.max(0,wall.sub(obj.p).dot(push)+halfExtent(obj.s,obj.q,push)+.08))
      obj.masonry.volume=volume*.6
      volume*=.4
      queue.push({obj,push,speed,s,b})
    }else if(r>.62){
      const plate=tile.parts.find(isPane)
      if(plate){
        const p=plate.p.clone().add(shift).sub(source.center).applyQuaternion(source.q).add(source.p).addScaledVector(push,.9)
        queue.push({plate:{...plate,p,q:source.q.clone().multiply(plate.q)},push,speed:speed*1.4,s,b})
      }
    }
  }
  b.spoilChain=source.chain
  // A piece that came down across the street leaves its rubble there.
  const at=tile.p.clone().add(shift).sub(source.center).applyQuaternion(source.q).add(source.p)
  const away=Math.max(Math.abs(at.x-b.x)-b.w*.5,Math.abs(at.z-b.z)-b.d*.5)
  if(away>7&&at.y<14&&deposit(arena,at.setY(arena.streetHeight(at)),volume,b,null,source.chain))return
  b.spoil=(b.spoil??0)+volume
}

// Bodies are created over several steps. A whole storey at once is what
// used to make a collapse stutter.
export function emptyQueue(arena){
  const queue=arena.debris
  if(!queue?.length)return
  for(const {obj,plate,push,speed,s,b} of queue.splice(0,perStep)){
    const v=push.clone().multiplyScalar(speed)
    v.y=Math.min(0,s.velocity.y*(speed>9?.12:.45))
    if(plate){
      const piece=arena.piece(plate,v)
      piece.originTower=b
      piece.chain=s.chain
      piece.breakUntil=arena.time+1.5
      piece.crushed=true
      continue
    }
    const drop=Math.max(0,obj.p.y-arena.streetHeight(obj.p))
    obj.crushed=true
    obj.spawned=arena.time
    obj.armAt=arena.time+.026
    obj.breakUntil=arena.time+1.5
    obj.breakAt=arena.time+(v.y+Math.sqrt(v.y*v.y+2*gravity*drop))/gravity+arena.range(.3,.8)
    arena.addRubble(obj,v,false)
    obj.body.setAngvel(arena.scatter(1.3).addScaledVector(UP.clone().cross(push),speed*.16),true)
  }
}

// Lay down what has collected under a building. While the stump stands the
// rubble banks up around its foot, most of it on the side the block leans to.
// With the stump gone it fills the footprint and the pavement around it.
const sidesOf=[[1,0],[-1,0],[0,1],[0,-1]]
export function heapSpoil(arena,b,dir){
  const volume=b.spoil??0
  if(volume<6)return
  if(!b.rows.length){
    if(!onLand(b.x,b.z)||heap(arena,b,'centre',vec(b.x,0,b.z),b.w+12,b.d+11,volume,b.spoilChain))b.spoil=0
    return
  }
  let left=volume
  for(const [x,z] of sidesOf){
    const share=volume*(.13+.3*Math.max(0,x*dir.x+z*dir.z)),out=clamp(3+Math.cbrt(share)*1.2,5,10)
    const at=vec(b.x+x*(b.w+out)*.5,0,b.z+z*(b.d+out)*.5)
    if(share>4&&heap(arena,b,'side '+x+z,at,x?out:b.w*.86,z?out:b.d*.86,share,b.spoilChain))left-=share
  }
  // The rest lies inside the stump until that comes down as well.
  b.spoil=0
  b.cellar=(b.cellar??0)+left
}
