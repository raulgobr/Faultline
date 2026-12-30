import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Effects} from '../src/game/effects.js'
import {buildUnit} from '../src/game/fleet.js'
import {buildMissile,poseMissile,NOZZLE} from '../src/game/fighter-model.js'
import {STREAM,streams,widthAt} from '../src/game/effects-streamers.js'
import {CORE,GLOW,SMOKE} from '../src/game/effects-kinds.js'
import {CollapseMotion} from '../src/game/motion.js'
import {vec,quat} from '../src/game/common.js'
import {smallArena,smallRenderer,smallView} from './helpers/scene.js'

const dt=1/60,EXHAUST=vec(0,0,1.5),player={weapon:0,tether:null}
const world=(units=[],missiles=[])=>({projectiles:[],wells:[],cars:[],detail:2,revision:0,response:{units,missiles,shots:[]}})
const view=(over={})=>({eye:vec(0,100,60),q:quat(),quality:'high',fov:72,aspect:16/9,look:'day',...over})
const missile=(over={})=>Object.assign(buildMissile(),{p:vec(0,100,0),q:quat(),v:vec(0,0,-200),age:0,burning:true},over)
const jet=(over={})=>Object.assign(buildUnit('fighter'),{hp:300,maxHp:300,p:vec(0,100,0),q:quat(),v:vec(0,0,-150),load:1,burner:0,failing:false},over)
function fly(fx,arena,seconds,each){
  for(let i=0;i<Math.round(seconds*60);i++){
    for(const o of [...arena.response.units,...arena.response.missiles])o.p.addScaledVector(o.v,dt)
    each?.(i)
    fx.step(dt,arena)
  }
}
// Every written piece of one kind, oldest first.
function pieces(fx,kind){
  const {array:a,count}=fx.streamers.ring,out=[]
  for(let i=0;i<count;i++){
    const o=i*16
    if(a[o+7]>0&&Math.floor(a[o+11])===kind)out.push({a:vec(a[o],a[o+1],a[o+2]),t0:a[o+3],b:vec(a[o+4],a[o+5],a[o+6]),t1:a[o+7],
      cutA:vec(a[o+8],a[o+9],a[o+10]),cutB:vec(a[o+12],a[o+13],a[o+14]),strength:a[o+15]})
  }
  return out.sort((x,y)=>x.t0-y.t0)
}
const kindOf=(batch,mat)=>{
  const list=batch.shapes.get('billboard')
  let n=0
  for(let i=0;i<(list?.count||0);i++)if(Math.round(list.array[i*16+7])===mat)n++
  return n
}

test('a missile leaves one line of smoke without gaps, and no sprites',()=>{
  const fx=new Effects(),m=missile(),arena=world([],[m])
  fly(fx,arena,2.5,i=>{if(i>40)m.v.applyAxisAngle(vec(0,1,0),.01)})
  fx.build(arena,view(),player)
  const line=pieces(fx,STREAM.ROCKET)
  assert.equal(fx.sprites.length,0)
  assert.ok(line.length>30&&line.length<=70,String(line.length))
  for(let i=1;i<line.length;i++){
    const last=line[i-1],now=line[i]
    // The same point, the same age and the same plane between two pieces.
    assert.ok(last.b.distanceTo(now.a)<1e-3&&Math.abs(last.t1-now.t0)<1e-6)
    assert.ok(last.cutB.distanceTo(now.cutA)<1e-6)
  }
  assert.ok(line.at(-1).b.distanceTo(EXHAUST.clone().applyQuaternion(m.q).add(m.p))<1e-3)
  assert.ok(line[0].a.distanceTo(vec(0,100,0))<8)
})

test('the smoke hangs in the air for seconds, widens, drifts and goes',()=>{
  const fx=new Effects(),m=missile(),arena=world([],[m])
  fly(fx,arena,1)
  arena.response.missiles.length=0
  const look=()=>{const out=[];fx.streamers.each(fx.time,(a,b,radius,opacity)=>out.push({x:a.x,y:a.y,radius,opacity}));return out}
  fly(fx,arena,.1)
  const fresh=look()
  fly(fx,arena,4)
  const old=look()
  assert.ok(fresh.length>10&&old.length===fresh.length)
  assert.ok(old[3].radius>fresh[3].radius*2&&old[3].x>fresh[3].x+5&&old[3].opacity<fresh[3].opacity&&old[3].opacity>.1)
  assert.ok(streams[STREAM.ROCKET][0]>=6)
  fly(fx,arena,streams[STREAM.ROCKET][0])
  assert.equal(look().length,0)
  assert.ok(fx.time>fx.streamers.ring.until)
})

test('the line ends with its missile and the next one starts its own',()=>{
  const fx=new Effects(),first=missile(),arena=world([],[first])
  fly(fx,arena,.5)
  const last=first.p.clone()
  arena.response.missiles=[]
  fly(fx,arena,.2)
  assert.equal(fx.streamers.heads.length,0)
  assert.ok(pieces(fx,STREAM.ROCKET).at(-1).b.distanceTo(last)<2)
  const second=missile({p:vec(80,100,0)})
  arena.response.missiles=[second]
  fly(fx,arena,.5)
  assert.ok(pieces(fx,STREAM.ROCKET).every(({a,b})=>Math.abs(a.x-b.x)<1),'no line from one to the other')
  assert.equal(fx.streamers.heads.length,1)
  assert.equal(fx.streamers.spare.length,0,'the head of the first line is used again')
})

