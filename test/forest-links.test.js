import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {LANDS,NATURE} from '../src/game/world.js'
import {heightAt} from '../src/game/terrain.js'
import {woodland} from './helpers/forest.js'
import {BASE} from '../src/game/pay.js'

// What the rest of the world does to the wood, and what the wood does to it.
const level=({trees},i)=>Math.hypot(heightAt(trees.x[i]+9,trees.z[i])-heightAt(trees.x[i]-9,trees.z[i]),heightAt(trees.x[i],trees.z[i]+9)-heightAt(trees.x[i],trees.z[i]-9))/18<.12
const clear=({forest,trees},i,r=7)=>{
  let others=0
  forest.near(trees.x[i]+r*.5+.5,trees.z[i],r*.5,k=>{if(k!==i)others++})
  return !others
}
// A car of the city at this speed, westwards against the trunk.
function drive(w,i,speed){
  const {arena,trees}=w,car=arena.cars.find(c=>c.kind!=='tanker'&&!c.active&&!c.occupied)??arena.cars[0]
  arena.activate(car)
  const x=trees.x[i]+5.5,z=trees.z[i],p=vec(x,heightAt(x,z)+.9,z)
  car.body.setTranslation(p,true)
  car.body.setRotation({x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2},true)
  car.body.setLinvel(vec(-speed,0,0),true)
  car.p.copy(p)
  w.run(3,p.clone().add(vec(0,2,8)))
  return car
}

test('a car stops at an old tree, and at speed it takes a thin one with it',async()=>{
  const w=await woodland(),{arena,forest,trees}=w
  const old=w.find(i=>forest.trunkOf(i)>.27&&level(w,i)&&clear(w,i))
  const car=drive(w,old,11)
  assert.ok(w.fallen(old)<0&&trees.state[old]===0,'the old one stands')
  assert.ok(car.p.x>trees.x[old]-1,'nothing has gone through it')
  assert.ok(car.damage>0,'but the car is bent')
  const thin=w.find(i=>forest.trunkOf(i)<.1&&trees.size[i]>6&&level(w,i)&&clear(w,i))
  const before=arena.score.total
  drive(w,thin,26)
  assert.ok(w.fallen(thin)>=0||arena.objects.some(o=>o.wild&&trees.yaw[o.tree]===trees.yaw[thin]),'the thin one is over')
  assert.ok(arena.score.total>before)
  arena.dispose()
})

test('a tree that falls over a road lies there where drivers see it',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,road=LANDS.find(a=>a.id==='woodRoad')
  // South of the road, as the power line runs on the other side, and tall enough to reach over it.
  const i=w.find(k=>trees.x[k]>road.left+20&&trees.x[k]<road.right-20&&trees.z[k]>road.bottom&&trees.size[k]>20&&trees.z[k]-road.bottom<trees.size[k]*.75)
  assert.ok(i>=0)
  const see=vec(trees.x[i]+20,4,(road.top+road.bottom)*.5)
  w.run(.1,see)
  forest.fell(i,vec(0,0,-1))
  w.run(25,see)
  const log=w.fallen(i)<0?[...arena.active].find(o=>o.wild):null
  assert.ok(log,'it is still a thing that the arena knows')
  assert.ok(log.body.isSleeping()||log.speedBefore<.3,'and lies still')
  const top=vec(0,log.s.y*.4,0).applyQuaternion(log.q).add(log.p)
  assert.ok(top.z<road.bottom+2&&top.y<4,'across the road, its top at '+top.z.toFixed(0)+' before '+road.bottom)
  arena.dispose()
})

