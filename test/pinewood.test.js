import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {blame} from '../src/game/score.js'
import {rot,vec} from '../src/game/common.js'
import {createSystems} from '../src/game/systems.js'
import {LINE,SAW_AT,TOWER} from '../src/game/areas/pinewood-plan.js'
import {PINEWOOD} from '../src/game/world.js'

// The timber town: its saw, its trunks, its fires and its siren.
await Physics.ready()
const heard=[]
let arena
const town=()=>{
  if(arena)return arena
  arena=new Arena('free',(...a)=>{heard.push(a);for(const s of arena?.listeners??[])s.event(...a)},false,{areas:['pinewood']})
  if(!arena.systems)createSystems(arena,Object.assign(new Player(),{eye:eye.clone()}))
  arena.viewer=eye
  return arena
}
const eye=vec(-880,1.7,-1060),dir=vec(0,0,-1)
const run=(a,seconds)=>{for(let i=0;i<seconds*60;i++)a.step(1/60,{origin:eye,dir,weapon:0,fire:false})}
const find=role=>town().structures.list.find(s=>s.def.role===role)

test('every member of the mill, the cabins and the watch tower has something to stand on',()=>{
  const list=town().structures.list.filter(s=>s.area==='pinewood')
  assert.ok(list.length>25)
  for(const s of list)for(const m of s.members)if(!m.on.length)assert.ok(m.box.p.y-m.box.s.y*.5<1.2,`${s.name}: ${m.id} floats`)
})
test('no car is parked inside a house',()=>{
  const a=town(),homes=a.structures.list.filter(s=>s.area==='pinewood'&&s.members.length>3)
  const cars=a.city.yards.flatMap(y=>y.customers).filter(c=>c.p.x>-1000&&c.p.x<-736&&c.p.z>-1168&&c.p.z<-960)
  assert.ok(cars.length>12)
  const at=vec()
  for(const c of cars)for(const s of homes)for(const m of s.members)
    assert.ok(a.timber.gap(m,at.copy(c.p).setY(1.2))>.8,`${c.kind} at ${c.p.x}, ${c.p.z} in ${s.name}`)
})
test('a broken stake lets the trunks on its side roll out as bodies of their own',()=>{
  const a=town(),pile=a.city.logs.find(o=>o.stakes.length===2),post=pile.stakes.find(o=>o.side===1),n=pile.logs.length,side=pile.p.z
  a.activate(post)
  assert.ok(a.trunks.length>8&&a.trunks.length<=16)
  assert.ok(a.trunks.every(o=>o.body))
  assert.equal(a.objects.filter(o=>o.kind==='stake'&&o.body).length,2,'the two posts of a side fall each for itself')
  const rest=a.city.logs.find(o=>Math.hypot(o.p.x-pile.p.x,o.p.z-side)<4&&o.logs)
  assert.ok(rest,'what holds stays a pile')
  assert.equal(rest.logs.length+a.trunks.length,n)
  run(a,2.5)
  assert.ok(a.trunks.some(o=>o.p.z-side>3.4),'they roll out of the pile')
  assert.ok(a.trunks.every(o=>o.p.y>.1&&o.p.y<4))
})
test('there is a limit to the trunks that are loose',()=>{
  const a=town()
  for(let i=0;i<5;i++)a.activate(a.city.logs.find(o=>o.spill))
  assert.ok(a.trunks.length<=56)
})
test('the saw runs with the power of the city and stops without it',()=>{
  const a=town(),{line}=a.pinewood,power=a.power
  run(a,1)
  assert.ok(line.running)
  power.lit=()=>false
  run(a,6)
  assert.equal(line.speed,0)
  const x=line.carriageAt()
  run(a,1)
  assert.equal(line.carriageAt(),x)
  delete power.lit
  run(a,4)
  assert.ok(line.running)
})
test('without its saw the carriage becomes a thing that lies on the rails',()=>{
  const a=town(),mill=find('sawmill'),saw=mill.ids.get('saw')
  a.structures.strike(saw,1e4,saw.p.clone(),vec(0,0,-1))
  run(a,.5)
  const o=a.objects.find(o=>o.kind==='carriage')
  assert.ok(o?.body)
  assert.ok(Math.abs(o.p.z-LINE)<4&&Math.abs(o.p.x-SAW_AT)<12)
  assert.equal(a.pinewood.line.running,false)
})
test('a cabin burns from member to member until its roof comes down',()=>{
  const a=town(),cabin=a.structures.list.find(s=>s.name==='Log cabin'),wall=cabin.ids.get('f0')
  a.emit('ignite',wall.p.clone(),2)
  assert.ok(a.timber.list.length>=1)
  run(a,20)
  assert.ok(a.timber.list.length>1,'the flames have gone on')
  run(a,60)
  assert.ok(cabin.members.some(m=>!m.standing))
  assert.ok(a.timber.list.length<=30)
})
test('the siren sounds for a fire in the town and somebody in the watch tower sees the smoke',()=>{
  const a=town(),{alarm}=a.pinewood
  heard.length=0
  alarm.howl=0
  if(!a.timber.list.length){const s=a.structures.list.filter(s=>s.name==='Log cabin')[4];a.timber.light(s.ids.get('left'))}
  for(const f of a.timber.list)f.heat=1
  run(a,1.5)
  assert.ok(alarm.on)
  assert.ok(heard.some(h=>h[0]==='townSiren'))
  const marks=[]
  alarm.player={eye:vec(-880,1.7,-1060)}
  alarm.marks((p,text)=>marks.push(text))
  assert.equal(marks.length,0,'a fire in the town needs no mark for those who stand in it')
  alarm.player={eye:alarm.top.clone()}
  assert.ok(alarm.top.y>TOWER.y+TOWER.deck)
  alarm.marks((p,text)=>marks.push(text))
  assert.ok(marks.length>0&&marks[0].startsWith('Smoke'))
  marks.length=0
  alarm.player={eye:vec(0,1.7,60)}
  alarm.marks((p,text)=>marks.push(text))
  assert.equal(marks.length,0,'nobody in the city is told')
  const horn=find('siren').ids.get('horn')
  a.structures.strike(horn,1e4,horn.p.clone(),vec(1,0,0))
  run(a,1)
  assert.equal(alarm.on,false)
})
test('the siren and the watch of the forest fires tell of the same flames only once',()=>{
  const {pinewood:{alarm},wildfire:{watch}}=town(),{right,top,bottom}=PINEWOOD,told=()=>heard.splice(0).filter(a=>a[0]==='notice').map(a=>a[4].sub)
  alarm.nearest={p:vec(right+300,20,(top+bottom)/2)}
  heard.length=0
  watch.newsAt=-Infinity
  alarm.report(300)
  assert.deepEqual(told(),['Fire 300 m to the east, the watch marks it'])
  alarm.report(300)
  assert.deepEqual(told(),[],'a minute has not passed yet')
  watch.newsAt=-Infinity
  alarm.report(90)
  assert.deepEqual(told(),['Fire 90 m to the east, the watch marks it'],'no forest burns, so nobody else tells of it')
  const {arena}=alarm,{wildfire}=arena
  watch.newsAt=-Infinity
  arena.wildfire={watch,burning:20}
  alarm.report(90)
  arena.wildfire=wildfire
  assert.deepEqual(told(),[],'the watch says itself that the town is in danger')
  watch.newsAt=-Infinity
})
test('flames and sparks of the forest take hold of a cabin, and the town counts it',()=>{
  const a=town(),cabin=a.structures.list.filter(s=>s.name==='Log cabin'&&s.members.every(m=>m.standing))[1],wall=cabin.ids.get('left')
  assert.ok(a.wildfire,'there is a forest to burn')
  a.wildfire.town.look(1)
  const place=a.wildfire.town.villages.find(v=>v.name==='Pinewood')
  assert.ok(place,'a town without buildings of storeys is one all the same')
  place.lost=0
  assert.ok(a.wildfire.town.cabin(wall.p.clone(),6,1))
  assert.ok(a.timber.list.some(f=>f.m.structure===cabin))
  assert.equal(place.lost,1)
})
test('the harvester saws off the tree that its head reaches',()=>{
  const a=town(),{trees}=a.forest,{harvester}=a.pinewood
  let i=-1
  a.forest.near(-905,-1215,60,k=>{if(i<0&&trees.size[k]>6)i=k})
  assert.ok(i>=0,'there is a wood behind the mill')
  const obj={kind:'harvester',p:vec(trees.x[i],trees.y[i]+1,trees.z[i]+6.3),q:rot(0,0)}
  harvester.player={craft:{obj}}
  const before=trees.state[i]
  harvester.step(.3)
  assert.ok(trees.state[i]!==before||a.forest.pieces.cut[i],'it stands as if nothing had been')
  harvester.player=null
  harvester.step(1)
  assert.equal(harvester.machine,null)
})
test('what a fire lights on its own way belongs to whoever has lit the first',()=>{
  const a=town()
  a.timber.list.length=0
  const cabin=a.structures.list.filter(s=>s.name==='Log cabin'&&s.members.every(m=>m.standing)).at(-1)
  blame(a,true,()=>a.timber.light(cabin.ids.get('left')))
  for(let i=0;i<400&&a.timber.list.length<4;i++)for(const f of [...a.timber.list]){f.heat=1;f.m.hp=f.m.maxHp;a.timber.burn(f,0)}
  assert.ok(a.timber.list.length>=4)
  assert.ok(a.timber.list.every(f=>f.unpaid),'what follows a natural fire earns nobody a point')
  a.timber.list.length=0
  const other=a.structures.list.find(s=>s.name==='Log cabin'&&s!==cabin&&s.members.every(m=>m.standing&&!a.timber.known.has(m)))
  a.timber.event('lightning',other.ids.get('left').p.clone(),1)
  assert.ok(a.timber.list.length>0&&a.timber.list[0].unpaid,'nor does a flash of lightning')
  const points=a.score.total
  for(let i=0;i<400&&a.timber.list.length;i++)for(const f of [...a.timber.list]){f.heat=1;f.m.hp=Math.min(f.m.hp,1);a.timber.burn(f,0)}
  assert.equal(a.score.total,points)
})
test('the silo goes up as a cloud of its own dust',()=>{
  const a=town(),silo=find('dust').ids.get('silo')
  assert.ok(silo.standing&&silo.fuel>0)
  heard.length=0
  // A smaller hit only lets it burn for a while, see steelwork-fire.js.
  a.structures.strike(silo,silo.maxHp*2,silo.p.clone(),vec(1,0,0))
  run(a,1.5)
  assert.ok(!silo.standing||silo.fuel===0,'it holds')
  assert.ok(heard.some(([kind])=>kind==='sawdustBlast'),'nobody sees what was in it')
})
