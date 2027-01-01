import test from 'node:test'
import assert from 'node:assert/strict'
import v8 from 'node:v8'
import {vec} from '../src/game/common.js'
import {KIND} from '../src/game/birds-kinds.js'
import {POOL,GONE,REST,FLY} from '../src/game/birds-pool.js'
import {town,settle,crew,states,bench,tower} from './helpers/birds-town.js'

test('a flock goes up from a blast, circles and comes down to its square again',()=>{
  const t=town(),f=settle(t),{pool}=t
  t.run(2)
  assert.equal(states(pool,f,REST),14)
  t.birds.event('blast',vec(40,0,120),4)
  t.run(1.2)
  assert.ok(states(pool,f,FLY)>=13,'everybody is in the air a second later')
  assert.deepEqual(t.heard.map(a=>a[0]),['birdsRise'])
  let highest=0
  t.run(5,()=>{for(const i of crew(f))highest=Math.max(highest,pool.y[i])})
  assert.ok(highest>6,'they climb over the street')
  assert.ok(states(pool,f,FLY)>=13,'they do not come back at once')
  t.run(50)
  assert.equal(states(pool,f,REST),14,'all are down again')
  assert.ok([...crew(f)].every(i=>pool.y[i]>.2),'not in the slab')
  for(const i of crew(f)){
    assert.ok(Math.hypot(pool.x[i]-40,pool.z[i]-84)<7,'near their bench')
    assert.ok(Math.abs(pool.y[i]-t.birds.places.floors.at(pool.x[i],pool.z[i]))<.05,'on the pavement')
  }
})
test('a noise far away leaves them in peace, and a loud one reaches further than a small one',()=>{
  const t=town(),f=settle(t)
  t.birds.event('horn',vec(40,0,130),1)
  t.birds.event('blast',vec(40,0,400),3)
  t.run(1)
  assert.equal(states(t.pool,f,REST),14)
  t.birds.event('collapse',vec(40,0,260),40)
  t.run(2)
  assert.ok(states(t.pool,f,FLY)>10)
})
test('flying birds keep their distance and stay together',()=>{
  const t=town(),f=settle(t,'pigeon',16),{pool}=t
  // All of them want to be at the same spot: only their distance to each other counts.
  for(const i of crew(f))pool.sx[i]=pool.sy[i]=pool.sz[i]=0
  t.birds.scare(vec(40,0,90),60)
  t.run(4)
  let close=0,pairs=0,widest=0
  t.run(5,()=>{
    const list=crew(f).filter(i=>pool.state[i]===FLY)
    for(const i of list)for(const j of list)if(i<j){
      const d=Math.hypot(pool.x[i]-pool.x[j],pool.y[i]-pool.y[j],pool.z[i]-pool.z[j])
      pairs++
      if(d<.3)close++
      widest=Math.max(widest,d)
    }
  })
  assert.ok(pairs>1000)
  assert.ok(close/pairs<.01,'hardly ever wing in wing: '+close/pairs)
  assert.ok(widest<24,'one flock: '+widest)
})
test('nobody flies below the ground or into a tower',()=>{
  const wall=tower(58,84,20,40,60),t=town({towers:[wall]}),f=settle(t,'pigeon',16),{pool}=t
  let inside=0,under=0
  for(let n=0;n<4;n++){
    t.birds.scare(vec(36,0,84+n*3),60)
    t.run(9,()=>{for(const i of crew(f)){
      if(Math.abs(pool.x[i]-58)<10&&Math.abs(pool.z[i]-84)<20&&pool.y[i]<60)inside++
      if(pool.y[i]<t.birds.places.floors.at(pool.x[i],pool.z[i])-.01)under++
    }})
  }
  assert.equal(inside,0)
  assert.equal(under,0)
})
test('the pool never overflows while the player travels, and everybody is handed back',()=>{
  const eye=vec(0,1.8,0),t=town({eye}),{pool,birds}=t
  // Every cell holds two flocks.
  const cells=new Map()
  birds.places.at=(i,j)=>{
    const k=i*1000+j
    if(!cells.has(k))cells.set(k,[1,2].map(n=>birds.places.ground(KIND.pigeon,i*56+20+n*4,j*56+20,3,15)))
    return cells.get(k)
  }
  let most=0
  t.run(30,()=>{eye.x+=.4;most=Math.max(most,pool.count)})
  assert.ok(most>100&&most<=POOL,'birds near the player: '+most)
  let used=0
  for(let i=0;i<POOL;i++)if(pool.state[i]!==GONE)used++
  assert.equal(used,pool.count)
  assert.equal(pool.flocks.filter(f=>f.alive).reduce((n,f)=>n+f.count,0),pool.count)
  for(const f of pool.flocks)if(f.alive)assert.ok(Math.hypot(f.x-eye.x,f.z-eye.z)<200,'nobody is left behind')
  birds.dispose()
  assert.equal(pool.count,0)
})
test('people who stroll by send them aside, one who runs sends them up',()=>{
  const t=town(),f=settle(t,'pigeon',12),{pool}=t,eye=t.birds.player.eye,v=t.birds.player.velocity
  eye.set(40,1.8,96);v.set(0,0,-1.1)
  let up=0
  t.run(12,()=>{eye.z-=1.1/60;up=Math.max(up,states(pool,f,FLY))})
  assert.ok(up<=6,'most of them only step aside: '+up)
  t.run(30)
  eye.set(40,1.8,96);v.set(0,0,-7)
  t.run(1.8,()=>{eye.z-=7/60})
  assert.ok(states(pool,f,FLY)>=11,'a runner drives all of them up')
})
test('a tower that groans warns them before it comes down',()=>{
  const t=town(),f=settle(t)
  t.birds.event('creak',vec(70,20,84),12)
  t.run(.9)
  assert.ok(states(t.pool,f,FLY)>8,'up within a second')
  assert.equal(t.heard[0][0],'birdsRise')
})
test('storm and night send them away, only ledges keep their sleepers',()=>{
  const t=town(),f=settle(t),{arena,birds,pool}=t
  arena.look='storm'
  t.run(40)
  assert.ok(!f.alive||f.leaving,'nobody stays in a storm')
  assert.ok(pool.count===0,'and nobody new comes: '+pool.count)
  const place=birds.places.ground(KIND.pigeon,40,84,4,10)
  assert.equal(birds.open(place),false)
  arena.look='night';birds.weather()
  assert.equal(birds.open(place),false)
  place.fits='perch'
  assert.equal(birds.open(place),true)
})
test('on their ledge they doze off when night falls and wake up by day',()=>{
  const t=town(),{place}=settle(t),{arena}=t
  place.fits='perch'
  for(const look of ['night','day','night','gold']){
    arena.look=look
    t.run(1)
    assert.equal(place.asleep,look==='night','asleep in the light of '+look)
  }
  assert.ok(place.flock,'and nobody has left')
})
test('after the reactor blast nobody lives around it and the rest is silent for minutes',()=>{
  const t=town(),f=settle(t),{birds,pool,arena}=t
  birds.event('reactorBlast',vec(300,0,84),1)
  assert.equal(pool.count,0,'nobody near it')
  assert.equal(f.alive,false)
  const near=birds.places.ground(KIND.pigeon,40,84,4,8),far=birds.places.ground(KIND.pigeon,40,2000,4,8)
  assert.equal(birds.open(far),false)
  arena.time+=400
  assert.equal(birds.open(far),true)
  assert.equal(birds.open(near),false,'never again beside the reactor')
})
test('a shot takes the bird that it meets, which falls as a body and feathers and scores nothing',()=>{
  const t=town(),f=settle(t,'gull',5),{birds,pool}=t,i=f.crew[2]
  const from=vec(pool.x[i],pool.y[i]+.08,pool.z[i]+12),{bodies,plumes}=birds.fallen
  birds.event('shotgun',from,1,vec(0,0,-1))
  assert.equal(pool.state[i],GONE)
  assert.ok(f.count<5)
  assert.ok([...bodies.age].some(a=>a<1)&&[...plumes.age].filter(a=>a<1).length>=6)
  t.run(6)
  for(let n=0;n<bodies.age.length;n++)if(bodies.age[n]<20)assert.ok(bodies.y[n]>=.02&&bodies.y[n]<.4,'it lies on the ground')
  assert.ok(t.heard.every(a=>a[0]==='birdsRise'),'no points and no message')
})
test('a step makes no garbage',()=>{
  const t=town(),{birds}=t
  // Gulls that sail all the time and pigeons on their feet.
  birds.people({kind:KIND.gull,x:60,y:0,z:84,count:90,high:12,wide:18,deep:18,spread:5,sky:true,stands:()=>true})
  settle(t,'pigeon',40)
  t.run(60)
  // What was thrown away in between counts as well.
  const record=new v8.GCProfiler()
  record.start()
  const before=process.memoryUsage().heapUsed,steps=3000
  for(let i=0;i<steps;i++)birds.step(1/60)
  let made=process.memoryUsage().heapUsed-before
  for(const a of record.stop().statistics)made+=a.beforeGC.heapStatistics.usedHeapSize-a.afterGC.heapStatistics.usedHeapSize
  // One small object for each of the birds would be several thousand bytes.
  assert.ok(made<steps*1500,'bytes for each step: '+(made/steps).toFixed(0))
})
test('where a crater is they come back to its floor and not to the slab that was there',()=>{
  const t=town(),f=settle(t),{pool}=t
  t.run(1)
  const depth=(x,z)=>Math.hypot(x-40,z-84)<7?-1.5:null
  t.arena.craters={heightAt:depth}
  t.birds.event('blast',vec(40,0,90),4)
  t.run(70)
  // The blast may have hit one or two that stood next to it.
  assert.ok(f.count>=10)
  assert.equal(states(pool,f,REST),f.count)
  for(const i of crew(f))assert.ok(Math.abs(pool.y[i]-(depth(pool.x[i],pool.z[i])??.22))<.06,'at '+pool.y[i].toFixed(2))
})
