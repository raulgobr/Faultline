import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector4} from 'three'
import {quat,vec} from '../src/game/common.js'
import {RainCover} from '../src/render/rain-cover.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'

const storm=(more={})=>({name:'weather',wind:vec(11,0,-3),air:vec(4.6,0,-1.2),rain:.9,gust:.5,storm:1,flash:0,drifted:vec(12,0,-3),fallen:90,
  bolt:{from:vec(40,280,-300),to:vec(20,40,-260),power:.8,seed:41,age:Infinity,struck:false,count:1},...more})
const programs=({rain,lightning})=>({veil:rain.veil,drops:rain.drops,splashes:rain.splashes,spray:rain.spray.program,litter:rain.litter.program,bolt:lightning.program})
// What the passes of the weather draw in one picture: instances by name.
function picture({gl,renderer},arena,view=smallView({look:'storm'})){
  gl.draws.length=0
  renderer.render(arena,view,smallEffects())
  assert.deepEqual(gl.errors,[])
  const out={cover:gl.draws.filter(d=>d.target===renderer.rain.cover.map.fbo).length}
  for(const [name,p] of Object.entries(programs(renderer)))out[name]=gl.draws.filter(d=>d.program===p.id).reduce((n,d)=>n+d.instances,0)
  return out
}
const nothing={cover:0,veil:0,drops:0,splashes:0,spray:0,litter:0,bolt:0}

