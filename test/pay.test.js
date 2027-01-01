import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {Score,blame} from '../src/game/score.js'
import {explodeCar} from '../src/game/car-wreck.js'
import {BASE,CAUSE,CHAIN,PLAN,SERIES,DEEDS,WORK} from '../src/game/pay.js'
import {breakTile} from '../src/game/structure.js'
import {vec} from '../src/game/common.js'
import {alight,board} from '../src/game/pilot.js'
import {demolition,inner,lay} from './helpers/charges.js'
import {atTheWheel,stand,town} from './helpers/wheels.js'

await Physics.ready()

const tower=()=>({kind:'tower'})
// What one award pays, in a run of its own.
const paid=(value,event,deed,building)=>{
  const score=new Score()
  score.add(value,event,deed,building)
  return score.total
}
// A chain in which as many buildings have come down already.
function running(score,cause,...buildings){
  const chain=score.beginChain(false,cause)
  for(const b of buildings)score.destroy(b,3,chain)
  return chain
}

// --- time attack -----------------------------------------------------------------------

test('time attack keeps the prices and the multiplier that it had in 0.14.0',()=>{
  const score=new Score('rush'),b=tower(),chain=running(score,'meteor',tower(),b)
  let progress=0,total=0
  for(const [value,event] of [[125,'structure'],[60,'hit'],[750,'vehicle'],[10680,'collapse'],[99,'hit'],[100,'hit'],[75,'structure'],[3000,'vehicle'],
    [375,'hit'],[2000,'structure'],[750,'vehicle'],[60,'hit'],[620,'vehicle'],[125,'structure'],[125,'structure'],[125,'structure'],[125,'structure'],
    [125,'structure'],[125,'structure'],[125,'structure'],[125,'structure'],[125,'structure'],[125,'structure'],[125,'structure'],[125,'structure']]){
    progress+=event==='hit'&&value<100?.25:1
    const multiplier=Math.min(8,1+Math.floor(progress/3)),points=Math.round(value*multiplier)
    total+=points
    assert.equal(score.add(value,event,chain,b),points,'what the city hears')
    assert.equal(score.multiplier,multiplier)
    assert.equal(score.total,total)
  }
  assert.equal(score.multiplier,8)
  assert.equal(score.payAgain(chain),0,'no bonus either')
  assert.equal(score.total,total)
})

// --- the series ------------------------------------------------------------------------

test('a building is one step of a series, however many awards it brings',()=>{
  const score=new Score(),b=tower()
  for(let i=0;i<30;i++)score.add(125,'structure',null,b)
  const chain=running(score,undefined,b)
  score.add(10680,'collapse',chain,b)
  for(let i=0;i<30;i++)score.add(75,'structure',chain,b)
  assert.equal(score.progress,1)
  assert.equal(score.multiplier,1)
  score.add(125,'structure',null,tower())
  assert.equal(score.progress,2,'the next building is the next step')
})

test('what a running collapse crushes is no step of its own, what the player hits is one',()=>{
  const score=new Score(),b=tower(),chain=running(score,undefined,b)
  score.add(10680,'collapse',chain,b)
  const {progress,total}=score
  score.add(750,'vehicle',chain)
  score.add(60,'hit',chain)
  score.add(125,'structure',chain,tower())
  assert.equal(score.progress,progress)
  assert.ok(score.total>total,'but it pays')
  score.add(750,'vehicle')
  score.add(60,'hit')
  assert.equal(score.progress,progress+1.25)
  // The next one that the collapse brings down is a hit like the first.
  const next=tower()
  score.destroy(next,3,chain)
  score.add(8000,'collapse',chain,next)
  assert.equal(score.progress,progress+2.25)
})

test('a long series reaches the highest factor and ends after its time',()=>{
  const score=new Score(),b=tower()
  score.add(125,'structure',null,b)
  for(let i=0;i<60;i++)score.add(750,'vehicle')
  assert.equal(score.multiplier,SERIES.most)
  score.tick(3.4)
  assert.equal(score.multiplier,SERIES.most)
  score.tick(.1)
  assert.ok(score.multiplier===1&&score.progress===0)
  score.add(125,'structure',null,b)
  assert.equal(score.progress,1,'in a new series the same building counts again')
})

// --- the prices ------------------------------------------------------------------------

