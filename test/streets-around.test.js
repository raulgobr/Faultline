import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {vec} from '../src/game/common.js'
import {district} from '../src/game/district.js'
import {traffic} from '../src/game/traffic.js'

await Physics.ready()
const away=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const numbers=list=>list.map(c=>c.serial).sort((a,b)=>a-b).join()

function city(t,areas,x,z,dir=vec(0,0,-1)){
  const arena=new Arena('free',()=>{},false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(x,2,z)
  player.dir=dir
  arena.trafficGrid.player=player
  // Nobody comes through a tunnel meanwhile.
  arena.trafficGrid.inflow={next:Infinity,gates:[],tunnels:[]}
  const step=(seconds,look=()=>{})=>{
    for(let i=0;i<seconds*60;i++){arena.step(1/60,{origin:player.eye,dir:player.dir});look(i)}
  }
  return {arena,player,step,around:arena.trafficGrid.around,
    docks:()=>arena.cars.filter(c=>c.listed&&c.p.x< -470)}
}

test('while the city loads nobody on the new shores gets a car',()=>{
  const whole=district({areas:true}),cars=traffic(whole),moving=list=>list.filter(c=>c.speed).length
  // Whatever stands in the yards and car parks there comes with its district.
  assert.ok(moving(cars)<=moving(traffic(district()))&&whole.drivers.length>400)
  assert.ok(cars.every(c=>Math.abs(c.p.x)<470||!c.speed))
  assert.equal(new Set([...cars,...whole.drivers].map(c=>c.serial)).size,cars.length+whole.drivers.length)
  assert.equal(district().drivers,undefined)
})

test('drivers come to life around the player, far out or behind his back, and at once where he lands',t=>{
  const {arena,player,step,around,docks}=city(t,['docks'],6,96,vec(1,0,0))
  const west=()=>around.waiting.filter(a=>a.x< -240).length,all=west()
  step(2)
  // The docks are half a kilometre away and he does not look there. The bridge is
  // nearer.
  assert.ok(docks().length===0&&west()<all,`${docks().length} ${west()} ${all}`)
  const known=new Set(arena.cars)
  for(let x=6;x>-190;x-=2){
    player.eye.x=x
    step(1/60,()=>{
      for(const c of arena.cars)if(!known.has(c)){
        known.add(c)
        // He flies, at 120 metres a second.
        assert.ok(away(c.p,player.eye)>395,`${away(c.p,player.eye).toFixed(0)} m away`)
      }
    })
  }
  player.eye.set(-690,2,-20)
  step(1/60)
  assert.ok(docks().filter(c=>away(c.p,player.eye)<290).length>40)
  step(2)
  assert.equal(west(),0)
  assert.ok(docks().some(c=>c.velocity>3&&away(c.p,player.eye)<120))
})

test('whoever is far away goes back into the list, and the same people return',t=>{
  const {arena,player,step,around,docks}=city(t,['docks'],-690,-20)
  step(3)
  const people=numbers([...arena.cars,...around.waiting]),here=docks()
  assert.ok(here.length>60)
  // One of them has had an accident, that car stays where it is.
  const wreck=here.find(c=>c.speed)
  arena.activate(wreck)
  wreck.damage=.4
  player.eye.set(220,2,96)
  const gone=new Map()
  step(8,()=>{for(const c of here)if(!c.body&&!gone.has(c))gone.set(c,away(c.p,player.eye))})
  assert.ok(gone.size>here.length*.6&&[...gone.values()].every(d=>d>=679),`${gone.size} of ${here.length}`)
  assert.ok(arena.cars.includes(wreck)&&wreck.body)
  assert.equal(numbers([...arena.cars,...around.waiting]),people)
  player.eye.set(-690,2,-20)
  step(3)
  assert.ok(docks().length>here.length*.9)
  assert.equal(numbers([...arena.cars,...around.waiting]),people)
})

test('nobody appears on a taken lane, on a bridge that is down, or against the switch of the sandbox',t=>{
  const {arena,player,step,around,docks}=city(t,['docks'],200,-200),west=arena.bridges.find(b=>b.k===1)
  const onDeck=a=>a.x>-460&&a.x< -240&&a.z<60,deck=around.waiting.filter(onDeck),street=around.waiting.find(a=>a.speed&&a.x< -470)
  assert.ok(deck.length>10)
  west.roadOpen=false
  // The others all want to the same place.
  for(const plan of around.waiting)if(plan.speed&&!onDeck(plan))Object.assign(plan,{axis:street.axis,sign:street.sign,street:street.street,x:street.x,z:street.z})
  player.eye.set(-690,2,-20)
  step(1/60)
  assert.equal(docks().filter(c=>c.speed).length,1)
  assert.ok(deck.every(plan=>around.waiting.includes(plan)))
  arena.rules={traffic:0,step(){}}
  west.roadOpen=true
  step(1)
  assert.ok(deck.every(plan=>around.waiting.includes(plan)))
})
