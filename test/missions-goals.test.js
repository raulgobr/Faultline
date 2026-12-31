import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {blackout,board,chain,charges,craftOf,destroy,happens,hunt,kills,last,reach,spare,stars,unbroken,unharmed} from '../src/game/missions-goals.js'
import {GONE,MISSING,boat,bridges,building,crowded,openBridge,parked,standing,structures,tanks,towerTarget} from '../src/game/missions-targets.js'
import {pass,rings} from '../src/game/missions-gates.js'
import {cityOf,tower} from './helpers/mission-city.js'

test('a building is down when a quarter of its storeys is left, whatever felled it',()=>{
  const b=tower(0,0,12),goal=destroy([towerTarget(b)],'Down')
  goal.look()
  assert.equal(goal.progress,0)
  b.rows.length=6
  goal.look()
  assert.ok(goal.progress>.5&&goal.progress<1)
  b.rows.length=3
  goal.look()
  assert.equal(goal.progress,1)
})

test('of several targets some are enough, and only what stands is marked',()=>{
  const list=[tower(0,0,8),tower(50,0,8),tower(100,0,8)],goal=destroy(list.map(b=>towerTarget(b)),'Tanks',2),marks=[]
  list[0].rows.length=1
  goal.look()
  assert.equal(goal.text,'Tanks  1 / 2')
  assert.equal(goal.progress,.5)
  goal.marks((p,text)=>marks.push(text))
  assert.equal(marks.length,2)
  list[2].rows.length=0
  goal.look()
  assert.equal(goal.progress,1)
})

test('a building to spare is lost by one floor, unless a missile of the F-16s took it',()=>{
  const b=tower(0,0,8),goal=spare([towerTarget(b,'The hospital')],'Spare it')
  goal.look()
  b.front={chain:{unpaid:true}}
  b.rows.length=7
  goal.look()
  assert.equal(goal.failed,'')
  b.front=null
  b.rows.length=6
  goal.look()
  assert.equal(goal.failed,'The hospital was hit')
})

test('counters begin with the mission and leave out what the army destroys',()=>{
  const {arena}=cityOf(),{score}=arena
  score.counts.fighter=3
  const goal=kills(arena,'fighter',2,'F-16s')
  goal.look()
  assert.equal(goal.progress,0)
  score.counts.fighter=4
  goal.look()
  assert.equal(goal.text,'F-16s  1 / 2')
  score.counts.fighter=5
  goal.look()
  assert.equal(goal.progress,1)
})

test('a chain counts from the start of the mission and keeps its best',()=>{
  const {arena}=cityOf(),{score}=arena
  score.chain={id:++score.sequence,buildings:5}
  const goal=chain(arena,3,'Chain')
  goal.look()
  assert.equal(goal.progress,0,'one from before does not count')
  score.chain={id:++score.sequence,buildings:2}
  goal.look()
  score.chain=null
  goal.look()
  assert.equal(goal.text,'Chain  2 / 3')
  score.chain={id:++score.sequence,buildings:3}
  goal.look()
  assert.equal(goal.progress,1)
})

test('hiding stops the clock of somebody who has to survive',()=>{
  const player={vanished:false},goal=last(player,10,'Stay alive')
  for(let i=0;i<50;i++)goal.look(.1)
  player.vanished=true
  for(let i=0;i<50;i++)goal.look(.1)
  assert.ok(Math.abs(goal.left()-5)<.01)
  player.vanished=false
  for(let i=0;i<51;i++)goal.look(.1)
  assert.equal(goal.progress,1)
  const armor=unbroken()
  armor.hear('blast')
  assert.equal(armor.failed,'')
  armor.hear('disabled')
  assert.equal(armor.failed,'Your armor broke')
})

test('stars have to be held without a break',()=>{
  const response={level:0},goal=stars(response,5,20,'Stars')
  const wait=s=>{for(let i=0;i<s*10;i++)goal.look(.1)}
  response.level=5
  wait(15)
  response.level=4
  wait(1)
  response.level=5
  wait(15)
  assert.ok(goal.progress<1)
  wait(6)
  assert.equal(goal.progress,1)
})

