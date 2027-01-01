import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {stations} from '../src/game/stations.js'
import {createStructures} from '../src/game/steelwork.js'
import {edges,gates,nodes} from '../src/game/street-graph.js'
import {FIELD_WAY,civilNet,kindAt,roadAt} from '../src/game/street-net.js'
import {inTunnel} from '../src/game/outer-roads.js'
import {inView} from '../src/game/spawn-sight.js'
import {PITCH,vec} from '../src/game/common.js'

await Physics.ready()
const dt=1/60,ahead=vec(0,0,-1)

// The new places without their traffic, and a player who does nothing.
function city(t,areas,x,z){
  const arena=new Arena('free',()=>{},false,{areas}),player=new Player()
  t.after(()=>arena.dispose())
  player.eye.set(x,2,z)
  const r=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  for(const car of [...arena.cars])if(car.speed)arena.remove(car)
  arena.trafficGrid.around.waiting.length=0
  arena.trafficGrid.inflow={next:Infinity,gates:[]}
  r.lastKnown.copy(player.eye)
  const step=()=>{
    r.dispatch=r.advance=r.coolAt=1e9
    r.level=5
    r.hp=100
    r.alarm=arena.time
    arena.step(dt,{origin:player.eye,dir:ahead})
  }
  step()
  return {arena,player,r,step}
}
const flat=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
// Seconds until this unit has stopped near the player.
function drive({arena,step},u,most){
  const begin=arena.time
  while(!u.stopped&&arena.time-begin<most)step()
  assert.ok(u.stopped&&!u.dislodged,`${u.kind} still ${(u.route?.length-u.route?.travel).toFixed(0)} m away after ${most} s`)
  return arena.time-begin
}
const fromTunnel=u=>gates.some(g=>flat(g,u.p)<70)

test('a crew has a street of its own in front of it and room before the first corner',()=>{
  const taken=new Set()
  for(const {id,places} of stations)for(const {edge,x,z,driven} of places){
    assert.ok(edge>=0&&!taken.has(edge),`${id} ${x},${z}`)
    taken.add(edge)
    const {length,from}=edges[edge],{x:nx,z:nz}=nodes[from]
    assert.ok(Math.abs(x-nx)<.1||Math.abs(z-nz)<.1,`${id} ${x},${z} beside the street`)
    assert.ok(driven>=0&&length-driven>24&&length===PITCH,`${id} ${x},${z} ${driven}`)
    assert.ok(!inTunnel({x,y:1,z}))
  }
})

// Which districts lie around the player, and how many seconds a fire engine may take.
// From the next tunnel it is 40 s to Meridian, Goldfield and Pinewood, 33 to Highmoor.
const places={meridian:[1176,20,33,'oldtown'],highmoor:[84,-1456,21,'hills'],goldfield:[784,-1036,28,'hills'],pinewood:[-868,-1064,28,'hills','fort']}
for(const [id,[x,z,most,...between]] of Object.entries(places))
  test(`the first ones in ${id} come from around the corner, and nobody sees them set off`,t=>{
    const place=city(t,[id,...between],x,z),{arena,player,r}=place
    for(const kind of ['patrol','engine']){
      const u=r.deploy(kind,r.lastKnown)
      assert.ok(u?.route&&!u.aboard,kind)
      const at=u.p.clone()
      assert.ok(!fromTunnel(u)&&flat(at,player.eye)>=75&&!inView(arena,at,1.6),`${kind} from ${at.x.toFixed(0)},${at.z.toFixed(0)}`)
      const seconds=drive(place,u,most)
      assert.ok(seconds>4&&flat(u.p,player.eye)<75,`${kind} ${seconds.toFixed(1)} s`)
      // Out of the way of the next one.
      arena.remove(u)
      r.units.length=0
    }
  })

test('when all crews of a village are out, the next ones come from a tunnel',t=>{
  const {r}=city(t,['goldfield','hills'],784,-1036),{crews}=stations.find(s=>s.id==='goldfield')
  const from=[]
  for(let i=0;i<=crews.engine;i++){
    const u=r.deploy('engine',r.lastKnown)
    from.push(!!u&&fromTunnel(u))
  }
  assert.deepEqual(from,[...Array(crews.engine).fill(false),true])
})

test('nobody sets off any more from a fire station that has come down',t=>{
  const {arena,player,r}=city(t,['airport','concourse','pier','oldtown'],340,606)
  arena.structures=createStructures(arena)
  const station=arena.structures.list.find(s=>s.name==='Airfield Fire Rescue')
  const first=r.deploy('engine',r.lastKnown)
  assert.ok(first&&!fromTunnel(first)&&flat(first.p,station.p)<200,'the first one comes from the station')
  for(const m of station.members)if(m.standing)arena.structures.strike(m,1e6,m.p.clone(),vec(0,-1,0))
  for(let i=0;i<30;i++)arena.step(dt,{origin:player.eye,dir:ahead})
  assert.ok(station.members.reduce((sum,m)=>sum+(m.standing?m.mass:0),0)<station.mass*.5,'the station still stands')
  arena.time+=200
  const next=r.deploy('engine',r.lastKnown)
  assert.ok(next&&flat(next.p,station.p)>500,'the next one comes from somewhere else')
})

test('police and fire engines drive onto the runways, the traffic of the city does not',t=>{
  const place=city(t,['airfield','airport','concourse','cargo','docks','refinery'],-560,1066),{arena,player,r}=place
  const u=r.deploy('engine',r.lastKnown)
  assert.ok(u?.route&&!u.aboard)
  drive(place,u,95)
  assert.ok(flat(u.p,player.eye)<60,`${flat(u.p,player.eye).toFixed(0)} m away`)
  // No lane of the traffic and no pavement of the crowd runs there.
  for(const [axis,line,n] of [[1,17,0],[0,-10,20],[1,19,3],[0,-5,14]])
    assert.ok(kindAt(axis,line,n)===FIELD_WAY&&!roadAt(axis,line,n),`${axis} ${line} ${n}`)
  assert.ok(civilNet(arena.areas).every(s=>s.kind!==FIELD_WAY))
})

test('a station that falls before anybody has called it sends nobody either',t=>{
  const {arena,player,r}=city(t,['meridian','oldtown','pier','power'],1008,20)
  arena.structures=createStructures(arena)
  r.rehearse()
  const [x,z]=stations.find(s=>s.id==='meridian').home,near=b=>(b.x-x)**2+(b.z-z)**2
  const house=arena.city.towers.filter(b=>b.rows?.length).sort((a,b)=>near(a)-near(b))[0]
  assert.ok(near(house)<40**2,'a house stands at the station')
  // Only its lowest floor is left.
  house.rows.splice(1)
  const first=r.deploy('patrol',r.lastKnown)
  assert.ok(first&&(first.aboard||fromTunnel(first)),'the first car comes from a tunnel')
})
