import {H,ID,MAT as M,SHOT_OUT,UP,clamp,vec} from './common.js'
import {breakTile,weakestJoint} from './structure.js'
import {breakMix} from './debris.js'
import {shedRoof} from './roof-support.js'
import {isTank} from './roof-looks.js'
import {massOf} from './physics.js'

// What an earthquake and a storm do to a building or to something in the
// street. Every function is one small piece of work, so that whoever calls
// them can spread the damage over many steps.

const pane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF&&!a.glassEdge

// Whether a wall bay looks out towards `way`, one of the four sides.
export const faces=(b,{i,j},way)=>way.x<-.5?i===0:way.x>.5?i===b.nx-1:way.z<-.5?j===0:j===b.nz-1
// The side of a building that is nearest to a place, as a unit vector.
export function sideTowards(b,p,out=vec()){
  const x=(p.x-b.x)/b.w,z=(p.z-b.z)/b.d
  return Math.abs(x)>Math.abs(z)?out.set(Math.sign(x)||1,0,0):out.set(0,0,Math.sign(z)||1)
}
// How much of its strength the weakest storey has left.
export function soundness(b){
  let least=1
  for(const row of b.rows)if(row.scar)least=Math.min(least,row.load/row.capacity)
  return least
}

// Blocks that are on their way down. One that leans on its neighbour rests.
export function tumbling({falling}){
  let count=0
  for(let i=0;i<falling.length;i++)if(!falling[i].hanging)count++
  return count
}

// Windows on one side fall out around a place, and come down in a shower.
export function breakWindows(arena,b,p,way,wide,tall){
  let panes=0,bay=null
  for(const row of b.rows){
    if(Math.abs(b.base+(row.f+.5)*H-p.y)>tall)continue
    for(const tile of row.tiles){
      if(!tile.alive||!tile.wall||!faces(b,tile,way))continue
      if(Math.abs(way.x?tile.p.z-p.z:tile.p.x-p.x)>wide)continue
      for(const a of tile.parts)if(pane(a)){
        a.glassEdge=SHOT_OUT
        panes++
        bay=tile
      }
      row.pitted=true
    }
  }
  if(!panes)return 0
  b.boreRevision=(b.boreRevision||0)+1
  arena.changed.add(b)
  arena.emit('shatter',p.clone(),clamp(1.2+panes*.32,1.6,6),way.clone(),{...breakMix([bay],b),glazing:1})
  return panes
}

// A few bays of the front come off. True if any did.
export function tearFacade(arena,b,p,way,count){
  const near=[]
  for(const row of b.rows){
    if(Math.abs(b.base+(row.f+.5)*H-p.y)>H*2.4)continue
    for(const tile of row.tiles)if(tile.alive&&tile.wall&&faces(b,tile,way))near.push({row,tile,d:tile.p.distanceToSquared(p)})
  }
  near.sort((a,b)=>a.d-b.d)
  const broken=[]
  for(const {row,tile} of near){
    if(broken.length>=count)break
    if(breakTile(row,tile))broken.push(tile)
  }
  if(broken.length)arena.wound(b,broken,broken[0].p.clone(),'cut')
  return broken.length>0
}

// One storey loses its hold from one side, just as much as it takes for the
// building to come down. False if it stands for all that.
export function giveWay(arena,b,f,way){
  const row=b.rows[f]
  if(!row||b.failure)return false
  const order=row.tiles.filter(tile=>tile.alive).sort((a,c)=>(c.p.x-a.p.x)*way.x+(c.p.z-a.p.z)*way.z)
  const broken=[]
  for(const tile of order){
    if(!breakTile(row,tile))continue
    broken.push(tile)
    if(broken.length>2&&weakestJoint(b))break
    if(row.load<row.capacity*.2)break
  }
  if(!broken.length)return false
  arena.wound(b,broken,broken[0].p.clone(),'cut')
  return !!b.failure
}

