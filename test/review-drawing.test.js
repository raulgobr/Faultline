import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setFlagsFromString} from 'node:v8'
import {runInNewContext} from 'node:vm'
import {ID,MAT,rot,vec,quat} from '../src/game/common.js'
import {nightEffects} from '../src/game/effects-night.js'
import {SoftwareRenderer} from '../src/game/software.js'
import {TAG} from '../src/game/tracks.js'
import {stage,dt} from './helpers/sound-stage.js'
import {images,smallArena,smallView} from './helpers/scene.js'

setFlagsFromString('--expose_gc')
const collect=runInNewContext('gc')
const alive=async refs=>{
  for(let i=0;i<5;i++){
    await new Promise(done=>setTimeout(done,5))
    collect()
  }
  return Object.entries(refs).filter(([,ref])=>ref.deref()!==undefined).map(([name])=>name)
}
const weakly=o=>Object.fromEntries(Object.entries(o).map(([name,v])=>[name,new WeakRef(v)]))

// A city in a function of its own, so that no local variable holds it.
function hear({ctx,audio,eye}){
  const crane={name:'Gantry crane',category:'crane',area:'docks',p:vec(-560,0,60),height:40}
  const hydrant={kind:'hydrant',p:vec(4,0,0)},pump={out:false},car={p:vec(9,9,-5)}
  const truck={kind:'truck',hp:90,p:vec(9,1,-20),v:vec(0,0,9)}
  const craft={obj:{kind:'helicopter',p:eye,s:vec(3,3,11),rotorPower:1},hp:100,maxHp:100,speed:20,throttle:1,flight:{started:true,power:1}}
  const arena={city:{towers:[],places:[]},structures:{list:[crane]},cars:[],falling:[],rubble:new Set(),
    train:{rakes:[{cars:[car],v:11,doors:0}]},boss:{alive:true,p:vec(30,0,-30),hp:300,maxHp:1000,guns:{charge:1}},
    disasters:{active:{kind:'tornado',p:vec(-50,0,-40),power:1,left:30,seconds:60},run:{r:26}},
    response:{units:[truck],shots:[],player:{eye,velocity:vec(),craft}}}
  const fx={fires:[],chips:[],contacts:[]}
  audio.play('hydrantBurst',hydrant.p,1,hydrant)
  audio.play('petrolBurn',vec(0,1,-12),6,pump)
  for(let i=0;i<30;i++){
    ctx.advance(dt)
    audio.update(eye,vec(0,0,-1),0,false,false,false,arena,fx)
  }
  assert.ok(audio.world.ambience.beds.some(bed=>bed.obj===crane),'the docks sound of their crane')
  return weakly({arena,crane,hydrant,pump,car,truck,craft})
}
test('the mixer lets go of a city that is left, not of one that is paused',async t=>{
  const table=stage(t),left=hear(table)
  table.audio.pause()
  assert.equal(table.audio.torches.list.length,1,'the fire goes on after a pause')
  table.audio.releaseRun()
  assert.deepEqual(await alive(left),[])
})

function drive(){
  const car={kind:'car',p:vec(0,1,-12),q:quat(),s:vec(1.8,1.4,4.4),occupied:true}
  const arena={time:0,look:'night',cars:[car],response:{units:[],player:{dir:vec(0,0,-1)}}}
  let beams=0
  nightEffects.draw({lit:{beam(){beams++}}},arena,{look:'night',eye:vec(0,2,0),alpha:1})
  assert.equal(beams,1)
  return weakly({arena,car})
}
test('the head lamps of the last night picture hold no car',async()=>{
  assert.deepEqual(await alive(drive()),[])
})

