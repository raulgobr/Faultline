import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,PITCH,H,MAT as M} from '../src/game/common.js'
import {NORTH,northGrid,onNorthbank} from '../src/game/world.js'
import {district,intactParts} from '../src/game/district.js'
import {inscriptions,northAvenues,northStreets} from '../src/game/labels.js'
import {breakTile,pruneRoof} from '../src/game/structure.js'
import {light,updateSignals} from '../src/game/traffic.js'
import {Physics} from '../src/game/physics.js'

const city=district()
const buildings=city.towers.filter(b=>b.neighborhood==='Northbank')
const local=a=>onNorthbank(a.p.x,a.p.z)
const props=city.props.filter(local), fixed=city.fixed.filter(local)
const words=a=>a.mat===M.SIGN?inscriptions[a.param]:null
const site=name=>city.landmarks.find(a=>a.name===name)
const contains=(a,x,z)=>2*Math.abs(a.p.x-x)<a.s.x&&2*Math.abs(a.p.z-z)<a.s.z

test('Northbank occupies 24 walkable blocks with individually supported, non-overlapping buildings',t=>{
  assert.ok(city.expanded&&city.towers.length===109&&buildings.length===30)
  const parcels=new Set()
  for(const [index,b] of buildings.entries()){
    assert.ok(b.index===index+79&&b.nx<=6&&b.nz<=6&&b.levels>=2&&b.levels<=10)
    assert.ok(b.top===b.base+b.levels*H&&b.rows.length===b.floorsAtStart)
    assert.ok(Math.abs(b.x-PITCH*Math.round(b.x/PITCH))-b.w*.5>=7.5)
    assert.ok(Math.abs(b.z-PITCH*Math.round(b.z/PITCH))-b.d*.5>=7.5)
    for(const other of buildings.slice(0,index)){
      assert.ok(Math.abs(b.x-other.x)>(b.w+other.w)/2||Math.abs(b.z-other.z)>(b.d+other.d)/2)
    }
    for(const r of b.rows){
      assert.ok(r.tiles.length===b.nx*b.nz&&r.load===r.capacity)
      assert.ok(r.tiles.every(t=>t.alive&&t.slab&&t.parts.every(a=>!a.suite||a.suite%4096>0)))
    }
    const doors=b.rows[0].tiles.flatMap(t=>t.parts).filter(a=>a.mat===M.GLASS&&a.param===3)
    assert.ok(doors.length===4)
    parcels.add(Math.floor(b.x/PITCH)+','+Math.floor(b.z/PITCH))
  }
  for(const {x,z} of city.parks)if(onNorthbank(x,z))parcels.add(Math.floor(x/PITCH)+','+Math.floor(z/PITCH))
  t.diagnostic(`${props.length} Northbank street objects, ${fixed.length} landscape and road components`)
  assert.ok(parcels.size===24&&props.length<=360)
})

test('Northbank signals face real approach roads and the bridge reaches Tide Street without a raised obstruction',()=>{
  const lamps=props.filter(o=>o.kind==='lamp')
  assert.ok(lamps.length===117)
  updateSignals(lamps,12.5)
  for(let i=northGrid.left;i<=northGrid.right;i++)for(let j=northGrid.top;j<=northGrid.bottom;j++){
    const x=i*PITCH,z=j*PITCH
    const here=lamps.filter(a=>Math.abs(a.p.x-x)<12&&Math.abs(a.p.z-z)<12)
    assert.ok(here.length===4-(i===northGrid.left)-(i===northGrid.right)-
      (j===northGrid.top)-(j===northGrid.bottom&&i!==1))
    for(const o of here){
      const axis=Number(Math.abs(1-2*o.q.y*o.q.y)>.5)
      const state=light(12.5,axis,x,z)
      assert.ok(o.parts.some(a=>a.signal&&a.mat===M.GLOW&&a.param===state))
    }
  }
  const sidewalks=fixed.filter(a=>a.mat===M.PAVING),roads=fixed.filter(a=>a.mat===M.ROAD)
  for(let z=NORTH.bottom-.01;z>=-728;z-=.75)for(const x of [48.51,56,63.49]){
    assert.ok(roads.some(a=>contains(a,x,z)))
    assert.ok(!sidewalks.some(a=>contains(a,x,z)))
  }
  assert.ok(!props.some(a=>a.p.z>=-504&&Math.abs(a.p.x-56)<7.5))
})

