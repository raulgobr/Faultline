import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {vec,PITCH} from '../src/game/common.js'
import {AREAS,NATURE,flatAt,onLand} from '../src/game/world.js'
import {district} from '../src/game/district.js'
import {traffic} from '../src/game/traffic.js'
import {laneOffset} from '../src/game/road-course.js'
import {DAM,GATE,STREET,roadAt,stretches} from '../src/game/street-net.js'

await Physics.ready()
const at=({axis,line},along,side)=>axis?{x:along,z:line*PITCH+side}:{x:line*PITCH+side,z:along}

function city(t,areas,x,z,dir=vec(0,0,-1)){
  const arena=new Arena('free',()=>{},false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(x,2,z)
  player.dir=dir
  arena.trafficGrid.player=player
  const step=(seconds,look=()=>{})=>{
    for(let i=0;i<seconds*60;i++){arena.step(1/60,{origin:player.eye,dir});look(i)}
  }
  return {arena,player,step,moving:()=>arena.cars.filter(c=>c.speed&&!c.active)}
}

test('no lane of the larger world leads into water or off the level ground',()=>{
  // The kerb lies at 7.5 m. In the open country the ground beside the road is not
  // flat, so the whole width of every road has to be.
  let count=0
  for(const s of stretches)if(s.kind===STREET||s.kind===DAM)for(let along=s.low+.5;along<s.high;along+=4)for(const side of [-7,-laneOffset,laneOffset,7]){
    const {x,z}=at(s,along,side)
    assert.ok(onLand(x,z),`water at ${x.toFixed(0)},${z.toFixed(0)}`)
    if(z<NATURE.bottom)assert.ok(flatAt(x,z),`a slope at ${x.toFixed(0)},${z.toFixed(0)}`)
    count++
  }
  assert.ok(count>20000&&stretches.filter(s=>s.kind===GATE).length===3)
})

test('the roads through the country are nearly empty, those over the channel are not',()=>{
  const whole=district({areas:true})
  traffic(whole)
  const perBlock=k=>{
    const parts=stretches.filter(s=>s.k===k),{axis,line,from}=parts[0],{to}=parts.at(-1),low=from*PITCH,high=to*PITCH
    const here=whole.drivers.filter(d=>d.speed&&d.axis===axis&&Math.abs((axis?d.z:d.x)-line*PITCH)<7&&(axis?d.x:d.z)>low&&(axis?d.x:d.z)<high)
    return here.length/(to-from)
  }
  const country=[7,8,9,10,11,12].map(perBlock),channel=[13,14].map(perBlock)
  assert.ok(country.every(n=>n>.1&&n<1.6),country.map(n=>n.toFixed(2)).join())
  assert.ok(Math.min(...channel)>Math.max(...country)*.9,channel.join())
})

const places={meridian:[1176,0,120],concourse:[660,600,18,'airport','pier'],pinewood:[-868,-1064,8],goldfield:[784,-1036,8]}
for(const [id,[x,z,least,...more]] of Object.entries(places))
  test(`cars drive through ${id}, stay on its roads and get somewhere`,t=>{
    const {arena,step,moving}=city(t,[id,...more],x,z),area=AREAS.find(a=>a.id===id)
    step(2)
    const here=moving().filter(c=>c.p.x>area.left*PITCH-9&&c.p.x<area.right*PITCH+9&&c.p.z>area.top*PITCH-9&&c.p.z<area.bottom*PITCH+9)
    const begun=new Map(here.map(c=>[c,c.p.clone()])),far=new Map()
    step(20,i=>{
      if(i%15)return
      for(const c of here){
        far.set(c,Math.max(far.get(c)??0,c.p.distanceTo(begun.get(c))))
        const along=c.axis?c.p.x:c.p.z,side=c.axis?c.p.z:c.p.x,line=Math.round(side/PITCH)
        if(!c.turn?.travel&&!c.active&&c.body)assert.ok(roadAt(c.axis,line,Math.floor(along/PITCH))&&Math.abs(side-line*PITCH)<7,
          `${c.kind} at ${c.p.x.toFixed(0)},${c.p.z.toFixed(0)}`)
      }
    })
    assert.ok(here.length>=least,`${here.length} cars`)
    assert.ok([...far.values()].filter(d=>d>40).length>here.length*.7,`${[...far.values()].map(d=>d.toFixed(0)).join()}`)
    assert.ok(here.every(c=>!c.active))
  })

test('who loses his car far from every tunnel is replaced by a neighbour, whom the player never sees appear',t=>{
  const {arena,player,step,moving}=city(t,['goldfield'],784,-1036)
  step(3)
  const known=new Set(arena.cars),serials=new Set([...arena.cars,...arena.trafficGrid.around.waiting].map(c=>c.serial))
  const lost=moving().filter(c=>c.p.z< -870&&c.p.x>580).slice(0,8)
  assert.ok(lost.length>4)
  for(const c of lost)arena.remove(c)
  const fresh=new Set()
  step(45,()=>{
    for(const c of arena.cars)if(!known.has(c)){
      known.add(c)
      if(serials.has(c.serial))continue
      fresh.add(c)
      const dx=c.p.x-player.eye.x,dz=c.p.z-player.eye.z,d=Math.hypot(dx,dz)
      assert.ok(d>290||d>44&&-dz<d*.36,`${d.toFixed(0)} m away in front of him`)
    }
  })
  const plans=arena.trafficGrid.around.waiting.filter(p=>!serials.has(p.serial))
  assert.ok(fresh.size+plans.length>=lost.length*.6,`${fresh.size} and ${plans.length} for ${lost.length}`)
  assert.ok([...fresh].some(c=>c.p.z< -850&&c.p.x>560))
})
