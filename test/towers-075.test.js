import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {bayLoad} from '../src/game/masonry.js'
import {blastExposure,breakTile,chipSection,detachUnsupported,shear,weakestJoint} from '../src/game/structure.js'
import {H,vec,rot,seeded} from '../src/game/common.js'

await Physics.ready()
const tower=()=>makeTower(84,-140,5,5,10,1,seeded(10),12)
const live=rows=>rows.reduce((n,r)=>n+r.tiles.length-r.scar,0)
const view={origin:vec(3,66,96),dir:vec(0,0,-1).applyQuaternion(rot(-.28,-.335))}
function isolate(b,trim){
  const removed=[]
  const cut=(row,t)=>{if(breakTile(row,t))removed.push(t)}
  const corner=t=>t.i<2&&t.j<2
  for(const row of b.rows.slice(6))for(const t of row.tiles)
    if((t.i===2&&t.j<2)||(t.j===2&&t.i<2))cut(row,t)
  const roof=b.rows[9]
  for(const t of roof.tiles.filter(corner).slice(0,trim))cut(roof,t)
  const supports=b.rows[5].tiles.filter(corner)
  const last=supports.pop()
  for(const t of supports)cut(b.rows[5],t)
  return {removed,last}
}

test('TOW-01 a detached corner does not carry the remaining 17 support paths away',()=>{
  for(const trim of [4,3,0]){
    const b=tower(),{removed,last}=isolate(b,trim)
    assert.equal(detachUnsupported(b,removed).length,0)
    assert.ok(!weakestJoint(b))
    breakTile(b.rows[5],last)
    const islands=detachUnsupported(b,[last])
    assert.equal(islands.length,1)
    assert.equal(islands[0].length,16-trim)
    assert.equal(live(b.rows.slice(6)),68)
    assert.ok(!weakestJoint(b)&&!b.unsupported)
    const seam=b.rows[5]
    for(const t of seam.tiles)breakTile(seam,t)
    assert.equal(detachUnsupported(b,[]).length,0)
    const joint=weakestJoint(b)
    assert.ok(joint.row===seam)
    const span=shear(b,joint,vec(84,22,-140))
    assert.equal(live(span.layers),68)
    assert.equal(b.rows.length,5)
  }
})

test('TOW-01 the 13-bay corner passes its volume to falling rubble without floor credit',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(b=>b.x===84&&b.z===-140)
  const {removed,last}=isolate(b,3)
  a.wound(b,removed,last.p,'cut')
  const bays=b.rows.slice(6).flatMap(r=>r.tiles.filter(t=>t.alive&&t.i<2&&t.j<2))
  const expected=bays.reduce((n,t)=>n+bayLoad(b,t).volume,0)
  assert.equal(bays.length,13)
  a.cut({obj:b,p:last.p.clone(),row:b.rows[5],tile:last,normal:vec(0,1)},vec(0,-1))
  a.rebuild()
  const slabs=[...a.rubble].filter(o=>o.masonry?.tower===b)
  assert.ok(slabs.length>0&&slabs.length<=12&&slabs.every(o=>o.body.isDynamic()))
  assert.ok(Math.abs(slabs.reduce((v,o)=>v+o.masonry.volume,0)-expected)<1e-6)
  const y=slabs[0].p.y
  for(let n=0;n<24;n++)a.step(stepSize,view)
  assert.ok(slabs[0].p.y<y)
  assert.equal(b.rows.length,10)
  assert.equal(live(b.rows.slice(6)),68)
  assert.equal(a.score.floors,0)
})

test('TOW-01 unloading a marginal joint during its warning cancels the stale shear',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const b=a.city.towers.find(b=>b.x===84&&b.z===-140)
  const {removed,last}=isolate(b,0)
  const row=b.rows[4]
  for(const k of [0,1,2,4,5,6,7,17,18,19,20,21]){
    const tile=row.tiles[k]
    if(breakTile(row,tile))removed.push(tile)
  }
  a.wound(b,removed,row.tiles[0].p,'cut')
  assert.ok(b.failure?.joint.row===row)
  const warnedUntil=b.failure.at
  a.cut({obj:b,p:last.p.clone(),row:b.rows[5],tile:last,normal:vec(0,1)},vec(0,-1))
  a.rebuild()
  assert.ok(!weakestJoint(b))
  assert.ok(!b.failure)
  for(let i=0;i<24;i++)a.step(stepSize,view)
  assert.ok(a.time>warnedUntil)
  assert.equal(b.rows.length,10)
  assert.equal(a.score.floors,0)
})

