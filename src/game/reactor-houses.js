import {H,ID,MAT as M,SHOT_OUT,clamp,part,quat,vec} from './common.js'
import {breakTile} from './structure.js'
import {bayLoad} from './masonry.js'
import {faces,giveWay,sideTowards,tumbling} from './disaster-harm.js'
import {heap} from './ruins.js'
import {inView} from './spawn-sight.js'
import {SWEPT,ashes} from './reactor-things.js'

// What the shock wave does to one building. Every function is a single piece of work.
// Most of the houses are not taken down storey by storey: behind the dust nobody could
// tell, so the wave leaves their ruin at once. Only a few within sight really fall.
const LOOSE=.62                // of the masonry stays where the house stood
const LEE=9                    // metres that the heap reaches out behind it
const SIGHT=300,FALLS=3        // metres from the player to a house that falls in earnest
const GRAINS=3                 // pieces that fly from a house, if the player is near enough to see them
const GRAINY=330
const PALE=0xaaa79c
const pane=a=>a.mat>=M.FACADE&&a.mat<M.ROOF&&!a.glassEdge
const side=vec(),lee=vec(),at=vec(),speed=vec()

export const standing=b=>b.rows.length>0&&!b.failure&&!b.crushing?.size
// The side of a house that looks away from the core.
export const awayFrom=(b,p,out=vec())=>sideTowards(b,p,out).negate()

function lost(b,rows){
  let volume=0
  for(const row of rows)for(const tile of row.tiles)volume+=bayLoad(b,tile).volume
  return volume
}
function settle(arena,b,floors,chain){
  b.top=b.base+b.rows.length*H
  b.levels=b.rows.length
  b.crown=[]
  b.roofRevision=(b.roofRevision??0)+1
  arena.score.destroy(b,floors,chain)
  arena.crowd?.occupants?.detach(b,arena.crowd.time)
  arena.changed.add(b)
}
// Slabs that are carried along by the wave. `push` in m/s.
function scatterSlabs(front,b,p,way,push,tall){
  if(front.full||!front.close(b,GRAINY))return
  const {arena}=front
  for(let i=0;i<GRAINS;i++){
    const s=vec(arena.range(1.4,3.8),arena.range(.3,.7),arena.range(1.2,3))
    at.set(p.x+arena.range(-.45,.45)*(b.w??8),p.y+arena.range(.2,1)*tall,p.z+arena.range(-.45,.45)*(b.d??8))
    speed.copy(way).multiplyScalar(push*arena.range(.6,1.15)).add(arena.scatter(push*.24))
    speed.y=Math.abs(speed.y)+push*arena.range(.2,.55)
    arena.addRubble({kind:'rubble',active:true,rubble:true,crushed:true,p:at.clone(),q:quat(),s,mass:s.x*s.y*s.z*1.6,
      parts:[part(0,0,0,s.x,s.y,s.z,b.rubbleColor??b.shade??0x9d978a,M.CONCRETE,ID,i%2?'slabA':'slabB')],
      originTower:b,breakUntil:arena.time+.8},speed.clone())
  }
}

// The house is gone, and its heap lies there.
export function raze(front,b,push=26){
  const {arena,p,chain}=front,floors=b.rows.length,volume=lost(b,b.rows),tall=b.top-b.base
  awayFrom(b,p,lee)
  b.rows.length=0
  b.failure=b.front=null
  settle(arena,b,floors,chain)
  const wide=Math.abs(lee.x),d=Math.hypot(b.x-p.x,b.z-p.z)
  if(d>SWEPT)heap(arena,ashes(b.index,b.style,b.shade??PALE,b.rubbleColor??b.shade??PALE,d),'centre',
    vec(b.x+lee.x*LEE*.5,0,b.z+lee.z*LEE*.5),b.w+5+LEE*wide,b.d+5+LEE*(1-wide),volume*LOOSE*clamp(d/260,.4,1),chain)
  scatterSlabs(front,b,at.set(b.x,b.base,b.z).clone(),lee,push,Math.min(tall,40))
}
// It loses its uppermost storeys, and they come down behind it.
export function behead(front,b,floors,push=16){
  const {arena,p,chain}=front,n=Math.min(floors,b.rows.length-1)
  if(n<1)return
  const gone=b.rows.splice(b.rows.length-n,n),volume=lost(b,gone)
  settle(arena,b,n,chain)
  awayFrom(b,p,lee)
  const across=Math.abs(lee.x)?b.d:b.w,half=Math.abs(lee.x)?b.w:b.d
  const w=Math.abs(lee.x)?11:across,d=Math.abs(lee.x)?across:11
  heap(arena,b,'lee',vec(b.x+lee.x*(half*.5+6),0,b.z+lee.z*(half*.5+6)),w,d,volume*.4,chain)
  scatterSlabs(front,b,at.set(b.x,b.top,b.z).clone(),lee,push,H*n)
}
// Bays of the front that looks at the core are pressed in, in ragged patches. The
// upper ones go first.
export function strip(arena,b,p,count){
  sideTowards(b,p,side)
  const near=[]
  for(const row of b.rows)for(const tile of row.tiles)if(tile.alive&&tile.wall&&faces(b,tile,side))
    near.push({row,tile,order:arena.random()-.55*row.f/b.rows.length-.35*Math.sin(row.f*1.7+tile.i*2.3+tile.j*2.9)})
  near.sort((a,c)=>a.order-c.order)
  let n=0
  for(const {row,tile} of near){
    if(n>=count)break
    // What carries the house is spared, or all of them would fall in one moment.
    if(row.load-tile.strength<row.capacity*.62)continue
    if(breakTile(row,tile))n++
  }
  if(n)arena.changed.add(b)
  return n
}
// The windows on the side of the core, `most` of them from 0 to 1. The solid front
// stays, so this costs no more than a new picture of the house.
export function burst(arena,b,p,most){
  sideTowards(b,p,side)
  let panes=0
  for(const row of b.rows)for(const tile of row.tiles){
    if(!tile.alive||!tile.wall)continue
    const share=faces(b,tile,side)?most:most*.25
    if(Math.abs(Math.sin(row.f*12.9+tile.i*78.2+tile.j*37.7))>share)continue
    for(const a of tile.parts)if(pane(a)){a.glassEdge=SHOT_OUT;panes++}
    row.pitted=true
  }
  if(!panes)return 0
  b.boreRevision=(b.boreRevision??0)+1
  b.paint=(b.paint??0)+1
  arena.revision++
  return panes
}

// What becomes of a house between the ground that is razed and the far shore. `force`
// falls from 1 to 0 with the distance.
export function batter(front,b,force){
  const {arena,p}=front,storeys=b.rows.length
  const weak=(b.residential?.32:0)+(storeys<=4?.3:storeys<=7?.12:0)
  if(!b.landmark&&force*1.05+weak+arena.random()*.3>1.02){
    const eye=arena.viewer,seen=eye&&Math.hypot(b.x-eye.x,b.z-eye.z)<SIGHT&&front.falls<FALLS&&!front.full&&tumbling(arena)<2
    if(seen&&storeys>2&&inView(arena,at.set(b.x,b.top*.6,b.z),b.top*.6)&&giveWay(arena,b,0,awayFrom(b,p))){
      front.falls++
      return
    }
    return raze(front,b,10+20*force)
  }
  const off=storeys>4&&!b.landmark?Math.round(force*arena.range(.6,3.4)):0
  if(off)behead(front,b,off,8+14*force)
  strip(arena,b,p,Math.round((.34+.5*force)*b.rows.length*Math.max(b.nx,b.nz)))
  burst(arena,b,p,.7+.3*force)
}