test('No shader holds a number with two points',()=>{
  const {gl}=smallRenderer(),bad=[]
  for(const p of gl.live.Program)for(const {source} of p.shaders)for(const [number] of source.replace(/\/\/.*$/gm,'').matchAll(/\d+\.\d*\.[^a-z]/g))bad.push(number)
  assert.deepEqual(bad,[])
})
test('In dry weather the passes of the rain draw once at the start and never again',()=>{
  const small=smallRenderer(),arena=smallArena()
  const first=picture(small,arena,smallView())
  for(const name of ['veil','drops','splashes','spray','litter','bolt'])assert.ok(first[name]>0,name+' would be finished in the first shower')
  arena.time+=.1
  assert.deepEqual(picture(small,arena,smallView()),nothing)
  arena.weather=storm({rain:0,storm:0})
  arena.time+=.1
  assert.deepEqual(picture(small,arena,smallView()),nothing)
  assert.equal(small.renderer.rain.texture,null)
})
test('Rain falls in every quality, and less of it where the card is slow',()=>{
  const seen=['low','medium','high'].map(quality=>{
    const small=smallRenderer(),arena=smallArena({weather:storm()})
    const out=picture(small,arena,smallView({look:'storm',quality}))
    assert.ok(small.renderer.rain.texture,'the last pass gets the layer')
    const finish=small.gl.draws.at(-1)
    assert.ok(finish.reads.some(([u,t])=>u.name==='rainMap'&&t===small.renderer.rain.texture))
    assert.ok(small.gl.enabled.has('DEPTH_TEST')&&small.gl.enabled.has('CULL_FACE')&&!small.gl.enabled.has('BLEND')&&small.gl.depthWrites)
    return out
  })
  assert.ok(seen[0].drops<seen[1].drops&&seen[1].drops<seen[2].drops&&seen[2].drops<2.5e4)
  assert.ok(seen.every(s=>s.splashes>1000&&s.litter>10&&s.cover>0))
  assert.equal(seen[0].veil,0)
})
test('The view of all roofs is drawn a few times a second, and soon after a change',()=>{
  const small=smallRenderer(),arena=smallArena({weather:storm()}),view=smallView({look:'storm'})
  let drawn=0
  for(let i=0;i<60;i++){arena.time+=1/60;if(picture(small,arena,view).cover)drawn++}
  assert.ok(drawn>=3&&drawn<=6,drawn+' times in a second')
  const soon=change=>{
    arena.time+=1
    picture(small,arena,view)
    arena.time+=.1
    assert.equal(picture(small,arena,view).cover,0)
    change()
    assert.ok(picture(small,arena,view).cover>0)
  }
  soon(()=>arena.revision++)
  soon(()=>view.eye.x+=9)
  // While a tower comes down something changes with every step.
  arena.time+=1
  drawn=0
  for(let i=0;i<60;i++){arena.time+=1/60;arena.revision++;view.eye.x+=3;if(picture(small,arena,view).cover)drawn++}
  assert.ok(drawn>=9&&drawn<=13,drawn+' times in a second of collapse')
})
test('Along the fall of the drops a place under a roof lies behind the roof',()=>{
  const small=smallRenderer(),arena=smallArena({weather:storm()})
  picture(small,arena)
  const {cover}=small.renderer.rain,{way}=cover,range=cover.packed[3]
  const on=p=>new Vector4(p.x,p.y,p.z,1).applyMatrix4(cover.matrix)
  const roof=vec(6,20,10),below=roof.clone().addScaledVector(way,17),a=on(roof),b=on(below)
  assert.ok(Math.abs(a.x-b.x)<1e-6&&Math.abs(a.y-b.y)<1e-6,'the same drop')
  assert.ok(Math.abs((b.z-a.z)*.5*range-17)<1e-3,'seventeen metres behind')
  assert.ok(way.y<-.98,'nearly from above, or a tower would keep the whole street dry')
  // Everything from the tallest roof to the harbour is between the planes.
  for(const y of [180,-3.6]){const z=on(vec(0,y,20)).z;assert.ok(z>-1&&z<1,'height '+y)}
})
test('A bolt is drawn while it glows, and its light is gone with the flash',()=>{
  const weather=storm(),{bolt}=weather,small=smallRenderer(),arena=smallArena({weather}),place=small.renderer.lightning.place
  picture(small,arena)
  assert.equal(picture(small,arena).bolt,0)
  Object.assign(bolt,{age:.05,struck:true})
  weather.flash=.7
  assert.ok(picture(small,arena).bolt>100)
  assert.ok(Math.abs(place[3]-.7)<1e-6&&place[1]>bolt.to.y&&place[1]<bolt.from.y)
  bolt.struck=false
  assert.equal(picture(small,arena).bolt,0,'a flash inside the clouds has no channel')
  assert.ok(place[3]>0)
  weather.flash=0
  picture(small,arena)
  assert.equal(place[3],0)
})
test('Only cars that drive fast nearby throw up water',()=>{
  const car=(x,velocity,more={})=>({vehicle:true,p:vec(x,.8,0),q:quat(),s:vec(2,1.5,4.6),velocity,...more})
  const cars=[car(5,12),car(9,1),car(400,12),car(14,0,{active:true,beforeV:vec(9,0,0)}),car(20,11,{p:vec(20,-3,0)})]
  const small=smallRenderer(),arena=smallArena({weather:storm(),cars}),{spray}=small.renderer.rain
  spray.gather({arena,eye:vec(0,2,0)})
  assert.equal(spray.count,2)
  assert.deepEqual([...spray.cars.subarray(0,4)].map(v=>+v.toFixed(2)),[5,.05,0,12])
  assert.deepEqual([...spray.ways.subarray(0,2)].map(v=>Math.round(v)+0),[0,-1],'the front of a car is at -z')
})
test('The spray goes through all cars of the city four times a second, not in every picture',()=>{
  let looks=0
  const car=x=>({vehicle:true,q:quat(),s:vec(2,1.5,4.6),velocity:12,p:vec(x,.8,0)})
  const far={...car(0),get p(){looks++;return vec(400,.8,0)}},cars=[far,car(5)]
  const small=smallRenderer(),arena=smallArena({weather:storm(),cars}),{spray}=small.renderer.rain,eye=vec(0,2,0)
  arena.time=10
  for(let i=0;i<12;i++){spray.gather({arena,eye});arena.time+=1/60}
  const once=looks
  assert.equal(spray.count,1)
  cars.push(car(9))
  arena.time+=.25
  spray.gather({arena,eye})
  assert.equal(spray.count,2,'a car that came along is found')
  assert.ok(looks>once&&once<=3,'looks at the far car: '+once)
  // Another game with a shorter list, before the next look is due.
  spray.gather({arena:{...arena,cars:[]},eye})
  assert.equal(spray.count,0)
})
test('Wheel spray follows sudden starts and teleports without waiting for the next scan',()=>{
  const car=x=>({vehicle:true,q:quat(),s:vec(2,1.5,4.6),velocity:0,p:vec(x,.8,0)})
  const cars=[car(5),car(405)],arena=smallArena({weather:storm(),cars}),eye=vec(0,2,0)
  const {spray}=smallRenderer().renderer.rain
  spray.gather({arena,eye})
  assert.equal(spray.count,0)
  cars[0].velocity=9
  cars[1].velocity=12
  arena.time+=1/60
  spray.gather({arena,eye})
  assert.equal(spray.count,1)
  assert.equal(spray.cars[0],5)
  eye.x=400
  spray.gather({arena,eye,cut:true})
  assert.equal(spray.count,1)
  assert.equal(spray.cars[0],405)
})
// A list that is drawn without this mark for the first time never learns where it lies,
// and is then drawn in every picture, even behind the player.
test('What the rain falls on is measured on the way, the ground and the far shores too',()=>{
  const map={width:1024,resize(){},bind(){}},seen=[]
  const cover=new RainCover({target:()=>map,gl:{clear(){}}})
  cover.resize('high')
  const scene={terrain:'ground',shadowCity:'city',shadowObjects:'objects',mounted:'mounted',
    far:[{batch:'near shore',center:vec(20,0,0),radius:30},{batch:'far shore',center:vec(900,0,0),radius:30}]}
  cover.update({eye:vec(0,2,0),time:0,arena:{revision:1}},scene,{active:false},{air:vec(4.6,0,-1.2),rain:.9},
    (batch,matrix,sorted)=>seen.push([batch,sorted]))
  assert.deepEqual(seen,['ground','city','objects','mounted','near shore'].map(name=>[name,true]))
})
