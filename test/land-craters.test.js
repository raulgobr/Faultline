import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {Craters} from '../src/game/craters.js'
import {CraterMesh} from '../src/game/crater-mesh.js'
import {Physics} from '../src/game/physics.js'
import {CENTRAL,EAST,FIELD,FIELD_EAST,FIELD_WEST,HILLS,LANDS,MERIDIAN,NORTH,NORTH_CAUSEWAY,NORTH_DAM,PINEWOOD,SOUTH,WEST,WOOD_ROAD,flatAt,landAt} from '../src/game/world.js'

await Physics.ready()
const down=vec(0,-1,0)
function ground(t){
  const ph=new Physics(),c=new Craters({physics:ph,city:{towers:[]}})
  t.after(()=>ph.dispose())
  ph.expandHarbor()
  return {ph,c}
}
// Looks straight down on a lattice around a place. `gaps` are points of the flat
// land without any floor, `off` those where the floor is not where heightAt() says.
// The open country beside it has heights and craters of its own.
function survey({ph,c},x,z,r=20){
  const out={gaps:0,off:0,low:0,n:0},from=vec()
  for(let u=x-r+.013;u<=x+r;u+=.5)for(let v=z-r+.017;v<=z+r;v+=.5){
    if(!flatAt(u,v))continue
    out.n++
    const hit=ph.ray(from.set(u,6,v),down,30)
    if(!hit){out.gaps++;continue}
    if(Math.abs(hit.p.y-(c.heightAt(u,v)??0))>.01)out.off++
    out.low=Math.min(out.low,hit.p.y)
  }
  return out
}

test('a meteor digs into every flat piece and every road, and the floor is where the field says',t=>{
  for(const land of LANDS)if(land!==CENTRAL){
    const s=ground(t),x=(land.left+land.right)*.5+3,z=(land.top+land.bottom)*.5
    assert.ok(s.c.hit(vec(x,0,z),17,true),land.id)
    const {gaps,off,low}=survey(s,x,z)
    assert.ok(gaps===0&&off===0&&low< -2.5,`${land.id}: ${gaps} gaps, ${off} off, ${low} deep`)
  }
})

test('a crater where a dam meets its shore leaves no hole and goes on across the seam',t=>{
  for(const [x,z] of [[56,NORTH.top],[56,HILLS.bottom],[WEST.right,504],[SOUTH.left,504],[SOUTH.right,504],[EAST.left,504]])for(const side of [-1,1]){
    const s=ground(t),along=x===56?[0,side]:[side,0]
    assert.ok(s.c.hit(vec(x+along[0],0,z+along[1]),17,true),`${x},${z}`)
    const {gaps,off,low}=survey(s,x,z)
    assert.ok(gaps===0&&off===0&&low< -2.5,`${x},${z}: ${gaps} gaps, ${off} off, ${low} deep`)
    // No wall is left standing on the line itself.
    assert.ok(s.c.heightAt(x,z)< -1.5,`${x},${z}: ${s.c.heightAt(x,z)} on the seam`)
    assert.equal(s.ph.targets.size+1,s.ph.scene.colliders.len())
  }
})

// The airport touches its old field, both shores and the runways, a road in the
// country its village, a causeway the new town.
test('where flat pieces touch, a crater goes through the seam, and no pillar is left at a corner',t=>{
  for(const [x,z] of [[SOUTH.left,700],[SOUTH.right,640],[-640,WEST.bottom],[640,EAST.bottom],[-600,FIELD.top],[0,FIELD.top],
    [SOUTH.left,FIELD.top],[SOUTH.right,FIELD.top],[WOOD_ROAD.left,-1008],[NORTH_CAUSEWAY.right,-168]]){
    const s=ground(t)
    assert.ok(s.c.hit(vec(x+2,0,z+1),17,true),`${x},${z}`)
    const {gaps,off,low}=survey(s,x,z)
    assert.ok(gaps===0&&off===0&&low< -2.5,`${x},${z}: ${gaps} gaps, ${off} off, ${low} deep`)
    assert.ok(s.c.heightAt(x,z)< -1.5,`${x},${z}: ${s.c.heightAt(x,z)} where they meet`)
  }
  assert.ok([FIELD_WEST,FIELD_EAST,MERIDIAN,PINEWOOD].every(l=>LANDS.includes(l)))
})

test('two craters, one on each side of a seam, keep their own ground',t=>{
  const s=ground(t)
  assert.ok(s.c.hit(vec(56,0,-725),17,true)&&s.c.hit(vec(56,0,-757),17,true))
  const {gaps,off}=survey(s,56,-741,34)
  assert.ok(gaps===0&&off===0,`${gaps} gaps, ${off} off`)
  assert.ok(s.c.heightAt(56,-725)< -2&&s.c.heightAt(56,-757)< -2)
})

test('the painted street opens above a crater on every land, and nowhere else',t=>{
  const {c}=ground(t),mesh=new CraterMesh(),places=[[56,-504],[-600,300],[600,-520],[0,790],[-290,-1120],[400,-870],[56,-800],[-380,504],[0,0]]
  for(const [x,z] of places)assert.ok(c.hit(vec(x,0,z),17,true),`${x},${z}`)
  assert.ok(mesh.update(c))
  for(const [x,z] of places)assert.ok(mesh.covers(x+.3,z+.3),`${x},${z}`)
  for(const [x,z] of [[0,-504],[-600,0],[600,300],[56,-900],[2000,0],[0,-3000]])assert.ok(!mesh.covers(x,z),`${x},${z}`)
  // Every opened triangle of the field has its hole, no intact one has.
  for(const p of c.patches.values())for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const x=p.x+i+.25,z=p.z+j+.25
    if(landAt(x,z)!==landAt((p.area.left+p.area.right)*.5,(p.area.top+p.area.bottom)*.5))continue
    const cut=Math.max(c.maskAt(p.x+i,p.z+j),c.maskAt(p.x+i+1-1e-7,p.z+j),c.maskAt(p.x+i,p.z+j+1-1e-7))
    if(Math.abs(cut)<1e-5)continue
    assert.ok(mesh.covers(x,z),`${x},${z}: ${cut}`)
  }
  assert.ok(NORTH_DAM.top===HILLS.bottom)
})
