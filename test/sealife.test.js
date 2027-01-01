import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {seeded,vec} from '../src/game/common.js'
import {createSealife} from '../src/game/sealife.js'
import {DEEP,FAR,RIDE} from '../src/game/sealife-dolphins.js'
import {FLY,GONE,SWIM} from '../src/game/sealife-fowl.js'
import {LIE} from '../src/game/sealife-seals.js'
import {openWater,places} from '../src/game/sealife-waters.js'
import {SHAPES,HIDE} from '../src/game/sealife-models.js'
import {loaded,offerCloseUps} from '../src/game/close-ups.js'
import {voiceOf} from '../src/game/audio-animals.js'
import {setLake,dropLake,landAt,WATER} from '../src/game/world.js'

// The system alone: no physics, no city, no crowd, and nothing that is there by chance.
function water(x,z,{craft=null,boats}={}){
  const eye=vec(x,1.7,z),heard=[],player={eye,velocity:vec(),craft}
  const arena={time:0,viewer:eye,random:seeded(71),boats,city:{},emit(kind,p,size,dir,obj){heard.push({kind,x:p.x,z:p.z,size,obj})}}
  const sea=createSealife(arena,player)
  return {sea,arena,player,eye,heard,run(seconds,each){
    for(let i=0;i<Math.round(seconds*60);i++){arena.time+=1/60;sea.step(1/60);each?.(i/60)}
  }}
}
const LAKE=[-430,-1210]                       // its southern shore
const swimmers=sea=>sea.rafts.flatMap(r=>r.members.filter(m=>m.state===SWIM))

