import test from 'node:test'
import assert from 'node:assert/strict'
import {vec,MAT} from '../src/game/common.js'
import {AREAS} from '../src/game/world.js'
import {Districts} from '../src/game/districts.js'
import {createRepairs} from '../src/game/repairs.js'
import {createLamps} from '../src/game/district-lamps.js'
import {DistrictExodus} from '../src/game/district-exodus.js'
import {planTurn} from '../src/game/road-course.js'
import {streetAt} from '../src/game/street-net.js'
import {rescueScene} from './helpers/rescue-scene.js'

// Streets with districts and their repair vans. The pause of four minutes is not run
// through: a line may be cut `waited` seconds ago.
function town(areas=[]){
  const scene=rescueScene(vec(2,3,150),areas),{arena,player}=scene,notes=[],emit=arena.emit
  arena.districts=new Districts(arena,player)
  const repairs=arena.repairs=createRepairs(arena,player)
  arena.emit=(kind,p,size=1,dir,obj)=>{
    emit(kind,p,size,dir,obj)
    repairs.event(kind,p,size,dir,obj)
    if(kind==='notice')notes.push(obj.text)
  }
  return {...scene,repairs,notes,districts:arena.districts,
    cut(id,line,p,waited=240){
      arena.districts.cut(id,line,p)
      const l=arena.districts.of(id).lines.find(l=>l.id===line)
      l.since=arena.time-waited
      return l
    },
    run:(seconds,done)=>scene.run(seconds,()=>{repairs.step(1/60);return !!done?.()})}
}
const working=({repairs})=>()=>repairs.vans[0]?.state==='working'&&repairs.vans[0].workers.length===2&&repairs.vans[0].left<15

test('a repair van comes four minutes after the cut and two workers mend the line',()=>{
  const t=town(),line=t.cut('central','power',vec(30,0,80),232)
  t.run(6)
  assert.equal(t.repairs.vans.length,0,'nobody comes before the four minutes are over')
  assert.ok(t.run(60,working(t))<60,'the van gets there and both work')
  assert.ok(t.notes.includes('Repair van at Breakwater'))
  assert.equal(line.state,'cut')
  assert.ok(t.run(40,()=>line.state==='on')<40)
  assert.ok(t.run(30,()=>!t.repairs.vans.length)<30,'then it leaves')
})

test('a wrecked van or frightened workers leave the line cut until the next van',()=>{
  for(const stop of [
    (t,job)=>t.response.damage(job.u,job.p.clone(),5000,vec(1,0,0),vec()),
    (t,job)=>t.arena.emit('shoot',job.p.clone().add(vec(9,0,3)),1)
  ]){
    const t=town(),line=t.cut('central','power',vec(30,0,80))
    assert.ok(t.run(70,working(t))<70)
    stop(t,t.repairs.vans[0])
    t.run(40)
    assert.equal(line.state,'cut')
    assert.equal(t.repairs.vans.length,0)
    assert.ok(t.notes.includes('Repair van stopped'))
    t.repairs.later.set(line,t.arena.time)
    assert.ok(t.run(5,()=>t.repairs.vans.length===1)<5,'another one after the pause')
  }
})

test('at most two vans are out, for the cuts nearest to the player, and none where no street leads',()=>{
  const t=town(AREAS.filter(a=>a.id==='docks'))
  const far=t.cut('docks','power',vec(-620,0,20)),near=t.cut('central','power',vec(30,0,80)),next=t.cut('central','water',vec(-60,0,90))
  t.run(3)
  assert.equal(t.repairs.vans.length,2)
  assert.ok(t.repairs.vans.some(v=>v.line===near)&&t.repairs.vans.some(v=>v.line===next)&&!t.repairs.vans.some(v=>v.line===far))
  const lost=town()
  lost.cut('central','power',vec(900,0,900))
  lost.run(3)
  assert.equal(lost.repairs.vans.length,0)
})