// The simple renderer works out its picture by itself. From the canvas it needs
// no more than sizes and white pixels.
function whiteCanvas(){
  const gradient={addColorStop(){}},canvas={width:128,height:72}
  const pixels=(...a)=>{const [w,h]=a.slice(-2);return {width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(255)}}
  const ctx=new Proxy({canvas},{get:(o,k)=>k in o?o[k]:k==='getImageData'||k==='createImageData'?pixels:
    String(k).startsWith('create')?()=>gradient:()=>{}})
  return Object.assign(canvas,{getContext:()=>ctx})
}
function simple(t){
  const before=globalThis.document
  globalThis.document={createElement:whiteCanvas}
  t.after(()=>{globalThis.document=before})
  const renderer=new SoftwareRenderer(whiteCanvas(),images())
  // Pixels that are more red, or more of any one colour, than anything else in the city.
  return {renderer,count(arena,view,like){
    renderer.render(arena,view)
    return renderer.buffer.reduce((n,c)=>n+(like(c&255,c>>8&255,c>>16&255)?1:0),0)
  }}
}
const red=(r,g,b)=>r>90&&g<r*.6&&b<r*.6

test('the simple renderer shows what the systems draw themselves',t=>{
  const {renderer,count}=simple(t),train={kind:'train'},p=vec(0,5,4),crate=[{p:vec(),s:vec(4,4,4),q:quat(),shape:'box',mat:MAT.METAL,color:0xff0000}]
  const arena=smallArena({systems:[{name:'none'},{name:'train',draw(scene,view,cast){
    assert.ok(!cast&&scene.visible(p.x-scene.eye.x,p.y-scene.eye.y,p.z-scene.eye.z,4))
    scene.moving.place(scene.model(crate),p,quat(),scene.tracks.follow(train,p,quat())*TAG)
  }}]})
  // From the second picture on the body has a number above its material.
  const first=count(arena,smallView(),red),second=count(arena,smallView(),red)
  assert.ok(first>150&&second===first,`${first} and ${second} red pixels`)
  const cable={}
  arena.systems=[{name:'wires',draw(scene){scene.world.parts(crate,p);cable.scene=scene}}]
  assert.ok(count(arena,smallView(),red)>150,'what stays in place is shown as well')
  renderer.releaseRun()
  arena.systems=[]
  assert.equal(count(arena,smallView(),red),0,'nothing is left of the last city')
})

test('the simple renderer shows the water of a flood',t=>{
  const {count}=simple(t),arena=smallArena({flood:{active:false,levelAt:()=>2}})
  const blue=(r,g,b)=>b>r*1.12&&b>50
  const dry=count(arena,smallView(),blue)
  arena.flood.active=true
  assert.ok(count(arena,smallView(),blue)>dry+2000)
  arena.flood.levelAt=()=>-1
  assert.equal(count(arena,smallView(),blue),dry)
})

test('the simple renderer draws a plate of a round tank no larger than the plate is',t=>{
  const {count}=simple(t),above=smallView({eye:vec(0,40,0),q:rot(-Math.PI/2)})
  const seen=shape=>count(smallArena({systems:[{name:'tank',draw(scene){
    scene.moving.add(shape,vec(0,5,0),vec(28,1.5,28),ID,0xff0000,MAT.METAL)
  }}]}),above,red)
  const whole=seen('box')
  assert.ok(whole>800)
  for(const shape of ['worksPlate8','shell0']){
    const plate=seen(shape)
    assert.ok(plate>8&&plate<whole*.2,`${shape}: ${plate} of ${whole} pixels`)
  }
})

test('the simple renderer makes no wall of a big wheel or of wires',t=>{
  const {count}=simple(t),view=smallView({eye:vec(0,30,44)})
  const seen=shape=>count(smallArena({systems:[{name:'rides',draw(scene){
    scene.moving.add(shape,vec(0,30,0),vec(11.2,49.3,49.3),rot(0,Math.PI/2),0xff0000,MAT.METAL)
  }}]}),view,red)
  const wall=seen('box'),wheel=seen('wheelFrame')
  assert.ok(wall>3000&&wheel>wall*.02&&wheel<wall*.5,`${wheel} of ${wall} pixels`)
  assert.equal(seen('wires0'),0)
})
