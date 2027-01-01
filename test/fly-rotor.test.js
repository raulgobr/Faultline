import test from 'node:test'
import assert from 'node:assert/strict'
import {flightRun} from './helpers/flight.js'
import {vec} from '../src/game/common.js'
import {headingOf} from '../src/game/pilot-tools.js'
import {sidesAt} from '../src/game/pilot-air-tools.js'

const near=(a,b,by,what)=>assert.ok(Math.abs(a-b)<=by,`${what}: ${a} is not within ${by} of ${b}`)
const up=u=>vec(0,1,0).applyQuaternion(u.q)

test('flight range fixtures rest on roof and plaza pads and are listed for map and prompt',t=>{
  const {arena,hangar,player,step}=flightRun(t)
  const [roof,plaza]=hangar.stands.map(s=>s.entry?.obj)
  assert.ok(roof&&plaza)
  const hospital=arena.city.towers.find(b=>b.name==='NORTHBANK GENERAL')
  step(1.5)
  near(roof.p.y-1.85,hospital.top,.6,'on the roof')
  near(roof.p.x,hospital.x,.5,'on the pad')
  near(plaza.p.y,1.85+.22,.35,'on the plaza')
  assert.ok(plaza.p.distanceTo(player.eye)>20,'clear of the spawn point')
  for(const u of [roof,plaza]){
    assert.equal(arena.garage.filter(a=>a.obj===u&&a.name==='Helicopter').length,1)
    assert.ok(up(u).y>.99,'upright')
    assert.equal(u.rotorSpeed,0)
  }
})

test('the rotor needs a moment, then Space lifts off and it hovers on the spot',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.sit(u)
  assert.equal(craft.wings,'helicopter')
  assert.ok(craft.maxHp>400)
  run.hold('Space')
  run.step(1)
  assert.ok(craft.flight.down,'not before the rotor turns')
  run.step(5)
  assert.ok(craft.height>20,`only ${craft.height} m up`)
  run.hold()
  run.step(3)
  const at=u.p.clone()
  run.step(3)
  assert.ok(u.p.distanceTo(at)<.6,`drifted ${u.p.distanceTo(at)} m`)
  assert.equal(craft.hp,craft.maxHp)
  assert.equal(run.seen('rotorStart').length,1)
})

test('it leans into its way, turns with the mouse and needs room to stop',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(0,110,200),0)
  run.hold('KeyW')
  run.step(.6)
  assert.ok(up(u).z<-.12,'nose down')
  run.step(6)
  near(-craft.v.z,45,5,'cruise')
  assert.ok(Math.abs(craft.v.x)<1.5)
  run.hold()
  const from=u.p.z
  run.step(.5)
  assert.ok(-craft.v.z>25,'it does not stop at once')
  run.step(6)
  assert.ok(craft.v.length()<1.5,`still ${craft.v.length()} m/s`)
  assert.ok(from-u.p.z>40,'it takes room to stop')
  run.face(-Math.PI/2)
  run.step(2.5)
  near(headingOf(u.q),-Math.PI/2,.08,'heading')
  run.hold('KeyD')
  run.step(4)
  assert.ok(craft.v.z>18,'D goes to the right of the nose')
})

test('it settles on a roof and stands there when the player gets out',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),hospital=run.arena.city.towers.find(b=>b.name==='NORTHBANK GENERAL')
  // The pad is free once its own helicopter is gone.
  run.arena.remove(run.find('helicopter',[28,-532]))
  const craft=run.launch(u,vec(hospital.x,hospital.top+30,hospital.z),0)
  run.hold('KeyC')
  run.step(12)
  assert.ok(craft.flight.down,'weight on the wheels')
  near(u.p.y-1.85,hospital.top,.6,'on the roof')
  assert.equal(craft.hp,craft.maxHp,'a soft landing costs nothing')
  run.hold()
  run.player.dismount(run.arena)
  assert.ok(run.player.craft===null)
  assert.ok(run.player.eye.y>hospital.top+1&&run.player.eye.y<hospital.top+6)
  const p=u.p.clone()
  run.step(2)
  assert.ok(u.p.distanceTo(p)<.3)
  assert.ok(u.hp>0&&!u.failing)
})

