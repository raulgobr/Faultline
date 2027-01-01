import test from 'node:test'
import assert from 'node:assert/strict'
import {seeded,vec} from '../src/game/common.js'
import {BIOME,CELL,biomeAt,heightAt,terrainGrid} from '../src/game/terrain.js'
import {GOLDFIELD,WATER,flatAt} from '../src/game/world.js'
import {CROP,GRASS,NONE,WOOD} from '../src/game/wildfire-land.js'
import {createWildfire} from '../src/game/wildfire.js'

const STEP=1/60
// The fire alone, with a wind and rain of its own and without a city around it.
function country({wind=[0,0],rain=0,towers=[],blaze=null,forest=null}={}){
  const heard=[]
  const arena={time:0,random:seeded(4711),weather:{wind:vec(wind[0],0,wind[1]),rain,storm:0},physics:{steps:0},cars:[],objects:[],
    city:{towers},blaze,forest,award(p,n,kind){heard.push(['award',n,kind])},emit(kind,p,size,dir,obj){heard.push([kind,obj?.text??size])}}
  const fire=createWildfire(arena,null)
  fire.watch.air.wait=fire.watch.air.rest=Infinity // flying boats and helicopter have tests of their own
  const run=seconds=>{for(let i=0;i<Math.round(seconds*60);i++){arena.time+=STEP;arena.physics.steps++;fire.step(STEP)}}
  return {arena,fire,run,heard,light:(x,z,r=8)=>fire.ignite({x,y:heightAt(x,z)+1,z},r)}
}
// The land made even: one kind of fuel on a slope, so that only the thing under
// test makes a difference.
function plain(world,kind,slope=()=>0){
  const {land}=world.fire
  land.open()
  land.kinds.fill(kind)
  land.ease.fill(1)
  land.heights=Float32Array.from(land.heights,(_,k)=>slope(land.x(k),land.z(k)))
  return world
}
// How far the black ground reaches from the first spark in each direction.
function reach(fire,x,z){
  const {land,cells}=fire,far={east:0,west:0,north:0,south:0}
  for(let k=0;k<cells.length;k++)if(cells[k]){
    const dx=land.x(k)-x,dz=land.z(k)-z
    if(Math.abs(dz)<CELL*2){far.east=Math.max(far.east,dx);far.west=Math.max(far.west,-dx)}
    if(Math.abs(dx)<CELL*2){far.south=Math.max(far.south,dz);far.north=Math.max(far.north,-dz)}
  }
  return far
}

