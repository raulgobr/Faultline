import test from 'node:test'
import assert from 'node:assert/strict'
import {Effects} from '../src/game/effects.js'
import {vec,quat,FORWARD} from '../src/game/common.js'
import {SMOKE,chipLimit,spriteLimit,fireLimit} from '../src/game/effects-kinds.js'
import {heatLight} from '../src/render/particles-heat.js'

const dt=1/60,eye=vec(0,12,60)
const world=()=>({projectiles:[],wells:[],cars:[],detail:2,revision:0})
const view=(over={})=>({eye,q:quat(),quality:'high',fov:72,aspect:16/9,look:'day',...over})
const player={weapon:0,tether:null}
const run=(fx,arena,seconds)=>{for(let i=0;i<seconds*60;i++)fx.step(dt,arena)}
function collapse(fx,arena,seconds=2){
  for(let i=0;i<seconds*60;i++){
    if(i%4===0)fx.emit('collapse',vec((i%7)*5-15,14-i%11,i%5*6-10),9,eye)
    if(i%9===0)fx.emit('shatter',vec(i%13-6,18,10),4,eye,vec(0,0,1))
    if(i===20)fx.emit('blast',vec(4,8,12),11,eye)
    fx.step(dt,arena)
  }
}

test('one collapse can fly thousands of fragments inside fixed budgets',()=>{
  const fx=new Effects(),arena=world()
  collapse(fx,arena)
  assert.ok(fx.shards.live(fx.time)>4000)
  assert.ok(fx.sprites.length<=spriteLimit[2]&&fx.chips.length<=chipLimit[2])
  for(const ring of fx.shards.rings)assert.ok(ring.array.every(Number.isFinite))
  fx.build(arena,view(),player)
  for(const batch of [fx.opaque,fx.alpha,fx.glow])for(const list of batch.shapes.values()){
    assert.ok(list.array.subarray(0,list.count*16).every(Number.isFinite))
  }
})

test('drawing the same scene again reuses every buffer and every sprite',()=>{
  const fx=new Effects(),arena=world()
  collapse(fx,arena,1)
  fx.build(arena,view(),player)
  const lists=[...fx.alpha.shapes.values(),...fx.glow.shapes.values()],arrays=lists.map(l=>l.array)
  for(let i=0;i<5;i++)fx.build(arena,view(),player)
  assert.ok(lists.every((l,i)=>l.array===arrays[i]))
  run(fx,arena,20)
  const pooled=fx.spare.length
  assert.ok(pooled>100)
  collapse(fx,arena,.2)
  assert.ok(fx.spare.length<pooled)
})

test('clouds are written from far to near',()=>{
  const fx=new Effects(),arena=world()
  collapse(fx,arena,1)
  fx.build(arena,view(),player)
  const list=fx.alpha.shapes.get('billboard')
  assert.ok(list.count>40)
  let last=Infinity
  for(let i=0;i<list.count;i++){
    const o=i*16,a=list.array,depth=eye.z-a[o+2]
    assert.ok(depth<last*1.02+.05)
    last=depth
  }
})

test('lights are packed by importance and end with a zero radius',()=>{
  const fx=new Effects(),arena=world()
  fx.emit('fire',vec(10,1,30),2,eye)
  fx.emit('blast',vec(0,6,20),9,eye)
  fx.step(dt,arena)
  fx.build(arena,view(),player)
  const {lights,flashes}=fx
  assert.ok(lights instanceof Float32Array&&lights.length===256)
  // The strongest light sits where the shadow atlas is drawn from.
  assert.ok([0,1,2].every(i=>lights[i]===flashes[i]))
  assert.equal(lights[7],1)
  let count=0
  while(count<32&&lights[count*8+3]>0)count++
  assert.equal(count,fx.lightCount)
  assert.ok(count>=2)
  assert.ok(lights.subarray(0,count*8).every(Number.isFinite))
  const weight=i=>{
    const o=i*8,d=Math.hypot(lights[o]-eye.x,lights[o+1]-eye.y,lights[o+2]-eye.z)
    return lights[o+4]/(d*d+48)
  }
  assert.ok(weight(0)>weight(1))
})

test('a wreck burns for more than a minute unless it is hosed out',()=>{
  const arena=world(),car={p:vec(5,1,30),s:vec(2,1,4),vehicle:true}
  const left=new Effects()
  left.emit('fire',car.p,2,eye,null,car)
  run(left,arena,62)
  assert.equal(left.fires.length,1)
  assert.ok(left.sprites.some(s=>s.life>6),'smoke column')
  const hosed=new Effects()
  hosed.emit('fire',car.p,2,eye,null,car)
  for(let i=0;i<60*12&&hosed.fires.length;i++){
    if(i%6===0)hosed.fires[0].life-=.29
    hosed.step(dt,arena)
  }
  assert.equal(hosed.fires.length,0)
})

