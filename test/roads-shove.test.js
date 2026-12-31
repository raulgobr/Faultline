import {test} from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-simd-compat'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {streetCar} from '../src/game/traffic.js'
import {deflectUnit} from '../src/game/dispatch.js'
import {rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()
const dt=1/60

// An empty city whose only road in is the western harbour bridge.
function bridge(t){
  const arena=new Arena('free'),player=new Player()
  player.eye.set(-180,2,40)
  const r=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  t.after(()=>arena.dispose())
  for(const car of [...arena.cars])arena.remove(car)
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  for(const b of arena.bridges)if(b.k!==1)b.roadOpen=false
  r.lastKnown.copy(player.eye)
  const step=()=>{
    r.dispatch=r.advance=r.coolAt=1e9
    r.level=5
    r.hp=100
    arena.step(dt,{origin:player.eye,dir:vec(0,0,-1)})
  }
  step()
  const random=seeded(4)
  // A car across the road with nobody at the wheel.
  const leave=(x,z,abandoned=false,turn=0)=>{
    const car=streetCar(900+arena.cars.length,0,random)
    Object.assign(car,{speed:0,velocity:0,axis:1,sign:1,street:14,p:vec(x,car.s.y*.5+.05,z),q:rot(0,turn),abandoned})
    arena.cars.push(car)
    arena.objects.push(car)
    arena.physics.attach(car,true)
    if(!abandoned)arena.activate(car)
    return car
  }
  // Drive this kind up to the middle of the bridge.
  const call=kind=>{
    const u=r.deploy(kind,r.lastKnown)
    while(u.p.x<-470)step()
    return u
  }
  return {arena,r,step,leave,call}
}

test('a tank pushes the wrecks aside that close the whole deck, without squeezing them',t=>{
  const {step,leave,call}=bridge(t),u=call('tank')
  const cars=[-1,0,1].map(i=>leave(-380,56+4.75*i,false,.1*i)),last=cars.map(c=>c.p.clone())
  let fastest=0,time=0
  for(;time<60*60&&u.p.x<-330;time++){
    step()
    cars.forEach((c,i)=>{
      fastest=Math.max(fastest,c.p.distanceTo(last[i])/dt)
      last[i].copy(c.p)
    })
  }
  assert.ok(u.p.x>=-330&&time*dt<45,`it stands at ${u.p.x.toFixed(0)} after ${(time*dt).toFixed(0)} s`)
  assert.ok(fastest<6,`a wreck flies off at ${fastest.toFixed(1)} m/s`)
  assert.ok(cars.every(c=>c.body&&!c.wrecked&&c.damage<.3&&c.p.y>.5))
})

test('a patrol car gets through abandoned cars that close the deck, and takes them at one end',t=>{
  const {step,leave,call}=bridge(t),u=call('patrol')
  const cars=[-1,0,1].map(i=>leave(-380,56+4.75*i,true))
  let time=0
  for(;time<60*60&&u.p.x<-340;time++)step()
  assert.ok(u.p.x>=-340&&time*dt<32,`it stands at ${u.p.x.toFixed(0)} after ${(time*dt).toFixed(0)} s`)
  // None of them has been taken along.
  assert.ok(cars.some(c=>c.active)&&cars.every(c=>c.body&&!c.wrecked&&c.p.x<-355))
})

test('wrecks jammed against something solid stop the vehicle that pushes them',t=>{
  const {arena,step,leave,call}=bridge(t),u=call('apc'),wall=-376
  const cars=[-1,0,1].map(i=>leave(-380,56+4.75*i)),last=cars.map(c=>c.p.clone())
  arena.physics.scene.createCollider(R.ColliderDesc.cuboid(.5,3,8).setTranslation(wall+.5,2,56))
  let nearest=-Infinity,fastest=0
  for(let i=0;i<18*60;i++){
    step()
    nearest=Math.max(nearest,u.p.x+u.s.z*.5)
    cars.forEach((c,i)=>{
      fastest=Math.max(fastest,c.p.distanceTo(last[i])/dt)
      last[i].copy(c.p)
    })
  }
  // The coachwork stays between the bumper and the wall.
  assert.ok(nearest>-381.5&&nearest<wall-.9,`the bumper is ${(wall-nearest).toFixed(2)} m from the wall`)
  assert.ok(fastest<6,`a wreck shoots off at ${fastest.toFixed(1)} m/s`)
})

test('a unit that is knocked out of its line on the way goes on',t=>{
  const {step,leave,call}=bridge(t),u=call('apc'),car=leave(-458,59.2,false,1.2)
  for(let i=0;i<40&&u.p.x<-464;i++)step()
  // Something heavy hits it from the left, and a wreck keeps it from straightening out.
  deflectUnit(u,vec(0,0,u.mass*4),u.p.clone().add(vec(2,0,0)))
  assert.ok(u.route.skid)
  for(let i=0;i<30*60&&u.p.x<-400;i++)step()
  assert.ok(u.p.x>=-400&&!u.dislodged&&car.body,`it stands at ${u.p.x.toFixed(0)},${u.p.z.toFixed(1)}`)
})

test('drivers who block a column for good are pushed aside after some seconds, and not before',t=>{
  const {step,leave,call}=bridge(t),u=call('apc')
  const cars=[-1,0,1].map(i=>Object.assign(leave(-380,56+4.75*i,true),{abandoned:false,speed:8,impactStopUntil:Infinity}))
  let waited=0,time=0
  for(;time<60*60&&u.p.x<-340;time++){
    step()
    if(!cars.some(c=>c.active))waited=Math.max(waited,u.route?.waiting??0)
  }
  assert.ok(waited>5,`it pushes after ${waited.toFixed(1)} s`)
  assert.ok(u.p.x>=-340&&time*dt<45,`it stands at ${u.p.x.toFixed(0)} after ${(time*dt).toFixed(0)} s`)
  assert.ok(cars.every(c=>c.body&&!c.wrecked&&c.damage<.3))
})

test('whoever has a car against the bow can still back away from it',t=>{
  const {r,step,leave,call}=bridge(t),u=call('apc'),from=u.p.x
  // Guided cars do not touch a unit, so one that turns round can end up in its
  // bow. A tanker is never pushed, and there is no other way in.
  leave(from+u.s.z*.5+.5,u.p.z,true).kind='tanker'
  let back=0
  for(let i=0;i<45*60&&r.units.includes(u);i++){
    step()
    back=Math.max(back,from-u.p.x)
  }
  // Without that it never got away by a centimetre.
  assert.ok(back>1.5,`it backed away by ${back.toFixed(1)} m`)
})
