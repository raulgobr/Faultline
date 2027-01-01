import assert from 'node:assert/strict'
import test from 'node:test'
import {rot,vec} from '../src/game/common.js'
import {blocked,heat} from '../src/game/wildlife-land.js'
import {MEASURES} from '../src/game/wildlife-pose.js'
import {playerRoom} from '../src/game/player-traffic.js'
import {Forest} from '../src/game/forest.js'
import {placeTrees} from '../src/game/forest-place.js'
import {country} from './helpers/animals-country.js'

const spread=g=>Math.max(...g.members.filter(a=>!a.dead).map(a=>Math.hypot(a.x-g.x,a.z-g.z)))
const from=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)

test('a herd runs away from a blast and stays together',()=>{
  const {wild,visit,live,events}=country(),herds=wild.groups.filter(g=>g.tribe==='deer')
  for(const g of herds){
    visit(g)
    const p=vec(g.x+30,g.members[0].y,g.z+8),before=from(g,p)
    wild.event('blast',p,3)
    live(9,()=>{for(const a of g.members)assert.ok(!blocked(wild.land.cost(a.x,a.z,true)),'on good ground')})
    assert.ok(from(g,p)>before+35,`${from(g,p).toFixed()} m from the blast`)
    assert.ok(spread(g)<34,`spread over ${spread(g).toFixed()} m`)
  }
  const calls=events.filter(e=>e.kind==='animalFlee')
  assert.ok(calls.length>=herds.length)
  // The sound finds the voice of an animal by its name and place.
  for(const {obj} of calls)assert.equal(typeof obj.species,'string')
  const [a]=wild.animals
  assert.ok(a.p.x===a.x&&a.p.z===a.z)
})
test('a calm herd grazes, rests and wanders without falling apart',()=>{
  const {wild,visit,live,tribe}=country(),g=visit(tribe('deer')),moods=new Set()
  live(300,i=>{if(i%30)return;for(const a of g.members)moods.add(a.mood)})
  assert.ok(spread(g)<42,`spread over ${spread(g).toFixed()} m`)
  for(const mood of ['graze','look','go'])assert.ok(moods.has(mood),mood)
  for(const a of g.members)assert.ok(!blocked(wild.land.cost(a.x,a.z)))
})
test('fire drives a herd past the player',()=>{
  const fire={x:0,z:0,burning:0,heat:(x,z)=>fire.burning?Math.max(0,1-Math.hypot(x-fire.x,z-fire.z)/60):0}
  const {player,wild,visit,live,tribe}=country({wildfire:fire}),g=visit(tribe('deer'))
  // The player stands on the side to which they have to run.
  fire.x=g.x-45;fire.z=g.z
  player.eye.set(g.x+42,g.members[0].y+1.7,g.z)
  g.state='calm'
  const before=from(g,fire)
  fire.burning=1
  live(7)
  assert.equal(g.why,'fire')
  assert.ok(from(g,fire)>before+30,`${from(g,fire).toFixed()} m from the fire`)
  assert.ok(g.members.every(a=>heat(fire,a.x,a.z)<.25))
})
test('nobody runs through a trunk or into the lake',()=>{
  const trees={count:0,x:[],y:[],z:[],size:[],kind:[],state:[]}
  const {wild,visit,live,tribe}=country({forest:{trees,near(x,z,r,each){for(let i=0;i<trees.count;i++)if(Math.hypot(trees.x[i]-x,trees.z[i]-z)<r)each(i)}}}),g=visit(tribe('deer'))
  for(let i=0;i<14;i++)for(let j=0;j<14;j++){
    const x=g.x-75+i*7+j%2*3.5,z=g.z-46+j*7
    if(g.members.some(a=>Math.hypot(a.x-x,a.z-z)<2))continue
    trees.x.push(x);trees.z.push(z);trees.y.push(0);trees.size.push(12);trees.kind.push(0);trees.state.push(0);trees.count++
  }
  let inside=0
  wild.event('blast',vec(g.x+25,g.members[0].y,g.z),3)
  live(10,()=>{
    for(const a of g.members){
      assert.ok(!blocked(wild.land.cost(a.x,a.z,true)))
      for(let i=0;i<trees.count;i++)if(Math.hypot(trees.x[i]-a.x,trees.z[i]-a.z)<.3)inside++
    }
  })
  assert.equal(inside,0)
})
test('nobody stands in a trunk of the real woods, neither at the start nor on the run',()=>{
  const forest=Object.assign(Object.create(Forest.prototype),{trees:placeTrees()}),{wild,visit,live,tribe}=country({forest})
  const inTrunk=a=>{let hit=false;forest.near(a.x,a.z,1,i=>{if(Math.hypot(forest.trees.x[i]-a.x,forest.trees.z[i]-a.z)<forest.trunkOf(i))hit=true});return hit}
  assert.equal(wild.animals.filter(inTrunk).length,0)
  for(const name of ['boar','wolf']){
    const g=visit(tribe(name))
    let inside=0
    wild.event('blast',vec(g.x+20,g.members[0].y,g.z),2)
    live(8,()=>{inside+=g.members.filter(inTrunk).length})
    assert.ok(inside<6,`${name}: ${inside} steps inside a trunk`)
  }
})
test('nothing happens while the player is in the city',()=>{
  const {player,wild,live}=country(),was=wild.animals.map(a=>[a.x,a.z,a.yaw]),scene={beasts:1}
  player.eye.set(0,30,200)
  live(30)
  assert.ok(wild.asleep)
  assert.equal(wild.awake.length,0)
  assert.ok(wild.animals.every((a,i)=>a.x===was[i][0]&&a.z===was[i][1]&&a.yaw===was[i][2]))
  wild.draw(scene,{alpha:1})
  assert.equal(scene.beasts,null)
})
test('groups that nobody sees turn up elsewhere, those in sight never do',()=>{
  const {wild,player,live,tribe}=country(),g=tribe('bear'),others=wild.groups.map(o=>[o.x,o.z])
  player.eye.set(g.x+100,g.members[0].y+30,g.z)
  live(240)
  assert.ok(wild.groups.some((o,i)=>o.near>420&&Math.hypot(o.x-others[i][0],o.z-others[i][1])>5))
  assert.ok(from(g,{x:others[wild.groups.indexOf(g)][0],z:others[wild.groups.indexOf(g)][1]})<g.home.reach*3)
})
test('an animal that a blast throws comes to rest on its side',()=>{
  const {wild,visit,live,tribe,events}=country(),g=visit(tribe('boar')),a=g.members[0]
  wild.event('blast',vec(a.x+1.5,a.y,a.z),4)
  assert.ok(a.dead)
  live(8)
  assert.ok(a.rests)
  assert.ok(Math.abs(Math.sin(a.lean))>.9,'on its side')
  const floor=wild.land.height(a.x,a.z)
  assert.ok(a.y>floor&&a.y<floor+MEASURES[a.kind].tall*.4,`${(a.y-floor).toFixed(2)} m above the ground`)
  assert.ok(events.some(e=>e.kind==='animalFall'))
})
test('a vehicle throws aside the deer that it hits, and only that one',()=>{
  const {player,visit,live,tribe,events}=country(),g=visit(tribe('deer')),a=g.members[1]
  // The rest of the herd stands out of the way, one right behind the car and one
  // next to its door.
  const car={p:vec(a.x,a.y+.8,a.z+2.5),q:rot(0,0),s:vec(1.9,1.5,4.6)},[,,behind,beside]=g.members
  g.members.forEach((b,i)=>{if(b!==a){b.x=car.p.x+9+i;b.z=car.p.z}})
  Object.assign(behind,{x:car.p.x,z:car.p.z+2.6});Object.assign(beside,{x:car.p.x+1.5,z:car.p.z})
  player.craft={obj:car,v:vec(0,0,-16)}
  live(.05)
  assert.ok(a.dead)
  assert.ok(a.vz<-8)
  assert.ok(!behind.dead,'nobody is hit behind the tail')
  assert.ok(!beside.dead,'nor beside the door')
  assert.ok(g.members.every(b=>b===a||!b.dead))
  // One blow is one fall, however long the car pushes the body along.
  live(1,()=>{car.p.z-=16/60})
  assert.equal(events.filter(e=>e.kind==='animalFall').length,g.members.filter(b=>b.dead).length)
})
test('a driver brakes for a deer on the road, not for one beside it',()=>{
  const {player,wild,visit,tribe}=country(),g=visit(tribe('deer')),a=g.members[0]
  for(const b of g.members)if(b!==a){b.x+=60}
  Object.assign(a,{speed:0})
  const car={p:vec(a.x,a.y+.8,a.z+20),s:vec(1.9,1.5,4.6),velocity:14}
  assert.ok(playerRoom(player,car,0,-1)<17)
  Object.assign(a,{dead:true,rests:true})
  assert.equal(playerRoom(player,car,0,-1),Infinity,'nobody waits behind a carcass')
  Object.assign(a,{dead:false,rests:false})
  car.p.x+=6
  assert.equal(playerRoom(player,car,0,-1),Infinity)
  wild.dispose()
  assert.equal(player.herds.length,0)
})
test('the bear warns, strikes once and leaves',()=>{
  const {player,wild,live,tribe,events}=country(),g=tribe('bear'),a=g.members[0],blows=[]
  wild.arena.response={hurt:shot=>blows.push(shot.power)}
  player.eye.set(a.x+5,a.y+1.7,a.z)
  live(8,()=>{player.eye.y=wild.land.height(player.eye.x,player.eye.z)+1.7})
  assert.equal(blows.length,1)
  assert.ok(Math.hypot(player.velocity.x,player.velocity.z)>5)
  const voices=events.filter(e=>e.kind==='animalCall').map(e=>e.obj.voice)
  assert.ok(voices.indexOf('growl')<voices.indexOf('roar'))
})
test('a pack of dead wolves frightens nobody',()=>{
  const {visit,live,tribe}=country(),g=visit(tribe('deer')),pack=tribe('wolf')
  const lay=dead=>pack.members.forEach((a,i)=>Object.assign(a,{x:g.x+14+i,z:g.z,dead,rests:dead,want:0,speed:0}))
  lay(true)
  Object.assign(pack,{x:g.x+17,z:g.z})
  live(4)
  assert.equal(pack.alive,0)
  assert.equal(g.state,'calm')
  lay(false)
  live(2)
  assert.equal(g.state,'flee')
})
test('boulders are gone around, fallen trunks are leapt over',()=>{
  const list=[],cover={stones:{each(x,z,r,visit){for(const o of list)if(Math.hypot(o.p.x-x,o.p.z-z)<r+9)visit(o)}}}
  const {wild,visit,live,tribe}=country({cover}),g=visit(tribe('deer'))
  // Three belts of them around the herd.
  for(let i=0;i<60;i++){
    const turn=i/60*Math.PI*2,r=26+i%3*9,p=vec(g.x+Math.cos(turn)*r,0,g.z+Math.sin(turn)*r),log=i%4===0
    list.push(log?{kind:'log',p,q:rot(0,-turn+Math.PI/2),s:vec(7,.6,.6),wide:4.3}:{kind:'boulder',p,q:rot(0,0),s:vec(1.7,1.2,1.7),wide:1.05})
  }
  wild.scare({x:g.x+12,y:0,z:g.z},60)
  let inside=0,leaps=0
  live(7,()=>{
    for(const a of g.members){
      if(a.hover>.25)leaps++
      for(const o of list)if(o.kind==='boulder'&&Math.hypot(a.x-o.p.x,a.z-o.p.z)<.7)inside++
    }
  })
  assert.equal(inside,0,`${inside} steps inside a boulder`)
  assert.ok(leaps>0,'somebody leapt')
})
test('nobody grazes inside a boulder that came after the animals',()=>{
  const list=[],{arena,visit,tribe}=country(),g=tribe('deer'),[,a,b]=g.members,at=vec(a.x,0,a.z),calm=[b.x,b.z]
  arena.cover={stones:{each(x,z,r,see){for(const o of list)if(Math.hypot(o.p.x-x,o.p.z-z)<r+9)see(o)}}}
  list.push({kind:'boulder',p:at,q:rot(0,0),s:vec(1.7,1.2,1.7),wide:1.05})
  visit(g,240)
  assert.ok(from(a,at)>1.2,`${from(a,at).toFixed(2)} m from the middle of the stone`)
  assert.ok(Math.hypot(b.x-calm[0],b.z-calm[1])<1.5||Math.hypot(calm[0]-at.x,calm[1]-at.z)<2,'the others stay where they are')
})
