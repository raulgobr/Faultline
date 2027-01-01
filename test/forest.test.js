import test from 'node:test'
import assert from 'node:assert/strict'
import {TOOLS,vec} from '../src/game/common.js'
import {NATURE} from '../src/game/world.js'
import {blame} from '../src/game/score.js'
import {heightAt} from '../src/game/terrain.js'
import {STEP,woodland} from './helpers/forest.js'

const flat=({trees},i)=>Math.hypot(heightAt(trees.x[i]+9,trees.z[i])-heightAt(trees.x[i]-9,trees.z[i]),heightAt(trees.x[i],trees.z[i]+9)-heightAt(trees.x[i],trees.z[i]-9))/18<.08
// With nothing else between it and somebody who comes from the east.
const alone=({forest,trees},i)=>{
  let others=0
  forest.near(trees.x[i]+2.5,trees.z[i],3.6,k=>{if(k!==i)others++})
  return !others
}
// On level ground and on a hillside alike: its upper part is down at the ground.
const rests=(w,i)=>w.above(i,.8)<w.trees.size[i]*.2
const tall=w=>w.find(i=>w.forest.kindOf(i)==='spruce'&&w.trees.size[i]>18&&flat(w,i)&&alone(w,i))

test('a shot hits the trunk and not the air beside it',async()=>{
  const w=await woodland(),{arena,trees,forest}=w,{physics}=arena,west=vec(-1,0,0),some=[]
  for(let i=0;i<trees.count&&some.length<60;i++)if(forest.kindOf(i)==='spruce'&&trees.size[i]>18&&flat(w,i)&&alone(w,i))some.push(i)
  let hits=0,hostile=0,past=0
  for(const i of some){
    const r=forest.trunkOf(i),eye=w.foot(i).add(vec(5,1.6,0)),hit=physics.ray(eye,west,40)
    if(hit?.obj?.tree===i&&Math.abs(hit.dist-(5-r))<.05&&hit.normal.x>.9)hits++
    if(physics.responseRay(eye,west,40)?.obj?.tree===i)hostile++
    // Half a step to the side, and over its top.
    if(physics.ray(eye.clone().add(vec(0,0,r+.25)),west,8)?.obj?.tree===i)past++
    if(physics.ray(eye.clone().setY(trees.y[i]+trees.size[i]+1),west,8)?.obj?.tree===i)past++
  }
  assert.equal(some.length,60)
  // In front of one or the other lies a boulder.
  assert.ok(hits>=50&&hostile>=50,hits+' and '+hostile+' of 60 shots end at the bark')
  assert.equal(past,0)
  arena.dispose()
})

test('nobody walks through a trunk, and it is solid only while somebody is near',async()=>{
  const player={eye:vec(0,2,0)},w=await woodland(player),{arena,forest,trees}=w,i=tall(w),foot=w.foot(i)
  const eye=player.eye=foot.clone().add(vec(4,1.7,0))
  assert.equal(forest.trunks.owners.length,0)
  let least=Infinity
  for(let k=0;k<120;k++){
    arena.physics.move(eye,vec(-.06,0,0))
    arena.step(STEP,{origin:eye,dir:vec(-1,0,0)})
    least=Math.min(least,Math.hypot(eye.x-trees.x[i],eye.z-trees.z[i]))
  }
  assert.ok(least>forest.trunkOf(i)+.15,'the player stops in front of it or goes around, '+least.toFixed(2)+' m')
  assert.ok(least<1.2)
  assert.ok(forest.trunks.owners.length>0&&forest.trunks.owners.length<40)
  player.eye=vec(0,2,0)
  w.run(8)
  assert.equal(forest.trunks.owners.length,0,'nobody is there any more')
  arena.dispose()
})