test('meteor and gravity well pay half for whatever they break',()=>{
  const plain=paid(10000,'collapse')
  assert.equal(plain,Math.round(10000*BASE))
  assert.ok(CAUSE.meteor===.5&&CAUSE.well===.5)
  for(const cause of Object.keys(CAUSE)){
    assert.equal(paid(10000,'structure',{cause}),Math.round(10000*BASE*CAUSE[cause]),cause)
    assert.equal(paid(10000,'collapse',new Score().beginChain(false,cause)),Math.round(10000*BASE*CAUSE[cause]),'the collapse that it starts')
  }
  assert.equal(paid(10000,'structure',{cause:'something else'}),plain,'a cause without a price of its own')
})

test('a demolition pays more for a building that comes down, and for nothing else',()=>{
  const score=new Score(),chain=score.beginChain(false,'charge'),[b,next]=[tower(),tower()]
  const gain=work=>{
    score.tick(3.5)
    const before=score.total
    work()
    return Math.round((score.total-before)/BASE)
  }
  assert.equal(gain(()=>score.add(1000,'structure',chain,b)),1000,'it still stands')
  assert.equal(gain(()=>score.add(750,'vehicle',chain)),750,'a car beside it')
  assert.equal(gain(()=>score.destroy(b,3,chain)),Math.round(1000*(PLAN.charge-1)),'its first wounds are made up for')
  assert.equal(gain(()=>score.add(10000,'collapse',chain,b)),10000*PLAN.charge)
  assert.equal(gain(()=>score.add(750,'vehicle',chain)),750,'a car below it')
  assert.equal(gain(()=>score.add(1000,'structure',chain,next)),1000)
  assert.equal(gain(()=>score.destroy(next,3,chain)),Math.round(1000*(2*PLAN.charge-1)),'the second building pays double as well')
})

test('a collapse that begins with cutter or machine gun counts like a series, not on top of one',()=>{
  for(const [cause,least] of Object.entries(WORK))for(const hits of [0,60]){
    const score=new Score(),b=tower(),chain=running(score,cause,b)
    for(let i=0;i<hits;i++)score.add(750,'vehicle')
    const before=score.total,size=score.add(10000,'collapse',chain,b)
    assert.equal(score.total-before,Math.round(10000*BASE*Math.max(least,hits?SERIES.most:1)),`${cause} after ${hits} hits`)
    assert.equal(size,10000*score.multiplier,'the stars know nothing of it')
  }
})

test('in a chain the second building pays double, the third and all others triple',()=>{
  assert.deepEqual(CHAIN,[1,2,3])
  const score=new Score(),list=[1,2,3,4,5].map(tower),chain=running(score,undefined,...list)
  const gain=(event,b)=>{
    const before=score.total/score.multiplier
    score.tick(3.5)
    const from=score.total
    score.add(1000,event,chain,b)
    return before>=0&&(score.total-from)/BASE
  }
  assert.deepEqual(list.map(b=>Math.round(gain('collapse',b))),[1000,2000,3000,3000,3000])
  assert.deepEqual(list.map(b=>Math.round(gain('structure',b))),[1000,2000,3000,3000,3000])
  assert.equal(Math.round(gain('structure',tower())),1000,'one that still stands')
  // Each chain counts for itself.
  const other=running(score,undefined,list[4])
  score.tick(3.5)
  const before=score.total
  score.add(1000,'collapse',other,list[4])
  assert.equal(Math.round((score.total-before)/BASE),1000)
})

test('what a building has paid before its first floor goes counts for the chain as well',()=>{
  for(const mode of ['free','rush']){
    const score=new Score(mode),[a,b,c]=[1,2,3].map(tower),chain=running(score,undefined,a)
    score.add(1000,'structure',chain,b)
    score.add(1000,'structure',chain,c)
    const before=score.total,{points}=chain,wound=Math.round(1000*BASE)
    score.destroy(b,3,chain)
    assert.equal(score.total-before,mode==='rush'?0:wound,'twice as much for the second')
    score.destroy(c,3,chain)
    assert.equal(score.total-before,mode==='rush'?0:3*wound,'three times as much for the third')
    score.destroy(b,2,chain)
    assert.equal(score.total-before,mode==='rush'?0:3*wound,'only once')
    assert.equal(chain.points-points,score.total-before)
  }
})

test('the bonus pays for everything in the chain once more, without a hit or a step',()=>{
  const score=new Score(),b=tower(),chain=running(score,'charge',b)
  score.add(10680,'collapse',chain,b)
  score.add(60,'hit',chain)
  score.add(750,'vehicle')
  const {total,hits,progress}=score,{points}=chain
  assert.equal(points,Math.round(10680*BASE*PLAN.charge)+Math.round(60*BASE))
  assert.equal(score.payAgain(chain),points)
  assert.ok(score.total===total+points&&score.hits===hits&&score.progress===progress)
  score.ended=true
  assert.equal(score.payAgain(chain),0,'not after the end of the run')
})