const posts=()=>{
  const arena={time:0,areas:AREAS,city:{expanded:true},emit(){},objects:[],physics:{mount(){}}}
  arena.districts=new Districts(arena)
  return {arena,lamps:createLamps(arena)}
}
const shining=o=>o.parts.filter(a=>a.mat===MAT.GLOW&&a.s.x===1).length

test('the lamps at the entries of a district show what still works',()=>{
  const {arena,lamps}=posts(),{districts}=arena,of=id=>lamps.posts.filter(({d})=>d.id===id).map(({o})=>o)
  for(const d of districts.list)assert.ok(of(d.id).length>=2&&of(d.id).length<=4,d.id)
  const [o]=of('central'),full=o.parts
  const bright=()=>o.parts.filter(a=>a.mat===MAT.GLOW&&a.s.x===1&&a.s.y>.25).length
  assert.equal(bright(),5)
  districts.cut('central','water')
  lamps.step()
  assert.equal(bright(),4)
  assert.notEqual(o.parts,full)
  districts.cut('central','fuel',null,true)
  lamps.step()
  assert.equal(o.parts.filter(a=>a.s.y>1.05&&a.mat===MAT.GLOW).length,2,'crossed out')
  districts.cut('central','roads')
  lamps.step()
  assert.equal(o.parts.filter(a=>a.mat===MAT.GLOW).length,0,'a fallen district is dark')
  const [other]=of('docks')
  other.uprooted(other)
  assert.equal(shining(other),0,'and so is a post that lies in the street')
})

test('nine in ten of the people and drivers of a fallen district are gone for good',()=>{
  const {arena}=posts(),d=arena.districts.of('docks'),{left,top}=d.box,asleep=Array.from({length:100},(_,id)=>({id})),forgone=[]
  const waiting=Array.from({length:60},(_,serial)=>({serial,speed:9,x:serial<50?left+20:0,z:top+30}))
  arena.cars=[]
  arena.city.towers=[]
  arena.crowd={time:0,eye:vec(0,0,0),people:[],evacuation:new Map(),districts:[{area:{id:'docks'},missing:80},{area:{id:'fort'},missing:80}],
    sleep:{desert(box,goes){for(let i=asleep.length-1;i>=0;i--)if(goes(asleep[i]))asleep.splice(i,1)}},exodus:{district(){}}}
  arena.trafficGrid={around:{waiting},balance:{forgo:(...p)=>forgone.push(p)},shut:null}
  const exodus=new DistrictExodus(arena)
  exodus.leave(d)
  for(let i=0;i<3;i++)exodus.step()
  assert.equal(asleep.length,10)
  assert.deepEqual(arena.crowd.districts.map(d=>d.missing),[8,80])
  assert.equal(waiting.length,15,'five who stay, and ten from elsewhere')
  assert.equal(forgone.length,45)
  const {shut}=arena.trafficGrid
  assert.ok(shut(0,-12,0)&&!shut(0,-9,0)&&!shut(0,1,0),'only its inner streets are shut')
})

test('no driver turns into the inner streets of a fallen district while another way is open',()=>{
  const grid={net:null,shut:null,shunned:false,cutouts:[]},drive=serial=>{
    const car={axis:0,sign:1,street:streetAt(0,0),serial,speed:10,s:vec(1.8,1.4,4.4),p:vec(-1.75,.7,-40),q:{x:0,y:0,z:0,w:1}}
    return planTurn(car,-40,'x',0,grid)??'on'
  }
  const ways=()=>new Set(Array.from({length:40},(_,i)=>{const way=drive(i);return way==='on'?way:way.sign}))
  assert.ok(ways().size>1)
  grid.shut=(axis,line,n)=>axis===0&&line===0&&n>=0||axis===1&&n>=0
  assert.deepEqual([...ways()],[-1])
  grid.shut=()=>true
  assert.ok(ways().size>1,'shut in on all sides he drives on')
  assert.equal(grid.shunned,false)
})