test('the front of the great blast runs through the wood, ring by ring and outward',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,p=vec(-1100,0,-1500)
  arena.reactor={state:'blast',front:0,p}
  w.run(.1,vec(0,2,0))
  const standing=from=>{let up=0,all=0;for(let i=0;i<trees.count;i++){
    const d=Math.hypot(trees.x[i]-p.x,trees.z[i]-p.z)
    if(d<from||d>from+60)continue
    all++
    if(!trees.state[i]&&!forest.pieces.cut[i])up++
  }return up/all}
  arena.reactor.front=200
  w.run(.1,vec(0,2,0))
  assert.equal(standing(100),0,'nothing stands behind the front')
  assert.equal(standing(260),1,'nothing has fallen before it came')
  arena.reactor.front=720
  arena.reactor.state='after'
  w.run(14,vec(0,2,0))
  assert.ok(standing(600)>.3&&standing(600)<1,'far out only some of them fall')
  assert.equal(standing(760),1)
  let out=0,all=0
  for(const i of forest.poses.keys()){
    const [x,,z,a,b,c,d]=forest.poses.get(i),u=x-p.x,v=z-p.z
    all++
    if(2*(a*b-d*c)*u+2*(b*c+d*a)*v>0)out++
  }
  assert.ok(all>300&&out>all*.95,out+' of '+all+' point away from it')
  assert.equal(arena.score.total,0,'the blast is one sum, its trees are not paid for')
  arena.dispose()
})

test('the log of a burning tree is black and cools down, and a tree is paid for once',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,{fine,black}=forest.pieces,i=w.find(k=>trees.size[k]>18&&trees.size[k]<24&&level(w,k)),p=w.foot(i)
  forest.burn(i)
  w.run(4,p.clone().add(vec(0,3,30)))
  forest.fell(i,vec(1,0,0))
  w.run(12,p.clone().add(vec(0,3,30)))
  const log=w.fallen(i)
  assert.ok(log>=trees.count&&black[log]===1,'its log is not green')
  const hot=fine[log]
  w.run(75,vec(0,2,0))
  assert.ok(fine[log]<hot&&fine[log]<2,'it has stopped glowing, '+fine[log])
  // A blast pays for every tree that stood there, the next one for none of them.
  const standing=[]
  forest.near(p.x,p.z,40,k=>{if(!trees.state[k]&&!forest.pieces.cut[k])standing.push(k)})
  const paid=arena.score.total
  arena.blast(p.clone().add(vec(4,1,0)),11)
  w.run(14,p.clone().add(vec(0,3,30)))
  const fell=standing.filter(k=>w.fallen(k)>=0).length,first=arena.score.total-paid
  assert.ok(fell>0&&first>=60*BASE*fell&&first<=(60*fell+120)*BASE,fell+' trees for '+first)
  arena.dispose()
})

test('lightning goes into the highest tree, and that one burns',async()=>{
  const w=await woodland(),{forest,trees,arena}=w,i=w.find(k=>trees.size[k]>24&&level(w,k)),p=w.foot(i)
  let highest=i
  forest.near(p.x,p.z,16,k=>{if(trees.y[k]+trees.size[k]>trees.y[highest]+trees.size[highest])highest=k})
  arena.emit('lightning',p.clone(),1)
  assert.equal(trees.state[highest],1)
  let burning=0
  for(let k=0;k<trees.count;k++)if(trees.state[k]===1)burning++
  assert.equal(burning,1)
  arena.dispose()
})

test('a tornado tears trees out while it is over them, and only there',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,i=w.find(k=>trees.size[k]>20&&level(w,k)),p=w.foot(i),r=18
  let inside=0,beyond=0
  forest.near(p.x,p.z,r,()=>inside++)
  arena.disasters={run:{funnel:{p,r,power:1}}}
  w.run(9,p.clone().add(vec(0,3,60)))
  arena.disasters.run=null
  w.run(2,p.clone().add(vec(0,3,60)))
  let down=0
  forest.near(p.x,p.z,r,k=>{if(trees.state[k]>2||forest.pieces.cut[k])down++})
  for(let k=0;k<trees.count;k++)if(trees.state[k]>2&&Math.hypot(trees.x[k]-p.x,trees.z[k]-p.z)>r*4)beyond++
  assert.ok(inside>3&&down>inside*.6,down+' of '+inside+' are down')
  // Whatever was in the air comes down before it is a part of the landscape. They lie in
  // a heap, so the foot of one of them may stick out of it.
  w.run(22,p.clone().add(vec(0,3,60)))
  for(const k of forest.poses.keys())for(const share of [.2,.5,.8]){
    const up=w.above(k,share)
    assert.ok(up<5,'tree '+k+' hangs '+up.toFixed(0)+' m up')
  }
  assert.equal(beyond,0)
  assert.ok(NATURE.bottom<0)
  arena.dispose()
})
