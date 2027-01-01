import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {blackout,board,charges,craftOf,destroy,either,kills,reach,spare} from '../src/game/missions-goals.js'
import {GONE,MISSING,boat,bridges,building,crowded,openBridge,parked,standing,structures,tanks,towerTarget} from '../src/game/missions-targets.js'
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

test('one of two goals is enough, whatever has become of the other',()=>{
  const towers=[tower(0,0,8),tower(50,0,8)],[a,b]=towers.map((t,i)=>destroy([towerTarget(t)],'Fell tower '+(i+1))),goal=either(a,b)
  assert.equal(goal.text,'Fell tower 1, or fell tower 2')
  a.failed='It is gone'
  goal.look()
  assert.deepEqual([goal.progress,goal.failed,goal.targets.length],[0,'',2])
  towers[1].rows.length=0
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

test('counters begin with the operation and leave out what the army destroys',()=>{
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
  assert.equal(structures(arena,{area:'docks'}),GONE,'a damaged one is no target for a new operation')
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
