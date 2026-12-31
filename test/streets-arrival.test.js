import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {course} from '../src/game/corridor.js'
import {roadAt} from '../src/game/street-net.js'
import {PITCH,vec} from '../src/game/common.js'

await Physics.ready()
const dt=1/60,ahead=vec(0,0,-1)

// A city with some of the new districts, without its traffic, and a player who
// does nothing. Only the units that a test calls itself come.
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
    // Engines and ambulances leave again when there is nothing to do.
    r.alarm=arena.time
    arena.step(dt,{origin:player.eye,dir:ahead})
  }
  step()
  return {arena,player,r,step}
}
const away=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
// Is there a street under this point, or a bend from one into another?
const onRoad=({x,z})=>{
  const i=Math.round(x/PITCH),j=Math.round(z/PITCH),dx=Math.abs(x-i*PITCH),dz=Math.abs(z-j*PITCH)
  return dx<7.5&&(roadAt(0,i,Math.floor(z/PITCH))||dz<7.5&&(roadAt(0,i,j)||roadAt(0,i,j-1)))||
    dz<7.5&&(roadAt(1,j,Math.floor(x/PITCH))||dx<7.5&&(roadAt(1,j,i)||roadAt(1,j,i-1)))
}

// Where the player stands, which districts lie on the way there, and how long
// the drive may take in seconds.
const places={fort:[-640,-300,34,'docks'],docks:[-690,-20,22],refinery:[-650,410,38,'docks'],power:[640,-250,30,'oldtown'],
  oldtown:[640,20,24],pier:[650,400,38,'oldtown'],airport:[100,600,66,'docks','refinery'],hills:[140,-980,22]}
for(const [id,[x,z,most,...between]] of Object.entries(places))
  test(`a patrol reaches the player in ${id} over the streets that are there`,t=>{
    const {arena,player,r,step}=city(t,[id,...between],x,z)
    const u=r.deploy('patrol',r.lastKnown),at={x:0,z:0,fx:0,fz:0,scale:1},begin=arena.time
    assert.ok(u?.route&&!u.aboard,'no way there')
    for(let d=0;d<=u.route.length;d+=2)assert.ok(onRoad(course(u.route,d,at)),`${d} m: no road at ${at.x.toFixed(0)},${at.z.toFixed(0)}`)
    const last=u.p.clone()
    while(!u.stopped&&arena.time-begin<90){
      step()
      assert.ok(u.p.distanceTo(last)<1.1&&u.p.y>.5&&!u.dislodged)
      last.copy(u.p)
    }
    const seconds=arena.time-begin
    assert.ok(u.stopped&&seconds<most,`${seconds.toFixed(1)} s`)
    assert.ok(away(u.p,player.eye)<75,`${away(u.p,player.eye).toFixed(0)} m away`)
  })

test('a fire engine and an ambulance drive to a fire on the new shores',t=>{
  const {arena,r,step}=city(t,['oldtown'],650,40)
  for(const kind of ['engine','ambulance']){
    const at=vec(kind==='engine'?690:600,1,-30),u=r.deploy(kind,at)
    assert.ok(u?.route&&!u.aboard,kind)
    for(let i=0;i<60*60&&!u.stopped;i++)step()
    assert.ok(u.stopped&&u.hp>0&&away(u.p,at)<40,`${kind} ${away(u.p,at).toFixed(0)} m away`)
  }
  assert.ok(arena.time<100)
})