test('charges are counted, one that is taken back is free again, one too many loses',()=>{
  const goal=charges(2),p=vec()
  goal.hear('chargeSet',p,1)
  goal.hear('blast',p,8)
  goal.hear('chargeSet',p,1)
  assert.equal(goal.text,'Charges left: 0')
  goal.hear('chargeSet',p,.5)
  goal.hear('chargeSet',p,1)
  assert.equal(goal.failed,'')
  goal.hear('chargeSet',p,1)
  assert.equal(goal.failed,'You set more than 2 charges')
})

test('no civilian may die, those from before do not count',()=>{
  const {arena}=cityOf()
  arena.score.fatalities.civilian=4
  const goal=unharmed(arena)
  goal.look()
  assert.equal(goal.failed,'')
  arena.score.fatalities.civilian=5
  goal.look()
  assert.equal(goal.failed,'A civilian died')
})

test('where a few may die the card counts them, and one too many loses',()=>{
  const {arena}=cityOf(),goal=unharmed(arena,2)
  arena.score.fatalities.civilian=2
  goal.look()
  assert.deepEqual([goal.text,goal.failed],['Civilians killed: 2, at most 2',''])
  arena.score.fatalities.civilian=3
  goal.look()
  assert.equal(goal.failed,'3 civilians died')
})

test('the walker is called at once, and again when it has gone home',()=>{
  const {arena}=cityOf(),boss={title:'Goliath',state:'away',hp:0,maxHp:100,called:0,summon(){this.called++;Object.assign(this,{state:'rising',hp:100})}}
  const goal=hunt(arena,boss)
  goal.look()
  goal.look()
  assert.deepEqual([boss.called,goal.progress],[1,0])
  boss.hp=25
  goal.look()
  assert.equal(goal.progress,.75)
  Object.assign(boss,{state:'away',hp:0})
  arena.time=60
  goal.look()
  assert.equal(boss.called,2)
  goal.hear('bossFall')
  boss.state='away'
  arena.time=120
  goal.look()
  assert.deepEqual([boss.called,goal.progress],[2,1],'one that lies there is not called again')
})

test('a place counts only in the right vehicle',()=>{
  const player={eye:vec(0,20,0),craft:null},flying=craftOf('helicopter')
  const seat=board(player,flying,'Get in'),there=reach(player,{name:'Field',x:0,z:616},'Fly',{radius:90,ride:flying})
  player.eye.z=600
  there.look()
  assert.ok(there.progress<1)
  player.craft={obj:{kind:'helicopter'}}
  seat.look()
  there.look()
  assert.ok(seat.progress===1&&there.progress===1)
})

test('an event is enough, until then the goal shows how far it has come',()=>{
  let hp=100
  const goal=happens('bossFall','Fell it',{share:()=>1-hp/100})
  goal.hear('bossStep')
  hp=40
  goal.look()
  assert.ok(Math.abs(goal.progress-.6)<1e-9)
  hp=0
  goal.look()
  assert.ok(goal.progress<1,'only the event counts')
  goal.hear('bossFall')
  goal.look()
  assert.equal(goal.progress,1)
})

test('the blackout counts blocks on land and looks only when the grid has changed',()=>{
  const power={cells:new Uint8Array(64*64).fill(1),revision:0,sources:[]},goal=blackout(power,'Dark')
  goal.look()
  assert.equal(goal.progress,0)
  power.cells.fill(0)
  goal.look()
  assert.equal(goal.progress,0,'nobody has told it')
  power.revision++
  goal.look()
  assert.equal(goal.progress,1)
  assert.match(goal.text,/100 %/)
})

test('rings count in their order and only from the inside',()=>{
  const player={eye:vec(0,30,20),craft:null}
  const course=rings([{x:0,y:30,z:0},{x:0,y:30,z:-40},{x:0,y:30,z:-80}],8),goal=pass(player,course,'Rings')
  const to=(x,y,z)=>{player.eye.set(x,y,z);goal.look()}
  to(20,30,-10)
  assert.equal(goal.progress,0,'past the first')
  to(0,30,10)
  to(1,31,-10)
  assert.equal(goal.text,'Rings  1 / 3')
  to(0,30,-50)
  to(0,30,-90)
  assert.equal(goal.progress,1)
  const jump=pass(player,course,'Rings')
  to(0,30,-90)
  player.eye.set(0,30,300)
  jump.look()
  assert.equal(jump.failed,'You left the course')
})

