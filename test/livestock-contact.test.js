import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createLivestock} from '../src/game/livestock.js'
import {vec} from '../src/game/common.js'

// Animals meet cars, shots, a storm, houses and the player.
await Physics.ready()
let farm=null
const arena=new Arena('free',(kind,p,size,dir,obj)=>farm?.event(kind,p,size,dir,obj),false,{areas:['goldfield']})
const player={eye:vec(784,3,-1000)},input={origin:player.eye,dir:vec(0,0,-1),weapon:0,fire:false}
farm=arena.livestock=createLivestock(arena,player)
const pasture=id=>farm.pastures.find(f=>f.id===id)
const stand=(x,z)=>{player.eye.set(x,farm.ground(x,z)+1.7,z)}
const both=seconds=>{for(let i=0;i<seconds*60;i++){arena.step(1/60,input);farm.step(1/60)}}
const ahead=vec()
const moving=()=>arena.cars.filter(c=>!c.active&&!c.wrecked&&c.velocity>6)
const loose=(a,x,z)=>{a.out=true;a.gap={x,z,nx:0,nz:1};a.p.set(x,farm.ground(x,z),z);a.stop?.();a.stray=arena.time+99;a.state='stand'}

test('traffic stops in front of a cow that stands on the road',()=>{
  stand(784,-1000)
  both(1)
  const car=moving().find(c=>{ahead.set(0,0,-1).applyQuaternion(c.q);const x=c.p.x+ahead.x*24,z=c.p.z+ahead.z*24;return Math.abs(x-784)<70&&Math.abs(z+1020)<100})
  assert.ok(car,'a car on the road')
  const cow=pasture('dairy').herds[0].members[0],{x,z}=ahead.clone().multiplyScalar(24).add(car.p)
  loose(cow,x,z)
  let least=Infinity
  for(let i=0;i<60*5;i++){
    both(1/60)
    cow.want=cow.v=0
    least=Math.min(least,car.p.distanceTo(cow.p))
  }
  assert.ok(!cow.loose&&!cow.dead,'nobody hits it')
  assert.ok(least>2&&car.velocity<1,'stands '+least.toFixed(1)+' m before it at '+car.velocity)
})
test('a cow stops the car that cannot brake any more, and falls without points',()=>{
  const cow=pasture('dairy').herds[0].members[1],car=moving()[0]??arena.cars.find(c=>!c.active),score=arena.score??0
  stand(car.p.x+12,car.p.z+12)
  both(.2)
  ahead.set(0,0,-1).applyQuaternion(car.q)
  arena.activate(car)
  car.body.setLinvel({x:ahead.x*17,y:0,z:ahead.z*17},true)
  both(1/60)
  loose(cow,car.p.x+ahead.x*3.4,car.p.z+ahead.z*3.4)
  for(const k of [0,1,2,3]){cow.tick=k;farm.contact.traffic(cow)}
  assert.ok(cow.loose?.body,'thrown')
  both(.5)
  const v=car.body.linvel()
  assert.ok(Math.hypot(v.x,v.z)<13,'the car loses speed')
  assert.equal(arena.score??0,score)
})
test('a shot and a load of pellets throw a sheep',()=>{
  const sheep=pasture('fold').herds[0].members,[a,b]=sheep
  stand(700,-900)
  both(.2)
  arena.projectiles.push({kind:'auto',p:a.p.clone().add(vec(0,.45,3)),v:vec(0,0,-260),life:1})
  farm.contact.shots(arena.projectiles)
  arena.projectiles.length=0
  assert.ok(a.loose)
  farm.event('shotgun',b.p.clone().add(vec(6,.5,0)),1,vec(-1,0,0))
  assert.ok(b.loose)
})
test('a tornado takes up those that it reaches',()=>{
  const f=pasture('north'),cow=f.herds[0].members[4]
  stand(f.x,f.bottom+10)
  both(.2)
  arena.disasters={run:{kind:'tornado',p:cow.p.clone().add(vec(4,0,0)),r:9,power:1}}
  farm.alarm.next=0
  farm.alarm.step(arena.time)
  arena.disasters=null
  assert.ok(cow.loose?.body.linvel().y>3)
  assert.ok(cow.loose.mass>.45&&cow.loose.mass<.75,'600 kg')
})
test('a beam that flies over the pasture throws a goat, and a forest fire drives the herd away from it',()=>{
  const f=pasture('south'),goat=f.herds[1].members[0],horses=f.herds[0].members
  stand(f.x,f.bottom+30)
  both(.2)
  const beam={p:goat.p.clone().setY(goat.p.y+.6),s:vec(.3,.3,3),mass:.3,active:true,kind:'rubble',body:{linvel:()=>({x:9,y:0,z:0})}}
  arena.active.add(beam)
  farm.contact.debris()
  arena.active.delete(beam)
  assert.ok(goat.loose)
  arena.wildfire={burning:4,heat:x=>x>f.right+5?1:0,step(){}}
  const before=horses.reduce((n,a)=>n+a.p.x,0)/horses.length
  for(let i=0;i<60*4;i++){arena.time+=1/60;arena.physics.steps++;farm.step(1/60)}
  arena.wildfire=null
  assert.ok(horses.reduce((n,a)=>n+a.p.x,0)/horses.length<before-3,'away from the fire')
})
test('hens flutter when something bangs, and land again',()=>{
  const f=pasture('henyard'),hens=f.herds[0].members
  stand(645,-1060)
  both(1)
  farm.event('blast',vec(645,1,-1046),1)
  let high=0
  for(let i=0;i<90;i++){both(1/60);for(const a of hens)if(!a.loose)high=Math.max(high,a.p.y-farm.ground(a.p.x,a.p.z))}
  assert.ok(high>.25,'up to '+high.toFixed(2))
  both(20)
  assert.ok(hens.every(a=>a.loose||a.dead||a.p.y-farm.ground(a.p.x,a.p.z)<.12))
})
test('a running animal never ends up in a wall',()=>{
  const cows=pasture('dairy').herds[0].members.filter(a=>!a.loose&&!a.dead).slice(0,8),from=vec(),down=vec(0,-1,0)
  stand(700,-1064)
  cows.forEach((a,i)=>{loose(a,690+i*5,-1062);a.fear=1.2;a.sx=690;a.sz=-1040;a.freeze=0;a.state='flee'})
  for(let i=0;i<60*9;i++){
    both(1/60)
    for(const a of cows)if(!a.loose&&!a.dead&&i%15===0){
      const h=farm.ground(a.p.x,a.p.z),hit=arena.physics.ray(from.set(a.p.x,h+25,a.p.z),down,24.2)
      assert.ok(!hit||hit.p.y-h<1.9||!hit.obj||hit.obj.vehicle||hit.p.y-h>4.2&&!hit.obj.building,'under '+(hit&&(hit.obj?.kind+' '+(hit.p.y-h).toFixed(1)))+' at '+a.p.x.toFixed(0)+' '+a.p.z.toFixed(0))
    }
  }
})
test('the player walks around a cow and not through it',()=>{
  const f=pasture('dairy'),cow=f.herds[0].members.find(a=>!a.loose&&!a.dead&&!a.out&&a.stance.lie<.1)
  const away=vec(-Math.cos(cow.yaw),0,Math.sin(cow.yaw))
  stand(cow.p.x+away.x*.2,cow.p.z+away.z*.2)
  arena.physics.steps=0
  farm.step(1/60)
  for(let i=0;i<30;i++)farm.step(1/60)
  assert.ok(Math.abs((player.eye.x-cow.p.x)*away.x+(player.eye.z-cow.p.z)*away.z)>.45,'pushed to the side')
})
