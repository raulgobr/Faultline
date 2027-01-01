import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {course} from '../src/game/corridor.js'
import {OUTER} from '../src/game/street-graph.js'
import {homeward} from '../src/game/arrivals.js'
import {replaceLost} from '../src/game/newcomers.js'
import {OUTER_ROADS,flatAt} from '../src/game/world.js'
import {EDGE,vec} from '../src/game/common.js'

await Physics.ready()
const dt=1/60,down=vec(0,-1),ahead=vec(0,0,-1)

// The whole city with a player who does nothing. Without its traffic a long
// drive takes a second or two.
function city(t,x,z,empty=true){
  const arena=new Arena('free'),player=new Player()
  player.eye.set(x,2,z)
  const r=arena.response=new Response(arena,player)
  arena.trafficGrid.player=player
  t.after(()=>arena.dispose())
  if(empty){
    for(const car of [...arena.cars])arena.remove(car)
    arena.trafficGrid.inflow={next:Infinity,gates:[]}
  }
  r.lastKnown.copy(player.eye)
  r.level=5
  // Only the units that a test calls itself.
  const step=()=>{
    r.dispatch=r.advance=r.coolAt=1e9
    r.level=5
    r.hp=100
    arena.step(dt,{origin:player.eye,dir:ahead})
  }
  const cut=(k,at)=>{
    const b=arena.bridges.find(b=>b.k===k)
    // From one parapet to the other, or the units find a way past the hole.
    for(const side of [0,-5,5]){
      const p=k%2?vec(k===1?-at:at,.12,b.origin.z+side):vec(b.origin.x+side,.12,k?at:-at)
      arena.blast(p,17,down)
      for(let j=0;j<12;j++)step()
    }
    return b
  }
  step()
  return {arena,player,r,step,cut}
}
const inTunnel=({x,z})=>Math.abs(x)>=OUTER.side-1||z<=OUTER.north+1
const away=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const places=[[6,96],[118,182],[-180,40],[190,-10],[-20,-200],[56,-640],[200,-520]]

test('every land vehicle begins in a tunnel outside the city, on a road that never leaves the ground',t=>{
  const {arena,r}=city(t,6,96),at={x:0,z:0,fx:0,fz:0,scale:1},decks=new Set()
  // The tunnel in the north now lies in the open country, which nobody drives on.
  const carried=({x,z})=>flatAt(x,z)||OUTER_ROADS.some(a=>x>a.left&&x<a.right&&z>a.top&&z<a.bottom)||
    arena.bridges.some(b=>{const on=b.surfaceAt({x,z},.8)!==null;if(on)decks.add(b.k);return on})
  for(const [x,z] of places)for(const kind of ['patrol','engine','apc','truck','tank','ambulance']){
    const u=r.deploy(kind,vec(x,1,z)),name=`${kind} to ${x},${z}`
    assert.ok(u?.route,name)
    assert.ok(inTunnel(u.p)&&!flatAt(u.p.x,u.p.z),name)
    let last=null
    for(let d=0;d<=u.route.length;d++){
      const p=course(u.route,d,at)
      assert.ok(carried(p),`${name} has no road after ${d} m`)
      assert.ok(!last||away(p,last)<1.4,`${name} jumps after ${d} m`)
      last={x:p.x,z:p.z}
    }
    assert.ok(away(last,{x,z})<75,name)
    arena.remove(u)
    r.units.length=0
  }
  assert.ok(decks.has(1)&&decks.has(3))
})

test('the first patrol crosses a bridge and is there 20 seconds after its star at three places',t=>{
  const {arena,player,r,step}=city(t,6,96),HEADSTART=14
  for(const [x,z] of [[6,96],[118,182],[56,-640]]){
    player.eye.set(x,2,z)
    r.lastKnown.copy(player.eye)
    const u=r.deploy('patrol',r.lastKnown),begin=arena.time
    let last=u.p.clone()
    while(!u.stopped&&arena.time-begin<60){
      step()
      assert.ok(u.p.distanceTo(last)<.9&&u.p.y>.5&&!u.dislodged)
      last.copy(u.p)
    }
    const seconds=arena.time-begin-HEADSTART
    assert.ok(u.stopped&&seconds<20,`${seconds.toFixed(1)} s to ${x},${z}`)
    assert.ok(away(u.p,player.eye)<60)
    arena.remove(u)
    r.units.length=0
  }
})

test('a unit before the gap in a bridge turns back to its tunnel, and the next one takes another bridge',t=>{
  const {arena,player,r,step,cut}=city(t,-180,40)
  const u=r.deploy('patrol',r.lastKnown)
  assert.ok(u.p.x<-500)
  while(u.p.x<-540)step()
  const bridge=cut(1,330)
  let turned=false,last=u.p.clone()
  for(let i=0;i<60*60&&r.units.includes(u);i++){
    last.copy(u.p)
    step()
    turned||=u.reversing
    assert.ok(!u.dislodged&&u.p.y>.5&&u.p.x<-345)
  }
  assert.ok(!bridge.roadOpen&&turned&&inTunnel(last))
  const next=r.deploy('patrol',r.lastKnown)
  assert.ok(next?.route&&!(next.p.x<0))
  for(let i=0;i<75*60&&!next.stopped;i++)step()
  assert.ok(next.stopped&&next.hp>0&&away(next.p,player.eye)<75)
})

