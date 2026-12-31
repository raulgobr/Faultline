import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {streetCar} from '../src/game/traffic.js'
import {obstruction} from '../src/game/obstacles.js'
import {roadHazards} from '../src/game/traffic-grid.js'
import {quat,rot,seeded,vec} from '../src/game/common.js'

await Physics.ready()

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
    arena.step(1/60,{origin:player.eye,dir:vec(0,0,-1)})
  }
  step()
  const random=seeded(4)
  const lorry=(x,z,sign,speed=0)=>{
    const car=streetCar(900+arena.cars.length,speed,random,'lorry')
    Object.assign(car,{velocity:0,axis:1,sign,street:14,p:vec(x,car.s.y*.5+.05,z),q:rot(0,-sign*Math.PI/2)})
    arena.cars.push(car)
    arena.objects.push(car)
    arena.physics.attach(car,true)
    return car
  }
  const call=(kind,x)=>{
    const u=r.deploy(kind,r.lastKnown)
    while(u.p.x<x)step()
    return u
  }
  return {arena,step,lorry,call}
}

test('a tank drives past lorries that have pulled over without halting at each of them',t=>{
  const {step,lorry,call}=bridge(t)
  // As far to the right as a lorry gets, between the bridge and the next junction.
  for(let i=0;i<4;i++)lorry(-486+i*11,52.82,-1)
  const u=call('tank',-520)
  let least=Infinity
  while(u.p.x<-440){
    step()
    least=Math.min(least,u.speed)
  }
  assert.ok(least>6,`${least.toFixed(1)} m/s`)
})

test('a driver does not take the siren beside him for an obstacle, but a wreck he does',t=>{
  const {lorry}=bridge(t),car=lorry(-480,52.82,-1),half=1.8
  const beside=route=>({p:vec(-482,1.2,52.82+car.s.x*.5+half+.1),q:quat(),s:vec(7,2.4,half*2),mass:50,body:{},route})
  const [siren]=roadHazards([beside({})],null),[wreck]=roadHazards([beside(null)],null)
  assert.equal(obstruction(car,[siren],-1,0),Infinity)
  assert.ok(obstruction(car,[wreck],-1,0)<0)
})

test('a patrol car gets away from a wrecked lorry that touches its flank',t=>{
  const {arena,step,lorry,call}=bridge(t),u=call('patrol',-400),{x,z}=u.p
  const car=lorry(x+3,z-u.s.x*.5-1.24,-1)
  arena.activate(car)
  let time=0
  for(;time<20*60&&u.p.x<x+30;time++)step()
  assert.ok(u.p.x>=x+30,`it stands at ${(u.p.x-x).toFixed(1)} m after ${(time/60).toFixed(0)} s`)
  assert.ok(Math.abs(car.p.x-x-3)<.6&&!car.wrecked)
})
