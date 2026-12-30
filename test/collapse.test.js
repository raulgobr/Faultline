import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,halfExtent,stepSize} from '../src/game/physics.js'
import {makeTower} from '../src/game/district.js'
import {H,ID,seeded,toVec,vec} from '../src/game/common.js'
import {breakTile,shear,weakestJoint} from '../src/game/structure.js'
import {frameOf} from '../src/game/block.js'
import {launch} from '../src/game/collapse.js'
import {bayLoad} from '../src/game/masonry.js'
import {crush,startCell} from '../src/game/front.js'
import {heap,settleRuins} from '../src/game/ruins.js'
import {Score} from '../src/game/score.js'
import {scars} from '../src/game/wreckage.js'
import {engulf,flattenCars} from '../src/game/burial.js'
import {onLand} from '../src/game/world.js'

await Physics.ready()

// Just enough of an arena for severed blocks, stumps and piles.
function site(t,...towers){
  const events=[],hits=[]
  const a=Object.assign(Object.create(Arena.prototype),{
    city:{towers},physics:new Physics(),score:new Score(),objects:[],active:new Set(),rubble:new Set(),
    changed:new Set(),ruins:[],ruinOwners:new Set(),settling:new Set(),falling:[],bridges:[],revision:0,ruinRevision:0,
    emit(kind,p,size,dir,obj){events.push({kind,p,size,dir,obj})},random:seeded(445),time:1
  })
  const wound=a.wound
  a.wound=function(b,...rest){hits.push(b);return wound.call(this,b,...rest)}
  t.after(()=>a.physics.dispose())
  for(const b of towers)a.physics.rebuild(b)
  const run=n=>{for(let i=0;i<n;i++){a.time+=stepSize;a.advanceFalls(stepSize);settleRuins(a)}}
  return {a,events,hits,run}
}
const tower=(x=0,levels=12,index=12)=>{
  const b=makeTower(x,0,5,5,levels,1,seeded(10),index)
  b.kind='tower'
  b.floorsAtStart=levels
  return b
}
// Take a storey out and let the part above it go.
function sever(b,f){
  for(const tile of b.rows[f].tiles)breakTile(b.rows[f],tile)
  return shear(b,weakestJoint(b),vec(60,30,0))
}
const masonry=b=>b.rows.reduce((v,r)=>v+r.tiles.reduce((n,t)=>n+(t.alive?bayLoad(b,t).volume:0),0),0)
const loose=(a,b)=>[...a.rubble].reduce((v,o)=>v+(o.masonry?.volume??0),0)+(a.debris??[]).reduce((v,q)=>v+(q.obj?.masonry.volume??0),0)+
  a.ruins.reduce((v,r)=>v+r.volume,0)+(b.spoil??0)+(b.cellar??0)+[...b.lobes?.values()??[]].reduce((v,l)=>v+l.volume,0)

test('a front that starts again on a stump settles without the seam it once began with',t=>{
  const b=tower(0,6),{a,run}=site(t,b)
  a.time=9
  b.front={time:0,chain:1,dir:vec(1)}
  run(2)
  assert.ok(!b.front&&b.rows.length===6&&b.rows.at(-1).torn)
  const count=b.rows.at(-1).tiles[0].parts.length
  b.front={time:0,chain:1,dir:vec(1)}
  run(2)
  assert.equal(b.rows.at(-1).tiles[0].parts.length,count,'the same columns are not torn off twice')
})

test('a delayed failure is looked at again when its storey is gone by then',t=>{
  const b=tower(0,8),{a,run}=site(t,b)
  const joint={row:b.rows[6],dir:vec(1),delay:.1,failure:.2,eccentricity:1}
  b.rows.length=4
  b.top=b.base+4*H
  b.failure={joint,source:vec(),at:0}
  run(3)
  assert.ok(!b.failure&&b.rows.length===4&&b.top===b.base+4*H&&!a.falling.length)
  // A storey that really is too weak still goes.
  for(const tile of b.rows[1].tiles)if(tile.i)breakTile(b.rows[1],tile)
  b.failure={joint,source:vec(30),at:0}
  run(1)
  assert.ok(b.rows.length===1&&a.falling.length===1)
})

