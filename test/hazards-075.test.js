import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID,rot} from '../src/game/common.js'
import {Crowd} from '../src/game/crowd.js'
import {displayWalk} from '../src/game/crowd-motion.js'
import {advanceHazards} from '../src/game/hazards.js'
import {deposit,settleRuins} from '../src/game/ruins.js'
import {Score} from '../src/game/score.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'

await Physics.ready()
const eye=vec(0,4,0)
function scene(t){
  const a={city:{towers:[],props:[]},cars:[],active:new Set(),falling:[],score:new Score(),
    physics:new Physics(),ruins:[],ruinOwners:new Set(),settling:new Set(),ruinRevision:0,
    time:0,fx:{fires:[]}}
  t.after(()=>a.physics.dispose())
  const c=a.crowd=new Crowd(a)
  while(c.people.length)c.remove(c.people.length-1)
  c.refreshBins()
  return a
}
function concrete(height,base=2){
  return {kind:'rubble',rubble:true,active:true,p:vec(0,base+height/2,0),q:ID,s:vec(1.5,height,1.5)}
}

for(const h of [1.4,1.44])test('HAZ-01 a '+h+' m concrete block descending from 2 m traps only the person beneath it',t=>{
  const a=scene(t),c=a.crowd,b=concrete(h)
  const under=c.add(vec(0,.02,0)),safe=c.add(vec(2,.02,0))
  under.style.size=safe.style.size=1
  a.physics.attach(b)
  a.active.add(b)
  for(let i=0;i<60;i++){
    b.beforeV=b.body.linvel()
    b.beforeW=b.body.angvel()
    a.physics.step()
    a.physics.read(b)
    advanceHazards(a,dt)
    assert.ok(under.dead||b.p.y-b.s.y/2>under.p.y+1)
  }
  assert.ok(under.dead&&!safe.dead)
  assert.equal(a.score.fatalities.civilian,1)
  assert.equal(a.score.total,0)
})

test('HAZ-01 a descending edge brushing a shoulder at low speed does not pin the torso',t=>{
  const a=scene(t),b=concrete(1.4,.8)
  const side=a.crowd.add(vec(.96,.02,0))
  Object.assign(b,{beforeV:vec(0,-2,0),mass:4.88})
  a.active.add(b)
  advanceHazards(a,dt)
  assert.ok(!side.dead)
})

test('HAZ-02 settled concrete redirects walking and a removed piece immediately clears the route',t=>{
  const a=scene(t),c=a.crowd,b=concrete(1.4,0)
  b.resting=true
  b.q=rot(0,.35)
  a.physics.attach(b)
  a.active.add(b)
  const w=c.add(vec(-3,.02,0))
  w.exit=vec(5,.02,0)
  w.pace=1.5
  let detour=0
  for(let i=0;i<400;i++){
    c.step(dt,eye)
    const local=w.p.clone().sub(b.p).applyQuaternion(b.q.clone().invert())
    assert.ok(Math.max(Math.abs(local.x),Math.abs(local.z))>.75)
    detour=Math.max(detour,Math.abs(w.p.z))
  }
  assert.ok(w.p.x>1.5&&detour>1)
  a.active.delete(b)
  a.physics.remove(b)
  w.p.set(-1.3,.02,0)
  const wish=vec(1.5,0,0)
  c.avoid(w,wish,false)
  assert.ok(wish.x===1.5&&wish.z===0)
})

test('HAZ-02 a small chip and a thin flat slab leave the walking path clear',t=>{
  const a=scene(t),c=a.crowd
  for(const s of [vec(.15,.16,.14),vec(3,.09,2)]){
    const b={...concrete(s.y,0),s,resting:true}
    a.physics.attach(b)
    a.active.add(b)
  }
  c.refreshBins()
  assert.equal(c.looseObstacles,false)
})

test('HAZ-03 a growing pile supports a bystander without a lateral jump or stale walking height',t=>{
  const a=scene(t),c=a.crowd
  const w=c.add(vec(0,.02,0)),safe=c.add(vec(15,.02,0))
  w.wait=safe.wait=4
  const pile=deposit(a,vec(),150)
  for(let i=0;i<90;i++){
    a.time+=dt
    settleRuins(a)
    const y=w.p.y
    c.step(dt,eye)
    assert.ok(w.p.y-y<.33)
    assert.ok(Math.abs(w.p.y-pile.s.y)<.001)
    assert.ok(Math.hypot(w.p.x,w.p.z)<.01)
  }
  assert.ok(w.p.y>2&&safe.p.distanceTo(vec(15,.02,0))<.01)
  w.motion.speed=w.speed=1
  assert.ok(Math.abs(displayWalk(w,{alpha:1},dt,0,null).p.y-w.p.y)<.01)
})