test('Two hospital sites, two grocers and three parks have distinct signs and physical landmarks',()=>{
  const count=kind=>city.landmarks.filter(a=>a.kind===kind).length
  assert.ok(count('market')===2&&count('hospital')===2&&count('park')===3)
  for(const a of city.landmarks){
    assert.ok(onNorthbank(a.x,a.z)&&a.w>0&&a.d>0)
    if(a.kind!=='park')assert.ok(buildings.includes(a.tower)&&a.tower.use===a.kind)
  }
  const labels=new Set()
  for(const item of [...buildings.flatMap(b=>intactParts(b)),...props.flatMap(o=>o.parts.concat(o.streetDetail||[]))]){
    if(item.mat!==M.SIGN)continue
    assert.ok(words(item))
    labels.add(words(item))
  }
  for(const text of [...northAvenues,...northStreets,'NORTHBANK','EMERGENCY','URGENT CARE',
    'LINDEN GARDENS','FERRY COURTS','TIDEWALK PARK','FRESH','QUAY MARKET','HARBOR FOODS','PUBLIC LIBRARY']){
    assert.ok(labels.has(text),text)
  }
  const court=site('Ferry Courts')
  assert.ok(props.filter(o=>o.kind==='basket'&&Math.abs(o.p.x-court.x)<18&&Math.abs(o.p.z-court.z)<18).length===2)
  const garden=site('Linden Gardens')
  assert.ok(fixed.filter(a=>a.mat===M.GLASS&&Math.abs(a.p.x-garden.x)<18&&Math.abs(a.p.z-garden.z)<18).length===2)
})

test('Emergency signs and helipad markings detach with the actual damaged structural bays',()=>{
  const b=site('Northbank General').tower
  const copy=r=>({...r,tiles:r.tiles.map(t=>({...t}))})
  const testBuilding={...b,rows:b.rows.map(copy),crown:b.crown.slice()}
  const ground=testBuilding.rows[0], top=testBuilding.rows.at(-1)
  const door=ground.tiles.find(t=>t.parts.some(a=>words(a)==='EMERGENCY'))
  assert.ok(door&&breakTile(ground,door))
  assert.ok(!intactParts(testBuilding).some(a=>words(a)==='EMERGENCY'))
  const deck=testBuilding.crown.find(a=>a.mat===M.ROOF&&a.s.x>20)
  assert.ok(deck&&deck.cosmetic)
  const hole=top.tiles[2*b.nz+2]
  assert.ok(breakTile(top,hole))
  const detached=pruneRoof(testBuilding,top)
  assert.ok(detached.some(a=>a.mat===M.ROOF&&contains(a,hole.p.x,hole.p.z)))
  assert.ok(!testBuilding.crown.some(a=>a.mat===M.ROOF&&contains(a,hole.p.x,hole.p.z)))
  assert.ok(!testBuilding.crown.some(a=>a.mat===M.MARK&&contains(a,b.x-1,b.z-.44)))
})

test('Northbank medical canopy and pergola posts are solid while roof paint and open passage are clear',async t=>{
  await Physics.ready()
  const ph=new Physics()
  t.after(()=>ph.dispose())
  const hospital={...site('Northbank General').tower,kind:'tower'}
  ph.expandHarbor()
  ph.rebuild(hospital)
  const ground=hospital.rows[0]
  const bay=ground.tiles.find(a=>a.parts.some(p=>words(p)==='EMERGENCY'))
  const board=bay.parts.find(p=>words(p)==='EMERGENCY')
  const hit=ph.ray(board.p.clone().add(vec(0,0,4)),vec(0,0,-1),5)
  assert.ok(hit?.obj===hospital&&hit.tile===bay&&hit.row===ground)
  const down=vec(0,-1,0)
  const pad=ph.ray(vec(hospital.x+.2,hospital.top+2,hospital.z+.2),down,4)
  assert.ok(pad?.obj===hospital&&Math.abs(pad.p.y-hospital.top)<.005)
  const shade={...props.find(a=>a.kind==='shelter'&&a.p.z>-490&&a.hulls)}
  ph.mount(shade)
  const start=vec(shade.p.x,1.58,shade.p.z-4)
  assert.ok(!ph.ray(start,vec(0,0,1),8))
  const post=ph.ray(start.add(vec(4.37)),vec(0,0,1),8)
  assert.ok(post?.obj===shade)
})

test('Northbank trees remain attached to their trunk when only the fallback canopy is shown',()=>{
  const trees=props.filter(a=>a.kind==='tree')
  assert.ok(trees.length>100)
  for(const tree of trees){
    const trunk=tree.parts[0], canopy=tree.parts.find(a=>a.mat===M.TREE)
    const trunkEnd=trunk.p.y+trunk.s.y*(.77*.5-.115)
    assert.ok(canopy.p.y-canopy.s.y*.5<trunkEnd)
  }
})

test('Expanding the district preserves the original 79 addresses and every seeded street object',()=>{
  const old=district({expanded:false})
  assert.ok(!old.expanded&&!old.landmarks.length&&old.towers.length===79)
  for(const [i,b] of old.towers.entries()){
    const a=city.towers[i]
    assert.ok(a.x===b.x&&a.z===b.z&&a.nx===b.nx&&a.nz===b.nz&&a.levels===b.levels&&a.style===b.style)
    assert.ok(a.shade===b.shade&&a.crown.length===b.crown.length)
  }
  assert.ok(old.props.length+props.length===city.props.length)
  for(const [i,b] of old.props.entries()){
    const a=city.props[i]
    assert.ok(a.kind===b.kind&&a.p.equals(b.p)&&a.q.equals(b.q)&&a.parts.length===b.parts.length)
  }
})
