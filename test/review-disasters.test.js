import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBlaze} from '../src/game/blaze.js'
import {BURN,SMOULDER} from '../src/game/blaze-fire.js'
import {H,seeded,vec} from '../src/game/common.js'
import {makeTower} from '../src/game/district.js'
import {Breach} from '../src/game/flood-damage.js'
import {advanceHazards} from '../src/game/hazards.js'
import {Score} from '../src/game/score.js'
import {nearbyCutouts} from '../src/game/road-course.js'
import {Gas} from '../src/game/utilities-gas.js'
import {town} from './helpers/flood-town.js'

const house=(nx,nz,levels)=>Object.assign(makeTower(0,0,nx,nz,levels,1,seeded(10),12),{kind:'tower',floorsAtStart:levels})
// A house that can burn in an otherwise empty world.
function burning(levels){
  const b=house(5,5,levels),heard=[]
  const arena={time:0,city:{towers:[b]},score:new Score(),objects:[],unpaid:false,streetHeight:()=>0,craters:{hit:()=>null},
    addRubble(){},piece(){},emit(kind,p,size,dir,obj){
      heard.push({kind,unpaid:arena.unpaid})
      arena.blaze.event(kind,p,size,dir,obj)
    }}
  arena.blaze=createBlaze(arena)
  arena.blaze.rng=seeded(5)
  return {arena,b,heard,blaze:arena.blaze}
}

test('a cellar that an earthquake sets on fire through the gas line is nobody\'s work',()=>{
  for(const unpaid of [true,false]){
    const {arena,b,heard,blaze}=burning(8),gas=new Gas(arena,null,seeded(3))
    gas.chain={shafts:[{x:b.x,z:b.z+b.d*.5+4},{x:b.x+9,z:b.z+b.d*.5+4}],next:0,at:0,unpaid,cellar:0}
    gas.step(1/60)
    const lit=heard.find(e=>e.kind==='ignite')
    assert.ok(lit,'no fire in the cellar')
    assert.equal(lit.unpaid,unpaid)
    assert.equal(blaze.fires[0]?.unpaid,unpaid,'the fire counts for the wrong side')
    assert.equal(arena.unpaid,false,'the mark stays on')
  }
})

test('a fire that smoulders high above the water outlives the flood',()=>{
  const {arena,b,blaze}=burning(10),fire=blaze.ignite(b,vec(b.x,b.base+8.5*H,b.z+b.d*.5),1)
  // Behind the windows only: no flame shows on the outside for a moment.
  for(let i=0;i<fire.count;i++)fire.stage[fire.live[i]]=SMOULDER
  blaze.watch(fire)
  assert.equal(fire.top,-1)
  new Breach({arena,levelAt:()=>2.2}).quench()
  assert.ok(blaze.fires.includes(fire)&&fire.count>0,'two metres of water have put out the eighth floor')
  // And one at the street goes out all the same.
  const low=burning(10),flame=low.blaze.ignite(low.b,vec(low.b.x,low.b.base+.5*H,low.b.z+low.b.d*.5),1)
  low.arena.flood={active:true,levelAt:()=>2.6}
  for(let i=0;i<150;i++){low.arena.time+=1/60;low.blaze.step(1/60)}
  assert.ok(![...flame.live.subarray(0,flame.count)].some(n=>flame.stage[n]===BURN&&n<flame.N),'it burns under water')
})

test('no ambulance and no fire engine drives into a flooded city',t=>{
  const {arena,flood,player,run}=town(t,{people:true,police:true}),{response}=arena,called=[]
  response.deploy=kind=>{called.push(kind);return null}
  const hurt=()=>{
    response.medics.report(vec(6,0,20))
    arena.emit('fire',vec(6,.4,14),3)
    response.alarm=arena.time+20
    response.fireSite=vec(6,.4,14)
    response.fireReport=true
  }
  flood.start({from:'south'})
  assert.ok(flood.active)
  run(6,hurt)
  assert.deepEqual(called,[],'called while the water comes')
  flood.stop()
  run(8,hurt)
  assert.ok(called.includes('ambulance')||called.includes('engine'),'nobody comes at all')
  assert.ok(player.eye)
})

test('a vehicle that was thrown across the city does not search for craters without end',()=>{
  const at=(x,z)=>({x,z,radius:3}),field={revision:1,list:[at(0,20),at(56,200)]},into=[]
  nearbyCutouts(field,vec(4,0,10),84,into)
  assert.deepEqual(into.map(h=>h.p),[field.list[0]])
  // 300 metres in one step count as 18,000 m/s, and the way to a stop grows with
  // the square of that. A tenth of it is enough to see how long this takes.
  into.length=0
  const from=performance.now()
  nearbyCutouts(field,vec(4,0,10),1800**2/10,into)
  assert.ok(performance.now()-from<250,'it walks over empty land')
  assert.equal(into.length,2)
})

test('what the player drives through the water still counts afterwards',t=>{
  const {arena,flood,comeTo}=town(t)
  comeTo(0,30,2)
  const v={x:0,y:0,z:0},body={linvel:()=>v,setLinvel(){},angvel:()=>v,setAngvel(){},isSleeping:()=>false}
  const car={kind:'car',mass:1.48,s:vec(2,1.62,4.56),vehicle:true,serial:1,p:vec(0,.81,30),q:{x:0,y:0,z:0,w:1},body,unpaid:false}
  arena.physics.driven=car
  flood.floats.push(car,.05,flood.origin)
  arena.physics.driven=null
  assert.ok(car.floated>=0,'it stands in the water')
  assert.equal(car.unpaid,false,'nothing that this car hits is paid for any more')
  flood.floats.push(car,.05,flood.origin)
  assert.equal(car.unpaid,true,'the water moves it now')
})

test('the search for people ahead of a flying piece ends at the edge of the world',()=>{
  for(const speed of [30,1e7,Infinity]){
    let asked=0
    const hitBins={size:1,get(){
      if(++asked>4e5)throw new Error('it does not stop at '+speed+' m/s')
    }}
    const piece={p:vec(12,4,30),q:{x:0,y:0,z:0,w:1},s:vec(1,.4,2),mass:.6,rubble:true,beforeV:vec(speed,0,0),beforeW:vec()}
    const arena={falling:[],active:new Set([piece]),cars:[],unpaid:false,crowd:{hitBins,people:[]}}
    advanceHazards(arena,1/60)
    assert.ok(asked>0,'nobody is looked for')
  }
})
