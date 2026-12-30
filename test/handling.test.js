import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Crowd} from '../src/game/crowd.js'
import {advanceHazards} from '../src/game/hazards.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {vec,quat} from '../src/game/common.js'

await Physics.ready()

// The widest tall facade near the centre, seen from the open air in front.
function facade(t){
  const events={},arena=new Arena('free',kind=>{events[kind]=(events[kind]||0)+1})
  t.after(()=>arena.dispose())
  const b=arena.city.towers.filter(b=>b.rows.length>9&&Math.abs(b.x)<120&&Math.abs(b.z)<120).sort((a,c)=>c.w-a.w)[0]
  const front=b.z+b.d*.5
  const standing=()=>b.rows.reduce((n,row)=>n+row.tiles.filter(tile=>tile.alive).length,0)
  // Take an object from the street and hold it in front of the viewer.
  const take=(kind,eye,dir)=>{
    const obj=arena.objects.find(o=>o.kind===kind&&!o.active)
    arena.activate(obj)
    obj.body.setTranslation(eye.clone().addScaledVector(dir,7),true)
    obj.body.setLinvel(vec(),true)
    arena.physics.read(obj)
    arena.held=obj
    obj.thrown=0
    arena.physics.hold(obj,true)
    return obj
  }
  return {arena,events,b,front,standing,take}
}

function carry(t,speed){
  const {arena,b,front,standing,take}=facade(t)
  const eye=vec(b.x,14,front+18),dir=vec(0,0,-1),car=take('suv',eye,dir),whole=standing()
  for(let i=0;i<40/speed/dt&&eye.z>front+2.5;i++){
    eye.z-=speed*dt
    arena.step(dt,{origin:eye,dir})
  }
  return {lost:whole-standing(),damage:car.damage,held:arena.held===car}
}

test('a held car swung hard breaks the facade it hits, a careful approach does not',t=>{
  const rammed=carry(t,20),placed=carry(t,4)
  assert.ok(rammed.lost>0&&rammed.damage>0,'bays '+rammed.lost+' dents '+rammed.damage)
  assert.ok(rammed.held,'the grip holds')
  assert.deepEqual(placed,{lost:0,damage:0,held:true})
})

test('a held car hurts people only when it is swung hard',()=>{
  const outcome=speed=>{
    const arena={city:{towers:[],props:[]},projectiles:[],wells:[],cars:[],falling:[],active:new Set(),time:0,
      physics:{ray:()=>null},response:{units:[],shots:[]},emit(){}}
    const crowd=arena.crowd=new Crowd(arena)
    while(crowd.people.length)crowd.remove(crowd.people.length-1)
    const person=crowd.add(vec(3,.02,1.6))
    const held=arena.held={p:vec(3,1,4),q:quat(),s:vec(2,1.6,4.6),hulls:[{p:vec(),s:vec(2,1.6,4.6)}],
      vehicle:true,mass:2,beforeV:vec(0,0,-speed),grip:{swing:vec(0,0,-speed)}}
    arena.active.add(held)
    advanceHazards(arena,dt)
    return person.dead
  }
  assert.equal(outcome(12),true)
  assert.equal(outcome(6),false)
})

test('a thrown lamp post strikes without a blast, a heavy sculpture still tears a hole',t=>{
  const {arena,events,b,front,take}=facade(t)
  const hurl=(kind,mass)=>{
    const eye=vec(b.x,14,front+18),dir=vec(0,0,-1),before=events.blast||0,obj=take(kind,eye,dir)
    assert.ok(mass(obj.mass),kind+' '+obj.mass)
    arena.held=null
    arena.physics.hold(obj,false)
    obj.thrown=3
    obj.body.setLinvel(vec(0,0,-46),true)
    for(let i=0;i<60;i++)arena.step(dt,{origin:eye,dir})
    assert.equal(obj.thrown,0,kind+' arrived')
    return (events.blast||0)-before
  }
  assert.equal(hurl('lamp',m=>m<.5),0)
  assert.ok(hurl('sculpture',m=>m>=.5)>0)
})

test('a held object keeps up with a boosting player in slow motion',t=>{
  const {arena,take}=facade(t)
  const trail=rate=>{
    const eye=vec(-150,170,0),dir=vec(1,0,0),car=take('suv',eye,dir)
    let worst=0
    for(let i=0;i<2.5/dt;i++){
      eye.x+=57*dt/rate*(i<1/dt?1:-1)
      arena.step(dt,{origin:eye,dir,rate})
      worst=Math.max(worst,car.p.distanceTo(eye.clone().addScaledVector(dir,7.3)))
      if(eye.x<-150)break
    }
    arena.held=null
    arena.physics.hold(car,false)
    car.kind='spent'
    return worst
  }
  const normal=trail(1),slow=trail(.25)
  assert.ok(normal<12&&slow<normal+3,normal.toFixed(1)+' m behind, in slow motion '+slow.toFixed(1))
})

test('a look at the map changes neither the way of moving nor the safety of the player',()=>{
  const player=new Player()
  for(const [vanished,flying,arrival] of [[false,false,0],[false,true,.4],[true,true,0]]){
    Object.assign(player,{vanished,flying,arrival})
    const before=player.stance()
    Object.assign(player,{vanished:true,flying:true,arrival:1.5})
    player.resume(before)
    assert.deepEqual([player.vanished,player.flying,player.arrival],[vanished,flying,arrival])
  }
})
