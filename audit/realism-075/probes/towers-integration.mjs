// Exercise the real scoring, fracture, pile, occupant and dispatch paths
// after controlled cuts. The fixtures select exact bays without a weapon.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {Player} from '../../../src/game/player.js'
import {Crowd} from '../../../src/game/crowd.js'
import {Response} from '../../../src/game/response.js'
import {Effects} from '../../../src/game/effects.js'
import {seeded,vec} from '../../../src/game/common.js'
import {breakTile} from '../../../src/game/structure.js'

await Physics.ready()
const random=Math.random
Math.random=seeded(10987)
const player=new Player()
player.eye.set(64,28,-113)
player.pitch=-.22
player.yaw=-.48
player.orient()
const fx=new Effects()
let frame=0
const releases=[],events={}
const distance=p=>Math.hypot(p.x-84,p.z+140)
const arena=new Arena('free',(kind,pos,size,dir,obj)=>{
  if(kind==='collapse')releases.push({frame,building:obj.tower.index,
    seam:obj.seam.f,chain:obj.chain.id,remaining:obj.tower.rows.length,scoredFloors:arena.score.floors})
  if(['blast','collapse','impact','shatter','fire','slabLand'].includes(kind)){
    const event=events[kind]??={count:0,maxDistance:0}
    event.count++
    event.maxDistance=Math.max(event.maxDistance,Math.round(distance(pos)*10)/10)
  }
  fx.emit(kind,pos,size,player.eye,dir,obj)
  arena.crowd?.event(kind,pos,size,dir,obj)
  arena.response?.event(kind,pos,size)
})
const towers=arena.city.towers,initial=towers.map(b=>b.rows.length)
const b=towers.find(b=>b.x===84&&b.z===-140)
const score=arena.score
let mismatches=0,invalidPiles=0,peakRubble=0,peakPiles=0
function run(n){
  for(let i=0;i<n;i++){
    frame++
    arena.step(stepSize,{origin:player.eye,dir:player.dir,fire:false})
    arena.crowd.step(stepSize,player.eye,player)
    fx.step(stepSize,arena)
    score.tick(stepSize)
    let floors=0,buildings=0
    for(let k=0;k<towers.length;k++){
      const lost=initial[k]-towers[k].rows.length
      floors+=lost
      if(lost)buildings++
    }
    if(score.floors!==floors||score.counts.floors!==floors||score.counts.tower!==buildings)mismatches++
    for(const pile of arena.ruins)if(pile.elevated){
      const {building,row,tile}=pile.support
      if(!tile.alive||building.rows[row.f]!==row)invalidPiles++
    }
    peakPiles=Math.max(peakPiles,arena.ruins.length)
    peakRubble=Math.max(peakRubble,arena.rubble.size)
  }
}
function sample(){
  const walls=arena.crowd.occupants.walls,block=walls.get(b)
  const states={}
  for(const level of block.levels)for(const bay of level)for(const p of bay.people)
    states[p.status]=(states[p.status]??0)+1
  const alarmed=towers.filter(t=>Number.isFinite(walls.get(t)?.alarm))
  const damaged=towers.filter((t,i)=>t!==b&&(t.rows.length<initial[i]||t.rows.some(r=>r.scar)))
  return {frame,remaining:b.rows.length,attachedLevels:block.attached,residents:states,
    supportedUpperBays:b.rows.slice(6).reduce((n,r)=>n+r.tiles.length-r.scar,0),
    failures:score.collapses,buildings:score.counts.tower,floors:score.floors,bestChain:score.bestChain,
    otherDamagedBuildings:damaged.map(t=>t.index),vehicles:score.vehicles,
    displaced:score.displaced,evacuated:score.evacuated,fatalities:{...score.fatalities},
    alarmed:alarmed.length,furthestAlarm:Math.round(Math.max(0,...alarmed.map(distance))*10)/10,
    alert:arena.response.level,piles:arena.ruins.length,elevated:arena.roofRuins?.size??0,
    events:structuredClone(events)}
}
try{
  arena.fx=fx
  arena.detail=2
  arena.crowd=new Crowd(arena)
  arena.response=new Response(arena,player)
  const removed=[]
  const cut=(row,t)=>{if(breakTile(row,t))removed.push(t)}
  const corner=t=>t.i<2&&t.j<2
  for(const row of b.rows.slice(6))for(const t of row.tiles)
    if((t.i===2&&t.j<2)||(t.j===2&&t.i<2))cut(row,t)
  const roof=b.rows[9]
  for(const t of roof.tiles.filter(corner).slice(0,3))cut(roof,t)
  const supports=b.rows[5].tiles.filter(corner)
  const last=supports.pop()
  for(const t of supports)cut(b.rows[5],t)
  arena.wound(b,removed,last.p,'cut')
  arena.cut({obj:b,p:last.p.clone(),row:b.rows[5],tile:last,normal:vec(0,1)},vec(0,-1))
  arena.rebuild()
  run(300)
  const afterCorner=sample()
  // One complete upper cut and a weakened lower joint in the same tower.
  // The lower joint can still fail after the first shear unloads it.
  removed.length=0
  for(const t of b.rows[7].tiles)cut(b.rows[7],t)
  for(const t of b.rows[4].tiles)if(t.i<4)cut(b.rows[4],t)
  arena.wound(b,removed,b.rows[7].tiles[0].p,'cut')
  arena.rebuild()
  run(300)
  console.log(JSON.stringify({towers:towers.length,index:b.index,initialFloors:b.floorsAtStart,
    afterCorner,releases,afterSecondary:sample(),mismatches,invalidPiles,peakRubble,peakPiles},null,2))
}finally{
  arena.dispose()
  Math.random=random
}