test('after the motor burns out a thinner line goes on from the same point',()=>{
  const fx=new Effects(),m=missile(),arena=world([],[m])
  fly(fx,arena,1,i=>{m.burning=i<30})
  const rocket=pieces(fx,STREAM.ROCKET),glide=pieces(fx,STREAM.GLIDE)
  assert.ok(rocket.at(-1).b.distanceTo(glide[0].a)<1e-3)
  assert.ok(widthAt(STREAM.GLIDE,.5)<widthAt(STREAM.ROCKET,.5)*.6)
})

test('between two steps the line reaches up to the missile as it is drawn',()=>{
  const fx=new Effects(),m=missile(),arena={...world([],[m]),falling:[],objects:[]},motion=new CollapseMotion(),seen=view()
  fly(fx,arena,.5)
  motion.beforeStep(arena)
  const before=m.p.clone()
  fly(fx,arena,1/60)
  motion.reset=false
  motion.frame(seen,.25)
  fx.build(arena,seen,player)
  const drawn=before.lerp(m.p,.25).add(EXHAUST),end=pieces(fx,STREAM.ROCKET).at(-1)
  assert.ok(end.b.distanceTo(drawn)<1e-3)
  assert.ok(end.t1<fx.time&&end.t1>fx.time-dt)
})

test('vapour comes only with a hard turn, soot only from a hit jet',()=>{
  const fx=new Effects(),u=jet(),arena=world([u]),all=()=>[STREAM.TIP,STREAM.ROOT,STREAM.SOOT].map(k=>pieces(fx,k).length>0)
  fly(fx,arena,.3)
  assert.deepEqual(all(),[false,false,false])
  u.load=6.5
  fly(fx,arena,.3)
  fx.build(arena,view(),player)
  assert.deepEqual(all(),[true,true,false])
  assert.equal(fx.streamers.heads.length,4)
  u.load=1
  u.failing=true
  fly(fx,arena,.3)
  fx.build(arena,view(),player)
  assert.deepEqual(all(),[true,true,true])
  const soot=pieces(fx,STREAM.SOOT)
  assert.ok(soot[0].a.distanceTo(NOZZLE)<vec(0,0,150).length()&&soot.every(({strength})=>strength===1))
  // Nothing is left behind by a jet that is gone.
  arena.response.units.length=0
  fly(fx,arena,.05)
  assert.equal(fx.streamers.heads.length,0)
})

test('the afterburner has a flame, a glow and a light, and dies with the engine',()=>{
  const fx=new Effects(),u=jet({burner:1}),arena=world([u])
  const seen=()=>{
    fly(fx,arena,1/60)
    fx.build(arena,view(),player)
    return {plume:fx.glow.shapes.get('plume')?.count||0,core:kindOf(fx.glow,CORE),lights:fx.lightCount}
  }
  const on=seen()
  assert.ok(on.plume>=3&&on.core===1&&on.lights===1)
  u.burner=0
  const off=seen()
  assert.ok(off.plume===0&&off.core===0&&off.lights===0)
  u.burner=1
  u.hp=0
  assert.ok(seen().plume===0)
})

test('from a kilometre away the flame is still a visible point',()=>{
  const fx=new Effects(),m=missile({p:vec(0,100,-1000)}),arena=world([jet({p:vec(0,150,-1000),burner:1})],[m])
  fx.step(dt,arena)
  fx.build(arena,view(),player)
  const list=fx.glow.shapes.get('billboard'),sizes=[]
  for(let i=0;i<list.count;i++)if(list.array[i*16+7]===CORE)sizes.push(list.array[i*16+4])
  // One pixel of a picture 1080 lines high covers 1.4 m at this distance.
  assert.equal(sizes.length,2)
  assert.ok(Math.min(...sizes)>4)
})

test('a launch is a flash and a few puffs, whatever the graphics',()=>{
  for(const software of [false,true]){
    const fx=new Effects()
    fx.software=software
    fx.emit('missileLaunch',vec(0,100,0),1,vec(),vec(0,0,-1),missile())
    const types=fx.sprites.map(s=>s.type)
    assert.ok(types.filter(t=>t===CORE).length===1&&types.filter(t=>t===SMOKE).length>=3&&types.length<=8)
  }
})

test('the simple renderer gets the lines as strokes',()=>{
  const fx=new Effects(),m=missile(),arena=world([jet({burner:1})],[m])
  fx.build(arena,view({software:true}),player)
  fly(fx,arena,.6)
  fx.build(arena,view({software:true}),player)
  const rods=fx.alpha.shapes.get('rod')
  assert.ok(rods.count>=8&&rods.count<30)
  assert.ok(!fx.glow.shapes.get('plume')?.count&&fx.glow.shapes.get('rod').count>=4)
  assert.ok(kindOf(fx.glow,GLOW)>=2)
})

test('every quality draws the lines, and only while there are any',()=>{
  const fx=new Effects(),m=missile(),{gl,renderer}=smallRenderer(),arena=smallArena({response:{units:[jet({burner:1,load:6})],missiles:[m],shots:[]}})
  poseMissile(m)
  const drawn=()=>{
    const calls=[],draw=gl.drawArraysInstanced
    gl.drawArraysInstanced=(...a)=>{calls.push(a);return draw.apply(gl,a)}
    fx.build(arena,smallView({quality:'high'}),player)
    renderer.render(arena,smallView({quality:drawn.quality}),fx)
    gl.drawArraysInstanced=draw
    return calls.some(([,,vertices,count])=>vertices===6&&count===fx.streamers.ring.count)
  }
  for(drawn.quality of ['high','medium','low']){
    fly(fx,arena,.2)
    assert.ok(drawn(),drawn.quality)
  }
  arena.response.units.length=arena.response.missiles.length=0
  for(let i=0;i<700;i++)fx.step(dt,arena)
  drawn.quality='high'
  assert.ok(!drawn())
  assert.deepEqual(gl.errors??[],[])
})