// --- in the city -----------------------------------------------------------------------

function city(t,mode='free'){
  const heard=[],arena=new Arena(mode,(kind,p,size,dir,obj)=>heard.push({kind,size,obj}))
  t.after(()=>arena.dispose())
  return {arena,heard}
}
const frontOf=(arena,b,f=1)=>{
  const from=vec(b.x+b.w*.5+6,b.base+f*4+1.5,b.z+2)
  return {dir:vec(-1,0,0),hit:arena.physics.ray(from,vec(-1,0,0))}
}

test('the same hole pays half if a meteor made it, and the city hears it just as loud',t=>{
  const totals=[],sizes=[]
  for(const shot of [{kind:'impulse'},{kind:'meteor'}]){
    const {arena,heard}=city(t),{dir,hit}=frontOf(arena,arena.city.towers.find(b=>b.rows.length>9),4)
    arena.projectiles.push({...shot,p:hit.p.clone().addScaledVector(dir,-1),v:dir.clone().multiplyScalar(150),life:1,first:false})
    // As large as a rock, see METEOR in arena-tools.js.
    arena.perks={blast:13*1.3/9.65}
    arena.advanceShots(dt)
    totals.push(arena.score.total)
    sizes.push(heard.filter(a=>a.kind==='hit').reduce((n,a)=>n+a.size,0))
    assert.ok(!arena.deed,'nothing is at work any more')
  }
  assert.ok(totals[0]>0&&Math.abs(totals[1]/totals[0]-.5)<.01,totals.join(' and '))
  assert.equal(sizes[1],sizes[0])
})

test('the stars get the damage, whatever it pays',t=>{
  const {arena,heard}=city(t),b=arena.city.towers[0]
  for(const deed of [null,{cause:'meteor'},arena.score.beginChain(false,'charge')])for(let i=0;i<7;i++)
    arena.award(vec(),200,'structure',deed,i%2?b:undefined)
  const hits=heard.filter(a=>a.kind==='hit')
  assert.equal(hits.length,21)
  // response.js divides the size by the multiplier, which had its last value with the last hit.
  assert.equal(hits.at(-1).size/arena.score.multiplier,200)
  assert.equal(hits[0].size,200)
})

test('a tower that a gravity well brings down pays half until the last stone',t=>{
  const {arena}=city(t),b=arena.city.towers.find(b=>b.rows.length>9)
  arena.wells.push({p:vec(b.x,8,b.z),age:0,life:3.24,nextPulse:0})
  let chain=null
  for(let i=0;i<240&&!chain;i++){
    arena.step(dt,{origin:vec(0,200,0),dir:vec(0,-1,0)})
    chain=b.failure?.chain??b.front?.chain
  }
  assert.equal(chain?.cause,'well')
})

test('cutter and machine gun have a price for the collapse, not for what they hit',t=>{
  const shoot={
    cutter:(arena,hit,dir)=>arena.cut(hit,dir),
    auto(arena,hit,dir){
      arena.projectiles.push({kind:'auto',p:hit.p.clone().addScaledVector(dir,-1),v:dir.clone().multiplyScalar(371),life:1.26})
      arena.advanceShots(dt)
    }
  }
  for(const [cause,fire] of Object.entries(shoot)){
    const {arena}=city(t),b=arena.city.towers.find(b=>b.rows.length>9),{dir,hit}=frontOf(arena,b),row=b.rows[1]
    for(const tile of row.tiles)if(tile!==hit.tile)breakTile(row,tile)
    for(let i=0;i<80&&!b.failure;i++)fire(arena,hit,dir)
    assert.equal(b.failure?.chain.cause,cause)
    arena.score.tick(3.5)
    const before=arena.score.total
    blame(arena,false,()=>arena.award(vec(),750,'vehicle'),DEEDS[cause])
    assert.equal(arena.score.total-before,Math.round(750*BASE),'a car is a car')
    assert.ok(!arena.deed)
  }
})

// A bay of the first storey is enough to begin, the rest of it follows from that.
function fell(arena,b,chain){
  const row=b.rows[1]
  for(const tile of row.tiles)breakTile(row,tile)
  arena.wound(b,row.tiles,row.tiles[0].p,'cut',chain)
  arena.collapse(b)
  return arena.falling.at(-1)
}