test('runs down the wind much faster than against it',()=>{
  const w=plain(country({wind:[6,0]}),GRASS)
  w.light(0,-1600)
  w.run(60)
  const far=reach(w.fire,0,-1600)
  assert.ok(far.east>far.west*3,`${far.east} m with the wind, ${far.west} m against it`)
  assert.ok(far.east>far.north*1.5)
})
test('runs uphill much faster than down',()=>{
  const w=plain(country(),WOOD,(x,z)=>-(z+1600)*.5)
  w.light(0,-1600)
  w.run(150)
  const far=reach(w.fire,0,-1600)
  assert.ok(far.north>far.south*2.5,`${far.north} m up, ${far.south} m down`)
})
test('stops at a road without wind, and a storm carries sparks across',()=>{
  const cross=wind=>{
    const w=plain(country({wind}),WOOD),{land}=w.fire
    for(let k=0;k<land.kinds.length;k++)if(Math.abs(land.x(k)-60)<=CELL)land.kinds[k]=NONE
    land.ease.fill(1.1)
    w.light(0,-1600)
    w.run(330)
    return w.fire.cells.reduce((far,v,k)=>v?Math.max(far,land.x(k)):far,-Infinity)
  }
  assert.equal(cross([0,0]),40)
  assert.ok(cross([13,0])>90)
})
test('stops at water and rock and never burns the lake',()=>{
  const w=country({wind:[2.7,-.7]})
  assert.ok(w.light(-600,-1420,14)>0)
  w.run(420)
  const {land,cells}=w.fire
  let burnt=0
  for(let k=0;k<cells.length;k++)if(cells[k]){
    burnt++
    const kind=biomeAt(land.x(k),land.z(k))
    assert.ok(kind!==BIOME.WATER&&kind!==BIOME.SNOW&&kind!==BIOME.FLAT&&heightAt(land.x(k),land.z(k))>WATER)
  }
  assert.ok(burnt>150,`only ${burnt} squares burnt`)
})
test('takes a mountainside in four to eight minutes on a dry day',()=>{
  const w=country({wind:[2.7,-.76]})
  w.light(-620,-1650)
  w.run(300)
  const {land,cells}=w.fire
  let top=0
  for(let k=0;k<cells.length;k++)if(cells[k])top=Math.max(top,land.heights[k])
  assert.ok(top>200&&w.fire.hectares>6,`${top.toFixed(0)} m high, ${w.fire.hectares.toFixed(1)} ha`)
})
test('heavy rain puts it out within minutes',()=>{
  const w=plain(country({wind:[2,0]}),WOOD)
  w.light(0,-1600)
  w.run(70)
  assert.ok(w.fire.burning>8)
  w.arena.weather.rain=1
  w.run(150)
  assert.equal(w.fire.burning,0)
  assert.equal(w.light(300,-1600),0)
})
test('water and bare soil hold it',()=>{
  const w=plain(country({wind:[3,0]}),GRASS)
  w.light(0,-1600)
  w.run(20)
  const before=w.fire.burning
  assert.ok(w.fire.douse({x:0,z:-1600},200)===before&&w.fire.burning===0)
  // Wet ground does not burn at once, a felled strip hardly at all.
  assert.equal(w.light(0,-1600),0)
  for(let z=-1900;z<=-1300;z+=8)w.fire.felled({x:340,z})
  w.light(280,-1600)
  w.run(45)
  assert.ok(reach(w.fire,280,-1600).east<=60)
})
test('a blast in the open country lights it, one in the flames blows them out',()=>{
  const w=plain(country(),GRASS)
  w.arena.random=()=>.1
  w.fire.event('blast',vec(0,1,-1600),9)
  assert.ok(w.fire.burning>0)
  w.arena.random=seeded(5)
  w.run(25)
  const {x,z}=w.fire.plumes.list[0].p
  w.fire.event('blast',vec(x,1,z),90)
  assert.equal(w.fire.burning,0)
})
test('reaches the houses at the edge of a village',()=>{
  const lit=[],house={kind:'tower',rows:[{}],x:GOLDFIELD.left+9,z:-1000,w:14,d:14,base:0,top:9}
  const blaze={fires:[],of:()=>null,ignite(b,p,heat){lit.push([b===house,heat]);return {}}}
  const w=country({wind:[5,0],towers:[house],blaze})
  assert.ok(flatAt(house.x,house.z)===GOLDFIELD)
  assert.ok(w.light(GOLDFIELD.left-46,-1000,12)>0)
  w.run(150)
  assert.ok(lit.length>0&&lit[0][0])
  assert.ok(w.heard.some(([kind,text])=>kind==='notice'&&/Goldfield/.test(text)))
})
test('burns trees and leaves them black',()=>{
  const n=3,spots=[[-800,-1400],[-796,-1405],[-792,-1400]],burnt=[],black=[]
  const forest={trees:{count:n,x:spots.map(p=>p[0]),z:spots.map(p=>p[1]),y:[0,0,0],size:[14,14,14],kind:[0,0,0],state:[0,0,0]},
    near(x,z,r,each){spots.forEach((p,i)=>{if(Math.hypot(p[0]-x,p[1]-z)<=r)each(i)})},burn(i){burnt.push(i);this.trees.state[i]=1},char(i){black.push(i);this.trees.state[i]=2}}
  const w=country({forest})
  w.light(-795,-1401,14)
  w.run(120)
  assert.deepEqual([...new Set(burnt)].sort(),[0,1,2])
  assert.deepEqual([...new Set(black)].sort(),[0,1,2])
})
test('costs less than 0.3 ms a step with 400 squares in flames',()=>{
  const w=plain(country({wind:[4,1]}),WOOD)
  for(let i=0;i<40;i++)w.light(-900+i*45,-1600+(i%7)*60,22)
  while(w.fire.burning<400&&w.arena.time<200)w.run(1)
  assert.ok(w.fire.burning>=400)
  const times=[]
  for(let i=0;i<600;i++){
    const from=performance.now()
    w.arena.time+=STEP
    w.arena.physics.steps++
    w.fire.step(STEP)
    times.push(performance.now()-from)
  }
  times.sort((a,b)=>a-b)
  assert.ok(w.fire.burning>200)
  assert.ok(times[300]<.3,`${times[300].toFixed(3)} ms in the middle, ${times[590].toFixed(3)} ms at worst`)
})
test('the same spark gives the same fire',()=>{
  const once=()=>{const w=country({wind:[3,-1]});w.light(-620,-1650);w.run(90);return w.fire.cells.reduce((sum,v,k)=>(sum*31+v*k)%1000003,7)}
  assert.equal(once(),once())
})
test('knows every square of the terrain',()=>{
  const {wide,deep}=terrainGrid(),w=country()
  assert.equal(w.fire.cells.length,wide*deep)
  w.fire.land.open()
  assert.equal(w.fire.land.kind(w.fire.land.at(700,-760)),CROP)
})
