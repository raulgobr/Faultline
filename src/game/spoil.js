import {H,ID,MAT,UP,clamp,vec} from './common.js'
import {onLand} from './world.js'
import {gravity,halfExtent} from './physics.js'
import {crushGroup} from './crush.js'
import {grain} from './crush-front.js'
import {deposit,heap} from './ruins.js'
import {charge} from './score.js'

// What a crushed bay turns into. A few recognisable pieces are thrown out
// through the facade. Everything else is spoil that ends up in the pile.
const perStep=3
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
    if(r<.26||luck>.86){
      const piece={...tile,alive:true,p:tile.p.clone().add(shift),slab:{...tile.slab,p:tile.slab.p.clone().add(shift)}}
      const [obj]=crushGroup(source,{tiles:[piece],roof:[]},f+61)
      // It starts right outside the wall, clear of the storeys below.
      const wall=piece.p.clone().addScaledVector(out,b.dx*.5).sub(source.center).applyQuaternion(source.q).add(source.p)
      obj.p.addScaledVector(push,Math.max(0,wall.sub(obj.p).dot(push)+halfExtent(obj.s,obj.q,push)+.08))
      obj.masonry.volume=volume*.6
      volume*=.4
      queue.push({obj,push,speed,s,b})
    }else if(r>.74){
      const plate=tile.parts.find(isPane)
      if(plate){
        const p=plate.p.clone().add(shift).sub(source.center).applyQuaternion(source.q).add(source.p).addScaledVector(push,.9)
        queue.push({plate:{...plate,p,q:source.q.clone().multiply(plate.q)},push,speed:speed*1.4,s,b})
      }
    }
  }
  const at=tile.p.clone().add(shift).sub(source.center).applyQuaternion(source.q).add(source.p)
  layDown(b,at,volume,source.chain)
}

// Rubble lies where the masonry came down. In the footprint that is inside the
// stump for as long as it stands, apart from what is squeezed out around it.
// Everywhere else it gathers in broad mounds, which merge into a ridge along
// the path of a toppled block.
const lobe=15
export function layDown(b,at,volume,chain){
  b.spoilChain=chain
  const x=at.x-b.x,z=at.z-b.z
  if(Math.abs(x)<b.w*.5+3&&Math.abs(z)<b.d*.5+3){
    b.spoil=(b.spoil??0)+volume*.35
    b.cellar=(b.cellar??0)+volume*.65
    return
  }
  const i=Math.round(x/lobe),j=Math.round(z/lobe),key=i+' '+j
  const lobes=b.lobes??=new Map(),old=lobes.get(key)
  if(old)old.volume+=volume
  else lobes.set(key,{x:b.x+i*lobe,z:b.z+j*lobe,volume})
}

// Bodies are created over several steps. A whole storey at once is what
// used to make a collapse stutter.
export function emptyQueue(arena){
  const queue=arena.debris
  if(!queue?.length)return
  for(const {obj,plate,push,speed,s,b} of queue.splice(0,perStep)){
    const v=push.clone().multiplyScalar(speed)
    v.y=Math.min(0,s.velocity.y*(speed>9?.12:.45))
    charge(arena,s.chain)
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

// Turn what has collected into piles. While the stump stands the rubble banks
// up around its foot, most of it on the side the block leans to. With the
// stump gone it fills the footprint and the pavement around it.
const sidesOf=[[1,0],[-1,0],[0,1],[0,-1]]
const least=6
// A wide mound takes this much to begin with. Less than that makes a small one.
const mound=60
export function heapSpoil(arena,b,dir,over){
  for(const [key,l] of b.lobes??[]){
    if(l.volume<(b.heaps?.has(key)?least:over?1:mound))continue
    const at=vec(l.x,0,l.z)
    if(l.volume<mound&&!b.heaps?.has(key)){
      b.cellar=(b.cellar??0)+(deposit(arena,at,l.volume,b,null,b.spoilChain)?0:l.volume)
    }else{
      // What does not fit goes on to the heap in the middle.
      b.cellar=(b.cellar??0)+l.volume-heap(arena,b,key,at,lobe+7,lobe+7,l.volume,b.spoilChain)
    }
    b.lobes.delete(key)
  }
  const volume=b.spoil??0
  if(b.rows.length){
    if(volume<least*4)return
    b.spoil=0
    b.cellar=b.cellar??0
    for(const [x,z] of sidesOf){
      const share=volume*(.16+.36*Math.max(0,x*dir.x+z*dir.z))/(.64+.36*(Math.abs(dir.x)+Math.abs(dir.z)))
      const at=vec(b.x+x*(b.w+bank)*.5,0,b.z+z*(b.d+bank)*.5)
      b.cellar+=share-heap(arena,b,'side '+x+z,at,x?bank:b.w*.9,z?bank:b.d*.9,share,b.spoilChain)
    }
    return
  }
  const all=volume+(b.cellar??0)
  if(all<least)return
  b.spoil=b.cellar=0
  heap(arena,b,'centre',vec(b.x,0,b.z),b.w+12,b.d+11,all,b.spoilChain)
}
// How far the rubble around a standing stump reaches into the street.
const bank=11