test('ducks and swans stay together on the surface of the lake, all of them over water',()=>{
  const t=water(...LAKE)
  t.run(1)
  assert.ok(t.sea.rafts.length>=3,'some rafts near the shore: '+t.sea.rafts.length)
  assert.deepEqual([...new Set(t.sea.rafts.map(r=>r.kind))].sort(),['duck','swan'])
  let dry=0,wide=0,high=0,moved=0
  const first=swimmers(t.sea).map(m=>[m,m.x,m.z])
  t.run(60,s=>{
    if(s%1>.02)return
    for(const r of t.sea.rafts)for(const m of r.members){
      if(!openWater(m.x,m.z,.4))dry++
      high=Math.max(high,Math.abs(m.y-WATER))
      wide=Math.max(wide,Math.hypot(m.x-r.x,m.z-r.z))
    }
  })
  for(const [m,x,z] of first)moved=Math.max(moved,Math.hypot(m.x-x,m.z-z))
  assert.equal(dry,0,'nobody swims on land')
  assert.ok(high<.12,'on the surface: '+high)
  assert.ok(wide<9,'one group: '+wide)
  assert.ok(moved>3,'they do swim: '+moved)
  assert.ok(!t.heard.some(a=>a.kind==='birdsRise'),'and in peace')
})
test('a blast drives them up in a low arc, and they come down on water further away',()=>{
  const t=water(...LAKE)
  t.run(1)
  const raft=t.sea.rafts.find(r=>r.kind==='duck'&&!r.members.some(m=>m.lead)),from=[raft.x,raft.z]
  t.sea.event('blast',vec(raft.x+22,WATER,raft.z),4)
  assert.ok(raft.members.every(m=>m.state===FLY))
  assert.ok(t.heard.some(a=>a.kind==='birdsRise'&&a.obj.kind==='duck'))
  let top=-9
  t.run(25,()=>{for(const m of raft.members)top=Math.max(top,m.y-WATER)})
  assert.ok(top>4&&top<16,'a low arc: '+top)
  assert.ok(raft.members.every(m=>m.state===SWIM&&openWater(m.x,m.z,1)),'all are down again, on water')
  assert.ok(Math.hypot(raft.x-from[0],raft.z-from[1])>60,'somewhere else')
  // Twice in a row is too much for them.
  t.sea.event('blast',vec(raft.x+22,WATER,raft.z),4)
  t.run(2)
  t.sea.event('blast',vec(raft.x+12,WATER,raft.z),4)
  t.run(40)
  t.sea.event('blast',vec(raft.home.x+12,WATER,raft.home.z),4)
  t.run(1)
  assert.ok(raft.away||!raft.alive||raft.aloft)
})
test('who is hit drifts on its back for a minute and sinks, and dead fish come up',()=>{
  const t=water(...LAKE)
  t.run(1)
  const raft=t.sea.rafts.find(r=>r.kind==='duck'),m=raft.members[0]
  t.sea.event('splash',vec(m.x,WATER,m.z),5.4)
  assert.equal(m.state,GONE)
  const bodies=()=>t.sea.drift.bodies.filter(b=>b.on)
  assert.ok(bodies().some(b=>SHAPES[b.name].name==='duck'))
  t.run(9)
  const fish=bodies().filter(b=>SHAPES[b.name].name==='fish')
  assert.ok(fish.length>=3,'fish: '+fish.length)
  assert.ok(bodies().every(b=>Math.abs(b.y-WATER)<.2&&Math.abs(b.roll)>1.3),'on the surface, belly up')
  t.run(70)
  assert.equal(bodies().length,0)
  assert.equal(t.sea.drift.count,0)
})
test('when the dam has broken the rafts of Stillwater leave and do not come back',()=>{
  const t=water(505,-1400)
  let level=26
  const lake=(x,z)=>Math.hypot(x-505,z+1480)<120?level:-Infinity
  setLake(lake)
  try{
    t.arena.reservoir={broken:false}
    t.run(1)
    const rafts=t.sea.rafts.slice()
    assert.ok(rafts.length>=2,'rafts: '+rafts.length)
    assert.ok(swimmers(t.sea).every(m=>Math.abs(m.y-26)<.12),'on the higher lake')
    // A flood down at the sea is none of their business.
    t.arena.flood={active:true,levelAt:()=>WATER+5}
    t.run(25)
    assert.equal(t.sea.rafts.length,rafts.length)
    t.arena.flood=null
    t.arena.reservoir.broken=true
    t.run(30,()=>{level=Math.max(6,level-.02)})
    assert.equal(t.sea.rafts.length,0)
    t.run(300)
    assert.equal(t.sea.rafts.length,0,'for good')
  }finally{dropLake(lake)}
})
test('a flood lifts the ducks at the shore of the city, and they leave before it grows',()=>{
  const t=water(-225,-90)
  let level=WATER
  t.run(2)
  assert.ok(swimmers(t.sea).length>=6)
  t.arena.flood={active:true,levelAt:()=>level}
  t.run(5)
  assert.ok(swimmers(t.sea).length>=6,'a warning alone does not move them')
  t.run(12,()=>{level+=.01})
  assert.equal(swimmers(t.sea).length,0)
  assert.ok(t.heard.some(a=>a.kind==='birdsRise'))
})
test('the whale blows, shows its back three times or more and dives with its flukes up',()=>{
  const t=water(0,1482),{whale}=t.sea
  t.arena.random=seeded(5)
  let back=-9,tail=-9,far=1e9
  t.run(110,()=>{
    if(!whale.alive)return
    back=Math.max(back,whale.rel)
    tail=Math.max(tail,whale.rel-Math.sin(whale.pitch)*6.5)
    far=Math.min(far,Math.hypot(whale.x-t.eye.x,whale.z-t.eye.z))
  })
  const blows=t.heard.filter(a=>a.kind==='seaBlow'&&a.size>2)
  assert.ok(blows.length>=3&&blows.length<=12,'blows: '+blows.length)
  assert.ok(back>-1.2&&back<-.8&&tail>1.5,'back '+back+', tail '+tail)
  assert.ok(far>70)
  // A voice runs at its own speed, whatever the slope of the back is.
  const calls=t.heard.filter(a=>a.kind==='animalCall')
  assert.equal(calls.length,blows.length)
  assert.ok(calls.every(a=>voiceOf(a.obj).voice==='blow'&&a.obj.pitch===undefined))
})
test('seals lie on the beach at the pier, slide into the water before the player and come back',()=>{
  const t=water(478,312)
  t.sea.seals.home=true
  const {members}=t.sea.seals,lies=()=>members.filter(m=>m.state===LIE).length
  t.run(5)
  assert.equal(lies(),3)
  t.eye.set(457,-.5,312)
  t.run(14)
  assert.ok(members.every(m=>m.x<450&&m.y<WATER+.3),'all are in the water')
  t.eye.set(486,1.7,312)
  t.run(110)
  assert.equal(lies(),3)
  for(const m of members)assert.ok(Math.hypot(m.x-m.hx,m.z-m.hz)<.6)
  // Three dead ones have no voice any more.
  assert.ok(t.sea.pods.includes(t.sea.seals))
  for(const m of members)m.dead=true
  t.run(1)
  assert.ok(!t.sea.pods.includes(t.sea.seals))
  // Without the district there is no beach.
  assert.equal(water(478,312).sea.seals.home,false)
})
test('dolphins come along with a fast boat, leap beside it, and a bang keeps them away',()=>{
  const boat={craft:'motorboat',p:vec(-349,WATER,0),v:vec(),yaw:Math.PI/2,s:vec(7,2,2.6),helm:{run:11}}
  const t=water(-349,0,{craft:{obj:boat,v:boat.v}}),{pod}=t.sea
  const drive=()=>{
    // Around the western channel: never straight for long.
    boat.yaw+=.11/60
    boat.v.set(Math.cos(boat.yaw)*11,0,-Math.sin(boat.yaw)*11)
    boat.p.addScaledVector(boat.v,1/60)
    t.eye.copy(boat.p).setY(0)
  }
  let out=0,inside=0,near=0,steps=0
  t.run(75,s=>{
    drive()
    if(pod.state!==RIDE||s<30)return
    steps++
    for(let i=0;i<pod.count;i++){
      const m=pod.members[i],dx=m.x-boat.p.x,dz=m.z-boat.p.z,c=Math.cos(boat.yaw),n=Math.sin(boat.yaw)
      if(m.rel>.5)out++
      if(Math.hypot(dx,dz)<12)near++
      if(m.rel>-.6&&Math.abs(c*dx-n*dz)<boat.s.x*.5&&Math.abs(n*dx+c*dz)<boat.s.z*.5)inside++
    }
  })
  assert.equal(pod.state,RIDE)
  assert.ok(pod.count>=4&&pod.count<=7)
  assert.ok(near/steps>pod.count*.7,'they keep up: '+near/steps)
  assert.ok(out>40,'they leap: '+out)
  assert.equal(inside,0,'nobody swims through the hull')
  assert.ok(t.heard.some(a=>a.kind==='splash'))
  t.sea.event('blast',boat.p.clone(),0)
  assert.equal(pod.state,DEEP)
  t.run(20,drive)
  assert.equal(pod.state,FAR)
})
test('along a quay the dolphins keep to the open side of the boat, and none comes up on land',()=>{
  // The eastern quay of the old city, with 3.5 m of water between it and the boat.
  const boat={craft:'motorboat',p:vec(240.8,WATER,150),v:vec(),yaw:Math.PI/2,s:vec(7,2,2.6),helm:{run:11}}
  const t=water(244,150,{craft:{obj:boat,v:boat.v}}),{pod}=t.sea
  let shown=0,ashore=0,out=0,splashed=0
  t.run(90,()=>{
    if(Math.abs(boat.p.z)>190)boat.yaw=boat.p.z<0?-Math.PI/2:Math.PI/2
    boat.v.set(0,0,-Math.sin(boat.yaw)*11)
    boat.p.addScaledVector(boat.v,1/60)
    t.eye.copy(boat.p).setY(0)
    if(pod.state!==RIDE)return
    for(const m of pod.members.slice(0,pod.count))if(m.rel>-.75){
      shown++
      if(m.rel>.5)out++
      if(landAt(m.x,m.z))ashore++
    }
  })
  for(const a of t.heard)if(a.kind==='splash'&&landAt(a.x,a.z))splashed++
  assert.ok(shown>300&&out>40,'they are seen: '+shown+', in the air: '+out)
  assert.equal(ashore,0)
  assert.equal(splashed,0,'no splash below the street')
})
test('two events in one picture each keep the place where they happened',()=>{
  const t=water(-430,-1330),spots=[]
  t.run(1)
  t.arena.emit=(kind,p)=>{if(kind==='birdsRise')spots.push(p)}
  t.sea.event('blast',vec(-430,WATER,-1330),3)
  t.run(3)
  assert.ok(spots.length>=2,'rafts that took off: '+spots.length)
  assert.equal(new Set(spots).size,spots.length)
})
test('a player in the middle of the town costs nothing, not even a roll of the dice',()=>{
  const t=water(0,0)
  let rolls=0
  const dice=t.arena.random
  t.arena.random=()=>{rolls++;return dice()}
  t.run(40)
  assert.equal(rolls,0)
  assert.equal(t.sea.rafts.length,0)
  assert.equal(t.sea.pod.state,FAR)
  t.sea.scare(vec(0,0,0),500)
  t.sea.dispose()
})
test('one row for each animal in view, in few lists, and the water hears of their wakes',()=>{
  offerCloseUps(Object.values(SHAPES).flatMap(a=>[a.name,a.name+'+']))
  const t=water(-471,-1278),rows=new Map()
  t.run(4)
  const list=name=>{
    if(!rows.has(name))rows.set(name,{array:new Float32Array(16*200),count:0,extend(n){const at=this.count*16;this.count+=n;return at}})
    return rows.get(name)
  }
  t.sea.draw({eye:t.eye,moving:{list},visible:()=>true},{alpha:1})
  const all=[...rows.values()].reduce((sum,a)=>sum+a.count,0)
  assert.ok(all>=8&&all===t.sea.drawn,'rows: '+all)
  assert.ok(rows.size<=8,'lists: '+[...rows.keys()])
  for(const {array,count} of rows.values())for(let i=0;i<count;i++){
    const r=array.subarray(i*16,i*16+16)
    assert.ok(r.every(Number.isFinite))
    assert.equal(r[7],HIDE)
    assert.ok(Number.isInteger(r[15])&&r[15]>=1000,'a pose: '+r[15])
    assert.ok(Math.abs(Math.hypot(r[8],r[9],r[10],r[11])-1)<1e-5)
  }
  assert.ok(t.sea.wakes.count>0&&t.sea.wakes.count<=16)
  loaded.names.clear()
})
test('thirty birds and a school of dolphins take far less than a tenth of a millisecond',()=>{
  // The best of many short runs: other work on the machine is none of our business.
  const cost=t=>{
    let best=9
    t.run(4)
    for(let n=0;n<40;n++){
      const from=performance.now()
      t.run(.5)
      best=Math.min(best,(performance.now()-from)/30)
    }
    return best
  }
  const lake=water(-430,-1330),town=water(0,0),busy=cost(lake),idle=cost(town)
  assert.ok(lake.sea.rafts.flatMap(r=>r.members).length>=25)
  assert.ok(busy<.1,'at the lake '+busy.toFixed(4)+' ms')
  assert.ok(idle<.01,'in the town '+idle.toFixed(4)+' ms')
})
test('a small real city without districts, a lake or a player: the ducks at its quay still swim',async()=>{
  await Physics.ready()
  const arena=new Arena('free',()=>{},false,{areas:[]}),sea=createSealife(arena)
  // No home lies in a berth.
  for(const home of places())for(const b of arena.boats){
    const dx=home.x-b.p.x,dz=home.z-b.p.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw)
    const gap=Math.hypot(Math.max(0,Math.abs(c*dx-s*dz)-b.s.x*.5),Math.max(0,Math.abs(s*dx+c*dz)-b.s.z*.5))
    assert.ok(gap>home.stray+3,`${home.x}, ${home.z}: ${gap.toFixed(1)} m from ${b.craft??b.kind}`)
  }
  sea.step(1/60)                         // nobody has looked at anything yet
  assert.equal(sea.rafts.length,0)
  arena.viewer=vec(-229,1.7,-92)
  for(let i=0;i<900;i++)sea.step(1/60)
  const all=()=>sea.rafts.flatMap(r=>r.members)
  assert.ok(all().length>=6&&!sea.seals.alive)
  // Neither a pile nor a ship is where they swim.
  for(const m of all())for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]])assert.ok(!arena.physics.ray(vec(m.x,m.y+.1,m.z),vec(x,0,z),.5))
  sea.event('blast',vec(sea.rafts[0].x+14,WATER,sea.rafts[0].z),3)
  for(let i=0;i<300;i++)sea.step(1/60)
  assert.ok(all().some(m=>m.state===FLY||m.y<WATER+.2))
  sea.dispose()
  assert.equal(sea.rafts.length,0)
})