test('a car that a collapse has hit belongs to that collapse, until the player hits it himself',t=>{
  const {arena}=city(t),b=arena.city.towers.find(b=>b.rows.length>9),block=fell(arena,b,arena.score.beginChain(false,'meteor'))
  assert.equal(block.chain.cause,'meteor')
  const [one,two]=arena.cars.filter(c=>c.body&&!c.military&&c.kind!=='tanker'&&Math.hypot(c.p.x-b.x,c.p.z-b.z)>60)
  const crush=car=>blame(arena,false,()=>arena.damageVehicle(car,car.p.clone(),vec(0,1,0),.5),block.chain)
  const worth=car=>{
    arena.score.tick(3.5)
    const before=arena.score.total,steps=arena.score.progress
    let first=0
    const award=arena.award
    arena.award=function(p,points,category,...more){
      const from=this.score.total
      award.call(this,p,points,category,...more)
      if(category==='vehicle'&&!first)first=this.score.total-from
    }
    explodeCar(arena,car)
    arena.award=award
    return {first,steps:arena.score.progress-steps,all:arena.score.total-before}
  }
  crush(one)
  crush(two)
  arena.damageVehicle(two,two.p.clone(),vec(0,1,0),.1)
  const crushed=worth(one),shot=worth(two)
  assert.equal(crushed.first,Math.round(750*BASE*.5))
  assert.equal(crushed.steps,0)
  assert.equal(shot.first,Math.round(750*BASE))
  assert.ok(shot.steps>=1)
})

// Two cars meet at 30 m/s. What the one that stood there remembers of it.
function collide(arena,car,other){
  const way=other.p.clone().sub(car.p).setY(0).normalize()
  arena.activate(car)
  car.body.setLinvel(way.clone().multiplyScalar(30),true)
  car.beforeV=car.body.linvel()
  car.beforeW=vec()
  arena.resolve(car,other,{point:other.p.clone(),normal:way.negate(),ongoing:false,first:null,second:null,impulse:100})
  return other.deed
}
const dent=(arena,car,deed)=>blame(arena,false,()=>arena.damageVehicle(car,car.p.clone(),vec(0,1,0),.2),deed)
const parked=arena=>arena.cars.filter(c=>c.body&&!c.speed&&c.kind==='car')

test('a car forgets after a while what has dented it, and with the player at the wheel at once',t=>{
  const {arena}=city(t),[a,b,c,d,e,f]=parked(arena),chain=arena.score.beginChain(false,'charge')
  for(const car of [a,c,e])dent(arena,car,chain)
  assert.ok(collide(arena,a,b)===chain,'the demolition has thrown it')
  arena.physics.driven=e
  assert.ok(!collide(arena,e,f),'the player rams')
  arena.physics.driven=null
  arena.time+=21
  assert.ok(!collide(arena,c,d),'long after')
  arena.deed=null
})

test('whoever takes the wheel does not inherit what has dented the car',t=>{
  const world=town(t),{arena,player}=world,car=atTheWheel(world)
  alight(arena,player)
  dent(arena,car,DEEDS.meteor)
  assert.ok(car.deed===DEEDS.meteor)
  stand(player,car)
  assert.ok(board(arena,player)&&player.craft.obj===car)
  assert.ok(!car.deed)
})

test('what the player swings is his own work, whatever else has met in the same step',t=>{
  const {arena}=city(t),[a,b]=parked(arena)
  arena.deed=arena.score.beginChain(false,'meteor')
  arena.held=a
  collide(arena,a,b)
  arena.held=null
  assert.ok(!arena.deed)
})

test('what falls on the house next door is a chain, also if a burning car stands in between',t=>{
  const {arena}=city(t),[a,b]=arena.city.towers.filter(b=>b.rows.length>9),{chain}=fell(arena,a)
  const row=b.rows[1]
  for(const tile of row.tiles)breakTile(row,tile)
  blame(arena,false,()=>arena.wound(b,row.tiles,row.tiles[0].p,'blast'),chain)
  assert.ok(b.failure.chain===chain)
  arena.collapse(b)
  assert.ok(chain.buildings===2&&arena.score.chain===chain)
})

test('what the city has broken itself still pays nothing',t=>{
  const {arena}=city(t),[a,b]=arena.city.towers.filter(b=>b.rows.length>9)
  blame(arena,true,()=>arena.award(vec(),5000,'structure',DEEDS.meteor,a))
  fell(arena,b,arena.score.beginChain(true))
  arena.award(vec(),5000,'collapse',arena.score.beginChain(true),a)
  assert.equal(arena.score.total,0)
  assert.ok(!arena.unpaid&&!arena.deed)
})

