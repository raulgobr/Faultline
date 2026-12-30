import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded,H,MAT} from '../src/game/common.js'
import {district,makeTower} from '../src/game/district.js'
import {BlockMap,MAP,SURFACE} from '../src/render/block-map.js'
import {LightSchedule,GRID,layerHeight,layerAt} from '../src/render/city-light-schedule.js'

const block=(x=28,z=28,storeys=6,style=0)=>makeTower(x,z,6,6,storeys,style,seeded(3),7)
const arena=(towers,extra={})=>({city:{towers,fixed:[]},revision:1,...extra})
const texel=(x,z)=>(Math.floor(z)-MAP.top)*MAP.width+Math.floor(x)-MAP.left
const heightAt=(map,x,z,level=0)=>{
  const w=MAP.width>>level,i=(Math.floor(z)-MAP.top>>level)*w+(Math.floor(x)-MAP.left>>level)
  return map.levels[level][i*2]
}
const kindAt=(map,x,z)=>map.facade[texel(x,z)*2]>>>24

test('the block map stores roofs, streets, water and both islands without a bank switch',()=>{
  const map=new BlockMap(),city=district()
  const changes=map.update({city,bridges:city.bridges,revision:1})
  assert.equal(changes.length,1)
  assert.deepEqual(changes[0],{x0:0,z0:0,x1:MAP.width,z1:MAP.depth})
  const roof=city.towers.find(b=>b.z<-400),near=city.towers.find(b=>b.x===28&&b.z===28)
  assert.ok(heightAt(map,roof.x,roof.z)>=roof.top-.01)
  assert.ok(heightAt(map,near.x-near.w*.4,near.z)>=near.top-.01)
  assert.ok(kindAt(map,near.x,near.z)>=SURFACE.PLAIN)
  assert.equal(heightAt(map,0,30),0)
  assert.equal(kindAt(map,3.2,30.2),SURFACE.ROAD)
  assert.equal(kindAt(map,9.5,30.5),SURFACE.PAVING)
  assert.ok(heightAt(map,-200,-350)<-3)
  assert.equal(kindAt(map,-200,-350),SURFACE.WATER)
})

test('partial demolition lowers single bays, leaves the neighbours and reports only the footprint',()=>{
  const b=block(),run=arena([b]),map=new BlockMap()
  map.update(run)
  const first=b.rows[0].tiles[1].p,second=b.rows[0].tiles[2].p
  assert.ok(Math.abs(heightAt(map,first.x,first.z)-(b.base+6*H))<.01)
  assert.equal(map.update(run).length,0)
  run.revision++
  assert.equal(map.update(run).length,0,'a revision without a changed silhouette costs no upload')
  b.rows[5].tiles[1].alive=false
  run.revision++
  const changes=map.update(run)
  assert.equal(changes.length,1)
  assert.ok(changes[0].x1-changes[0].x0<=36&&changes[0].z1-changes[0].z0<=36)
  assert.ok(Math.abs(heightAt(map,first.x,first.z)-(b.base+5*H))<.01)
  assert.ok(Math.abs(heightAt(map,second.x,second.z)-(b.base+6*H))<.01)
  b.rows=[]
  b.crown=[]
  run.revision++
  map.update(run)
  assert.equal(heightAt(map,first.x,first.z),0)
  assert.ok(kindAt(map,first.x,first.z)<SURFACE.PLAIN)
})

test('each level of the height pyramid holds the highest roof below it, also after damage',()=>{
  const tall=block(28,28,12),low=block(-28,28,4),run=arena([tall,low]),map=new BlockMap()
  map.update(run)
  for(const row of tall.rows.splice(7))for(const t of row.tiles)t.alive=false
  tall.crown=[]
  run.revision++
  map.update(run)
  for(let level=1;level<MAP.levels;level++){
    const w=MAP.width>>level,d=MAP.depth>>level,fine=map.levels[level-1],coarse=map.levels[level]
    let same=true
    for(let z=0;z<d&&same;z++)for(let x=0;x<w;x++){
      const at=(i,j)=>fine[((z*2+j)*w*2+x*2+i)*2]
      if(coarse[(z*w+x)*2]!==Math.max(at(0,0),at(1,0),at(0,1),at(1,1))){same=false;break}
    }
    assert.ok(same,'level '+level)
  }
  assert.ok(Math.abs(heightAt(map,28,28,6)-(tall.base+7*H))<.01)
})