test('a wall breaks the rotor: it spins, sinks and does not fly again',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),b=run.arena.city.towers.filter(b=>b.top>70).sort((p,q)=>p.z-q.z)[0]
  const craft=run.launch(u,vec(b.x+b.w*.5+16,48,b.z),Math.PI/2)
  run.hold('KeyW')
  run.step(4,()=>craft.flight.blades===4)
  assert.ok(craft.flight.blades<4,'the blades have hit the wall')
  assert.ok(run.seen('notice').some(e=>e.dir===null))
  run.hold('Space')
  const from=u.p.y,turned={sum:0,last:headingOf(u.q)}
  run.step(2.5,()=>{
    if(!run.player.craft)return false
    const now=headingOf(u.q)
    turned.sum+=Math.atan2(Math.sin(now-turned.last),Math.cos(now-turned.last))
    turned.last=now
  })
  assert.ok(u.p.y<from-4,'it sinks although Space is held')
  assert.ok(Math.abs(turned.sum)>1.2,`turned only ${turned.sum}`)
})

test('with a broken rotor it still comes down in one piece',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(0,45,150),0)
  craft.flight.blades=3
  run.hold('Space')
  run.step(11,()=>!!run.player.craft&&!craft.flight.down)
  assert.ok(run.player.craft===craft,'the pilot is still in it')
  assert.ok(craft.flight.down,`still ${craft.height} m up`)
  assert.ok(craft.hp<craft.maxHp&&craft.hp>craft.maxHp*.5,`${craft.hp} left`)
})

test('a fall without a rotor is the end of it, though not of the player',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(0,60,150),0)
  // The last blade is gone, so nothing holds it any more.
  craft.flight.blades=0
  run.step(6,()=>!!run.player.craft)
  assert.ok(run.player.craft===null)
  assert.ok(run.player.gliding||run.player.flying)
  assert.ok(run.player.arrival>1,'protected for a moment')
  run.step(2)
  assert.ok(u.wrecked||!u.body)
  assert.ok(run.seen('blast').length>0,'it blows up')
  assert.ok(run.response.hp>0)
})

test('the edge of the world turns it back without a stop, and says why',t=>{
  // The world is no box any more: east of the new town it ends sooner than in the hills.
  const {right}=sidesAt(vec(0,0,-200))
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(right-150,90,-200),-Math.PI/2,40)
  run.hold('KeyW','ShiftLeft')
  let most=-Infinity,jerk=0,before=craft.v.clone()
  run.step(14,()=>{
    most=Math.max(most,u.p.x)
    jerk=Math.max(jerk,craft.v.distanceTo(before))
    before.copy(craft.v)
  })
  assert.ok(most<right+60,`got to ${most}`)
  assert.ok(jerk<.5,`${jerk} m/s in one step`)
  assert.ok(run.player.craft===craft&&craft.hp===craft.maxHp)
  assert.ok(run.seen('notice').some(e=>e.obj===undefined||e.name==='notice'))
})

test('getting out in mid-air: the player glides down, the helicopter falls and burns',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4])
  run.launch(u,vec(0,120,150),0)
  run.step(.1)
  run.player.dismount(run.arena)
  assert.ok(run.player.gliding)
  const from=run.player.eye.y
  run.step(3)
  assert.ok(run.player.eye.y<from-8&&run.player.eye.y>from-40,`fell from ${from} to ${run.player.eye.y}`)
  run.step(9)
  assert.ok(u.wrecked||!u.body,'nobody caught it')
  assert.ok(run.player.eye.y>1)
})

test('the card tells the height far above the ground as well',t=>{
  const run=flightRun(t,{parked:[{kind:'jet',x:-60,z:190,yaw:0}]})
  for(const [kind,place,x,speed] of [['helicopter',[28,93.4],0,0],['jet',[-60,190],-500,170]]){
    const craft=run.launch(run.find(kind,place),vec(x,240,-300),0,speed)
    run.step(.2)
    near(craft.height,craft.obj.p.y,4,kind)
    run.player.dismount(run.arena)
  }
})