test('a blast fells the trees around it, away from it, and pays like a street tree',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,c=tall(w),p=w.foot(c).add(vec(3,1,3))
  const before=arena.score.total,standing=[]
  forest.near(p.x,p.z,60,i=>{if(!trees.state[i])standing.push(i)})
  arena.blast(p,14)
  w.run(16,p.clone().add(vec(0,3,40)))
  const down=standing.filter(i=>w.fallen(i)>=0),left=standing.filter(i=>!trees.state[i]&&!forest.pieces.cut[i])
  assert.ok(down.length>2,down.length+' trees fell')
  assert.ok(left.length>down.length,'and most of the wood still stands')
  let lying=0,outward=0
  for(const i of down){
    assert.ok(Math.hypot(trees.x[i]-p.x,trees.z[i]-p.z)<30,'only what is near')
    const way=w.lies(i),out=vec(trees.x[i]-p.x,0,trees.z[i]-p.z).normalize()
    if(rests(w,i))lying++
    if(way.x*out.x+way.z*out.z>.2)outward++
  }
  // One may hang in the branches of a neighbour.
  assert.ok(lying>down.length*.7,lying+' of '+down.length+' lie')
  assert.ok(outward>down.length*.8,outward+' of '+down.length+' point outward')
  assert.ok(arena.score.total-before>=60*down.length)
  assert.ok(w.heard.some(([kind])=>kind==='treeFall'))
  arena.dispose()
})

test('a tree lands on the account of whoever felled it, near and far',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,{emit}=arena,doing=[]
  arena.emit=(kind,...rest)=>{
    if(kind==='treeFall')doing.push(!arena.unpaid)
    emit.call(arena,kind,...rest)
  }
  // Close to the player it is a body, far away it only turns.
  for(const away of [12,500])for(const unpaid of [true,false]){
    const i=tall(w),eye=w.foot(i).add(vec(away,3,0))
    w.run(.1,eye)
    doing.length=0
    blame(arena,unpaid,()=>forest.falls.fell(i,-1,0))
    w.run(14,eye)
    assert.ok(trees.state[i]>=3,'it is down')
    assert.ok(doing.length>0,'it was heard')
    assert.deepEqual(doing.filter(mine=>mine===unpaid),[],(unpaid?'nobody\'s':'the player\'s')+' tree from '+away+' m')
  }
  arena.dispose()
})

test('a tree says when it lands whether the fire has eaten through it',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,{emit}=arena,burnt=[]
  arena.emit=(kind,p,size,dir,obj)=>{
    if(kind==='treeFall')burnt.push(!!obj?.burnt)
    emit.call(arena,kind,p,size,dir,obj)
  }
  for(const black of [true,false]){
    const i=tall(w),eye=w.foot(i).add(vec(500,3,0))
    if(black){forest.burn(i);forest.char(i)}
    w.run(.1,eye)
    burnt.length=0
    forest.falls.fell(i,-1,0)
    w.run(14,eye)
    assert.ok(trees.state[i]>=3&&burnt.length>0)
    assert.ok(burnt.every(b=>b===black),black+': '+burnt)
  }
  arena.dispose()
})