test('a unit on the panel that breaks goes down with it',t=>{
  const {r,step,cut}=city(t,-180,40)
  const u=r.deploy('truck',r.lastKnown)
  while(u.p.x<-352)step()
  cut(1,-u.p.x-4)
  for(let i=0;i<240;i++)step()
  assert.ok(u.p.y<-1||u.hp<=0)
  assert.ok(!r.units.some(a=>a!==u))
})

test('with all bridges cut nobody reaches the island by road, and Northbank keeps its causeway',t=>{
  const {arena,r,cut,step}=city(t,6,96)
  // The one to the south is new and has to go as well.
  for(const {k} of arena.bridges)cut(k,349)
  for(let i=0;i<90;i++)step()
  assert.ok(arena.bridges.every(b=>!b.roadOpen))
  const boat=r.deploy('patrol',r.lastKnown)
  assert.ok(boat?.aboard&&!boat.route)
  const north=r.deploy('patrol',vec(56,1,-640))
  assert.ok(north?.route&&!north.aboard&&north.p.z<=OUTER.north)
})

test('a crew that is boxed in on the way turns back, and one that leaves is gone only in the tunnel',t=>{
  const {arena,r,step}=city(t,-120,60)
  const u=r.deploy('patrol',r.lastKnown)
  while(u.p.x<-260)step()
  const place=u.p.clone()
  u.route.waiting=21
  step()
  assert.ok(u.leaving&&u.p.distanceTo(place)<1)
  let last=u.p.clone()
  for(let i=0;i<90*60&&arena.objects.includes(u);i++){
    last.copy(u.p)
    step()
  }
  assert.ok(!arena.objects.includes(u)&&inTunnel(last),`gone at ${last.x.toFixed(0)},${last.z.toFixed(0)}`)
})

test('the way out of the city keeps to the lane and calls nobody aside',t=>{
  const {arena,r,step}=city(t,6,96)
  const u=r.deploy('apc',r.lastKnown)
  while(!u.stopped&&arena.time<70)step()
  assert.ok(u.stopped&&homeward(arena,u)&&u.route.out)
  const at={x:0,z:0,fx:0,fz:0,scale:1},end=course(u.route,u.route.lead-1,at)
  assert.ok(inTunnel({x:end.x*1.01,z:end.z*1.01}))
  assert.ok(u.route.haste<=13)
})

test('a lost car is replaced from the tunnel and never in a street',t=>{
  const {arena,step}=city(t,6,96,false),known=new Set(arena.cars)
  for(let i=0;i<60;i++)step()
  const street=arena.cars.filter(c=>c.speed&&!c.quay&&!c.active)
  const moving=()=>arena.cars.filter(c=>c.speed&&!c.active&&!c.abandoned&&!c.quay).length
  for(let i=0;i<14;i++)arena.remove(street[i*31])
  const left=moving(),fresh=[]
  for(let i=0;i<50*60;i++){
    step()
    for(const car of arena.cars)if(!known.has(car)){
      known.add(car)
      fresh.push(car)
      assert.ok(Math.abs(car.p.x)>OUTER.side-1,`appeared at ${car.p.x.toFixed(0)},${car.p.z.toFixed(0)}`)
    }
  }
  assert.ok(fresh.length>4&&fresh.every(c=>!c.active&&c.p.y>.4))
  assert.ok(moving()>=left+5,`${left} and then ${moving()}`)
})

test('with both harbour roads cut the city lives with the cars it has',t=>{
  const {arena}=city(t,6,96,false)
  for(const b of arena.bridges)b.roadOpen=false
  const street=arena.cars.filter(c=>c.speed&&!c.quay)
  for(let i=0;i<20;i++)arena.remove(street[i*20])
  const {length}=arena.cars
  for(let i=0;i<100;i++){
    arena.time+=1
    replaceLost(arena)
  }
  assert.equal(arena.cars.length,length)
})

test('units that a cut bridge stops give their place in the wave to one that comes over the water',t=>{
  const {arena,r,step,cut}=city(t,6,96),units=[r.deploy('patrol',r.lastKnown)]
  for(let i=0;i<45;i++)step()
  units.push(r.deploy('truck',r.lastKnown))
  while(units[0].p.x<-420&&Math.abs(units[0].p.x)>420)step()
  for(const k of [1,3,0])cut(k,349)
  const counts=()=>units.filter(u=>r.units.includes(u)&&!u.leaving&&u.hp>0&&Math.abs(u.p.x)>EDGE)
  for(let i=0;i<30*60&&counts().length;i++)step()
  assert.equal(counts().length,0)
  const next=r.deploy('patrol',r.lastKnown)
  assert.ok(next?.aboard)
})

test('a unit whose way home is cut parks and no longer counts',t=>{
  const {arena,r,step,cut}=city(t,6,96),u=r.deploy('ambulance',r.lastKnown)
  while(!u.stopped)step()
  assert.ok(homeward(arena,u))
  u.leaving=true
  const {k}=u.route.decks.at(-1).bridge
  while(Math.abs(k?u.p.x:u.p.z)<EDGE+20)step()
  const place=u.p.clone()
  for(const b of [k,0,1,3].filter((b,i,all)=>all.indexOf(b)===i))cut(b,349)
  let last=u.p.clone()
  for(let i=0;i<60*60&&r.units.includes(u);i++){
    step()
    assert.ok(!arena.objects.includes(u)||u.p.distanceTo(last)<2)
    last=u.p.clone()
  }
  assert.ok(!r.units.includes(u)&&u.p.distanceTo(place)<120)
})