test('a block that shatters lets go of the bays it was crushing, and all of their rubble comes out',t=>{
  const b=tower(0,9),all=masonry(b),{a,run}=site(t,b)
  const s=sever(b,5),cut=all-masonry(b)-s.materialVolume
  launch(a,s)
  s.frame=frameOf(s)
  const row=b.rows.at(-1)
  for(const tile of row.tiles.slice(0,8))startCell(a,b,row,tile,s)
  assert.equal(b.crushing.size,8)
  a.crash(s,s.p.clone(),null,vec(0,1),12)
  assert.ok(!s.body&&!a.falling.length&&!b.crushing.size&&b.front)
  assert.ok(Math.abs(loose(a,b)+masonry(b)-(all-cut))<1e-6)
  run(90)
  assert.ok(!b.front,'the stump is inspected afterwards')
})

test('a block at rest does not keep the front of its stump open, and wakes when one of its bays is lost',t=>{
  const b=tower(0,12),{a,run}=site(t,b)
  const s=sever(b,8)
  s.p.y-=H-.04
  s.frame=frameOf(s)
  launch(a,s)
  run(90)
  assert.ok(s.hanging)
  const row=b.rows.at(-1),tile=row.tiles.find(t=>t.alive)
  startCell(a,b,row,tile,s)
  b.front={time:a.time,chain:1,dir:vec(1)}
  s.hanging.supports=[]
  run(40)
  assert.ok(s.hanging&&b.crushing.size>0&&!b.front)
  s.stale=true
  run(1)
  assert.ok(!s.hanging)
})

test('a building thrown against another breaks into it as deep as its energy allows and is slowed by that',t=>{
  const blow=speed=>{
    const b=tower(0,12),near=tower(40,12,13),{a,hits,run}=site(t,b,near)
    const s=sever(b,4),before=masonry(near)
    s.p.x=40-26*.5-s.s.x*.5+.02
    s.p.y=26
    s.velocity.set(speed,0,0)
    s.frame=frameOf(s)
    launch(a,s)
    run(2)
    return {broken:before-masonry(near),slower:speed-s.velocity.x,hit:hits.includes(near)}
  }
  const soft=blow(4),hard=blow(14)
  assert.ok(soft.hit&&hard.hit)
  assert.ok(hard.broken>soft.broken*1.5&&hard.broken<masonry(tower())*.5)
  assert.ok(hard.slower>.5&&hard.slower<14)
})

test('a heap is as big as the masonry in it, keeps a climbable slope and turns down what does not fit',t=>{
  const b=tower(),{a,run}=site(t,b)
  b.rows=[]
  const taken=heap(a,b,'centre',vec(),b.w+12,b.d+11,1500,1)
  assert.equal(taken,1500)
  run(600)
  const [r]=a.ruins,bulk=r.steps.reduce((v,{s})=>v+s.x*s.y*s.z,0)
  assert.ok(a.ruins.length===1&&!a.settling.size)
  assert.ok(Math.abs(bulk/1500-2.7)<.45)
  for(let i=1;i<r.steps.length;i++){
    assert.ok(r.steps[i].s.y<.36&&r.steps[i-1].s.x-r.steps[i].s.x>.6)
  }
  const more=heap(a,b,'centre',vec(),b.w+12,b.d+11,5000,1)
  assert.ok(more<5000&&Math.abs(r.volume-r.room)<1e-6)
  assert.equal(heap(a,b,'centre',vec(),b.w+12,b.d+11,50,1),0)
})

test('nobody can hit a storey that has left the tower while the bays below it are being crushed',t=>{
  const b=tower(0,9),{a}=site(t,b),out=vec(-1)
  const at=f=>a.physics.ray(vec(60,b.base+(f+.5)*H,1),out,120)
  assert.ok(at(7)?.obj===b)
  a.changed.add(b)
  a.rebuild()
  const gone=b.rows.splice(5)
  b.crown=[]
  b.top=b.base+5*H
  b.crushing=new Map([[4*1024,{}]])
  a.changed.add(b)
  a.rebuild()
  assert.ok(!at(7)&&at(3)?.obj===b)
  // Not even a hit that was already on its way to it does any harm.
  scars(b,[gone[1].tiles[0],gone[0].tiles[3]])
})

test('a stump that is shot to pieces is gone, and the rubble inside it becomes a heap',t=>{
  const b=tower(0,4),{a,run}=site(t,b)
  b.cellar=300
  for(let f=3;f>=0;f--){
    const row=b.rows[f],tiles=[...row.tiles]
    for(const tile of tiles)breakTile(row,tile)
    a.wound(b,tiles,vec(b.x,b.base+(f+.5)*H,b.z),'blast')
    assert.equal(b.rows.length,f)
    run(20)
  }
  run(300)
  assert.equal(a.score.floors,4)
  assert.ok(!b.cellar&&!a.falling.length&&a.ruins.reduce((n,r)=>n+r.volume,0)>=299)
})