function released(){
  const b=tower(),row=b.rows[4]
  for(const t of row.tiles)breakTile(row,t)
  const s=shear(b,weakestJoint(b),vec(b.x+8,18,b.z))
  s.q.setFromAxisAngle(s.axis,.51)
  s.p.add(vec(0,25,11))
  return s
}
const world=(s,p)=>p.clone().applyQuaternion(s.q).add(s.p)

test('TOW-02 repeated rounds weaken only the struck bay in the rotated section',()=>{
  const s=released(),row=s.layers[1],a=row.tiles[0],b=row.tiles[24]
  const hit=t=>chipSection(s,world(s,t.p.clone().sub(s.center)),3.8,vec(1),true)
  for(let n=0;n<2;n++){hit(a);hit(b)}
  assert.ok(a.alive&&b.alive&&a.boreHits===2&&b.boreHits===2)
  assert.equal(hit(a).length,1)
  assert.ok(!a.alive&&b.alive)
  assert.equal(row.scar,1)
})

test('TOW-02 a through-cut releases the separated material and keeps the supported part',()=>{
  const s=released(),islands=[]
  const pad=mate=>({cells:[{tile:{alive:true},mate}]})
  const retained=s.layers[0]
  s.hanging={foot:pad(retained.tiles[0]),end:pad(retained.tiles[24])}
  const row=s.layers[1]
  for(const t of row.tiles){
    const p=world(s,t.p.clone().sub(s.center))
    chipSection(s,p,2,null,false,islands)
  }
  assert.equal(islands.length,1)
  assert.equal(islands[0].length,75)
  assert.equal(live(s.layers),25)
  assert.ok(retained.tiles.every(t=>t.alive))
  assert.equal(s.hulls.length,1)
  assert.equal(s.hulls[0].s.y,H)
})

test('TOW-02 rounds chip a falling section without stopping it, a blast takes a bite out of it',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  for(let i=0;i<112;i++)a.step(stepSize,{...view,weapon:0,fire:i<36})
  const s=a.falling.toSorted((p,q)=>q.bays-p.bays)[0]
  assert.ok(s?.body&&!s.hanging)
  const before=live(s.layers),fall=s.velocity.y
  // Follow one corner bay of the moving section with the light cannon.
  for(let i=0;i<30&&s.body&&s.chips<3;i++){
    const at=world(s,vec(s.s.x*.5-1,s.s.y*.5-6,s.s.z*.5)),origin=at.clone().add(vec(0,0,2))
    a.step(stepSize,{origin,dir:vec(0,0,-1),weapon:4,fire:true})
  }
  assert.ok(s.chips>=1&&s.body&&s.velocity.y<fall)
  assert.ok(live(s.layers)>=before-9)
  const left=live(s.layers)
  a.blast(world(s,vec(0,0,s.s.z*.5)),9.65,vec(0,0,-1))
  a.step(stepSize,view)
  assert.ok(live(s.layers)<left)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('TOW-03 independent radial blasts either side of one metre remove the same bays',()=>{
  function strike(distance){
    const s=released()
    const p=world(s,vec(0,0,s.s.z*.5+distance))
    const arena={city:{towers:[]},falling:[s],emit(){},shock(){},rebuild(){}}
    s.damage=(at,radius)=>chipSection(s,at,radius).length
    Arena.prototype.blast.call(arena,p,9.65)
    return s.layers.flatMap(r=>r.tiles.map(t=>t.alive))
  }
  const first=strike(.99),next=strike(1.01)
  assert.ok(first.some(alive=>!alive)&&first.some(Boolean))
  assert.deepEqual(next,first)
  assert.ok(strike(9.66).every(Boolean))
  const s=released()
  assert.equal(blastExposure(s,world(s,vec()),2),1)
  chipSection(s,world(s,vec()),2)
  assert.equal(blastExposure(s,world(s,vec()),1.9),0)
})
