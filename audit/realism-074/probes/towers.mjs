// Run from the project root. Fixtures use production towers, fixed steps,
// contacts and damage methods. No renderer, responses or crowd events.
import {Arena} from '../../../src/game/arena.js'
import {Physics,stepSize} from '../../../src/game/physics.js'
import {H,vec,rot,seeded} from '../../../src/game/common.js'
import {breakTile} from '../../../src/game/structure.js'

const round=x=>Math.round(x*1000)/1000
const xyz=v=>[v.x,v.y,v.z].map(round)
const live=rows=>rows.reduce((n,r)=>n+r.tiles.filter(t=>t.alive).length,0)
const input={origin:vec(3,66,96),dir:vec(0,0,-1).applyQuaternion(rot(-.28,-.335))}
function trial(script){
  const old=Math.random
  Math.random=seeded(10987)
  const a=new Arena()
  try{return script(a)}
  finally{a.dispose();Math.random=old}
}

// Make a 2x2 corner island by cutting the L beside it and its four
// bottom connections. This is a staged damage fixture, not weapon aim.
function island(a,depth,trim=0){
  const b=a.city.towers.find(b=>b.nx===5&&b.nz===5&&b.levels>=9)
  const floorCount=b.rows.length
  const gap=floorCount-depth-1
  const lost=[]
  const cut=(row,tile)=>{if(breakTile(row,tile))lost.push(tile)}
  const cap=b.rows.slice(gap+1),seam=b.rows[gap]
  for(const row of cap)for(const t of row.tiles)
    if((t.i===2&&t.j<2)||(t.j===2&&t.i<2))cut(row,t)
  for(const t of cap.at(-1).tiles.filter(t=>t.i<2&&t.j<2).slice(0,trim))cut(cap.at(-1),t)
  const pads=seam.tiles.filter(t=>t.i<2&&t.j<2)
  const last=pads.pop()
  for(const t of pads)cut(seam,t)
  a.wound(b,lost,last.p,'cut')
  const pendingBefore=!!b.failure
  a.cut({obj:b,p:last.p.clone(),row:seam,tile:last,normal:vec(0,1,0)},vec(0,-1,0))
  const pendingAfter=!!b.failure
  const intactPaths=seam.tiles.filter((t,i)=>t.alive&&cap.every(row=>row.tiles[i].alive)).length
  const saved=live(cap)
  const initialLoad=seam.load/seam.capacity
  a.rebuild()
  for(let i=0;i<24;i++)a.step(stepSize,{...input,fire:false,weapon:0})
  const falling=a.falling.find(s=>s.tower===b)
  return {buildingXZ:[b.x,b.z],floorCount,depth,trim,disconnectedBays:depth*4-trim,
    retainedLoadFraction:round(initialLoad),intactPaths,pendingBefore,pendingAfter,
    remainingInCap:saved,standingFloors:b.rows.length,fallingBays:falling?live(falling.layers):0,
    cappedFloorsScored:a.score.floors}
}

// Production opening with two Impulse shots then an untouched pause to
// let both bearings engage. All camera coordinates below are scripted.
function lodged(a,kind){
  const target=a.physics.ray(input.origin,input.dir).obj
  for(let i=0;i<294;i++)a.step(stepSize,{...input,weapon:0,fire:i<36})
  const s=a.falling.find(o=>o.tower===target)
  if(!s?.hanging)throw Error('Missing opening contact')
  const h=s.hanging
  const out={layers:s.layers.length,live:live(s.layers),adjacentScars:h.other.rows.reduce((n,r)=>n+r.scar,0),
    firstBearing:h.foot.cells.length,secondBearing:h.end.cells.length}
  const before=s.p.clone()
  for(let i=0;i<20;i++)a.step(stepSize,{...input,weapon:0,fire:false})
  out.drift=round(s.p.distanceTo(before))
  function view(sign,seam){
    const aim=vec(seam?s.s.x*.5-.035:0,0,sign*s.s.z*.5)
    aim.y=seam?H*Math.floor(s.layers.length/2)-s.s.y*.5:0
    const dir=vec(0,0,-sign).applyQuaternion(s.q)
    const origin=aim.applyQuaternion(s.q).add(s.p).addScaledVector(dir,-2)
    return {origin,dir}
  }
  if(kind==='rounds'){
    const screen=[1,-1].map(sign=>view(sign,true)).find(v=>a.physics.ray(v.origin,v.dir,3)?.obj===s)
    if(!screen)throw Error('Cannot see corner')
    out.origin=xyz(screen.origin)
    out.dir=xyz(screen.dir)
    out.hits=[]
    for(let i=1;i<=58&&s.body;i++){
      const n=s.chips
      a.step(stepSize,{...screen,weapon:4,fire:true})
      if(s.chips!==n)out.hits.push({tick:i,chips:round(s.chips),live:live(s.layers),
        foot:round(h.foot.reserve),end:round(h.end.reserve),stillInScene:!!s.body})
    }
  }else if(kind==='support'){
    a.blast(h.at,9.65,h.normal.clone().negate())
    a.step(stepSize,{...input,weapon:0,fire:false})
    out.released=!s.hanging
    for(let i=0;i<300;i++)a.step(stepSize,{...input,weapon:0,fire:false})
    out.pilesFromTarget=a.ruins.filter(r=>r.materials.some(m=>m.tower===target)).length
    out.colliders=a.physics.scene.colliders.len()
    out.tracked=a.physics.targets.size
  }else{
    const screen=[1,-1].map(sign=>view(sign,false)).find(v=>a.physics.ray(v.origin,v.dir,3)?.obj===s)
    if(!screen)throw Error('Cannot see side')
    out.origin=xyz(screen.origin)
    out.dir=xyz(screen.dir)
    // Controlled radial blasts. The further test is first and does not
    // move time forward before repeating it 2 cm closer to the same face.
    const point=a.physics.ray(screen.origin,screen.dir,3).p
    for(const d of [1.01,.99]){
      a.blast(point.clone().addScaledVector(screen.dir,-d),9.65)
      out['at'+d]={active:!!s.body,live:live(s.layers),chips:s.chips}
    }
  }
  out.stillInScene=a.falling.includes(s)
  out.looseSections=[...a.rubble].filter(o=>o.kind==='section'&&o.originTower===target).length
  out.solidPiles=a.ruins.length
  return out
}

await Physics.ready()
const results={}
for(const trim of [4,3,0])results['island'+(16-trim)]=trial(a=>island(a,4,trim))
for(const kind of ['rounds','blasts','support'])results[kind]=trial(a=>lodged(a,kind))
console.log(JSON.stringify(results,null,2))
