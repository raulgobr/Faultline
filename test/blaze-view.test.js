import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeTower} from '../src/game/district.js'
import {H,seeded,vec} from '../src/game/common.js'
import {Effects} from '../src/game/effects.js'
import {FIRE,SMOKE,spriteLimit} from '../src/game/effects-kinds.js'
import {moveSprites} from '../src/game/effects-sprites.js'
import {blazeEffects} from '../src/game/effects-blaze.js'
import {createBlaze} from '../src/game/blaze.js'
import {BAYS,LEVELS} from '../src/game/blaze-fire.js'
import {HEIGHT,Soot,WIDTH,lotOf} from '../src/game/blaze-soot.js'
import {BlazeMap} from '../src/render/blaze-map.js'
import {facadesGLSL} from '../src/render/materials/facades.js'
import {smallArena,smallEffects,smallRenderer,smallView} from './helpers/scene.js'
import {fakeGL} from './helpers/webgl.js'

const dt=1/60
const house=(nx,nz,levels,x=0,index=12)=>{
  const b=makeTower(x,0,nx,nz,levels,1,seeded(10),index)
  b.kind='tower'
  return b
}
// A city of burning towers without a solver, two minutes into the fire.
function burning(towers,seconds=120){
  const a={time:0,revision:0,city:{towers},emit(){},wound(){},physics:{ray:()=>null},falling:[],projectiles:[],wells:[],response:{shots:[]},crowd:null}
  a.blaze=createBlaze(a)
  for(const b of towers)a.blaze.ignite(b,vec(b.x,b.base+H*2.5,b.z+b.d*.5),1)
  for(let i=0;i<seconds/dt;i++){a.time+=dt;a.blaze.step(dt)}
  return a
}
const flamesOf=fx=>{
  const list=fx.alpha.shapes.get('billboard')
  return list?.count??0
}
function look(a,eye,quality=2){
  const fx=new Effects()
  fx.quality=quality
  fx.eye.copy(eye)
  fx.lit.begin(eye)
  blazeEffects.draw(fx,a,{eye},null)
  return {fx,flames:flamesOf(fx),lights:fx.lit.count}
}

test('nothing is drawn and nothing is moved while nothing burns',()=>{
  const a={time:0,city:{towers:[house(5,5,8)]},falling:[]},fx=new Effects()
  a.blaze=createBlaze(a)
  a.blaze.step(dt)
  blazeEffects.step(fx,dt,a)
  blazeEffects.step(fx,dt,{falling:[]})
  assert.equal(fx.sprites.length,0)
  assert.equal(look(a,vec(0,10,40)).flames+look({blaze:null},vec()).flames,0)
  assert.equal(a.blaze.soot,null)
})

test('close by every window has its flame, from far away a few stand for all',()=>{
  const a=burning([house(6,6,20)]),near=look(a,vec(0,20,60)),far=look(a,vec(0,60,500)),low=look(a,vec(0,20,60),0)
  assert.ok(near.flames>=12&&near.flames<=110,`${near.flames} near`)
  assert.ok(far.flames>=3&&far.flames<=near.flames/2.5,`${far.flames} far, ${near.flames} near`)
  assert.ok(low.flames<=26,`${low.flames} at low detail`)
  assert.ok(near.lights>=1&&near.lights<=3,`${near.lights} lights`)
  assert.equal(look(a,vec(0,60,4000)).flames,0)
})

test('eight burning towers keep to the budget of flames and smoke',()=>{
  const a=burning(Array.from({length:8},(_,i)=>house(6,6,20,i*45-160,i)),150),fx=new Effects()
  assert.equal(a.blaze.fires.length,8)
  assert.ok(look(a,vec(0,30,70)).flames<=150)
  fx.eye.set(0,30,70)
  let most=0
  for(let i=0;i<30/dt;i++){
    fx.time+=dt
    blazeEffects.step(fx,dt,a)
    moveSprites(fx,dt,a)
    most=Math.max(most,fx.sprites.length)
  }
  assert.ok(most>60&&most<spriteLimit[2]*.75,`${most} sprites`)
})

test('smoke comes out of the burning windows and rises',()=>{
  const b=house(5,5,10),a=burning([b],70),fx=new Effects()
  fx.eye.set(0,20,90)
  for(let i=0;i<4/dt;i++)blazeEffects.step(fx,dt,a)
  const smoke=fx.sprites.filter(s=>s.type!==FIRE)
  assert.ok(smoke.length>=5,`${smoke.length} clouds`)
  for(const s of smoke){
    assert.ok(Math.abs(s.p.x-b.x)>=b.w*.5||Math.abs(s.p.z-b.z)>=b.d*.5,'smoke inside the wall')
    assert.ok(s.v.y>3)
  }
})

