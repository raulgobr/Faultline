import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,quat} from '../src/game/common.js'
import {setLake} from '../src/game/world.js'
import {KIND} from '../src/game/birds-kinds.js'
import {REST} from '../src/game/birds-pool.js'
import {town,settle,crew,states,tower} from './helpers/birds-town.js'

// A ferry under way, with the roof of a bridge to sit on.
const ferry=()=>({craft:'ferry',p:vec(90,-3.6,200),q:quat(),v:vec(5,0,0),s:vec(42,6,11),parts:[{shape:'ferryBridge',p:vec(9.5,9,0),s:vec(3.6,3,4.6)}]})
test('gulls follow a ferry, some of them on its roof',()=>{
  const t=town({eye:vec(40,1.8,160)}),boat=ferry()
  t.arena.boats=[boat]
  t.run(20,()=>{boat.p.x+=5/60})
  const f=t.pool.flocks.find(f=>f.alive&&f.follow===boat)
  assert.ok(f&&f.count>=8)
  const sitting=crew(f).filter(i=>t.pool.state[i]===REST)
  assert.ok(sitting.length>=1)
  for(const i of sitting)assert.ok(Math.abs(t.pool.x[i]-boat.p.x-9.5)<2&&Math.abs(t.pool.y[i]-boat.p.y-10.5)<.01,'on the bridge')
  for(const i of crew(f))assert.ok(Math.hypot(t.pool.x[i]-boat.p.x,t.pool.z[i]-boat.p.z)<60,'near the boat')
  // It goes down: nobody stays on the roof.
  boat.under=true
  t.run(3)
  assert.ok(f.leaving)
  assert.equal(states(t.pool,f,REST),0)
})
test('crows come to a ruin once it is quiet',()=>{
  const t=town()
  t.arena.ruins=[{p:vec(70,2,120),s:vec(20,4,20),seed:3}]
  t.run(10)
  assert.equal(t.pool.count,0)
  t.run(40)
  const f=t.pool.flocks.find(f=>f.alive&&f.kind===KIND.crow)
  assert.ok(f?.count>=3&&f.mode==='mill')
  for(const i of crew(f))assert.ok(t.pool.y[i]>4)
  // An aircraft that came down draws others.
  t.arena.airtraffic={planes:[],damage:{wrecks:[{p:vec(-50,1,84)}]}}
  t.run(45)
  assert.ok(t.pool.flocks.some(f=>f.alive&&f.kind===KIND.crow&&f.x===-50))
})
test('a plane that flies into a flock takes birds with it and its engine is hit',()=>{
  const t=town({eye:vec(40,1.8,100)}),{pool}=t,struck=[]
  // An airliner on its way down, whose engines hang at the height of the flock.
  const plane={type:'narrow',state:'approach',p:vec(40,8,-60),q:quat(),s:vec(36,11.9,38),v:70,engines:[{x:5.8,y:1.82,z:-6.3,r:1.18},{x:-5.8,y:1.82,z:-6.3,r:1.18}]}
  t.arena.airtraffic={planes:[],damage:{kindle:(...a)=>struck.push([...a,!!t.arena.unpaid])}}
  const f=settle(t,'starling',60,40,84,8)
  t.birds.scare(vec(40,0,84),50)
  t.run(3)
  t.arena.airtraffic.planes.push(plane)
  // It comes again and again, and aims for the birds with its right engine.
  const pass=()=>{plane.p.set(40,0,160);t.run(2.6,()=>{plane.p.z-=70/60;plane.p.x=f.lx-5.8;plane.p.y=f.ly-1.82})}
  const before=pool.count
  for(let n=0;n<9&&f.alive;n++)pass()
  assert.ok(pool.count<before,'some were hit')
  assert.ok(t.heard.some(a=>a[0]==='birdStrike'))
  assert.equal(struck.length,1,'one engine, once in a long while')
  assert.ok(struck[0][0]===plane)
  assert.equal(struck[0][2],true,'nobody gets points for it')
})
test('a flock that is frightened again and again gives up its square',()=>{
  const t=town(),f=settle(t)
  for(let n=0;n<7;n++){t.birds.event('blast',vec(40,0,110),4);t.run(3)}
  assert.ok(f.leaving||!f.alive)
  t.run(40)
  assert.equal(f.alive&&f.leaving,false)
  assert.equal(t.pool.count,0)
})