// --- roofs ----------------------------------------------------------------------
const heavy=a=>!a.cosmetic&&a.shape==='box'&&a.mat!==M.GLASS&&Math.abs(a.q.w)>.999&&a.s.y<1.7&&Math.max(a.s.x,a.s.z)>4.4&&Math.min(a.s.x,a.s.z)<1.6
const outside=(b,p)=>Math.max(Math.abs(p.x-b.x)-b.w*.5,Math.abs(p.z-b.z)-b.d*.5)
function edited(arena,b){
  b.roofRevision=(b.roofRevision||0)+1
  arena.changed.add(b)
}
function letFall(arena,b,a,p,s,v){
  const mass=clamp(s.x*s.y*s.z*(a.mat===M.LOUVER?.089:a.mat===M.METAL?.55:a.mat===M.WOOD?.4:2.1),.03,6)
  const piece={kind:'rubble',rubble:true,active:true,crushed:true,p,q:a.q.clone(),s:s.clone(),mass,
    parts:[{...a,p:vec(),q:ID,s:s.clone()}],roofSpall:true,originTower:b,chain:b.failure?.chain,breakUntil:arena.time+.5}
  arena.addRubble(piece,v,false)
  piece.body.setAngvel(vec(v.z*.45,.2,-v.x*.45),true)
  return piece
}
// A length of cornice breaks off on the side of `way` and goes over the edge.
export function dropCornice(arena,b,way,push=2.4){
  const list=b.crown.filter(a=>heavy(a)&&outside(b,a.p)>-1.6&&(a.p.x-b.x)*way.x+(a.p.z-b.z)*way.z>1)
  if(!list.length)return null
  const a=list[Math.floor(arena.random()*list.length)],axis=a.s.x>a.s.z?'x':'z'
  const length=a.s[axis],cut=Math.min(length,arena.range(3.4,5.2)),at=arena.range(-1,1)*(length-cut)*.5
  const rest=[]
  for(const [from,to] of [[-length*.5,at-cut*.5],[at+cut*.5,length*.5]])if(to-from>.3){
    const p=a.p.clone(),s=a.s.clone()
    p[axis]+=(from+to)*.5
    s[axis]=to-from
    rest.push({...a,p,s})
  }
  b.crown=b.crown.flatMap(c=>c===a?rest:[c])
  edited(arena,b)
  const s=a.s.clone()
  s[axis]=cut*.49
  let first=null
  for(const side of [-1,1]){
    const p=a.p.clone().addScaledVector(way,.35)
    p[axis]+=at+side*cut*.25
    const piece=letFall(arena,b,a,p,s,way.clone().multiplyScalar(push*arena.range(.7,1.3)).addScaledVector(UP,.6))
    first??=piece
  }
  arena.emit('dust',first.p.clone(),2.6,way.clone())
  return first
}
// A water tank tips over the edge that is nearest to it.
export function dropTank(arena,b,push=5){
  const tank=b.crown.find(isTank)
  if(!tank)return null
  const gone=b.crown.filter(a=>a.tankAssembly||a===tank||a.shape==='cone'&&a.p.x===tank.p.x&&a.p.z===tank.p.z)
  b.crown=b.crown.filter(a=>!gone.includes(a))
  edited(arena,b)
  const way=sideTowards(b,tank.p)
  const barrel=letFall(arena,b,tank,tank.p.clone(),tank.s,way.multiplyScalar(push).addScaledVector(UP,1.6))
  shedRoof(arena,b,gone.filter(a=>a!==tank),null,b.failure?.chain)
  arena.emit('creak',tank.p.clone(),4,way.clone().normalize())
  return barrel
}
// Machines and masts of a roof, whatever stands there.
export function stripRoof(arena,b,count){
  const loose=[]
  for(let i=b.crown.length-1;i>=0&&loose.length<count;i--){
    const a=b.crown[i]
    if(!a.cosmetic&&(a.shape==='rod'||a.mat===M.LOUVER)&&Math.min(a.s.x,a.s.z)<4.5&&a.s.lengthSq()>.6)loose.push(a)
  }
  if(!loose.length)return 0
  b.crown=b.crown.filter(a=>!loose.includes(a))
  edited(arena,b)
  shedRoof(arena,b,loose,null,b.failure?.chain)
  return loose.length
}

// --- streets --------------------------------------------------------------------
// Somebody else moves a lamp, a sign or a tree: it breaks off at the foot.
export function topple(arena,obj,way,speed){
  if(obj.active||obj.vehicle||obj.military||!obj.collider)return false
  arena.activate(obj)
  if(!obj.body)return false
  const at=obj.p.clone()
  at.y+=obj.s.y*.38
  arena.kick(obj,way.clone().multiplyScalar(speed*massOf(obj)),at)
  obj.hit=true
  return true
}
export const anyWay=arena=>{
  const turn=arena.random()*Math.PI*2
  return vec(Math.cos(turn),0,Math.sin(turn))
}