// --- demolition ------------------------------------------------------------------------

const core=b=>[[1,1],[b.nx-2,b.nz-2],[1,b.nz-2],[b.nx-2,1],[2,2],[b.nx-3,b.nz-3]]
// Sets the charges off and waits. The chain, what it paid, how often the banner came and
// what the chain had paid until then.
function setOff(run,seconds=16){
  const {arena,charges,live}=run,{emit}=arena,before=arena.score.total
  let clean=0,until=0
  arena.emit=(kind,p,size,dir,obj)=>{
    emit(kind,p,size,dir,obj)
    if(kind!=='notice'||obj.text!=='Clean demolition')return
    clean++
    until=chain.points
  }
  charges.fire()
  const {chain}=charges.run
  live(seconds*60)
  return {chain,clean,until,total:arena.score.total-before}
}

test('a clean demolition pays for all of it once more when it has settled',()=>{
  const run=demolition(),b=run.arena.city.towers[0]
  lay(run,b,core(b))
  const {chain,total,clean,until}=setOff(run)
  assert.equal(chain.cause,'charge')
  assert.ok(b.rows.length<3&&chain.buildings===1)
  assert.equal(clean,1)
  assert.ok(until>=Math.round((2000+14*620)*BASE*PLAN.charge),until+' points')
  // Little breaks that does not belong to it, and only little comes after the bonus.
  const rest=total-chain.points-until
  assert.ok(rest>=0&&rest<.05*until,`${total} for ${chain.points} and ${until} more`)
  run.arena.dispose()
})

test('charges that only hurt a building bring no bonus',()=>{
  const run=demolition(),b=run.arena.city.towers[0]
  lay(run,b,[[0,1],[0,2],[0,3]])
  const {chain,clean,total}=setOff(run,8)
  assert.ok(b.rows.length===b.floorsAtStart&&chain.buildings===0)
  assert.ok(chain.points>0&&total>0)
  assert.equal(clean,0)
  assert.equal(run.charges.pending.length,0,'nobody waits for it any longer')
  run.arena.dispose()
})

test('a charge on a parked car is no demolition and pays like any other blast',()=>{
  const run=demolition(),{arena,charges,click}=run,{emit}=arena,[car]=parked(arena),roof=car.p.clone()
  click(roof.clone().add(vec(0,2.6,0)),roof)
  assert.ok(charges.list[0].hold.obj===car)
  let damage=0,hits=0
  arena.emit=(kind,p,size,...more)=>{
    if(kind==='hit'){damage+=size;hits++}
    emit(kind,p,size,...more)
  }
  const {chain,clean,total}=setOff(run,8)
  assert.ok(car.wrecked&&chain.buildings===0&&clean===0)
  assert.ok(hits>0&&Math.abs(total-damage*BASE)<=hits,`${total} points for ${damage} of damage`)
  arena.dispose()
})

test('a neighbor that loses a floor costs the bonus, one that was mined as well does not',()=>{
  for(const mined of [false,true]){
    const run=demolition(),{arena}=run,[b]=arena.city.towers
    // The nearest one that is small enough to fall for sure.
    const other=arena.city.towers.filter(o=>o!==b&&o.nz>4&&o.rows.length>3&&o.rows.length<16).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z))[0]
    lay(run,b,core(b).slice(0,mined?4:6))
    if(mined)lay(run,other,inner(other).west)
    const {emit}=arena
    let hurt=mined
    arena.emit=(kind,...more)=>{
      emit(kind,...more)
      // The block reaches the house next door.
      if(kind!=='collapse'||hurt)return
      hurt=true
      const row=other.rows[1]
      for(const tile of row.tiles)breakTile(row,tile)
      arena.wound(other,row.tiles,row.tiles[0].p,'impact',b.front?.chain??run.charges.pending[0].chain)
    }
    const {chain,clean}=setOff(run,18)
    assert.ok(other.rows.length<other.floorsAtStart)
    assert.ok(mined?chain.buildings===2:chain.buildings>=2,`${chain.buildings} buildings`)
    assert.equal(clean,mined?1:0,mined?'both were meant':'the neighbor was hurt')
    arena.dispose()
  }
})

test('whoever leaves before it has settled gets no bonus, and nothing breaks',()=>{
  const run=demolition(),b=run.arena.city.towers[0],{score}=run.arena
  lay(run,b,core(b))
  const {chain,clean}=setOff(run,4)
  const {total}=score
  assert.ok(chain.buildings===1&&clean===0)
  run.arena.dispose()
  assert.equal(score.total,total)
})
