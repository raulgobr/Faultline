import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeded,vec,part,MAT,H} from '../src/game/common.js'
import {district,makeTower} from '../src/game/district.js'
import {EAST} from '../src/game/world.js'
import {BlockMap,MAP,SURFACE} from '../src/render/block-map.js'
import {hash12,wallOf} from '../src/render/block-walls.js'
import {LightSchedule,GRID,layerHeight,layerAt} from '../src/render/city-light-schedule.js'
import {CityLight} from '../src/render/city-light.js'
import {Environment} from '../src/render/environment.js'
import {FRAME_FLOATS} from '../src/render/frame.js'
import {RenderContext} from '../src/render/gl.js'
import {fakeGL} from './helpers/webgl.js'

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

test('facade words carry wall colour, style, brick and the corner that lines up the windows',()=>{
  const b=block(28,28,6,2),run=arena([b]),map=new BlockMap()
  map.update(run)
  const i=texel(b.x-b.w*.5+3.2,b.z)*2
  assert.equal(map.facade[i]>>>24,SURFACE.TOWER+2)
  const corner=map.facade[i+1]
  assert.ok(Math.abs((corner&65535)/32+MAP.left-(b.x-b.w*.5))<.05)
  assert.ok(Math.abs((corner>>>16)/16+MAP.top-(b.z-b.d*.5))<.07)
  // Stone keeps the authored colour of the building.
  const red=(((b.shade>>16&255)/255+.055)/1.055)**2.4,stored=(map.facade[i]&255)/255
  assert.ok(Math.abs(stored*stored-red*.9)<.02)
  const brick=district().towers.find(t=>t.residential),city=new BlockMap()
  city.update(arena([brick]))
  const paint=city.facade[texel(brick.x-brick.w*.45,brick.z-brick.d*.45)*2]
  assert.ok(paint>>>24&SURFACE.BRICK)
  assert.ok((paint&255)>(paint>>>16&255)*1.3,'brick walls are red, not the colour of the stone trim')
})

test('buildings of one style differ, and always look the same',()=>{
  const grey=[.3,.3,.3],curtain=Array.from({length:40},(_,index)=>wallOf({style:0,index},grey))
  assert.ok(new Set(curtain.map(w=>w.kind)).size===4,'three or four windows a bay, low or high sills')
  assert.ok(new Set(curtain.map(w=>w.paint[0]>.3)).size===2,'bright and dark metal')
  assert.deepEqual(wallOf({style:3,index:9},grey),wallOf({style:3,index:9},grey))
  for(let style=0;style<6;style++)for(let index=0;index<109;index++){
    const {kind,paint}=wallOf({style,index},[.8,.7,.6])
    assert.ok(kind<128&&(kind&7)===style&&kind>=SURFACE.TOWER)
    assert.ok(paint.every(v=>v>.02&&v<.8))
  }
  // Reference values of hash12 as the graphics card computes it.
  let sum=0
  for(let i=0;i<109;i++)sum+=hash12(i,3.7)
  assert.ok(Math.abs(sum/109-.5)<.08)
})

