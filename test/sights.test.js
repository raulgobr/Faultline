import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,ID,FORWARD,rot,UP,ARMOR_DELAY} from '../src/game/common.js'
import {dispersion,coneRadius,launchVector,throwState,meteorSight,markStrike,projectSight,armorStatus,wellEnvelope} from '../src/game/sighting.js'
import {fireRound,advanceRound,coolBarrel} from '../src/game/autocannon.js'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize} from '../src/game/physics.js'

await Physics.ready()
function world(t){
  const ph=new Physics()
  t.after(()=>ph.dispose())
  return ph
}

test('G002 cold, short and hot shot groups all fit the projected sight at different FOVs',()=>{
  const a={time:1,heat:0,overheat:0,projectiles:[],cooldowns:[],scatter:r=>vec(r,0,0),emit(){}}
  assert.equal(dispersion(a),0)
  fireRound(a,vec(),FORWARD)
  assert.equal(a.projectiles[0].v.x,0)
  const step=()=>{
    a.time+=.133
    const radius=dispersion(a)
    fireRound(a,vec(),FORWARD)
    const v=a.projectiles.at(-1).v
    for(const fov of [55,72,95]){
      const x=540*Math.abs(v.x/v.z)/Math.tan(fov*Math.PI/360)
      assert.ok(Math.abs(coneRadius(radius,fov,1080)-x)<.008)
    }
    return radius
  }
  const short=step()
  for(let i=0;i<22;i++)step()
  const hot=step()
  assert.ok(hot>short*2)
  a.time+=.4
  assert.ok(dispersion(a)<hot)
  coolBarrel(a,4)
  assert.equal(dispersion(a),0)
})

test('G017 the corner of a wide held object catches a jamb outside the reticle ray',t=>{
  const physics=world(t),origin=vec(0,5,0),dir=FORWARD
  const obj={kind:'panel',active:true,p:vec(0,5,-6),s:vec(3,1,.6),q:rot(),mass:1}
  physics.attach(obj)
  physics.hold(obj,true)
  const a={physics,held:obj,scatter:()=>vec(),emit(){}}
  assert.equal(throwState(a,origin,dir),'clear')
  const jamb=physics.solid(vec(1.46,5,-8.25),vec(.22,4,.65),{kind:'tower'})
  assert.ok(!physics.ray(origin,dir,12,obj,true))
  assert.equal(throwState(a,origin,dir),'blocked')
  physics.release(jamb)
  const v=launchVector(a,origin,dir)
  assert.equal(throwState(a,vec(0,5,14),dir),'pulling')
  assert.ok(Arena.prototype.grab.call(a,origin,dir))
  assert.ok(v.distanceTo(obj.body.linvel())<.005)
})

test('G020 the contracting field follows all eight physical pulls and distinguishes the last one before release',()=>{
  for(const timeScale of [1,.25]){
    const log=[],field={p:vec(),age:0,nextPulse:0,life:3.24}
    const a={wells:[field],city:{towers:[]},objects:[],active:new Set(),emit(k,p,s){log.push([k,s,field.age])},blast(){log.push(['blast'])}}
    let previous=0
    for(let i=0;i<850&&a.wells.length;i++){
      const before=log.length
      Arena.prototype.advanceWells.call(a,stepSize*timeScale)
      const fx=wellEnvelope(field)
      if(!a.wells.length)break
      if(log.length>before){
        assert.equal(fx.beat,1)
        assert.equal(fx.final,log.length===8)
      }else assert.ok(fx.ring<=previous+.0001)
      previous=fx.ring
    }
    assert.equal(log.length,9)
    assert.equal(log.filter(v=>v[1]===2).length,1)
    assert.equal(log[7][1],2)
    assert.equal(log[8][0],'blast')
  }
})

test('G023 a fast car clears a shot before impact, leaving a neutral mark only on the wall behind',t=>{
  const physics=world(t)
  const wall=physics.solid(vec(0,4,-21),vec(8,12,.5),{kind:'ground'})
  const car=physics.solid(vec(0,4,-11),vec(3,1.8,2.1),{kind:'car',vehicle:true})
  const shot={p:vec(0,4,0),v:vec(0,0,-371),life:2}
  const a={time:0,physics,strikes:[],emit(){}}
  assert.ok(advanceRound(a,shot,stepSize))
  assert.equal(a.strikes.length,0)
  physics.release(car)
  for(let i=0;i<10&&advanceRound(a,shot,stepSize);i++)a.time+=stepSize
  assert.equal(a.strikes.length,1)
  assert.equal(a.strikes[0].direct,false)
  assert.ok(Math.abs(a.strikes[0].p.z+20.75)<.02)
  const view={eye:vec(0,4,0),q:ID,aspect:16/9,fov:72}
  assert.equal(projectSight(a.strikes[0].p,view).x,50)
  assert.equal(projectSight(vec(0,4,20),view),null)
  for(let i=0;i<6;i++)markStrike(a,vec(1,2,-3),{vehicle:true})
  assert.equal(a.strikes.length,3)
  assert.ok(a.strikes.every(x=>x.direct))
  physics.release(wall)
})

test('G024 a roof overhang intercepts the forecast and live lead round at the same point',t=>{
  const physics=world(t)
  const origin=vec(0,5,0),dir=vec(0,-1,-5).normalize()
  const a={physics,time:0,salvos:0,cooldowns:[0,0,0,0],meteors:[],projectiles:[],strikes:[],heat:0,range:(lo,hi)=>(lo+hi)*.5,emit(){},
    blast(p){this.contact=p.clone()}}
  const road=meteorSight(a,origin,dir)
  assert.ok(road&&!road.early&&road.p.y<.01)
  physics.solid(vec(0,15,-25),vec(16,.72,17),{kind:'tower'})
  const cover=meteorSight(a,origin,dir)
  assert.ok(cover.early&&cover.p.y>15)
  Arena.prototype.trigger.call(a,origin,dir,3,true)
  Arena.prototype.advanceShots.call(a,stepSize)
  const mid=meteorSight(a,origin,dir)
  assert.ok(mid.live&&mid.p.distanceTo(cover.p)<.001)
  for(let i=0;i<120&&!a.contact;i++)Arena.prototype.advanceShots.call(a,stepSize)
  assert.ok(a.contact.distanceTo(cover.p)<.002)
})

test('G026 even a small hit exposes the full recovery delay, with a reset for the next hit',()=>{
  const r={hp:99.67,arena:{time:81},lastHurt:81}
  assert.equal(armorStatus(r).ratio,1)
  r.arena.time+=ARMOR_DELAY*.6
  assert.ok(Math.abs(armorStatus(r).ratio-.4)<.001)
  r.lastHurt=r.arena.time
  assert.equal(armorStatus(r).remaining,ARMOR_DELAY)
  r.arena.time+=ARMOR_DELAY+.03
  assert.equal(armorStatus(r).ratio,0)
  r.lastHurt=r.arena.time
  r.hp=100
  assert.equal(armorStatus(r).ratio,0)
})
