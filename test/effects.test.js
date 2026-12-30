import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AudioFX} from '../src/game/audio.js'
import {Effects} from '../src/game/effects.js'
import {turbulence} from '../src/render/turbulence.js'
import {vec,ID,UP} from '../src/game/common.js'

const dt=1/60
const view={eye:vec(0,4,0),q:ID,quality:'low',fov:67}
const player={weapon:4}
function world(){
  return {projectiles:[],wells:[],response:{units:[],shots:[]}}
}

test('fracture fragments sweep through a wall, bounce and make a positional contact',()=>{
  const fx=new Effects(), arena=world()
  arena.physics={ray(p,d,max){
    const dist=(.12-p.x)/d.x
    if(dist>max||dist<=0)return null
    return {p:p.clone().addScaledVector(d,dist),normal:vec(-1,0,0),dist}
  }}
  fx.spray('glass',vec(0,4,-9),1,0,4)
  const shard=fx.chips[0]
  shard.v.set(30,0,0)
  fx.step(dt,arena)
  assert.ok(shard.p.x<.12&&shard.v.x<0)
  assert.equal(shard.bounces,1)
  assert.equal(fx.contacts[0].kind,'tinkle')
  assert.ok(fx.contacts[0].p.equals(shard.p))
  // Shard lifetimes range up to 5.63 s. A fixed 320 steps sometimes
  // stopped the check 0.28 s before a long-lived shard expired.
  assert.ok(shard.life>0&&shard.life<=5.63)
  const remaining=Math.ceil(shard.life/dt)
  for(let i=0;i<remaining;i++)fx.step(dt,arena)
  assert.equal(fx.contacts.length,0)
  assert.equal(fx.chips.length,0)
})

test('fuel follows its moving wreck, while detached soot keeps its own momentum',()=>{
  const arena=world(), fx=new Effects(), obj={p:vec(0,1.01,-20),s:vec(2,2,4)}
  fx.emit('fire',obj.p,2,view.eye,null,obj)
  fx.step(dt,arena)
  const plume=fx.sprites.find(a=>a.type===40)
  obj.p.x=8
  fx.step(dt,arena)
  assert.equal(fx.fires[0].p.x,8)
  assert.ok(Math.abs(plume.p.x)<.4)
  fx.emit('blast',vec(3,80,-20),11,view.eye)
  fx.step(dt,arena)
  assert.equal(fx.fires.length,1,'an unsupported air burst cannot leave floating flames')
})

test('overlapping blasts, beams and both tracer types produce bounded finite GPU batches',()=>{
  const fx=new Effects(), arena=world()
  fx.build(arena,view,player)
  arena.beam=vec(1,4,-23)
  arena.response.shots.push({p:vec(-1,5,-12),v:vec(0,0,130),heavy:true})
  arena.projectiles.push({kind:'auto',p:vec(2,5,-13),v:vec(0,0,-304)})
  for(let i=0;i<16;i++){
    const p=vec(i%4,2,-25-i)
    fx.emit('blast',p,14,view.eye,vec(0,0,-1))
    fx.emit('shatter',p,6,view.eye,UP)
    fx.emit('auto',view.eye,1,view.eye)
    fx.emit('pierce',p,3,view.eye,UP)
    fx.step(dt,arena)
  }
  fx.build(arena,view,player)
  assert.ok(fx.flashes.some(x=>x>0))
  assert.ok(fx.flashes.every(Number.isFinite))
  assert.ok(fx.glow.shapes.get('rod').count>=7)
  assert.ok(fx.sprites.length<=190&&fx.chips.length<=480)
  for(const group of [fx.alpha,fx.glow,fx.opaque])for(const batch of group.shapes.values()){
    assert.ok(batch.array.subarray(0,batch.count*16).every(Number.isFinite))
  }
})

test('a stationary projectile never emits another distance-based trail',()=>{
  const fx=new Effects(),arena=world()
  const shot={kind:'meteor',p:vec(3,30,-25),v:vec(0,-150,0)}
  arena.projectiles.push(shot)
  fx.step(dt,arena)
  const trail=fx.sprites.length
  assert.ok(trail)
  // The smoke hangs in the air for up to three seconds, but nothing joins it.
  for(let i=0;i<200;i++){
    fx.step(dt,arena)
    assert.ok(fx.sprites.length<=trail)
  }
  assert.equal(fx.sprites.length,0)
})

test('flow texture is stable across reloads and has independent channels',()=>{
  const a=turbulence(),b=turbulence()
  assert.equal(a.data.length,4*a.width*a.height)
  assert.deepEqual(a.data,b.data)
  assert.ok(a.data.some((v,i)=>i%4===0&&Math.abs(v-a.data[i+1])>48))
})

test('positional audio pans toward the nearest source and shifts pitch on a pass',()=>{
  const audio=new AudioFX()
  audio.eye=vec()
  audio.dir=vec(0,0,-1)
  audio.dx=audio.dy=audio.dz=0
  const car={p:vec(10,0,-30),v:vec(0,0,24)}
  const other={p:vec(-100,0,-20)}
  const source=()=>audio.nearby([other,car],()=>true,70)
  const incoming=source()
  assert.equal(incoming.best,car)
  assert.ok(incoming.pan>0&&incoming.rate>1)
  car.p.z=30
  assert.ok(source().rate<1)
  car.v.set(0,0,0)
  audio.dz=24
  assert.ok(source().rate>1)
})

test('Doppler remains finite for falling sections with velocity vectors, scalar traffic and mist',()=>{
  const audio=new AudioFX()
  audio.eye=vec()
  audio.dir=vec(0,0,-1)
  const p=vec(0,24,-15)
  const rate=motion=>{
    const {rate,level,pan}=audio.nearby([{p,...motion}],()=>true,66)
    assert.ok([rate,level,pan].every(Number.isFinite))
    return rate
  }
  assert.ok(rate({velocity:vec(0,-26,0)})>1)
  assert.ok(rate({velocity:12,axis:0,sign:-1})<1)
  assert.ok(rate({v:vec(0,0,40),jet:{}})>1)
  assert.equal(rate({velocity:vec(NaN,Infinity,-Infinity)}),1)
  assert.equal(rate({v:{x:NaN},velocity:{z:NaN}}),1)
})

test('switching to low detail trims existing particles without resetting live fire',()=>{
  const arena=world(), fx=new Effects()
  fx.emit('fire',vec(5,1,-17),2,view.eye)
  for(let i=0;i<5;i++){
    fx.emit('impact',vec(0,1,-18),22,view.eye,UP)
    fx.emit('shatter',vec(0,2,-18),8,view.eye,UP)
    fx.step(dt,arena)
  }
  const flame=fx.fires[0]
  assert.ok(fx.chips.length>250)
  arena.detail=0
  fx.step(dt,arena)
  assert.ok(fx.chips.length<=250&&fx.sprites.length<=105)
  assert.equal(fx.fires[0],flame)
})

test('fires of every size burn down to nothing without an error',()=>{
  const arena=world(), fx=new Effects()
  for(let round=0;round<150;round++){
    fx.emit('fire',vec(round%7,1,-9),.3+round%5*.6,view.eye)
    // The last frame of a fire leaves almost nothing of its size.
    for(const fire of fx.fires){fire.fuel=0;fire.life=dt+.0004*(1+round%4);fire.smoke=fire.next=0}
    for(let i=0;i<4;i++)fx.step(dt,arena)
    assert.equal(fx.fires.length,0)
  }
})