test('facade words carry colour, style, tenement brick and the corner that lines up the windows',()=>{
  const b=block(28,28,6,3),run=arena([b]),map=new BlockMap()
  map.update(run)
  const i=texel(b.x-b.w*.5+3.2,b.z)*2
  assert.equal(map.facade[i]>>>24,SURFACE.TOWER+3)
  const corner=map.facade[i+1]
  assert.ok(Math.abs((corner&16383)/32+MAP.left-(b.x-b.w*.5))<.05)
  assert.ok(Math.abs((corner>>>14&16383)/16+MAP.top-(b.z-b.d*.5))<.07)
  const brick=district().towers.find(t=>t.residential),city=new BlockMap()
  city.update(arena([brick]))
  assert.ok(city.facade[texel(brick.x-brick.w*.45,brick.z-brick.d*.45)*2]>>>24&SURFACE.BRICK)
  const pane=brick.rows[1].tiles[0].parts.find(a=>a.mat>=MAT.FACADE&&a.mat<MAT.ROOF)
  const red=(pane.color>>16&255)/255,stored=(city.facade[texel(brick.x-brick.w*.45,brick.z-brick.d*.45)*2]&255)/255
  assert.ok(Math.abs(stored*stored-((red+.055)/1.055)**2.4)<.02)
})

test('a new city replaces every trace of the previous one',()=>{
  const map=new BlockMap(),b=block()
  map.update(arena([b]))
  assert.equal(map.update(arena([])).length,1)
  assert.equal(heightAt(map,b.x,b.z),0)
})

test('light layers are close together near the street and cover the tallest crowns',()=>{
  assert.ok(layerHeight(0)<1.3&&layerHeight(1)-layerHeight(0)<2.6)
  assert.ok(layerHeight(GRID.layers-1)>150)
  for(let i=0;i<GRID.layers;i++)assert.ok(Math.abs(layerAt(layerHeight(i))-i)<1e-6)
  for(let i=2;i<GRID.layers;i++)
    assert.ok(layerHeight(i)-layerHeight(i-1)>layerHeight(i-1)-layerHeight(i-2))
})

const drain=(schedule,eye,limit=20000,batch=8)=>{
  let frames=0
  while(schedule.pick(batch,eye).length&&++frames<limit);
  return frames
}
test('a fresh city lights every block, then the volume costs nothing',()=>{
  const s=new LightSchedule(),eye={x:0,z:0},seen=new Set()
  for(let i=0;i<GRID.blocks/8;i++)for(const job of s.pick(8,eye)){
    assert.equal(job.weight,1)
    seen.add(job.x+','+job.z)
  }
  assert.equal(seen.size,GRID.blocks)
  assert.ok(drain(s,eye)<20000)
  assert.equal(s.pick(8,eye).length,0)
})

test('a collapse refreshes its surroundings first, blends, and leaves distant blocks alone',()=>{
  const s=new LightSchedule(),eye={x:0,z:0}
  drain(s,eye)
  const rect={x0:28-16-MAP.left,x1:28+16-MAP.left,z0:28-16-MAP.top,z1:28+16-MAP.top}
  s.disturb([rect],{x:-.13,y:.94,z:.37})
  const jobs=s.pick(4,eye),centre=job=>[(job.x+.5)*GRID.block*GRID.cell+MAP.left,(job.z+.5)*GRID.block*GRID.cell+MAP.top]
  assert.equal(jobs.length,4)
  for(const job of jobs){
    const [x,z]=centre(job)
    assert.ok(Math.hypot(x-28,z-28)<150)
    assert.ok(job.weight>0&&job.weight<.5,'old light fades into new light')
  }
  let work=jobs.length,list
  while((list=s.pick(4,eye)).length){
    work+=list.length
    for(const job of list)assert.ok(Math.hypot(centre(job)[0]-28,centre(job)[1]-28)<260)
  }
  assert.ok(work>40)
})

test('repeated damage in the same place never starves or restarts the blend from nothing',()=>{
  const s=new LightSchedule(),eye={x:28,z:28}
  drain(s,eye)
  const rect={x0:270,x1:290,z0:790,z1:810}
  let residual=1
  for(let i=0;i<60;i++){
    if(i%5===0)s.disturb([rect],{x:0,y:1,z:0})
    for(const job of s.pick(6,eye))if(job.x===Math.floor(280/64)&&job.z===Math.floor(800/64))residual*=1-job.weight
  }
  assert.ok(residual<.1)
})