test('a bay that one block has crushed is not counted again by the next one',t=>{
  const b=tower(0,9),{a}=site(t,b),row=b.rows[4]
  const [one,two]=[sever(b,7),sever(b,5)]
  for(const s of [one,two])launch(a,s)
  const cell=startCell(a,b,row,row.tiles[0],one),before=loose(a,b)
  const hit=s=>crush(a,{s,cell,depth:H,kind:'storey',probe:{},b})
  hit(one)
  const after=loose(a,b)
  assert.ok(after>before&&row.lost===1&&!b.crushing.size)
  hit(two)
  assert.ok(!two.cells.size&&row.lost===1&&loose(a,b)===after)
})

test('a block at rest comes down when the storey under its crushed bays is shot away',t=>{
  const b=tower(0,12),{a,run}=site(t,b)
  const s=sever(b,8)
  s.p.y-=H-.04
  s.frame=frameOf(s)
  launch(a,s)
  run(90)
  assert.ok(s.hanging)
  const row=b.rows[7]
  s.hanging.supports=[...row.tiles].map(tile=>({b,f:7,tile,cell:startCell(a,b,row,tile,s)}))
  run(30)
  assert.ok(s.hanging,'the bays that are left still carry it')
  const height=s.p.y
  for(const tile of b.rows[6].tiles)breakTile(b.rows[6],tile)
  run(60)
  assert.ok(!s.hanging||!s.body)
  assert.ok(!s.body||s.p.y<height-1,'the block came down')
  assert.ok(row.lost>0)
})

test('what is squeezed between a falling block and the street keeps the pace of the collapse',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const prop=a.city.props.find(o=>o.kind==='mailbox'),car=a.cars.find(c=>!c.military)
  for(const o of [prop,car])a.activate(o)
  const pushed=new Map([[prop,vec(150,-60,90)],[car,vec(3,-70,0)]]),step=a.physics.step.bind(a.physics)
  a.physics.step=()=>{
    const contacts=step()
    for(const [o,v] of pushed)o.body.setLinvel(v,true)
    return contacts
  }
  const once=()=>{
    a.unsettled=a.time+1
    a.step(stepSize,{origin:vec(3,90,96),dir:vec(0,0,-1)})
    return [...pushed.keys()].map(o=>toVec(o.body.linvel()))
  }
  for(const v of once())assert.ok(v.length()<=18.01&&v.length()>17.9)
  // Something that was that fast before is not held back.
  for(const o of pushed.keys())o.body.setLinvel(vec(0,-40,0),true)
  pushed.set(prop,vec(0,-40.1,0))
  assert.ok(once()[0].y<-40)
})

