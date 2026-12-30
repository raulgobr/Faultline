import {H,clamp,vec} from './common.js'
import {SPENT,grain,isYielding} from './crush-front.js'
import {breakTile} from './structure.js'
import {bayFloor,redress} from './block.js'
import {bayLoad} from './masonry.js'
import {bend,fold,foldParts,intoFrame,release} from './crumple.js'
import {spill,standing} from './spoil.js'

// The bays that are being crushed right now. A "cell" is a bay taken out of a
// tower. It is no longer part of the building, but still props up the block
// above it until it is flat. A "fold" is the same thing at the lower edge of
// the block. Exactly one of the two gives way wherever they meet.
const N=b=>b.nx*b.nz
const cellKey=(b,f,tile)=>f*1024+tile.i*b.nz+tile.j
// Share of a crushed floor that is carried down on top of the front.
const carried=.3
const spentAt=SPENT*H
const wallSpent=.62
const zero=vec(),drop=vec(),lift=vec(),top=vec()

export function startCell(arena,b,row,tile,s,seam=0){
  const f=row.f,load=bayLoad(b,tile),below=b.rows[f-1]?.tiles[tile.i*b.nz+tile.j]
  const folded=fold(b,tile,release(b,tile.parts),b.base+f*H)
  const slab={...tile.slab,p:tile.slab.p.clone()}
  const cell={b,row,tile,f,s,seam,under:below?.alive?below:null,folded,slab,drawn:[...foldParts(folded),slab],views:[],anchor:null,
    u:0,wall:false,mass:load.mass,volume:load.volume,born:arena.time,touched:arena.time}
  ;(b.crushing??=new Map()).set(cellKey(b,f,tile),cell)
  breakTile(row,tile)
  s.cells.add(cell)
  s.recast=true
  arena.changed.add(b)
  return cell
}

// A wall is punched in, not flattened. It breaks at once, and what remains
// of its strength holds back the block for the depth of the room behind.
function takeWall(arena,c){
  const {b,row,tile,f,s}=c,load=bayLoad(b,tile)
  if(!breakTile(row,tile))return
  const cell={b,row,tile,f,s,wall:true,mass:load.mass,volume:0,u:0,born:arena.time,touched:arena.time}
  ;(b.crushing??=new Map()).set(cellKey(b,f,tile),cell)
  s.cells.add(cell)
  if(b!==s.tower)return strikeTower(arena,b,tile,c.at,s.chain)
  arena.changed.add(b)
  spill(arena,standing(b,s.chain),tile,zero,s,load.volume)
}

// Damage to a building that was only in the way goes through the same path
// as any other impact, gathered over a few steps to rebuild it once.
function strikeTower(arena,b,tile,at,chain){
  arena.struck??=new Map()
  let hit=arena.struck.get(b)
  if(!hit)arena.struck.set(b,hit={tiles:[],p:at.clone(),chain,at:arena.time+.05})
  hit.tiles.push(tile)
}
export function flushStruck(arena){
  if(!arena.struck?.size)return
  for(const [b,hit] of arena.struck)if(arena.time>=hit.at){
    arena.struck.delete(b)
    const tiles=hit.tiles.filter(t=>b.rows[bayFloor(b,t)])
    if(tiles.length)arena.wound(b,tiles,hit.p,'impact',hit.chain)
  }
}

// A bay under pressure holds nothing up once the floor it stands on is gone.
export function isFootless({b,f,tile,under}){
  if(!under)return false
  const n=tile.i*b.nz+tile.j
  return b.rows[f-1]?.tiles[n]!==under||!under.alive&&!b.crushing.has((f-1)*1024+n)
}

export function endCell(arena,cell){
  const {b,tile,s,row}=cell
  b.crushing.delete(cellKey(b,cell.f,tile))
  s.cells.delete(cell)
  s.recast=true
  if(cell.wall)return
  // The flattened floor joins the block. Taking it along costs momentum.
  if(cell.u>H*.5&&s.materialMass){
    const mass=s.materialMass+s.load,extra=cell.mass*carried
    s.load+=extra
    s.velocity.multiplyScalar(mass/(mass+extra))
    s.spin*=mass/(mass+extra)
  }
  // A block that wakes up again may finish a storey long after the front.
  if(b===s.tower)b.front??={time:arena.time,chain:s.chain,dir:s.dir.clone()}
  row.lost=(row.lost??0)+1
  tellStorey(arena,b,row,s)
  spill(arena,standing(b,s.chain),tile,cell.anchor?drop.copy(cell.drop):zero,s,cell.volume)
}

