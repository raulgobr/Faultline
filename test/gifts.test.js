import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {Player} from '../src/game/player.js'
import {Response} from '../src/game/response.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {rot,vec} from '../src/game/common.js'
import {areaAt} from '../src/game/world.js'
import {DISTRICTS} from '../src/game/districts-list.js'
import {arrive} from '../src/game/arrivals.js'
import {board} from '../src/game/pilot.js'
import {GIFTS,Gifts,giftText,startsOf} from '../src/game/gifts.js'
import {QUARTER} from '../src/game/operations-quarter.js'

await Physics.ready()
const careerOf=(...ids)=>({missions:{},fallen:Object.fromEntries(ids.map(id=>[id,1])),save(){},credit(){},
  fell(id){this.fallen[id]=(this.fallen[id]??0)+1}})

test('a fallen district gives from the next run on and says so only once, the sandbox has it all',()=>{
  const docks={id:'docks',name:'Ironside Docks'},career=careerOf(),told=[]
  const run=mode=>new Gifts({time:0,score:{mode},career,emit:(kind,p,size,dir,o)=>told.push(`${o.text}: ${o.sub}`)},{})
  const first=run('free'),fall=gifts=>gifts.event('districtDown',vec(),1,null,docks)
  assert.equal(first.has('docks'),false)
  fall(first)
  assert.equal(first.has('docks'),false)
  const second=run('free')
  fall(second)
  assert.equal(second.has('docks')&&!second.has('fort'),true)
  const free=run('sandbox')
  fall(free)
  assert.ok(GIFTS.every(({id})=>free.has(id)))
  assert.equal(career.fallen.docks,2)
  assert.equal(told.join(),'Ironside Docks: From the next run on one container in twelve holds armor')
})

test('each of the 18 districts has one gift, and five of them are places to start from',()=>{
  const ids=list=>list.map(a=>a.id).sort().join()
  assert.equal(ids(GIFTS),ids(DISTRICTS))
  assert.ok(GIFTS.every(({id})=>/^[A-Z].{10,}$/.test(giftText(id))))
  assert.equal(startsOf(careerOf()).map(a=>a.id).join(),'plaza')
  assert.equal(startsOf(careerOf('docks','meridian')).map(a=>a.id).join(),'plaza,meridian')
  assert.equal(startsOf(null,'sandbox').length,6)
})

// The whole city with every gift, as it is a moment after the start of a run.
function fullCity(t){
  const news=[],arena=new Arena('free',(...a)=>{
    if(a[0]==='notice')news.push(a[4].text)
    if(arena?.listeners)hearSystems(arena,...a)
  },false,{areas:true}),player=new Player()
  t.after(()=>arena.dispose())
  arena.response=new Response(arena,player)
  createSystems(arena,player)
  const step=n=>{for(let i=0;i<n;i++)arena.step(1/60,{origin:player.eye,dir:player.dir})}
  step(2)
  const before=arena.charges.limit,parked=arena.garage.length
  arena.career=careerOf(...GIFTS.map(a=>a.id))
  step(12)
  return {arena,player,news,step,gifts:arena.gifts,charges:arena.charges.limit-before,parked:arena.garage.length-parked}
}

test('in the real city every gift has its place and does what it says',t=>{
  const {arena,player,news,step,gifts,charges,parked}=fullCity(t),{response}=arena,places=text=>gifts.places.filter(a=>a.text===text)
  assert.deepEqual([charges,parked],[3,3])
  assert.equal(places('Your F-16')[0].obj.kind,'fighter')
  const marks=[]
  step(31)
  gifts.marks((p,text)=>marks.push(text))
  assert.equal(marks.join(),'Your helicopter')

  // A bolt on a container of the docks, and on the one in Cargo City.
  const open=({p})=>{
    player.eye.copy(p).add(vec(0,12,30))
    Object.assign(response,{hp:20})
    arena.heat=.9
    arena.blast(p.clone().add(vec(0,0,2)),9.65,vec(0,0,-1))
    return response.hp
  }
  assert.ok(places('Armor').length>20)
  assert.equal(open(places('Armor')[0]),100)
  assert.equal(open(places('Supplies')[0])-arena.heat,100)

  const {wheel}=arena.rides
  wheel.damage(wheel.p.clone().add(vec(0,10,0)),2,vec(1,0,0))
  assert.equal(wheel.state,'rolling')

  // The helicopter beside the terminal needs repair and rockets.
  const machine=places('Your helicopter').find(a=>a.obj.p.x>800).obj
  player.eye.set(machine.s.x*.5+1.2,.2,0).applyQuaternion(machine.q).add(machine.p)
  player.flying=false
  assert.ok(board(arena,player))
  const {craft}=player,[rockets]=craft.weapons
  craft.hp=90
  rockets.left=0
  step(40)
  assert.ok(craft.hp===craft.maxHp&&rockets.left===rockets.count)
  assert.equal(news.filter(text=>text==='Rearmed and repaired').length,1)
})

test('a run can begin at each place, and heavy vehicles stop outside the Lantern Quarter',t=>{
  const {arena,player,gifts}=fullCity(t),home={north:[-40,-504],hills:[-250,-900],highmoor:[-60,-1929],meridian:[1120,0],central:[0,0]}
  for(const [id,[x,z]] of Object.entries(home)){
    assert.ok(gifts.start(id),id)
    const {eye}=player,floor=arena.physics.ray(eye,vec(0,-1,0),4,null,true)
    assert.ok(Math.hypot(eye.x-x,eye.z-z)<(id==='central'?260:40)&&floor?.dist>1.2&&!player.flying,id)
    if(id==='north')assert.equal(player.weapon,9)
  }
  assert.ok(player.eye.y>30)
  const stops=kind=>{
    const u={kind,p:vec(),q:rot(),v:vec(),s:vec(3,3,7),speed:0,order:1}
    return arrive(arena,u,vec(603,1.7,-27),1)&&areaAt(u.route.end.x,u.route.end.z)?.id==='oldtown'
  }
  assert.deepEqual(['patrol','tank','truck'].map(stops),[true,false,false])
})

test('lantern night is won by whoever loses four stars in the lanes, and more are a better medal',()=>{
  const [night]=QUARTER,lane=vec(603,2,60),player={eye:lane.clone()},arena={response:{level:3}}
  const [goal]=night.goals(night.find(arena),arena,player),at=level=>{
    arena.response.level=level
    goal.look(.1)
    return goal.progress
  }
  at(4)
  player.eye.set(0,2,0)
  assert.equal(at(0),0)
  player.eye.copy(lane)
  assert.ok(at(3)<1&&at(5)<1&&at(2)<1)
  assert.equal(at(0),1)
  assert.equal(night.medal({goals:[goal]}),2)
})