test('the chainsaw goes through one trunk, a sword does not',async()=>{
  // The ground is level as far as the tree will reach, or it would lie against a hillside.
  const w=await woodland(),{arena,forest,trees}=w
  const isLevel=i=>[8,16,24].every(d=>Math.abs(heightAt(trees.x[i]-d,trees.z[i])-trees.y[i])<1.5)
  const i=w.find(i=>forest.kindOf(i)==='spruce'&&trees.size[i]>18&&isLevel(i)&&alone(w,i)),r=forest.trunkOf(i),origin=w.foot(i).add(vec(r+1.1,1.5,0)),dir=vec(-1,0,0)
  const use=(name,seconds)=>{
    const weapon=TOOLS.findIndex(a=>a.icon===name)
    for(let k=0;k<seconds*60;k++)arena.step(STEP,{origin,dir,weapon,fire:true})
  }
  use('katana',6)
  assert.equal(trees.state[i],0,'the blade skips off')
  use('chainsaw',5)
  assert.equal(trees.state[i],3,'the saw is through')
  for(let s=0;s<30&&w.fallen(i)<0;s++)w.run(1,origin)
  let down=0
  for(let k=0;k<trees.count;k++)if(trees.state[k]===3)down++
  assert.ok(down<4,'it takes hardly any others with it, '+down)
  const log=w.fallen(i),way=w.lies(i)
  assert.ok(log>=trees.count,'the log has come off its stump')
  assert.ok(forest.pieces.cut[i]>=512,'which the saw has left smooth')
  assert.ok(Math.abs(forest.pieces.to(i)*trees.size[i]-1.5)<.4,'where the bar went in')
  assert.ok(Math.abs(way.y)<.4&&way.x< -.7,'it fell away from the saw, '+way.toArray().map(x=>x.toFixed(2)))
  assert.ok(!forest.torn.has(i)&&forest.pieces.to(i)<1,'the stump stays, however long the saw runs')
  // An old one of thirty metres parts half a metre above the saw. Its body must not
  // begin below that, or its own stump throws it up and spins it like a top.
  const old=w.find(i=>forest.kindOf(i)==='spruce'&&trees.size[i]>30&&alone(w,i)),weapon=TOOLS.findIndex(a=>a.icon==='chainsaw')
  const eye=w.foot(old).add(vec(forest.trunkOf(old)+1.1,1.5,0))
  for(let k=0;k<300&&!forest.pieces.cut[old];k++)arena.step(STEP,{origin:eye,dir,weapon,fire:true})
  const {o}=forest.falls.bodies.at(-1),lowest=Math.min(...o.hulls.map(a=>a.p.y+o.mid-a.s.y*.5)),cut=forest.pieces.to(old)*trees.size[old]
  assert.ok(lowest>=cut,'its body begins '+lowest.toFixed(2)+' m up, the stump ends at '+cut.toFixed(2))
  let spin=0
  for(let k=0;k<60;k++){
    arena.step(STEP,{origin:eye,dir})
    const a=o.body.angvel()
    spin=Math.max(spin,Math.hypot(a.x,a.y,a.z))
  }
  assert.ok(spin<4,'it leans over calmly, '+spin.toFixed(1)+' rad/s')
  // The log is as solid as the tree was.
  const lying=w.foot(log).add(vec(way.x*6,4,way.z*6)),hit=arena.physics.ray(lying,vec(0,-1,0),8)
  forest.trunks.near(lying,6)
  assert.ok(arena.physics.ray(lying,vec(0,-1,0),8)?.obj?.tree===log,'solid while somebody is near, before: '+(hit?.obj?.kind??'nothing'))
  arena.dispose()
})

test('fire: a tree burns for half a minute, is black, and some of them fall',async()=>{
  const w=await woodland(),{arena,forest,trees}=w,some=[]
  for(let i=0;some.length<40;i+=7)if(!trees.state[i])some.push(i)
  const seen=forest.revision
  for(const i of some)forest.burn(i)
  assert.ok(some.every(i=>trees.state[i]===1)&&forest.revision>seen)
  w.run(19)
  assert.ok(some.every(i=>trees.state[i]===1),'they burn for a while')
  w.run(38)
  assert.ok(some.every(i=>trees.state[i]>1),'nothing burns for ever')
  assert.ok(some.every(i=>forest.look(i)===2))
  const fell=some.filter(i=>w.fallen(i)>=0).length
  assert.ok(fell>3&&fell<25,fell+' of them fell')
  arena.dispose()
})

test('the wood costs nothing while nobody is there',async()=>{
  const w=await woodland(),{forest}=w
  w.run(1)
  const step=()=>{for(let k=0;k<20000;k++)forest.step(STEP)}
  step()
  globalThis.gc?.()
  const before=process.memoryUsage().heapUsed,start=process.cpuUsage()
  step()
  const spent=process.cpuUsage(start).user/20000,grown=(process.memoryUsage().heapUsed-before)/20000
  assert.ok(grown<40,grown.toFixed(1)+' bytes a step')
  assert.ok(spent<20,spent.toFixed(2)+' µs a step')
  assert.ok(NATURE.bottom<0)
  w.arena.dispose()
})