test('street trees cover the pavement and carry their height, but never count as walls',()=>{
  const city=district(),map=new BlockMap()
  map.update({city,bridges:city.bridges,revision:1})
  const trees=city.props.filter(o=>o.kind==='tree')
  let covered=0
  for(const o of trees){
    const crown=o.parts[1],at=crown.p.clone().applyQuaternion(o.q).add(o.p),i=texel(at.x,at.z)*2
    if(map.facade[i]>>>24!==SURFACE.TREE)continue
    covered++
    assert.ok((map.facade[i+1]>>>24)/8>5)
    assert.equal(heightAt(map,at.x,at.z),0)
  }
  assert.ok(trees.length>100&&covered>trees.length*.97)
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

test('a small move of the sun blends every block and then comes to rest again',()=>{
  const s=new LightSchedule(),eye={x:0,z:0},seen=new Set()
  drain(s,eye)
  s.fade()
  let list=s.pick(8,eye)
  assert.ok(list.every(job=>job.weight>0&&job.weight<.5))
  for(let i=0;i<20000&&list.length;i++,list=s.pick(8,eye))for(const job of list)seen.add(job.x+','+job.z)
  assert.equal(seen.size,GRID.blocks)
  assert.equal(list.length,0)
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

// The module on a WebGL double that notes every call a browser would refuse.
function rig(quality=2){
  const gl=fakeGL(),ctx=new RenderContext(gl),environment=new Environment(ctx)
  ctx.upload(ctx.frameBuffer,new Float32Array(FRAME_FLOATS))
  environment.setLook('day')
  const light=new CityLight(ctx,environment),noon=vec(-.13,.94,.37).normalize()
  light.resize(640,360,quality)
  let time=0
  const step=(arena,more)=>{
    gl.draws.length=0
    light.update({arena,eye:vec(0,2,0),sun:noon,sunColor:[4,3.9,3.6],cut:false,time:time+=1/60,...more})
    return gl.draws.length
  }
  const settle=(arena,more)=>{
    let frames=0
    while(step(arena,more)&&++frames<3000)assert.ok(gl.draws.length<=4,'two passes a frame, two more for a new map')
    return frames
  }
  return {gl,light,step,settle}
}
test('closing a city drops the towers, spans and unfinished shores but can still erase their map',()=>{
  const {light,step}=rig(0),{map}=light
  const deck=Object.assign(part(0,0,-300,8,.2,16,0,MAT.ROAD),{standing:true})
  const run=arena([block()],{bridges:[{units:[deck],deck:[deck],revision:0}]})
  run.city.areas=[{land:EAST}]
  run.city.fixed.push(part(600,0,0,8,.2,16,0,MAT.ROAD))
  step(run)
  assert.ok(map.towers.length&&map.spans.length&&map.growing)
  assert.equal(kindAt(map,0,-300),SURFACE.DECK)
  map.rising[0].next() // Stop after the first write to the far shore.
  const far=texel(600,0)
  assert.notEqual(map.street[far]>>>24,SURFACE.WATER)
  light.release()
  assert.ok(!map.city&&!map.towers.length&&!map.spans.length&&!map.growing)
  step(arena([]))
  assert.equal(kindAt(map,0,-300),SURFACE.WATER)
  assert.equal(map.street[far]>>>24,SURFACE.WATER)
  assert.equal(heightAt(map,28,28),0)
})
test('a settled city draws nothing, and damage wakes the light for a few seconds',()=>{
  const b=block(),run=arena([b]),{gl,step,settle}=rig()
  assert.ok(step(run)>40,'the first picture already has settled light')
  assert.ok(settle(run)<1200)
  assert.equal(step(run),0)
  b.rows[5].tiles[1].alive=false
  run.revision++
  const frames=settle(run)
  assert.ok(frames>20&&frames<360,frames+' frames')
  assert.deepEqual(gl.errors,[])
})
test('a slow sun fades the light over, a new time of day replaces it at once',()=>{
  const run=arena([block()]),{gl,step,settle}=rig()
  step(run)
  settle(run)
  const later={sun:vec(-.115,.945,.37).normalize()},dusk={sun:vec(.8,.24,-.55).normalize(),sunColor:[4,2,1]}
  assert.equal(step(run,{sunColor:[4.01,3.9,3.6]}),0,'nobody sees a quarter of a percent')
  assert.ok(settle(run,later)>100)
  assert.ok(step(run,dusk)>40)
  assert.deepEqual(gl.errors,[])
})
test('a time of day that changes by itself never makes all light anew in one picture',()=>{
  const run=arena([block()]),{gl,light,step,settle}=rig(),look={to:{}}
  step(run)
  settle(run)
  const noon=vec(-.13,.94,.37).normalize(),dusk=vec(.8,.24,-.55).normalize(),sunColor=[0,0,0]
  let most=0
  for(let i=0;i<60;i++)most=Math.max(most,step(run,{look,sunColor:[4,3.9,3.6].map(v=>v*(1-i/60))}))
  // The sun moves while it is hidden. Its shade follows band by band, one picture after
  // the new shadow of the mountains.
  most=Math.max(most,step(run,{look,sun:dusk,sunColor}))
  assert.equal(light.band,0)
  most=Math.max(most,step(run,{look,sun:dusk,sunColor}))
  assert.equal(light.band,1)
  for(let i=0;i<20;i++)most=Math.max(most,step(run,{look,sun:dusk,sunColor}))
  for(let i=0;i<60;i++)most=Math.max(most,step(run,{look,sun:dusk,sunColor:[2,1.5,.8].map(v=>v*i/60)}))
  assert.ok(most<=4,most+' passes in one picture')
  const last={sun:dusk,sunColor:[2,1.5,.8]}
  assert.ok(step(run,last)<=4&&settle(run,last)>100,'and goes on until it has settled')
  assert.equal(step(run,last),0)
  // What the player chooses is still there at once.
  assert.ok(step(run,{sun:noon})>40)
  assert.deepEqual(gl.errors,[])
})
test('new land comes into sight within a moment, also while the light changes',()=>{
  const run=arena([block()]),{light,step,settle}=rig(1),{schedule}=light
  step(run)
  settle(run)
  assert.ok(!schedule.dark)
  const change=i=>step(run,{look:{to:{}},sunColor:[4,3.9,3.6].map(v=>v*Math.max(0,1-i/600))})
  for(let i=0;i<30;i++)change(i)
  for(let i=0;i<24;i++)schedule.age[i]=schedule.sweeps[i]=0
  let pictures=0
  while(schedule.dark&&pictures<900)change(30+pictures++)
  assert.ok(pictures>3&&pictures<30,pictures+' pictures')
})
test('while the light changes every block has its turn, and no picture takes on more than its share',()=>{
  for(const [quality,share] of [[1,3],[2,5]]){
    const run=arena([block()]),{light,step}=rig(quality),{schedule}=light,pick=schedule.pick.bind(schedule),turns=new Uint16Array(GRID.blocks)
    for(let i=0;i<300;i++)step(run)
    let most=0
    schedule.pick=(...a)=>{
      const jobs=pick(...a)
      most=Math.max(most,jobs.length)
      for(const j of jobs)turns[j.z*GRID.across+j.x]++
      return jobs
    }
    // One change of 45 seconds with thirty pictures in each.
    for(let i=0;i<1350;i++)step(run,{look:{to:{}},sunColor:[4,3.9,3.6].map(v=>v*Math.max(0,1-i/600))})
    assert.equal(most,share)
    // A turn takes a quarter of the old light away. Near ones come often, so the streets
    // around the player follow without steps.
    const here=turns[Math.floor(-MAP.top/64)*GRID.across+Math.floor(-MAP.left/64)]
    assert.ok(Math.min(...turns)>=2&&here>20,Math.min(...turns)+' turns far away, '+here+' here')
  }
})
test('low quality only keeps the map, and a better setting fills the volume before it is seen',()=>{
  const run=arena([block()]),{gl,light,step}=rig(0)
  assert.equal(step(run),2)
  assert.equal(step(run),0)
  light.resize(640,360,1)
  assert.ok(step(run)>40)
  assert.ok(step(run)<=2)
  assert.deepEqual(gl.errors,[])
})