test('smoke leans with the weather, a storm blows it away above the roofs first',()=>{
  const drift=(weather,y)=>{
    const fx=new Effects(),a={time:0,revision:0,wells:[],weather}
    const s=fx.puff(vec(0,y,0),vec(),4,9,0x222222,SMOKE,.8)
    for(let i=0;i<4/dt;i++){fx.time+=dt;moveSprites(fx,dt,a)}
    return s.p
  }
  const calm=drift(undefined,60),storm={wind:vec(-8,0,14),storm:1},high=drift(storm,90),low=drift(storm,8)
  assert.ok(calm.x>4&&Math.abs(calm.z)<6)
  assert.ok(high.x<-15&&high.z>25,`${high.x} ${high.z}`)
  assert.ok(low.z>5&&low.z<high.z*.65,`${low.z} in the street, ${high.z} above`)
})

test('the map on the card is one texel until something burns, then only the changed building is sent',()=>{
  const gl=fakeGL(),sent=[],{texSubImage2D}=gl,map=new BlazeMap({gl}),soot=new Soot()
  gl.texSubImage2D=(...v)=>{sent.push(v.slice(2,6));texSubImage2D.apply(gl,v)}
  map.update(null)
  assert.equal(map.blazing,0)
  assert.equal(gl.calls.texImage2D,1)
  const b=house(5,5,8,0,77),tile=b.rows[2].tiles[3]
  soot.claim(b)
  map.update(soot)
  assert.ok(map.blazing===1&&gl.calls.texImage2D===2&&!sent.length)
  soot.mark(b,2,tile,.8,.5)
  map.update(soot)
  assert.equal(sent.length,0,'sent before it was published')
  soot.publish()
  map.update(soot)
  map.update(soot)
  const lot=lotOf(b)
  assert.deepEqual(sent,[[lot%56*BAYS,Math.floor(lot/56)*LEVELS,BAYS,LEVELS]])
  assert.ok((lot%56+1)*BAYS<=WIDTH&&(Math.floor(lot/56)+1)*LEVELS<=HEIGHT)
  map.update(null)
  assert.equal(map.blazing,0,'the next city begins with soot')
  assert.deepEqual(gl.errors,[])
})

test('two buildings with one address never burn for each other',()=>{
  const a=house(5,5,8,0,4),b=house(5,5,8,700,117),soot=new Soot()
  assert.equal(lotOf(a),lotOf(b))
  soot.claim(a)
  soot.mark(a,3,a.rows[3].tiles[0],1,1)
  assert.equal(soot.burnt(b,3,b.rows[3].tiles[0]),0)
  soot.claim(b)
  assert.equal(soot.burnt(a,3,a.rows[3].tiles[0]),0,'the soot of the first one is on the second')
  const place=soot.at(lotOf(b),LEVELS-1,0),read=k=>(soot.data[place+k]*256+soot.data[place+k+1])/16-2048
  assert.ok(Math.abs(read(0)-b.x)<.1&&Math.abs(read(2)-b.z)<.1)
  assert.match(facadesGLSL,/distance\(home,w\.xz\)/)
  // The bay past the end of the wall is as black as the last one.
  const c=house(4,5,6,0,9)
  soot.claim(c)
  soot.mark(c,2,c.rows[2].tiles.find(t=>t.i===3&&t.j===4),1,1)
  assert.deepEqual([[3,4],[4,4],[3,5],[2,4],[3,3]].map(([i,j])=>soot.data[soot.at(lotOf(c),2,i*6+j)+1]),[255,255,255,0,0])
})

test('the renderer draws a burning tower without a complaint',()=>{
  const arena=smallArena(),{gl,renderer}=smallRenderer(),[b]=arena.city.towers
  renderer.render(arena,smallView(),smallEffects())
  Object.assign(arena,{emit(){},wound(){}})
  arena.blaze=createBlaze(arena)
  arena.blaze.ignite(b,vec(b.x,b.base+6,b.z+b.d*.5),1)
  for(let i=0;i<120;i++)arena.blaze.step(dt)
  renderer.render(arena,smallView(),smallEffects())
  assert.equal(renderer.blazeMap.blazing,1)
  arena.blaze=null
  renderer.render(arena,smallView(),smallEffects())
  assert.equal(renderer.blazeMap.blazing,0)
  assert.deepEqual(gl.errors,[])
})
