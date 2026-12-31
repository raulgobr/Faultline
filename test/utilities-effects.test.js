import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Effects} from '../src/game/effects.js'
import {moreCues} from '../src/game/effects-more.js'
import {FIRE} from '../src/game/effects-kinds.js'
import {quat,vec} from '../src/game/common.js'

const dt=1/60,eye=vec(0,2,20)
const jet=(x,z,more={})=>({p:vec(x,0,z),age:3,life:90,height:10,top:10,wave:1,wet:.6,gutter:{x:x+1,z,dx:0,dz:1,long:9},...more})
const leak=(lit,more={})=>({p:vec(0,0,4),dir:vec(0,1,0),r:1,high:6.5,age:2,life:60,lit,...more})
// Only what the effects read of a city.
function scene({jets=[],pools=[],leaks=[],damp=[]}={}){
  const fx=new Effects(),water={damp,get busy(){return jets.length>0||damp.length>0}}
  const arena={projectiles:[],wells:[],cars:[],detail:2,revision:0,time:0,utilities:{jets,pools,leaks,water}}
  fx.eye.copy(eye)
  const run=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=dt;fx.step(dt,arena)}}
  const build=()=>fx.build(arena,{eye,q:quat(),quality:'high',fov:72,aspect:16/9,look:'day'},{weapon:0,tether:null})
  const rods=batch=>batch.shapes.get('rod')?.count??0
  return {fx,arena,run,build,rods}
}
const drops=fx=>fx.shards.live(fx.time)

test('every event of the pipes and the grid has a look',()=>{
  for(const kind of ['hydrantBurst','gasJet','gasBurst','transformerBlow'])assert.equal(typeof moreCues[kind],'function',kind)
})

test('a jet near by is a column of drops, one across the city costs nothing',()=>{
  const near=scene({jets:[jet(0,4)]}),far=scene({jets:[jet(0,-500)]})
  near.run(2);far.run(2)
  assert.ok(drops(near.fx)>300,`${drops(near.fx)} drops`)
  assert.ok(near.fx.sprites.length>5)
  assert.equal(drops(far.fx)+far.fx.sprites.length,0)
  near.build();far.build()
  assert.ok(near.rods(near.fx.alpha)>=6)
  assert.equal(far.rods(far.fx.alpha),0)
  const list=near.fx.alpha.shapes.get('rod')
  assert.ok(list.array.subarray(0,list.count*16).every(Number.isFinite))
})

test('twelve jets leave room for the sparks of a blast',()=>{
  const one=scene({jets:[jet(0,4)]}),all=scene({jets:Array.from({length:12},(_,i)=>jet(i*4-24,4))})
  one.run(2);all.run(2)
  assert.ok(drops(all.fx)<drops(one.fx)*4,`${drops(all.fx)} drops against ${drops(one.fx)}`)
})

test('gas burns and shines only when it is lit',()=>{
  const cold=scene({leaks:[leak(false)]}),hot=scene({leaks:[leak(true)]}),light=s=>{s.build();return s.fx.lights[3]}
  cold.run(1);hot.run(1)
  assert.ok(cold.fx.sprites.length>3&&!cold.fx.sprites.some(s=>s.type===FIRE))
  assert.ok(hot.fx.sprites.some(s=>s.type===FIRE))
  assert.equal(light(cold),0)
  assert.ok(light(hot)>10,'the flame lights nothing')
  // A body of fire that stands five to eight metres high.
  const list=hot.fx.alpha.shapes.get('billboard'),bodies=[]
  for(let i=0;i<list.count;i++){
    const a=list.array.subarray(i*16,i*16+16)
    if(a[7]===FIRE&&a[11]===2)bodies.push(a[5])
  }
  assert.ok(Math.max(...bodies)>5&&Math.max(...bodies)<8,`${bodies} m`)
})

test('the street shader gets the eight wet places next to the eye and dries with them',()=>{
  const jets=Array.from({length:11},(_,i)=>jet(0,-300+i*30)),s=scene({jets})
  s.run(.1)
  const {soaked}=s.fx,rows=()=>Array.from({length:8},(_,i)=>soaked.slice(i*8,i*8+8))
  assert.equal(soaked.length,64)
  assert.ok(rows().every(r=>r[3]>0),'fewer than eight places')
  assert.ok(rows().some(r=>r[1]===0)&&!rows().some(r=>r[1]===-300),'not the nearest ones')
  assert.ok(rows().every(r=>r[7]===9&&r[6]===0),'the gutter runs elsewhere')
  jets.length=0
  s.run(.1)
  assert.ok(soaked.every(v=>v===0),'wet for ever')
})

test('a cabinet goes up in a blue flash that is over at once',()=>{
  const s=scene()
  s.fx.emit('transformerBlow',vec(0,1,6),1,eye)
  s.build()
  const [,,,reach,r,,b]=s.fx.lights
  assert.ok(reach>10&&b>r,'the flash is not blue')
  s.run(1.2)
  s.build()
  assert.equal(s.fx.lights[3],0)
})