test('a forest fire drives them off before it is there, for minutes',()=>{
  const t=town(),f=settle(t),place=f.place
  let x=200                         // the edge of the fire, which comes nearer
  t.arena.wildfire={heat:(a)=>a>x?1:0,hot:(a)=>a>x}
  t.run(20)
  assert.equal(states(t.pool,f,REST),14)
  x=75
  t.run(6)
  assert.ok(f.leaving||!f.alive,'35 m are close enough')
  assert.ok(f.lvx<0,'away from it')
  assert.ok(place.quiet>t.arena.time+200)
})
test('at dusk a cloud of starlings folds over the town and leaves again with the light',()=>{
  const t=town()
  t.arena.look='gold'
  t.run(25)
  const f=t.pool.flocks.find(f=>f.alive&&f.mode==='cloud')
  assert.ok(f?.count>=100)
  const spread=()=>{
    const c=crew(f),mean=k=>c.reduce((s,i)=>s+t.pool[k][i],0)/c.length,x=mean('x'),y=mean('y'),z=mean('z')
    return Math.sqrt(c.reduce((s,i)=>s+(t.pool.x[i]-x)**2+(t.pool.y[i]-y)**2+(t.pool.z[i]-z)**2,0)/c.length)
  }
  const sizes=[]
  for(let n=0;n<20;n++){t.run(1);sizes.push(spread())}
  assert.ok(Math.max(...sizes)<34,'it stays one cloud: '+Math.max(...sizes).toFixed(0))
  assert.ok(Math.max(...sizes)>Math.min(...sizes)*1.12,'it breathes')
  assert.ok([...crew(f)].every(i=>t.pool.y[i]>8),'over the roofs')
  t.arena.look='night'
  t.run(90)
  assert.ok(!f.alive||f.mode!=='cloud')
})
test('the cloud of starlings does not stay in a storm that follows the evening',()=>{
  const t=town()
  t.arena.look='gold'
  t.run(3)
  const {cloud}=t.birds
  assert.ok(cloud,'a cloud at dusk')
  t.arena.look='storm'
  t.run(1)
  assert.ok(!cloud.alive||cloud.leaving,'it flies away from the rain')
  t.run(60)
  assert.equal(t.birds.cloud,null,'and is gone a minute later')
})
test('geese pass in a V behind the one that leads',()=>{
  const t=town()
  t.birds.geeseAt=0
  t.run(12)
  const f=t.pool.flocks.find(f=>f.alive&&f.kind===KIND.goose),{pool}=t
  assert.ok(f?.count>=9)
  const l=Math.hypot(f.lvx,f.lvz),dx=f.lvx/l,dz=f.lvz/l,[first,...rest]=crew(f)
  for(const i of rest){
    const x=pool.x[i]-pool.x[first],z=pool.z[i]-pool.z[first],back=-(x*dx+z*dz),out=Math.abs(-x*dz+z*dx)
    assert.ok(back>.5,'nobody flies ahead of the first')
    assert.ok(Math.abs(out-back)<Math.max(1.6,back*.5),'on one of the two arms: '+back.toFixed(1)+' back, '+out.toFixed(1)+' aside')
  }
  const sides=rest.map(i=>Math.sign(-(pool.x[i]-pool.x[first])*dz+(pool.z[i]-pool.z[first])*dx))
  assert.ok(sides.includes(1)&&sides.includes(-1),'on both sides')
})
// Somebody in a tower: |x| and |z| inside its walls, below its roof.
const inside=({pool},f,b)=>crew(f).some(i=>Math.abs(pool.x[i]-b.x)<b.w/2&&Math.abs(pool.z[i]-b.z)<b.d/2&&pool.y[i]<b.top)
test('geese pass over the highest towers, and starlings keep to where the sky is open',()=>{
  const rows=[-3,-2,-1,0,1,2,3],towers=top=>rows.flatMap(i=>rows.map(j=>tower(40+i*62,84+j*62,40,40,top)))
  const high=town({towers:towers(128)})
  high.birds.geeseAt=0
  high.arena.look='gold'
  let seen=0
  high.run(45,()=>{for(const f of high.pool.flocks)if(f.alive){
    seen=Math.max(seen,f.mode==='vee'?f.count:0)
    assert.notEqual(f.mode,'cloud','nobody would see them over such roofs')
    assert.ok(!high.arena.city.towers.some(b=>inside(high,f,b)),'a goose in a tower')
  }})
  assert.ok(seen>=9)
  const low=town({towers:towers(45)})
  low.arena.look='gold'
  let birds=0
  low.run(45,()=>{const f=low.birds.cloud;if(f){birds=f.count;assert.ok(!low.arena.city.towers.some(b=>inside(low,f,b)),'a starling in a tower')}})
  assert.ok(birds>=100)
})
test('a bird that is alone flies off as well, and its place is free once it is shot',()=>{
  const t=town(),f=settle(t,'pigeon',1),{pool,birds}=t,[i]=crew(f),{place}=f
  birds.player.eye.set(pool.x[i]-1,1.8,pool.z[i])
  birds.player.velocity.set(6,0,0)
  t.run(1.5)
  assert.notEqual(f.mode,'rest')
  assert.ok(pool.y[i]>1.5,'it gains height: '+pool.y[i].toFixed(1))
  birds.fallen.take(i,0,0,0)
  assert.ok(place.flock===null)
  assert.ok(!birds.open(place),'not at once')
  t.run(120)
  assert.ok(birds.open(place))
})
test('geese swim on the lake, however deep it is',()=>{
  const t=town({eye:vec(-400,8,-1330)}),surface=5
  setLake(()=>surface)
  const place=t.birds.places.ground(KIND.goose,-400,-1350,9,8,true)
  Object.assign(place,{afloat:true,y:surface})
  const f=t.birds.people(place)
  t.run(30,()=>{for(const i of crew(f))if(t.pool.state[i]===REST)assert.ok(Math.abs(t.pool.y[i]-surface+.137)<.02,'at '+t.pool.y[i].toFixed(2))})
  setLake(null)
  assert.ok(states(t.pool,f,REST)>=6)
})
test('where somebody is looking a flock comes flying and settles, and crows wait until the smoke is gone',()=>{
  const t=town(),{birds,pool}=t,place=birds.places.ground(KIND.pigeon,40,84,4,12)
  const f=birds.people(place,true)
  for(const i of crew(f))assert.ok(Math.hypot(pool.x[i]-40,pool.z[i]-84)>90&&pool.y[i]>5,'from afar')
  t.run(60)
  assert.equal(states(pool,f,REST),12)
  const plumes=[{x:70,z:120,wide:5}]
  t.arena.crowd.smoke={plumes}
  t.arena.ruins=[{p:vec(70,2,120),s:vec(20,4,20),seed:3}]
  const crows=()=>pool.flocks.some(f=>f.alive&&f.kind===KIND.crow)
  t.run(60)
  assert.equal(crows(),false)
  plumes.length=0
  t.run(20)
  assert.equal(crows(),true)
})