test('a car that a building holds down in the road is flat, one that stands on it is not',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const [under,above]=a.cars.filter(c=>!c.military&&c.kind!=='tanker'&&a.streetHeight(c.p)>-.1&&c.p.y>.3)
  for(const car of [under,above])a.activate(car)
  under.p.y=-.7
  for(let i=0;i<20;i++)flattenCars(a,stepSize)
  assert.ok(a.cars.includes(under),'it may still be pushed out again')
  for(let i=0;i<15;i++)flattenCars(a,stepSize)
  assert.ok(under.wrecked&&!a.cars.includes(under)&&!a.active.has(under)&&!under.body)
  assert.ok(!above.wrecked&&a.active.has(above))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

// A pile and the things that lie where it grows.
const lies=(a,kind,size,x,y,z,extra={})=>{
  const o={kind,rubble:kind==='rubble',active:true,p:vec(x,y,z),q:ID,s:vec(...size),parts:[],...extra}
  a.addRubble(o,vec(),false)
  if(!o.rubble)a.rubble.delete(o)
  return o
}

test('a pile takes in what it grows over and holds on to what sticks out of it',t=>{
  const b=tower(200),{a,run}=site(t,b),masonry={tower:b,chain:1,volume:3}
  const flat=lies(a,'rubble',[2,.2,2],0,.4,0,{masonry:{...masonry}})
  const beam=lies(a,'rubble',[.4,3.6,.4],2,2,0,{masonry:{...masonry}})
  const tree=lies(a,'tree',[1,6,1],-2,3.2,1)
  const bin=lies(a,'bin',[.6,1,.6],-1,.7,-2)
  const beside=lies(a,'rubble',[1,.6,1],14,.5,0,{masonry:{...masonry}})
  for(const o of [flat,beam,tree,bin,beside])a.physics.read(o)
  heap(a,b,'centre',vec(),18,18,150,1)
  run(300)
  const [r]=a.ruins,top=r.p.y+r.s.y
  assert.ok(top>1&&top<2.4)
  assert.ok(!a.objects.includes(flat)&&!a.objects.includes(bin),'covered by the pile')
  assert.ok(Math.abs(r.volume-156)<1e-6,'their masonry has gone into it')
  for(const o of [beam,tree])assert.ok(a.objects.includes(o)&&a.wedged.has(o)&&!o.body&&!a.active.has(o)&&o.collider)
  assert.ok(beside.body&&a.active.has(beside)&&!a.wedged.has(beside))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
  // A blast knocks the beam loose again.
  a.activate(beam)
  assert.ok(beam.body.isDynamic()&&a.active.has(beam)&&a.rubble.has(beam)&&!a.wedged.has(beam)&&!beam.pile)
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('a car on a growing pile rides up on it and one that is covered is crushed',t=>{
  const a=new Arena()
  t.after(()=>a.dispose())
  const [on,off]=a.cars.filter(c=>!c.military&&c.kind!=='tanker'&&c.p.y>.3&&onLand(c.p.x,c.p.z,20))
  for(const car of [on,off])a.activate(car)
  const step=y=>({p:vec(on.p.x,y,on.p.z),s:vec(12,.3,12)}),ruin={volume:0,heap:true}
  const low=()=>on.p.y-halfExtent(on.s,on.q,vec(0,1)),before=low()
  engulf(a,ruin,step(before+.15))
  assert.ok(Math.abs(low()-before-.3)<1e-6&&!on.wrecked)
  assert.ok(Math.abs(on.body.translation().y-on.p.y)<1e-5)
  on.p.y-=2
  engulf(a,ruin,step(before+.15))
  assert.ok(on.wrecked&&!a.cars.includes(on)&&!a.active.has(on)&&!off.wrecked)
})

test('only so many pieces stick out of the piles of a city, and the farthest go first',t=>{
  const b=tower(200),{a}=site(t,b),ruin={volume:0,heap:true}
  a.viewer=vec(0,2,0)
  const posts=[]
  for(let i=0;i<100;i++){
    const o=lies(a,'rubble',[.3,2,.3],i*3,1.2,0)
    a.physics.read(o)
    posts.push(o)
    engulf(a,ruin,{p:vec(o.p.x,.4,0),s:vec(2,.3,2)})
  }
  assert.equal(a.wedged.size,90)
  assert.ok(a.objects.includes(posts[0])&&!a.objects.includes(posts[99]))
  assert.equal(a.physics.targets.size+1,a.physics.scene.colliders.len())
})

test('a slab that breaks off inside a storey is set down on its floor instead of being lifted out',t=>{
  const b=tower(0,6),{a}=site(t,b),floor=b.base+3*H
  breakTile(b.rows[2],b.rows[2].tiles[0])
  const born=(tile,x,y)=>lies(a,'section',[3,1.4,3],x??tile.p.x,y,tile.p.z,
    {rubble:true,crushed:true,masonry:{tower:b,chain:1,volume:3}})
  const [open,shut]=[b.rows[2].tiles[0],b.rows[2].tiles[7]]
  assert.ok(Math.abs(born(shut,null,floor+.1).p.y-(floor+.72))<1e-6)
  assert.equal(born(shut,null,floor+1.5).p.y,floor+1.5,'one that is clear of it stays where it is')
  assert.equal(born(open,null,floor+.1).p.y,floor+.1,'there is no floor in a broken bay')
  assert.equal(born(shut,b.x+b.w,floor+.1).p.y,floor+.1,'nor outside the building')
})
test('a slab stuck in a pile that another one hits shares its speed instead of being shot away',t=>{
  const {a}=site(t),slab=x=>lies(a,'section',[4,1.4,2.5],x,1,0,{rubble:true})
  const stuck=slab(0),other=slab(-4.1)
  a.physics.remove(stuck)
  a.physics.mount(stuck)
  a.active.delete(stuck)
  stuck.active=false
  Object.assign(other,{beforeV:vec(18),beforeW:vec(),speedBefore:18})
  a.resolve(other,stuck,{point:vec(-2,1,0),normal:vec(-1,0,0)})
  assert.ok(stuck.body&&a.active.has(stuck),'knocked loose')
  const v=stuck.body.linvel().x
  assert.ok(v>6&&v<=9.01,`left at ${v.toFixed(1)} m/s`)
})
