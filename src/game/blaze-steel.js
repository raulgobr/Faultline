import {breakTile} from './structure.js'
import {MAT,vec} from './common.js'
import {blame} from './score.js'
import {OUT,BURN} from './blaze-fire.js'

// What the heat does to the frame. Every bay carries less the longer it has
// burnt, and never gets that back. First the building complains, then single
// floors drop, and at last a storey gives way. From there on the ordinary code
// of a collapse takes over.
const SOFTENS=1/62    // share per second at full heat
const MOST=.72        // that a bay loses
// The rest of the game takes whatever carries more than 1 for a column and
// draws it as one. A burnt column is weak, but it is still there.
const COLUMN=1.01

export function soften(fire,n,row,tile,seconds){
  const before=fire.lost[n],after=Math.min(MOST,before+seconds*SOFTENS)
  if(after===before)return
  const left=tile.strength*(1-after)/(1-before),next=tile.strength>1?Math.max(COLUMN,left):left
  row.load-=tile.strength-next
  tile.strength=next
  fire.lost[n]=after
}

// The storey that comes closest to giving way, and by how much it falls short.
// The same sum as weakestJoint(), which only looks at storeys that have
// already lost a bay. The record is used again by the next call.
const worst={f:-1,margin:-1}
export function weakestStorey(b){
  const N=b.nx*b.nz
  let mass=0
  worst.f=-1
  worst.margin=-1
  for(let f=b.rows.length-1;f>=0;f--){
    const row=b.rows[f],loss=1-row.load/row.capacity
    if(loss>.1&&mass>N*.25){
      const margin=loss+Math.min(.145,mass/N*.006)-.565-(mass<N?.085*(1-mass/N):0)
      if(margin>worst.margin){worst.margin=margin;worst.f=f}
    }
    mass+=N-row.scar
  }
  return worst
}

// Short of failing by this much: the steel groans, single floors come down.
const GROANS=.34,CAVES=.2
const at=vec()

// In place the shader blackens what stands in a burnt bay, see charParts() in
// facade-fire.js. Pieces that fall take the colour along instead.
const darker=(c,k)=>(((c>>16&255)*k)<<16)+(((c>>8&255)*k)<<8)+((c&255)*k|0)
function blacken(tile,soot){
  if(tile.charred||soot<.3)return
  tile.charred=true
  const k=1-.85*soot
  for(const part of tile.parts)if(part.mat<MAT.FACADE||part.mat>=MAT.ROOF)part.color=darker(part.color,k)
  tile.slab.color=darker(tile.slab.color,k)
}
function blackenAll(blaze,b){
  for(const row of b.rows)for(const tile of row.tiles)if(tile.alive)blacken(tile,blaze.soot.burnt(b,row.f,tile))
}

// About once a second for every building.
export function inspect(blaze,fire,seconds){
  const {arena}=blaze,{b}=fire
  fire.doomed=false
  if(b.failure||b.front)return
  const {f,margin}=weakestStorey(b)
  if(f<0||margin<-GROANS)return
  fire.doomed=margin>-CAVES&&margin<0
  if(margin>=0){
    giveWay(blaze,fire,f)
    return
  }
  const near=1+margin/GROANS   // 0 at the first sound, 1 at the end
  if((fire.groan-=seconds)<=0){
    fire.groan=11-6*near+3*blaze.rng()
    at.set(b.x+(blaze.rng()-.5)*b.w,b.base+(f+.5)*4,b.z+(blaze.rng()-.5)*b.d)
    arena.emit('steelGroan',at.clone(),3+6*near,null,b)
    if(near>.5){
      arena.emit('creak',at.clone(),2+4*near)
      arena.emit('dust',at.clone(),2+3*near)
    }
  }
  if(margin>-CAVES&&(fire.cave-=seconds)<=0){
    fire.cave=9+7*blaze.rng()
    cave(blaze,fire,f,1)
  }
}

// The burnt bay that carries the least, not the one that broke last.
function tired(fire,f){
  const {b,N}=fire,row=b.rows[f]
  let best=null,most=0
  for(let k=0;k<N;k++){
    const tile=row.tiles[k],n=f*N+k,s=fire.stage[n]
    if(!tile.alive||s!==OUT&&s!==BURN)continue
    // Rooms in the middle go first: nothing but beams holds their floor.
    const lost=fire.lost[n]+(tile.wall?0:.3)-(tile.strength>1?.35:0)
    if(lost>most){most=lost;best=tile}
  }
  return best
}
function cave(blaze,fire,f,count){
  const {arena}=blaze,{b}=fire,row=b.rows[f],tiles=[]
  for(let i=0;i<count;i++){
    const tile=tired(fire,f)
    if(!tile)break
    blacken(tile,blaze.soot.burnt(b,row.f,tile))
    if(breakTile(row,tile))tiles.push(tile)
  }
  if(!tiles.length)return false
  const p=tiles[0].p.clone()
  fire.chain??=arena.score?.beginChain(fire.unpaid,fire.cause)
  arena.emit('floorCave',p.clone(),4+tiles.length*2,null,b)
  // A floor that sinks throws nothing about.
  blame(arena,fire.unpaid,()=>arena.wound(b,tiles,p,'cut',fire.chain))
  return true
}
// Bays break until the frame takes note. That is nearly always the first time.
function giveWay(blaze,fire,f){
  const {arena}=blaze,{b}=fire
  blackenAll(blaze,b)
  arena.emit('steelBreak',at.set(b.x,b.base+(f+.5)*4,b.z).clone(),8,null,b)
  for(let i=0;i<4&&!b.failure;i++)if(!cave(blaze,fire,f,2))return
}
