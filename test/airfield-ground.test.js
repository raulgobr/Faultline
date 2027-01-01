import assert from 'node:assert/strict'
import test from 'node:test'
import {MAT as M} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {Meadow} from '../src/game/meadow.js'
import {HALF_LANE,HOLD,LANES,RUNWAYS,SERVICE,STANDS,TURN} from '../src/game/airfield-plan.js'
import {FIELD_GROUND,onRunway,openGrass,pavementAt} from '../src/game/areas/airfield-ground.js'

// The ground of the large airport: one layer of tiles, and a plan that says what is
// paved. The shader draws the same plan, see render/materials/airfield-plan.js.
const areas=['airport','concourse','cargo','airfield'],city=district({areas})
const tiles=city.fixed.filter(a=>a.mat===M.ROAD&&a.param===FIELD_GROUND)
const tileAt=(x,z)=>tiles.filter(a=>Math.abs(a.p.x-x)<a.s.x/2&&Math.abs(a.p.z-z)<a.s.z/2)

test('few large tiles cover the whole field once, at one height',()=>{
  assert.ok(tiles.length>80&&tiles.length<160,tiles.length+' tiles')
  assert.ok(tiles.every(a=>a.solid&&a.s.x<=128&&a.s.z<=128&&Math.abs(a.p.y+a.s.y/2-.25)<1e-6))
  for(let x=-985.3;x<990;x+=61.7)for(let z=811.4;z<1440;z+=37.9)assert.equal(tileAt(x,z).length,1,`${x}, ${z}`)
  // Nothing else lies on a runway: every mark on it is painted by the shader.
  const layers=city.fixed.filter(a=>!tiles.includes(a)&&a.s.x*a.s.z>4&&a.p.y+a.s.y/2>.2&&a.p.y<3&&onRunway(a.p.x,a.p.z))
  assert.equal(layers.length,0,layers.length+' parts on the runways')
})

test('whoever follows the painted lines keeps all wheels on the paving',()=>{
  const wheels=6.5,hard=(x,z)=>Math.min(...[[wheels,0],[-wheels,0],[0,wheels],[0,-wheels]].map(([a,b])=>-pavementAt(x+a,z+b).hard))
  for(const {id,axis,at,from,to} of LANES)for(let t=from;t<=to;t+=4)
    assert.ok(hard(axis?t:at,axis?at:t)>0,`${id} at ${t}`)
  // The curve from a crossing into taxiway A, and from the runway into the crossing.
  for(const x of [-560,-200,200,560])for(const z of [952,1204])for(const s of [-1,1])for(let a=0;a<=Math.PI/2;a+=.1)
    assert.ok(hard(x+s*TURN*(1-Math.sin(a)),z+TURN*(1-Math.cos(a)))>0,`curve at ${x}, ${z}`)
  // H2 meets taxiway A close to its end, so the corner there is a small one and not a
  // large one that is cut off.
  assert.ok(pavementAt(-919,938).lane<0&&pavementAt(-931,939).lane>0)
  for(const {x,z} of STANDS)assert.ok(pavementAt(x,z).hard<-8,'a stand on grass at '+x)
  for(const r of SERVICE)for(let t=r.from;t<=r.to;t+=3)assert.ok(pavementAt(r.axis?t:r.at,r.axis?r.at:t).hard<=0,`road at ${t}`)
})

test('beside the runways lies grass, and blades grow there up to the edge',()=>{
  for(const {z,x0,x1} of RUNWAYS){
    assert.ok(onRunway(0,z)&&onRunway(x1-1,z-22)&&!onRunway(x0-1,z)&&!onRunway(0,z+23))
    assert.ok(pavementAt(20,z+40).hard>5)
  }
  assert.ok(pavementAt(-560,1064-HOLD).lane<-HALF_LANE+.1)
  const cut=openGrass({x0:0,x1:4,z0:1092,z1:1096,y:.25}),area=cut.reduce((n,r)=>n+(r.x1-r.x0)*(r.z1-r.z0),0)
  assert.ok(cut.length===1&&Math.abs(area-8)<1.1,area+' m2 of grass')
  const meadow=new Meadow(city),cell=(x,z)=>meadow.cell(Math.floor(x/4),Math.floor(z/4))
  assert.ok(cell(20,1110)?.rects.length===1&&!cell(20,1064)&&!cell(60,740))
})