test('HAZ-04 late arrivals avoid live flames and can pass once the fire is out',t=>{
  const a=scene(t),c=a.crowd
  const f={p:vec(0,.18,0),r:2.88,life:8}
  a.fx.fires.push(f)
  const w=c.add(vec(0,.02,-3))
  w.exit=vec(0,.02,6)
  w.pace=1.65
  for(let i=0;i<180;i++){
    c.step(dt,eye)
    assert.ok(w.p.distanceTo(f.p)>f.r)
  }
  assert.ok(Math.abs(w.p.x)>1&&!w.dead)
  f.life=0
  for(let i=0;i<420&&w.exit;i++)c.step(dt,eye)
  assert.ok(w.p.z>5)
})

test('HAZ-04 an intervening wall or a higher storey shields the original route',t=>{
  const a=scene(t),c=a.crowd
  const fire={p:vec(0,4.2,0),r:3,life:8}
  a.fx.fires.push(fire)
  const w=c.add(vec(0,.02,-3))
  w.exit=vec(0,.02,5)
  for(let i=0;i<6;i++)c.step(dt,eye)
  assert.ok(w.p.z>-3&&w.p.x===0&&!w.panic)
  fire.p.y=.18
  a.physics.solid(vec(0,1,-1.2),vec(3,2,.15),{kind:'tower'})
  for(let i=0;i<8;i++)c.step(dt,eye)
  assert.ok(w.p.z>-3&&w.p.x===0&&!w.panic)
})

test('HAZ-06 someone run over by a responder is neither scored nor reported as the work of the player',t=>{
  const a=scene(t),incidents=[]
  a.score.onIncident=kind=>incidents.push(kind)
  const u={kind:'patrol',military:true,hp:75,speed:14,route:{},p:vec(0,.79,0),q:ID,s:vec(2.05,1.5,4.7),v:vec(0,0,-14)}
  a.response={units:[u]}
  const victim=a.crowd.add(vec(0,.02,-1.5))
  advanceHazards(a,dt)
  assert.ok(victim.dead)
  assert.equal(a.score.fatalities.civilian,0)
  assert.equal(incidents.length,0)
  // A patrol car thrown by the player is a different matter.
  Object.assign(u,{route:null,active:true,beforeV:u.v,beforeW:vec(),mass:1.9})
  a.response.units.length=0
  a.active.add(u)
  const other=a.crowd.add(vec(0,.02,-1.5))
  advanceHazards(a,dt)
  assert.ok(other.dead)
  assert.equal(a.score.fatalities.civilian,1)
})

test('HAZ-07 walkers go round a burnt-out vehicle at any angle',t=>{
  for(const [kind,s] of [['tank',vec(3.5,2.7,7.6)],['patrol',vec(2.05,1.5,4.7)],['suv',vec(2,1.6,4.6)]])for(const yaw of [0,.7,1.5]){
    const a=scene(t),c=a.crowd
    const from=c.nodes.find(n=>n.links.some(l=>l.block===n.block&&n.p.distanceTo(l.p)>24))
    const to=from.links.find(l=>l.block===from.block&&from.p.distanceTo(l.p)>24)
    const wreck={kind,vehicle:kind==='suv',wrecked:true,active:true,resting:true,s,q:rot(0,yaw),p:from.p.clone().lerp(to.p,.5)}
    wreck.p.y+=s.y*.5
    a.active.add(wreck)
    if(wreck.vehicle)a.cars.push(wreck)
    c.refreshBins()
    let inside=0,passed=0
    const cos=Math.cos(yaw),sin=Math.sin(yaw)
    for(let i=0;i<60*30;i++){
      if(i%90===0&&i<900){
        const back=i%180===0,w=c.add((back?to:from).p.clone())
        w.from=back?to:from
        w.dest=back?from:to
      }
      c.step(dt,eye)
      for(const w of c.people){
        const x=w.p.x-wreck.p.x,z=w.p.z-wreck.p.z
        if(Math.abs(x*cos-z*sin)<s.x*.5-.1&&Math.abs(x*sin+z*cos)<s.z*.5-.1)inside++
        if(!w.arrived&&(w.p.x-wreck.p.x)*(w.dest.p.x-w.from.p.x)+(w.p.z-wreck.p.z)*(w.dest.p.z-w.from.p.z)>120){
          w.arrived=true
          passed++
        }
      }
    }
    assert.ok(inside<12&&passed>=6,`${kind} at ${yaw}: ${(inside/60).toFixed(1)} s inside, ${passed} went past`)
  }
})