test('a crowded city drops the furthest street flame first and keeps wrecks and ruins burning',()=>{
  const fx=new Effects(),arena=world(),limit=fireLimit[fx.quality]
  fx.eye.copy(eye)
  const near=fx.ignite(vec(0,1,50),1,null,false,60)
  const far=fx.ignite(vec(0,1,-300),1,null,false,60)
  const ruin=fx.ignite(vec(0,1,-400),1,null,false,60)
  ruin.fed=true
  for(let i=3;i<limit;i++)fx.ignite(vec(i*8-90,1,20),1,null,false,60)
  fx.step(dt,arena)
  assert.ok(near.fuel>0&&far.fuel>0&&ruin.fuel>0)
  // Flames without anything below them come and go without a cost.
  for(let i=0;i<8;i++)fx.ignite(vec(i*8-30,40,70),1,null,true,60)
  fx.step(dt,arena)
  assert.ok(far.fuel>0&&fx.fires.length===limit)
  fx.ignite(vec(4,1,56),1,null,false,60)
  for(let i=0;i<30;i++)fx.step(dt,arena)
  assert.equal(far.fuel,0,'the distant flame dies down')
  assert.equal(fx.fires.filter(f=>f.fuel>0).length,limit,'and nothing else does')
  for(let i=0;i<60;i++){
    fx.ignite(vec(i*8-240,1,-80),1,null,false,60)
    fx.step(dt,arena)
    assert.ok(fx.fires.length<=limit+4)
  }
  assert.ok(fx.fires.includes(near)&&fx.fires.includes(ruin)&&!fx.fires.includes(far))
})

test('a fire on rubble burns for a minute, one on the bare street does not',()=>{
  const burning=kind=>{
    const fx=new Effects(),arena=world()
    arena.physics={ray:p=>({dist:.7,normal:vec(0,1,0),p:vec(p.x,1,p.z),obj:{kind}})}
    fx.ignite(vec(0,1.2,30),2,null,true)
    const left=[]
    for(const seconds of [57,48]){run(fx,arena,seconds);left.push(fx.fires.length)}
    return left
  }
  assert.deepEqual(burning('ruin'),[1,0])
  assert.deepEqual(burning('ground'),[0,0])
})

test('an explosion stops being white hot within half a second',()=>{
  const fx=new Effects(),arena=world()
  fx.emit('blast',vec(0,6,20),14,eye)
  const hottest=()=>{
    fx.build(arena,view(),player)
    const {array,count}=fx.alpha.shapes.get('billboard')
    let heat=0
    for(let i=0;i<count;i++)heat=Math.max(heat,array[i*16+10])
    return heat
  }
  fx.step(dt,arena)
  assert.ok(hottest()>1)
  run(fx,arena,.5)
  assert.ok(hottest()<.66)
  run(fx,arena,1.6)
  assert.ok(hottest()<.12)
})

test('blast smoke is marked apart from the smoke of a fire',()=>{
  const seeds=(seconds,...event)=>{
    const fx=new Effects(),arena=world(),found=[]
    fx.emit(...event)
    run(fx,arena,seconds)
    fx.build(arena,view(),player)
    const {array,count}=fx.alpha.shapes.get('billboard')
    for(let o=0;o<count*16;o+=16)if(array[o+7]===SMOKE&&array[o+10]>=0)found.push(array[o+9])
    return found
  }
  const car={p:vec(5,1,30),s:vec(2,1,4),vehicle:true}
  const blast=seeds(.4,'blast',vec(0,6,20),9,eye),soot=seeds(3,'fire',car.p,2,eye,null,car)
  assert.ok(blast.some(s=>s>=1))
  assert.ok(soot.length>0&&soot.every(s=>s<1))
})

test('the dust volume takes over from the large dust sprites',()=>{
  const cover=volumetric=>{
    const fx=new Effects()
    fx.volumetric=volumetric
    fx.emit('collapse',vec(0,10,10),12,eye)
    return fx.sprites.reduce((sum,s)=>sum+s.size*s.size*s.opacity,0)
  }
  assert.ok(cover(true)<cover(false)*.3)
})

test('hot matter follows a black body: dark red, then yellow, then white',()=>{
  const wall=4,[ember,flame,core]=[1000,1700,2500].map(heatLight)
  assert.ok(ember[0]<wall*.2&&core[0]>wall*8)
  assert.ok(ember[1]/ember[0]<.15&&ember[2]===0)
  assert.ok(flame[1]/flame[0]>.2&&flame[2]/flame[0]<.05)
  assert.ok(core[1]/core[0]>.4&&core[2]/core[0]>.1)
  assert.ok(heatLight(500).every(v=>v===0))
})
