import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Effects} from '../src/game/effects.js'
import {AudioFX} from '../src/game/audio.js'
import {vec,rot,UP} from '../src/game/common.js'

const dt=1/60
function world(physics){
  return {physics,projectiles:[],wells:[],response:{units:[],shots:[]}}
}
const ground={ray(p,d,max){
  const dist=-p.y/d.y
  if(dist<.01||dist>max)return
  return {p:p.clone().addScaledVector(d,dist),dist,normal:UP}
}}

test('R005 mineral fronts slide along solid walls and pass through open bays',()=>{
  let sealed=true,calls=0,settling=0
  const scene=world({ray(p,d,max){
    if(d.y===0&&max>=2.5)settling++
    else calls++
    const dist=(2-p.x)/d.x
    if(!sealed||dist>max||dist<=0)return
    return {p:p.clone().addScaledVector(d,dist),dist,normal:vec(-1,0,0)}
  }})
  const run=()=>{
    const fx=new Effects()
    fx.billow(vec(0,1,1),vec(13,0,1),8,4,1,.6)
    for(let i=0;i<42;i++)fx.step(dt,scene)
    return fx.sprites[0].p
  }
  const along=run()
  sealed=false
  const through=run()
  assert.ok(along.x<2&&through.x>4)
  assert.ok(along.z>through.z+1)
  assert.ok(calls<24)
  assert.ok(settling<=2*4*12)
})
test('R031 a detached flame needs surviving support close to the source',()=>{
  const scene=world(ground),fx=new Effects()
  const fireAt=y=>{
    const unit={p:vec(2,y,2),s:vec(2,1,3),body:{isValid:()=>true}}
    fx.ignite(unit.p,2,unit)
    fx.step(dt,scene)
    assert.ok(fx.fires.some(f=>f.obj===unit))
    unit.body=null
    fx.step(dt,scene)
  }
  fireAt(18)
  assert.equal(fx.fires.length,0)
  fireAt(.8)
  assert.equal(fx.fires.length,1)
  assert.ok(!fx.fires[0].obj&&fx.fires[0].p.y<.3)
})
test('R032 flames released by a moving wreck retain bounded launch momentum',()=>{
  const fx=new Effects(),scene=world(ground)
  const v=vec(-86,0,0)
  const o={p:vec(0,8,2),s:vec(1,1,1),body:{linvel:()=>v}}
  fx.ignite(o.p,1,o)
  fx.step(dt,scene)
  const flame=fx.sprites.find(a=>a.type===41)
  assert.ok(flame.v.x<-10&&flame.v.x>=-14)
  v.x=86
  o.p.x=20
  fx.fires[0].next=0
  fx.step(dt,scene)
  assert.ok(flame.v.x<0&&flame.p.x<0)
  assert.ok(fx.sprites.some(a=>a.type===41&&a.v.x>10))
})
test('R033 sideways downwash shifts with tilt and fades as shaft power drops',()=>{
  const measure=(rotorPower,angle=0)=>{
    const fx=new Effects(),scene=world(ground)
    scene.response.units.push({p:vec(0,10,0),kind:'helicopter',hp:50,q:rot(0,0,angle),rotorPower})
    fx.downwash(scene)
    return fx.sprites
  }
  const normal=measure(1),slowing=measure(.4,.42)
  assert.equal(normal.length,3)
  assert.ok(slowing.length===2&&slowing.every(p=>p.p.x>1.8&&p.opacity<normal[0].opacity*.27))
  assert.equal(measure(.08).length,0)
  assert.equal(measure(1,Math.PI).length,0)
})
test('R034 stationary supports go quiet and a falling slab carries the rumble',()=>{
  const audio=new AudioFX()
  audio.eye=vec();audio.dir=vec(0,0,-1)
  const span={p:vec(0,10,-10),velocity:vec(0,-14,0),spin:.18}
  const arena={falling:[span],rubble:new Set()}
  assert.ok(audio.rumble(arena).level>.75)
  span.velocity.y=span.spin=0
  assert.equal(audio.rumble(arena).level,0)
  const o={kind:'section',p:span.p,body:{linvel:()=>vec(0,-11,0)}}
  arena.rubble.add(o)
  const a=audio.rumble(arena)
  assert.ok(a.level>.4&&a.best===o)
})
test('R035 covered siren loses highs and regains clarity after clearing the wall',()=>{
  const audio=new AudioFX()
  audio.eye=vec();audio.dir=vec(0,0,-1)
  let sealed=true,n=0
  audio.physics={ray(p,d,len){n++;return sealed&&len>8?{obj:{kind:'tower'}}:null}}
  audio.queries=2
  const unit={p:vec(0,0,-18)}
  const sample=time=>{
    const s=audio.nearby([unit],()=>true,63)
    audio.screenSounds(time,[s])
    return s
  }
  const muffled=sample(1)
  sealed=false
  assert.ok(sample(1.05).covered)
  const open=sample(1.14)
  assert.ok(!open.covered&&muffled.level<open.level*.7)
  assert.equal(n,2)
  audio.pause()
  assert.ok(!audio.physics)
})
