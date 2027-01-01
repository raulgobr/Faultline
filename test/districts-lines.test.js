import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics} from '../src/game/physics.js'
import {createSystems,hearSystems} from '../src/game/systems.js'
import {vec} from '../src/game/common.js'
import {CAUSES,OLD_MAIN} from '../src/game/districts-causes.js'

await Physics.ready()
const dt=1/60,BLAST=9.6

// The city with its systems and a player far above it. Only what the districts need goes on.
function city(areas=true){
  const news=[],arena=new Arena('free',(kind,p,size,dir,obj)=>{
    if(kind==='notice')news.push(obj.text+' / '+obj.sub)
    if(arena.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas})
  createSystems(arena,{eye:vec(0,300,0)})
  test.after(()=>arena.dispose())
  const {districts,power,structures}=arena
  const pass=seconds=>{for(let i=0;i<seconds*60;i++){arena.time+=dt;power.step();districts.step()}}
  return {arena,districts,power,structures,
    pass,
    state:(id,line)=>districts.of(id).lines.find(l=>l.id===line).state,
    lit:id=>{
      const {all}=districts.watch.blocks.get(districts.of(id))
      return all.filter(c=>power.cells[c]).length/all.length
    },
    // What the player has read since the last time, once everything has been told.
    told(){pass(3);return news.splice(0)}}
}
const whole=city()

test('each of the 18 districts can fall by what stands in it',()=>{
  const {districts}=whole,{rows}=districts.watch
  assert.equal(rows.length,CAUSES.length,'every row finds its things in the city')
  // Blocks that are dark and mains that break count everywhere.
  const near=(d,line)=>line==='power'||line==='water'||rows.some(r=>r.district===d&&r.line===line)
  for(const d of districts.list)assert.ok(d.heart||d.lines.filter(l=>near(d,l.id)).length>=d.needs,d.name)
})

test('two cranes and the bridge take Ironside Docks, and it stays dark and dry',()=>{
  const {arena,districts,structures,state,lit,pass,told}=whole,docks=districts.of('docks'),p=districts.middle(docks)
  const [one,two]=structures.list.filter(s=>s.area==='docks'&&/^CRANE/.test(s.name))
  one.down=true
  pass(1)
  assert.equal(state('docks','power'),'on','one crane is not enough')
  two.down=true
  assert.deepEqual(told(),['Ironside Docks without power / One more line and it falls'])
  assert.ok(lit('docks')<.2&&!docks.down&&!districts.dry(p))
  arena.bridges.find(b=>b.k===1).roadOpen=false
  assert.deepEqual(told(),['Ironside Docks has fallen / Dark and empty. They lose you there twice as fast.'])
  assert.ok(docks.down&&districts.hides(p)&&districts.dry(p))
  assert.equal(districts.mend('docks','power'),false)
  pass(300)
  assert.equal(lit('docks'),0,'no block has light again, and no generator runs')
})

test('a repair brings the light back, the wreck does not take it again, and one blast on the place does',()=>{
  const {arena,districts,power,state,lit,pass,told}=whole
  power.lose(power.sources.find(s=>s.name?.includes('Northbank')))
  assert.deepEqual(told(),['Northbank without power / One more line and it falls'])
  assert.ok(lit('north')<.2)
  districts.mend('north','power')
  assert.deepEqual(told(),['Northbank has power again / Two more lines and it falls'])
  assert.equal(lit('north'),1)
  const {p}=districts.of('north').lines.find(l=>l.id==='power')
  arena.emit('blast',p.clone().add(vec(40)),BLAST)
  pass(1)
  assert.equal(state('north','power'),'on')
  arena.emit('blast',p.clone().add(vec(4)),BLAST)
  assert.equal(state('north','power'),'cut')
})

test('three broken hydrants cut the water and the next gives none, and one blast breaks the old main',()=>{
  const {arena,districts,state,told}=whole,{utilities}=arena
  const [next,...three]=arena.objects.filter(o=>o.kind==='hydrant'&&districts.at(o.p.x,o.p.z)?.id==='central').slice(0,4)
  told()
  for(const o of three){
    assert.equal(state('central','water'),'on')
    o.uprooted(o)
  }
  assert.deepEqual(told(),['Breakwater without water / Two more lines and it falls'])
  const {length}=utilities.jets
  next.uprooted(next)
  assert.equal(utilities.jets.length,length)
  arena.emit('blast',OLD_MAIN.p,BLAST)
  assert.equal(state('oldtown','water'),'cut')
})

test('a crater across the pass road cuts it, one at its edge leaves room',()=>{
  const {arena,state,pass}=whole
  const dig=(x,z)=>{
    const p=vec(x,0,z)
    arena.excavate(arena.craters.hit(p,17),p)
    pass(1)
  }
  dig(175,-1200)
  assert.equal(state('highmoor','roads'),'on')
  dig(168,-1240)
  assert.equal(state('highmoor','roads'),'cut')
})

test('with half of its floors on the ground a district falls as well',()=>{
  const {districts,pass}=whole,cargo=districts.of('cargo'),{towers}=districts.watch.houses.get(cargo)
  for(const b of towers)if(cargo.fallen*2<cargo.floors){
    assert.ok(!cargo.down)
    b.rows.length=0
    pass(1)
  }
  assert.equal(cargo.why,'floors')
})

test('a transformer takes the power of its quarter for good, and three of them that of everybody',()=>{
  const {arena,districts,structures,state,pass,told}=city(['power','oldtown','pier','docks']),{plant}=arena
  const burst=i=>{
    const m=plant.bank.ids.get('tank#'+i)
    structures.strike(m,1e6,m.p.clone(),vec(-1))
    structures.dismount(m)
    plant.step(dt)
  }
  const powers=()=>districts.list.flatMap(d=>d.lines.filter(l=>l.id==='power').map(l=>d.id+' '+l.state)).join()
  burst(0)
  assert.deepEqual(told(),['No more power for the east / Three districts stay dark for good'])
  assert.equal(powers(),'central on,north on,docks on,power on,oldtown dead,pier dead')
  burst(1)
  burst(2)
  const [message,...rest]=told()
  assert.ok(message.startsWith('Power is dead in the whole city / ')&&!rest.length)
  assert.ok(districts.list.every(d=>d.lines.every(l=>l.id!=='power'||l.state==='dead')))
  assert.equal(districts.of('power').why,'heart')
  pass(1)
  assert.equal(state('central','water'),'on')
})