function tellStorey(arena,b,row,s){
  if(row.told||row.lost<N(b)*.5)return
  row.told=true
  const at=vec(b.x,b.base+(row.f+.5)*H,b.z),speed=Math.abs(s.velocity.y)
  const out=s.dir.clone().multiplyScalar(2+speed*.4)
  arena.emit('crushFront',at,b.w*.5,out,{width:b.w,depth:b.d,storeys:1,
    volume:row.lost*9,speed})
  arena.emit('dust',at.clone().addScaledVector(s.dir,b.w*.5),clamp(4+speed*.35,5,10),s.dir)
  arena.emit('dust',at.clone().addScaledVector(s.dir,-b.w*.5),clamp(3+speed*.3,4,8),s.dir.clone().negate())
}

export function startFold(arena,s,probe,flat=false){
  const {tile,row}=probe,b=s.tower
  if(s.folds.has(tile))return
  tile.folding=true
  const entry={tile,row,u:0,born:arena.time,touched:arena.time,flat:flat||probe.face!==3||s.motion.R[4]<.75}
  s.folds.set(tile,entry)
  if(entry.flat)return
  const skin=s.skins.get(tile)
  skin.folded=entry.folded=fold(b,tile,skin.parts,tile.p.y-H*.5-s.center.y,40)
  skin.folding=true
  skin.parts=foldParts(skin.folded)
  s.redress=true
}

export function endFold(arena,s,entry){
  const {tile,row}=entry,load=bayLoad(s.tower,tile)
  s.folds.delete(tile)
  tile.folding=false
  if(!tile.alive)return
  spill(arena,s,tile,zero,s,load.volume)
  breakTile(row,tile)
  s.skins.delete(tile)
  s.stale=s.thinner=true
  // Compacted masonry between the block and what it landed on still weighs
  // on it, but no longer holds anything up.
  s.load+=load.mass*carried
}

// The floor under the block fails as a whole. Take every bay that is about to
// be reached in one go, so the building is rebuilt once per storey.
export function startStorey(arena,c){
  const {s,b,f}=c,{R}=s.motion,row=b.rows[f]
  if(!row)return
  const share=clamp(.17+1.05*N(b)/Math.max(1,s.bays),.2,1)
  const reach=1.2+Math.max(0,-s.velocity.y)*.1,ceiling=b.base+(f+1)*H,taken=[]
  for(const a of s.probes){
    if(a.face!==3||!a.tile.alive||a.tile.folding)continue
    const x=s.p.x+R[0]*a.x+R[1]*a.y+R[2]*a.z,z=s.p.z+R[6]*a.x+R[7]*a.y+R[8]*a.z
    const gap=s.p.y+R[3]*a.x+R[4]*a.y+R[5]*a.z-ceiling
    if(gap>reach||gap< -H)continue
    const i=Math.floor((x-b.x)/b.dx+b.nx*.5),j=Math.floor((z-b.z)/b.dz+b.nz*.5)
    if(i<0||j<0||i>=b.nx||j>=b.nz)continue
    const n=i*b.nz+j,tile=row.tiles[n]
    if(!tile.alive||b.rows[f+1]?.tiles[n].alive||b.crushing?.has((f+1)*1024+n))continue
    if(grain(b,f,i,j,5+a.k)<share)startFold(arena,s,a)
    else taken.push(tile)
  }
  if(!taken.length&&c.tile.alive&&!c.probe.tile.folding)taken.push(c.tile)
  for(const tile of taken)startCell(arena,b,row,tile,s)
  if(b===s.tower)b.front={...b.front,time:arena.time,chain:s.chain,dir:s.dir.clone()}
  else for(const tile of taken)strikeTower(arena,b,tile,c.at,s.chain)
}

function startWall(arena,c){
  if(c.depth<.14)return
  const {s,b,probe}=c
  if(grain(b,c.f,c.i,c.j,probe.k+17)<.4)startFold(arena,s,probe,true)
  else takeWall(arena,c)
}

