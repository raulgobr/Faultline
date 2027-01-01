import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {styleOf,isTruck} from '../src/game/automotive-parts.js'
import {carOf,streetCar} from '../src/game/traffic.js'
import {TRUCK_BOXES} from '../src/game/truck-boxes.js'
import {districtDrivers,paintOf} from '../src/game/district-traffic.js'
import {civilNet,streetAt} from '../src/game/street-net.js'
import {laneCentre} from '../src/game/road-course.js'
import {join} from '../src/game/newcomers.js'
import {AREAS} from '../src/game/world.js'
import {alight} from '../src/game/pilot.js'
import {PITCH,seeded,vec} from '../src/game/common.js'
import {atTheWheel,flat,town,upright} from './helpers/wheels.js'

await Physics.ready()
const NEW=['logger','tipper','straw','bus','tractor','camper']

test('every new vehicle stands on its wheels and is as heavy as it looks',()=>{
  const weights={logger:[12,18],tipper:[13,20],straw:[7,11],bus:[9,13],tractor:[3,6],camper:[2.8,4]}
  for(const kind of NEW){
    const style=styleOf(kind),{s,base,hulls,mass}=style
    const tyres=style.pieces.filter(a=>a.turning)
    assert.ok(tyres.length>=4,`${kind} has ${tyres.length} wheels`)
    for(const a of tyres)assert.ok(Math.abs(a.p.y+base-Math.max(a.s.x,a.s.y,a.s.z)*.5)<.04,`${kind}: a wheel at ${(a.p.y+base).toFixed(2)} m`)
    assert.ok(mass>=weights[kind][0]&&mass<=weights[kind][1],`${kind} weighs ${mass} t`)
    // What is solid stays within the size that the traffic reckons with, and above the road.
    for(const h of hulls){
      assert.ok(Math.abs(h.p.z)+h.s.z*.5<=s.z*.5+.45&&Math.abs(h.p.x)+h.s.x*.5<=s.x*.5+.12,`${kind} ${h.p.z} ${h.s.z}`)
      assert.ok(h.p.y+base-h.s.y*.5>=-.01&&h.p.y+base+h.s.y*.5<=s.y+.25,`${kind} ${(h.p.y+base).toFixed(2)}`)
    }
  }
  assert.ok(['logger','tipper','straw','bus','lorry','tanker'].every(kind=>isTruck({kind}))&&!isTruck({kind:'tractor'})&&!isTruck({kind:'camper'}))
})

test('a tub comes back empty now and then, and the buses go to different places',()=>{
  const shapes=(kind,pattern)=>new Set([0,1,2,3,4,5].map(n=>streetCar(n,0,()=>.5,kind).full.find(a=>pattern.test(a.shape)).shape))
  assert.deepEqual([...shapes('tipper',/^tipper(Stone|Empty)$/)].sort(),['tipperEmpty','tipperStone'])
  assert.equal(shapes('bus',/^busSign/).size,3)
  for(const name of ['lorryLogs','tipperTub','lorryBales','busBody','tractorBody','camperBody'])assert.ok(TRUCK_BOXES[name],name)
})

// Everybody on the list of a city with these districts, by kind.
function drivers(...ids){
  const city={expanded:true,bridges:[],areas:AREAS.filter(a=>ids.includes(a.id))}
  return districtDrivers(city,civilNet(city),0)
}
const share=(list,...kinds)=>list.filter(p=>kinds.includes(p.kind)).length/list.length

test('timber comes from Pinewood, straw from Goldfield, stone from the quarry, and buses to the airport',()=>{
  const near=(list,{left,right,top,bottom})=>list.filter(({x,z})=>x>=left*PITCH-9&&x<=right*PITCH+9&&z>=top*PITCH-9&&z<=bottom*PITCH+9)
  const all=drivers('hills','fort','pinewood','highmoor','goldfield','quarry','airport','concourse','cargo','airfield','pier','oldtown','meridian')
  const of=id=>near(all,AREAS.find(a=>a.id===id))
  assert.ok(share(of('pinewood'),'logger')>.15,`${share(of('pinewood'),'logger')}`)
  assert.ok(share(of('goldfield'),'tractor','straw')>.2)
  assert.ok(share(of('quarry'),'tipper')>.3)
  assert.ok(share(of('concourse'),'bus')>.06&&share(of('meridian'),'bus')>.05)
  // Nobody has left one of them at a kerb, and none has strayed into the fort.
  assert.ok(all.every(p=>p.speed>0||!isTruck(p)&&p.kind!=='tractor'))
  assert.equal(of('fort').filter(p=>NEW.includes(p.kind)).length,0)
  const pace=kind=>{const own=all.filter(p=>p.kind===kind&&p.speed);return own.reduce((n,p)=>n+p.speed,0)/own.length}
  assert.ok(pace('tractor')<6&&pace('tractor')>3&&pace('car')>8.5,`${pace('tractor')} ${pace('car')}`)
})

// On the long road from Northbank to the quarry, where nobody overtakes.
test('behind a tractor everybody slows down, and nobody runs into it',t=>{
  const arena=new Arena('free',()=>{},false,{areas:['goldfield','quarry','hills']})
  t.after(()=>arena.dispose())
  const grid=arena.trafficGrid,rng=seeded(4)
  grid.around.waiting.length=0
  for(const car of [...arena.cars])if(car.speed)arena.remove(car)
  const put=(kind,z,speed,serial)=>{
    const plan={kind,paint:paintOf(kind,rng),serial,axis:0,sign:-1,street:streetAt(0,15),speed,x:0,z}
    plan.x=laneCentre(plan)
    const car=carOf(plan,grid)
    join(arena,car)
    return car
  }
  const slow=put('tractor',-1230,4.6,7001),quick=put('tipper',-1205,10.5,7002),last=put('camper',-1188,10.8,7003)
  const from=slow.p.z
  const view={origin:vec(848,2,-1270),dir:vec(0,0,-1)}
  for(let i=0;i<60*14;i++)arena.step(1/60,view)
  assert.ok(from-slow.p.z>50,`the tractor has come ${(from-slow.p.z).toFixed(0)} m`)
  for(const [a,b] of [[slow,quick],[quick,last]]){
    const gap=b.p.z-a.p.z-(a.s.z+b.s.z)*.5
    assert.ok(!a.active&&!b.active&&gap>.8&&gap<16,`${b.kind} ${gap.toFixed(1)} m behind`)
    assert.ok(b.velocity<6.5,`${b.kind} at ${b.velocity.toFixed(1)} m/s`)
  }
})

test('the player drives each of them, and it stays on its wheels',t=>{
  const world=town(t),{arena,player,run}=world,left=[]
  for(const [n,kind] of [...NEW,'lorry','armytruck'].entries()){
    const car=carOf({kind,paint:paintOf(kind,seeded(n)),serial:7100+n,axis:0,sign:-1,street:streetAt(0,0),speed:0,x:3,z:150},arena.trafficGrid)
    join(arena,car)
    atTheWheel(world,kind,{x:3,z:150})
    assert.ok(player.craft.obj===car&&player.craft.maxHp>=200,`${kind} has points of its own`)
    run(6,'KeyW')
    const pace=flat(car),{hp,maxHp}=player.craft??{}
    if(!(car.p.z<128&&pace>7&&upright(car)>.985&&hp===maxHp))left.push(`${kind}: z ${car.p.z.toFixed(0)}, ${pace.toFixed(1)} m/s, upright ${upright(car).toFixed(3)}, ${hp} of ${maxHp}`)
    alight(arena,player)
    arena.remove(car)
  }
  assert.deepEqual(left,[])
})
