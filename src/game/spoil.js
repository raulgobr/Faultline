import {H,ID,MAT,UP,vec} from './common.js'
import {onLand} from './world.js'
import {gravity} from './physics.js'
import {crushGroup} from './crush.js'
import {grain} from './crush-front.js'
import {deposit} from './ruins.js'

// What a crushed bay turns into. A few recognisable pieces are thrown out
// through the facade. Everything else is spoil that ends up in the pile.
const perStep=5
const waiting=60
const isPane=a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF

// A standing tower seen as an assembly that has not moved.
export const standing=(b,chain)=>({tower:b,center:vec(),p:vec(),q:ID,chain,layers:b.rows,axis:UP,spin:0,velocity:vec()})

// Shattered floors are squeezed sideways out of the closing gap. The nearest
// facade is the way out.
function wayOut(b,tile){
  const out=vec(Math.sign(tile.p.x-b.x)*(tile.i===0||tile.i===b.nx-1),0,
    Math.sign(tile.p.z-b.z)*(tile.j===0||tile.j===b.nz-1))
  return out.lengthSq()?out.normalize():null
}

export function spill(arena,source,tile,shift,s,volume){
  const b=source.tower,f=Math.round((tile.p.y-b.base)/H-.5)
  const r=grain(b,f,tile.i,tile.j,57),out=wayOut(b,tile)
  const queue=arena.debris??=[]
  if(out&&queue.length<waiting){
    const speed=Math.min(9,2.2+Math.abs(s.velocity.y)*.38)*(.6+.8*grain(b,f,tile.i,tile.j,58))
    const push=out.clone().applyQuaternion(source.q).setY(0).normalize()
    if(r<.42){
      const piece={...tile,alive:true,p:tile.p.clone().add(shift),slab:{...tile.slab,p:tile.slab.p.clone().add(shift)}}
      const [obj]=crushGroup(source,{tiles:[piece],roof:[]},f+61)
      obj.p.addScaledVector(push,2.1)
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
  b.spoil=(b.spoil??0)+volume
  b.spoilChain=source.chain
}

// Bodies are created over several steps. A whole storey at once is what
// used to make a collapse stutter.
export function emptyQueue(arena){
  const queue=arena.debris
  if(!queue?.length)return
  for(const {obj,plate,push,speed,s,b} of queue.splice(0,perStep)){
    const v=push.clone().multiplyScalar(speed)
    v.y=Math.min(0,s.velocity.y*.45)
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

// Lay down what has collected under a building. With the stump gone the
// heap fills its footprint, otherwise it banks up against the open side.
export function heapSpoil(arena,b,dir){
  const volume=b.spoil??0
  if(volume<6)return
  const at=vec(b.x,0,b.z)
  if(b.rows.length)at.addScaledVector(dir,b.w*.5+5)
  at.y=arena.streetHeight(at)
  if(!onLand(at.x,at.z)||!deposit(arena,at,volume,b,null,b.spoilChain))return
  b.spoil=0
}
