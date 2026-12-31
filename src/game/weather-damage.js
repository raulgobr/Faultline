import {MAT,SHOT_OUT,clamp,vec} from './common.js'
import {breakTile} from './structure.js'
import {blame} from './score.js'
import {breakMix} from './debris.js'

// What a bolt does to the thing that it hits. It is the weather, so the player
// gets neither points nor blame. Windows under the roof burst, now and then a
// bay of the roof falls into the house, burns, or takes the power of its block
// with it. Nobody is hurt: the bay is never one over the street.
const PANES=3.4               // metres around the place where the wall is struck
const ROOF=.42,FIRE=.3,POWER=.22
const BLACKOUT=50             // seconds, then its block has light again
const wall=vec(),side=vec()

export function strikeRoof(arena,target,rng,rain=1){
  const {tower,helicopter,water,p}=target
  if(water)return arena.emit('splash',p.clone(),2.6)
  arena.emit('spark',p.clone(),2.2)
  if(helicopter)return shake(helicopter,rng)
  if(!tower)return
  blame(arena,true,()=>{
    shatter(arena,tower,p,rng)
    if(rng()<ROOF)openRoof(arena,tower,p)
  })
  if(rng()<FIRE*(1.3-.6*rain))arena.emit('ignite',p.clone().setY(roofOf(tower)),1.3)
  if(rng()<POWER)arena.power?.cut?.(tower.x,tower.z,0,BLACKOUT)
}
const roofOf=b=>b.top+.2

// The wall towards the player bursts open under the eaves: that is the side
// which can be seen.
function shatter(arena,b,p,rng){
  const eye=arena.viewer??p,row=b.rows.at(-1)
  side.set(eye.x-b.x,0,eye.z-b.z)
  const alongX=Math.abs(side.x)/b.w<Math.abs(side.z)/b.d,slip=(rng()-.5)*.6
  if(alongX)wall.set(b.x+slip*b.w,0,b.z+Math.sign(side.z||1)*b.d/2)
  else wall.set(b.x+Math.sign(side.x||1)*b.w/2,0,b.z+slip*b.d)
  wall.y=b.top-1.8
  let panes=0
  for(const t of row.tiles)if(t.alive&&t.wall&&t.p.distanceToSquared(wall)<8**2)for(const a of t.parts)
    if(a.mat>=MAT.FACADE&&a.mat<MAT.ROOF&&!a.glassEdge&&a.p.distanceToSquared(wall)<PANES**2){
      a.glassEdge=SHOT_OUT
      panes++
    }
  if(!panes)return
  row.pitted=true
  b.boreRevision=(b.boreRevision||0)+1
  arena.changed.add(b)
  const out=vec(alongX?0:Math.sign(side.x||1),.2,alongX?Math.sign(side.z||1):0).normalize()
  arena.emit('shatter',wall.clone(),clamp(.8+panes*.4,.8,2.6),out,breakMix(row.tiles.filter(t=>t.alive&&t.wall).slice(0,1),b))
}
// Only a bay without an outer wall: its pieces stay in the house.
function openRoof(arena,b,p){
  let found=null,near=Infinity
  const row=b.rows.at(-1)
  for(const t of row.tiles){
    if(!t.alive||t.wall)continue
    const d=(t.p.x-p.x)**2+(t.p.z-p.z)**2
    if(d<near){near=d;found=t}
  }
  if(found&&breakTile(row,found))arena.wound(b,[found],vec(found.p.x,b.top,found.p.z),'cut')
}
// The skin of an aircraft leads the current around the crew. It jumps, no more.
function shake(u,rng){
  u.v.y-=5
  u.v.x+=(rng()-.5)*9
  u.v.z+=(rng()-.5)*9
}
