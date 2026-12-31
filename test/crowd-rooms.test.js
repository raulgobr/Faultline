import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {Effects} from '../src/game/effects.js'
import {Score} from '../src/game/score.js'
import {breakTile} from '../src/game/structure.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {MAT,vec} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {shoreCity} from './helpers/shore-city.js'
import {rescueScene} from './helpers/rescue-scene.js'

const dt=1/60,ALONG=vec(0,0,-1),RIGHT=vec(1,0,0),UP=vec(0,1,0)
function town(ids,houses){
  const fx=new Effects(),city=shoreCity(ids,{houses}),score=new Score()
  const arena={fx,city,score,projectiles:[],wells:[],cars:[],physics:{ray:()=>null},response:{units:[],shots:[]},emit(){}}
  const crowd=new Crowd(arena)
  arena.crowd=crowd
  return {arena,crowd,score,rooms:crowd.occupants}
}
const look=(rooms,eye,time)=>rooms.build({eye,software:false,resetMotion:true},2,time,ALONG,RIGHT,UP,1.2,.7)
const everybody=block=>block.levels.flat(2).flatMap(bay=>bay.people)
const who=people=>people.map(a=>[a.seed,a.style.coat,a.style.size,a.along].join()).join('|')
const panes=b=>b.rows.flatMap(row=>row.tiles.filter(t=>t.wall).flatMap(t=>t.parts.filter(p=>p.mat>=MAT.FACADE&&p.mat<MAT.ROOF)))

test('no two storeys of the world share a room number, even where their addresses on the facade repeat',()=>{
  // Seven rows of small houses, more of them than there are addresses.
  const {arena}=town(['oldtown'],Array.from({length:120},(_,i)=>[500+i%18*14,-300+Math.floor(i/18)*14]))
  const {towers}=arena.city,owner=new Map()
  let most=0,address=0
  for(const b of towers)for(const p of panes(b)){
    const floor=b.index+'/'+Math.floor(p.p.y/4)
    assert.ok(p.room>1&&(owner.get(p.room)??floor)===floor,'room '+p.room+' is in two houses')
    owner.set(p.room,floor)
    most=Math.max(most,p.room)
  }
  assert.ok(most<15000,'the numbers from 15000 on belong to the cabins of vehicles')
  for(const p of panes(towers[113]))if(panes(towers[0]).some(q=>q.suite===p.suite))address++
  assert.ok(address>0,'the addresses do repeat')
})

test('a house on a shore gets its people when the player comes near, and not before',()=>{
  const {rooms}=town(['pier'],[[560,200],[640,440]]),[a,b]=rooms.addresses.map(e=>e.b)
  look(rooms,vec(0,20,0),1)
  assert.equal(rooms.count,0)
  look(rooms,vec(560,6,250),2)
  assert.ok(rooms.count>0&&everybody(rooms.walls.get(a)).length===rooms.count)
  assert.ok(rooms.walls.get(b).levels.length===0,'the other one is far away')
  assert.ok(rooms.visible.length>0,'somebody stands behind the glass')
  const before=rooms.count
  for(let i=0;i<5;i++)look(rooms,vec(560,6,250),3+i)
  assert.equal(rooms.count,before)
})

test('the same people live there whether the player or an alarm comes first',()=>{
  const seen=[]
  for(const first of ['player','alarm','collapse']){
    const {rooms}=town(['docks'],[[-640,60]]),[{b}]=rooms.addresses
    if(first==='player')look(rooms,vec(-640,6,110),1)
    if(first==='alarm')rooms.alarm(b,3)
    if(first==='collapse')rooms.detach(b,3)
    seen.push(who(everybody(rooms.walls.get(b))))
  }
  assert.ok(seen[0].length>0&&seen[0]===seen[1]&&seen[0]===seen[2])
})

test('a house that falls where nobody looks counts all of its people',()=>{
  const {rooms,score}=town(['refinery'],[[-700,400]]),[{b}]=rooms.addresses,floors=b.rows.length
  // Parts of it broke before anybody had moved in.
  for(const t of b.rows[0].tiles.slice(0,3))breakTile(b.rows[0],t)
  const {rooms:other}=town(['refinery'],[[-700,400]]),twin=other.house(other.addresses[0].b)
  b.rows.length=0
  rooms.detach(b,5)
  assert.ok(floors===2&&score.displaced===everybody(twin).length&&score.displaced>4)
  assert.ok(everybody(rooms.walls.get(b)).every(a=>a.away))
})

test('those who work in a district also sit in its offices, dressed for it',()=>{
  const {rooms}=town(['docks'],[[-640,60],[-600,60],[-560,60],[-640,120],[-600,120]])
  const folk=rooms.addresses.flatMap(({b})=>everybody(rooms.house(b)))
  const helmets=folk.filter(a=>outfit(a.style,'civilian').hat==='helmet').length
  assert.ok(folk.length>30&&helmets>folk.length*.5,helmets+' of '+folk.length)
})

test('an alarm in a house nobody has visited sends its people into the street, each of them once',()=>{
  const {crowd,score,rooms}=town(['pier'],[[560,200]]),[{b}]=rooms.addresses,saved=[]
  score.evacuate=a=>saved.push(a)
  crowd.event('blast',vec(560,1,226),8)
  const block=rooms.walls.get(b)
  assert.ok(everybody(block).length===rooms.count&&rooms.count>4)
  for(let i=0;i<60*60;i++)crowd.step(dt,vec(600,1.7,300))
  assert.ok(saved.length>=2,saved.length+' got out')
  assert.equal(new Set(saved.map(a=>a.resident??a)).size,saved.length)
  assert.ok(everybody(block).filter(a=>a.status==='evacuated').length<=saved.length)
})

test('an ambulance fetches somebody who was hurt on a shore',()=>{
  const s=rescueScene(vec(690,3,90),AREAS.filter(a=>['power','oldtown','pier'].includes(a.id)))
  const a=s.walker(672+10.74,30)
  assert.ok(a.from.block.shore)
  s.run(.2)
  s.wound(a,true)
  assert.ok(s.run(90,()=>s.paramedics.length===2)<Infinity,'nobody came')
  assert.ok(s.ambulances[0].p.x>500)
  assert.ok(s.run(120,()=>s.score.rescued)<Infinity,'nobody was fetched')
  assert.ok(!a.dead&&s.score.injured===0)
})