test('finders tell a city without the target from one where it is gone',()=>{
  const {arena}=cityOf({towers:[tower(0,0,10,{name:'BOOKS'}),tower(28,0,12),tower(300,0,12)]})
  assert.equal(building(arena,'UNION HOSPITAL'),MISSING)
  assert.equal(building(arena,'BOOKS').name,'Books')
  assert.ok(crowded(arena,[12,16],30)===arena.city.towers[1],'the one with a neighbor')
  arena.city.towers[0].rows.length=9
  assert.equal(building(arena,'BOOKS'),GONE)
  assert.equal(crowded(arena,[12,16],30),GONE,'its neighbor is damaged')
  assert.equal(structures(arena,{category:'tank'}),MISSING)
  assert.equal(parked(arena,['helicopter'],'fort'),MISSING)
  assert.equal(boat(arena,'freighter'),MISSING)
  arena.boats.push({craft:'freighter',afloat:false,hp:0,maxHp:900})
  assert.equal(boat(arena,'freighter'),GONE)
})

test('the marker of something parked goes on to the next one when it is gone',()=>{
  const {arena}=cityOf({hangar:{}}),stand=x=>({kind:'helicopter',name:'Helicopter',p:vec(x,1,0),obj:{body:{}}}),marks=[]
  arena.city.parked=[{kind:'helicopter',x:0,z:0,area:'fort'},{kind:'helicopter',x:50,z:0,area:'fort'}]
  arena.garage=[{...stand(400),name:'somewhere else'},stand(0),stand(50)]
  const target=parked(arena,['helicopter'],'fort'),goal=board({craft:null},craftOf('helicopter'),'Get in',target)
  goal.marks(p=>marks.push(p.x))
  arena.garage[1].obj.body=null
  goal.marks(p=>marks.push(p.x))
  arena.garage[2].obj.body=null
  goal.marks(p=>marks.push(p.x))
  assert.deepEqual(marks,[0,50])
  assert.equal(parked(arena,['helicopter'],'fort'),GONE)
})

test('a structure is down with half of its weight, or when the city says so',()=>{
  const members=Array.from({length:8},()=>({standing:true,mass:5})),s={name:'Crane 1',category:'crane',area:'docks',p:vec(),height:30,mass:40,down:false,members}
  const {arena}=cityOf({structures:{list:[s]}}),[target]=structures(arena,{area:'docks',name:/crane/i}),goal=destroy([target],'Down')
  assert.equal(standing(s),1)
  assert.equal(target.name,'Crane 1')
  for(const m of members.slice(0,3))m.standing=false
  goal.look()
  assert.ok(Math.abs(goal.progress-.75)<1e-9)
  assert.equal(structures(arena,{area:'docks'}),GONE,'a damaged one is no target for a new mission')
  s.down=true
  goal.look()
  assert.equal(goal.progress,1)
})

test('tanks of the refinery count once they have gone up, the largest are marked',()=>{
  const vessels=[4,12,9,7,16,5,3].map(r=>({r,top:12,state:0,p:vec(r,0,0)})),{arena}=cityOf({refinery:{vessels}})
  assert.equal(tanks(cityOf().arena,3),MISSING)
  const list=tanks(arena,3),goal=destroy(list,'Tanks',3),marks=[]
  assert.ok(list[0].obj===vessels[4])
  goal.marks(p=>marks.push(p))
  assert.equal(marks.length,5)
  vessels[0].state=vessels[1].state=3
  vessels[2].state=1
  goal.look()
  assert.ok(goal.progress>2/3&&goal.progress<1)
  vessels[2].state=3
  goal.look()
  assert.equal(goal.progress,1)
  assert.equal(tanks(arena,5),GONE)
})

test('bridges count as down as soon as no road leads over them',()=>{
  const deck=[{start:236,end:349},{start:349,end:462}],bridge=(k,roadOpen=true)=>({k,road:56,roadOpen,deck})
  const {arena}=cityOf({bridges:[bridge(0),bridge(1),bridge(3)]}),list=bridges(arena),goal=destroy(list,'Bridges')
  assert.equal(list.length,3)
  assert.equal(openBridge(arena).name,'West Harbor Bridge')
  for(const b of arena.bridges)b.roadOpen=false
  goal.look()
  assert.equal(goal.progress,1)
  assert.equal(openBridge(arena),GONE)
  assert.equal(bridges(arena),GONE)
})