// Two blocks grind on each other. The lighter one loses more of its bays.
function startPair(arena,c){
  if(c.depth<.14)return
  const {s,other,probe,tile}=c
  const mine=s.materialMass/(s.materialMass+other.materialMass)
  if(grain(c.b,c.f,c.i,c.j,probe.k+29)>mine)startFold(arena,s,probe,true)
  else startFold(arena,other,{tile,row:c.row,face:0,k:0},true)
}

function press(arena,s,entry,depth){
  entry.touched=arena.time
  entry.u=Math.max(entry.u,depth)
  if(entry.u>=(entry.folded?spentAt:s.tower.dx*wallSpent))endFold(arena,s,entry)
}

export function crush(arena,c){
  const {s,cell,probe,other}=c
  if(cell){
    // Another block may have finished this bay earlier in the same step.
    if(cell.b.crushing.get(cellKey(cell.b,cell.f,cell.tile))!==cell)return
    if(!s.cells.has(cell)&&cell.s!==s){
      // Another part of the building has taken over this column.
      cell.s.cells.delete(cell)
      cell.s.recast=s.recast=true
      cell.s=s
      s.cells.add(cell)
      if(cell.anchor)stick(cell,s)
    }
    cell.touched=arena.time
    cell.u=Math.max(cell.u,c.depth)
    if(isFootless(cell)||cell.u>=(cell.wall&&c.kind==='wall'?cell.b.dx*wallSpent:spentAt))endCell(arena,cell)
    return
  }
  const own=s.folds.get(probe.tile)
  if(own)return press(arena,s,own,c.depth)
  const theirs=other?.folds.get(c.tile)
  if(theirs)return press(arena,other,theirs,c.depth)
  if(!isYielding(c)||!probe.tile.alive||c.tile&&!c.tile.alive)return
  if(c.kind==='ground')startFold(arena,s,probe)
  else if(c.kind==='storey')startStorey(arena,c)
  else if(c.kind==='wall')startWall(arena,c)
  else startPair(arena,c)
}

const ceiling=cell=>top.set(cell.tile.slab.p.x,cell.b.base+(cell.f+1)*H,cell.tile.slab.p.z)
// Remember which point of the block rests on this bay from now on.
function stick(cell,s){
  cell.drop??=vec()
  cell.anchor=ceiling(cell).clone().add(cell.drop).sub(s.p).applyQuaternion(s.q.clone().invert()).add(s.center)
}

// Move the drawn halves of every folding bay with the two faces that are
// squeezing it. The top of a cell sticks to the block once they have met.
export function drawFront(arena,s){
  const {R}=s.motion
  for(const cell of s.cells){
    if(cell.wall)continue
    if(!cell.anchor){
      if(cell.u<=0)continue
      stick(cell,s)
    }
    cell.drop.copy(cell.anchor).sub(s.center).applyQuaternion(s.q).add(s.p).sub(ceiling(cell))
    cell.drop.y=clamp(cell.drop.y,-spentAt,0)
    bend(cell.folded,cell.drop,zero,cell.u>H*.45)
    cell.slab.p.copy(cell.tile.slab.p).add(cell.drop)
  }
  if(s.folds.size)for(const {folded,u} of s.folds.values()){
    if(!folded||!u)continue
    lift.set(R[3]*u,R[4]*u,R[5]*u)
    bend(folded,zero,lift,u>H*.45)
  }
  if(s.redress)redress(s)
  for(const cell of s.cells)if(!cell.wall)intoFrame(s,cell.drawn,cell.views)
  if(s.recast||s.redress){
    s.fractureParts=[...s.torn]
    for(const cell of s.cells)if(!cell.wall)s.fractureParts.push(...cell.views)
  }
  s.recast=s.redress=false
}

// A block that slides or tips away leaves half-crushed bays behind.
export function abandon(arena,s,all=false){
  for(const cell of s.cells)if(all||arena.time-cell.touched>.3)endCell(arena,cell)
  if(s.folds.size)for(const entry of s.folds.values())if(entry.u>.4&&arena.time-entry.touched>.3)endFold(arena,s,entry)
}
