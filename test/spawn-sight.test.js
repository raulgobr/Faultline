import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Response} from '../src/game/response.js'
import {Score} from '../src/game/score.js'
import {inView} from '../src/game/spawn-sight.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// An empty street grid. Whatever lies in front of the player is in the picture.
function scene(t,eye=vec(0,30,0)){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const player={eye,dir:vec(0,0,-1),velocity:vec(),yaw:0,pitch:0,flying:true}
  const a=Object.assign(Object.create(Arena.prototype),{
    physics,objects:[],active:new Set(),rubble:new Set(),ruins:[],cars:[],falling:[],revision:0,
    city:{towers:[],props:[],fixed:[]},fx:{fires:[]},time:0,score:new Score(),emit(){}
  })
  const r=a.response=new Response(a,player)
  const turn=yaw=>{
    player.yaw=yaw
    player.dir.set(-Math.sin(yaw),0,-Math.cos(yaw))
  }
  const face=p=>turn(Math.atan2(player.eye.x-p.x,player.eye.z-p.z))
  const step=()=>{
    a.time+=dt
    r.step(dt)
    physics.step()
  }
  return {a,r,player,turn,face,step}
}

test('SIGHT-01 aircraft start outside the picture and fly in to their circle',t=>{
  for(const yaw of [0,1.3,-2.5]){
    const {a,r,player,turn}=scene(t)
    turn(yaw)
    r.remember()
    r.level=5
    for(let n=0;n<3;n++){
      const u=r.deploy('helicopter',player.eye),start=u.p.distanceTo(player.eye)
      assert.ok(!inView(a,u.p,u.p.y)&&start>110,`yaw ${yaw}, aircraft ${n} starts ${start.toFixed(0)} m away`)
      let seconds=0,fastest=0
      while(u.p.distanceTo(player.eye)>u.radius+30&&seconds<12){
        r.fly(u,dt)
        fastest=Math.max(fastest,Math.hypot(u.v.x,u.v.z))
        seconds+=dt
      }
      assert.ok(seconds<8&&fastest>25,`${seconds.toFixed(1)} s at up to ${fastest.toFixed(0)} m/s`)
      for(let i=0;i<600;i++)r.fly(u,dt)
      assert.ok(!u.inbound&&Math.hypot(u.v.x,u.v.z)<22)
    }
  }
})

test('SIGHT-02 aircraft fly home, and vanish only once nobody can see them',t=>{
  for(const watched of [true,false]){
    const {a,r,face,turn,step}=scene(t)
    r.level=3
    r.coolAt=1e9
    const u=r.deploy('helicopter',r.lastKnown)
    for(let i=0;i<500;i++){a.time+=dt;r.fly(u,dt)}
    u.age=7
    r.level=0
    face(u.p)
    step()
    assert.ok(u.leaving&&r.units.includes(u)&&a.objects.includes(u))
    assert.ok(!r.sighted(),'a crew on its way home reports nothing')
    let seconds=0,seen=true,distance=0
    if(!watched)turn(Math.atan2(u.p.x-r.player.eye.x,u.p.z-r.player.eye.z))
    while(r.units.includes(u)&&seconds<40){
      if(watched)face(u.p)
      seen=inView(a,u.p,u.p.y,u)
      distance=u.p.distanceTo(r.player.eye)
      step()
      seconds+=dt
    }
    assert.ok(!a.objects.includes(u)&&!r.shots.length)
    if(watched)assert.ok(distance>600&&seconds<30,`gone at ${distance.toFixed(0)} m after ${seconds.toFixed(0)} s`)
    else assert.ok(!seen&&seconds<6,`gone after ${seconds.toFixed(1)} s`)
  }
})

test('SIGHT-03 a retired patrol far down the street stays until the player looks elsewhere',t=>{
  const {a,r,player,face,step}=scene(t)
  const u=r.deploy('patrol',vec(0,0,0))
  u.stopped=true
  u.p.set(1.9,u.p.y,-190)
  u.body.setTranslation(u.p,true)
  u.body.setNextKinematicTranslation(u.p)
  u.age=20
  face(u.p)
  for(let i=0;i<180;i++)step()
  assert.ok(r.parked.includes(u)&&a.objects.includes(u)&&player.eye.distanceTo(u.p)>155)
  player.yaw+=Math.PI
  player.dir.negate()
  for(let i=0;i<60;i++)step()
  assert.ok(!r.parked.length&&!a.objects.includes(u))
})

test('SIGHT-05 a call waits a while for a hidden street before a unit may start in the picture',t=>{
  const {a,r,player,turn}=scene(t,vec(2,60,220))
  // The whole neighbourhood of the fire lies open in front of the player.
  turn(0)
  player.dir.set(0,-.3,-1).normalize()
  const site=vec(2,0,60)
  assert.ok(!r.deploy('patrol',site))
  let waited=0
  while(!r.deploy('patrol',site)&&waited<40){a.time+=1.25;waited+=1.25}
  assert.ok(waited>=14&&waited<17,waited+' s')
  assert.ok(inView(a,r.units[0].p))
  // The next call starts to wait anew, and leaves at once if it can hide.
  player.dir.negate()
  a.time+=20
  assert.ok(r.deploy('patrol',site)&&!inView(a,r.units[1].p))
})

test('SIGHT-04 people whose errand is over leave the city only behind the player\'s back',t=>{
  const {a,turn,player}=scene(t,vec(0,20,0))
  const c=a.crowd=new Crowd(a)
  while(c.people.length)c.remove(c.people.length-1)
  const x=c.add(vec(10.7,.22,-95))
  x.from=x.dest
  x.dest=x.from.links[0]
  x.transient=.1
  const run=seconds=>{for(let i=0;i<seconds*60;i++)c.step(dt,player.eye)}
  run(6)
  assert.ok(c.people.includes(x),'still in the picture')
  turn(Math.PI)
  run(4)
  assert.ok(!c.people.length)
})
