import test from 'node:test'
import assert from 'node:assert/strict'
import {Arena} from '../src/game/arena.js'
import {Physics,stepSize as dt} from '../src/game/physics.js'
import {hearSystems} from '../src/game/systems.js'
import {createStructures} from '../src/game/steelwork.js'
import {createCharges} from '../src/game/charges.js'
import {createQuarry} from '../src/game/areas/quarry-works.js'
import {CRATE,HEAPS,PIT,SHELTER} from '../src/game/areas/quarry-plan.js'
import {survey} from '../src/game/corridor.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {Person} from '../src/game/crowd-person.js'
import {vec} from '../src/game/common.js'

await Physics.ready()

// Greyrock Quarry with its structures and its own system, and somebody who looks on.
function pit(t,eye=vec(930,3,-1480)){
  const heard=[],player={eye,velocity:vec(),craft:null}
  const arena=new Arena('free',(kind,p,size,dir,obj)=>{
    heard.push({kind,p,size,obj})
    if(arena?.listeners)hearSystems(arena,kind,p,size,dir,obj)
  },false,{areas:['quarry']})
  t.after(()=>arena.dispose())
  for(const car of [...arena.cars])arena.remove(car)
  arena.structures=createStructures(arena)
  arena.charges=createCharges(arena,player)
  arena.quarry=createQuarry(arena,player)
  arena.systems=[arena.structures,arena.charges,arena.quarry]
  arena.listeners=arena.systems.filter(a=>a.event)
  const input={origin:eye,dir:vec(0,0,-1)}
  return {arena,player,heard,quarry:arena.quarry,count:kind=>heard.filter(a=>a.kind===kind).length,
    step(seconds){for(let i=Math.round(seconds/dt);i>0;i--)arena.step(dt,input)},
    // Only the quarry itself, without the rest of the city: minutes pass in a moment.
    alone(seconds,each=1/20){for(let i=Math.round(seconds/each);i>0;i--){arena.time+=each;arena.quarry.step(each)}},
    role:name=>arena.structures.list.filter(s=>s.def.role===name)}
}

test('the quarry and its cement works stay within what one district may cost',t=>{
  const {arena,role}=pit(t),own=arena.structures.list.filter(s=>s.area==='quarry'),members=own.flatMap(s=>s.members)
  assert.ok(own.length<=40,`${own.length} structures`)
  assert.ok(members.length<=500,`${members.length} members`)
  assert.ok(arena.city.towers.filter(b=>b.area==='quarry').length<=14)
  assert.ok(arena.city.parked.filter(a=>a.area==='quarry').length<=10)
  const top=Math.max(...role('preheater')[0].members.flatMap(m=>m.shapes.map(h=>h.p.y+h.s.y/2)))
  assert.ok(top>=60&&top<80,`the preheater tower ends at ${top} m`)
  assert.equal(role('kiln')[0].members.filter(m=>/^kiln/.test(m.id)).length,4)
  assert.ok(role('rock').flatMap(s=>s.members).filter(m=>m.standing).length>200,'the face stands')
})

test('a slab that loses its hold tumbles down as boulders and leaves a heap that stays',t=>{
  const {arena,quarry,role,step,count}=pit(t),row=role('rock').flatMap(s=>s.members).filter(m=>m.id.startsWith('n0#'))
  const slab=row[Math.floor(row.length/2)]
  arena.structures.strike(slab,1e5,slab.p.clone())
  step(.2)
  const stones=[...arena.rubble].filter(o=>o.boulder)
  assert.equal(stones.length,6)
  assert.ok(stones.every(o=>o.mass>15),'boulders, not chips')
  assert.equal(count('quarryFall'),1)
  step(4)
  const [heap]=quarry.falls.heaps
  assert.ok(heap?.s?.members[0].standing,'no heap at the foot of the face')
  const hit=arena.physics.ray(heap.p.clone().setY(30),vec(0,-1,0),60)
  assert.ok(hit?.obj===heap.s.members[0]&&hit.p.y>1,'nobody can stand on it')
  assert.ok(survey(arena).list.some(o=>o.a===heap.s),'drivers do not see it')
  assert.ok(quarry.falls.fresh.length===1,'no fresh rock behind it')
})

test('an explosion at the foot of a gravel heap makes it slide, one at its tip does not',t=>{
  const {arena,quarry,step}=pit(t),{x,z,r}=HEAPS[1],heap=quarry.heaps.list[1],height=()=>{
    const hit=arena.physics.ray(vec(heap.x,40,heap.z),vec(0,-1,0),60)
    return hit?.obj===heap.m?hit.p.y:0
  }
  const before=height()
  assert.ok(before>5)
  arena.emit('blast',vec(x,before+1,z),5)
  assert.ok(heap.from===null&&heap.m.standing)
  arena.emit('blast',vec(x+r,1,z),6)
  assert.ok(!heap.m.standing,'it lets go at once')
  step(2)
  assert.ok(heap.from===null&&heap.m.standing,'it lies still again')
  assert.ok(height()<before*.9&&height()>before*.35,`${before} m, now ${height()} m`)
  assert.ok(heap.wide>1.05&&heap.x>x+.2,'it has run out to the side of the blast')
  const bay=quarry.heaps.list.at(-1)
  arena.emit('blast',vec(bay.x,1,bay.z+bay.r),6)
  assert.ok(!bay.m.standing,'the heaps in the bays slide as well')
  // A second slide is shown from the size that the first one has left behind.
  const shown=()=>{let w=0;quarry.heaps.draw({moving:{parts:list=>{w=Math.max(w,list[0].s.x)}}});return w}
  assert.ok(shown()>0)
  step(2)
  arena.emit('blast',vec(bay.x,1,bay.z+bay.r),6)
  step(.1)
  const first=shown()
  step(1)
  assert.ok(shown()>first*1.01,`${first} m wide, then ${shown()} m`)
})

test('the upper one of two stone blocks falls when the lower one is knocked away',t=>{
  const {arena,role,step}=pit(t),s=role('blocks')[0],below=s.ids.get('r0-0'),above=s.ids.get('r0-0-up'),other=s.ids.get('r0-1-up')
  assert.ok(above.standing&&other.standing)
  arena.structures.strike(below,1e5,below.p.clone())
  step(.5)
  assert.ok(!above.standing&&other.standing)
})

test('trucks are loaded by the excavator, climb to the hopper and tip, as long as there is current',t=>{
  const {arena,quarry,heard,alone}=pit(t)
  quarry.blasting.at=1e9
  alone(150)
  const tips=heard.filter(a=>a.kind==='quarryTip'&&a.obj?.kind==='dumper')
  assert.ok(tips.length>=1,'nothing was tipped')
  assert.ok(tips.every(a=>a.p.y>6&&Math.hypot(a.p.x-893,a.p.z+1500)<25),'not at the hopper')
  assert.ok(heard.filter(a=>a.kind==='quarryTip').length-tips.length>=4,'four buckets fill a truck')
  const still=()=>[quarry.shift,quarry.spin,quarry.digger.t,...quarry.haul.trucks.map(a=>a.at)]
  arena.power={lit:()=>false}
  alone(8)
  const now=still()
  alone(5)
  assert.deepEqual(still(),now)
  arena.power=null
  alone(1)
  assert.notDeepEqual(still(),now)
})

test('the crate by the store holds six more charges, and only once',t=>{
  const {arena,player,step,heard}=pit(t),before=arena.charges.limit
  step(.1)
  assert.equal(arena.charges.limit,before)
  player.eye.set(CRATE.x+1,1.9,CRATE.z)
  step(.1)
  assert.equal(arena.charges.limit,before+6)
  assert.ok(heard.some(a=>a.kind==='notice'&&/six more/i.test(a.obj?.text??'')))
  step(.3)
  assert.equal(arena.charges.limit,before+6)
})

test('workers near the charges go behind the shelter when the siren sounds',t=>{
  const {arena,quarry,alone}=pit(t),man=(x,z,more={})=>Object.assign(new Person({now:10}),{p:vec(x,.2,z),role:'civilian',...more})
  const near=man(960,-1545),runs=man(955,-1550,{panic:4}),far=man(800,-1450)
  arena.crowd={time:10,people:[],nearby(p,r,see){for(const a of [near,runs,far])if(Math.hypot(a.p.x-p.x,a.p.z-p.z)<r)see(a)}}
  quarry.blasting.at=.01
  alone(1)
  assert.equal(quarry.blasting.state,'warn')
  assert.equal(near.spotAct,MOOD.SHELTERING)
  assert.ok(Math.hypot(near.spot.x-SHELTER.x,near.spot.z-SHELTER.z)<8&&near.covered>30)
  const charge=quarry.blasting.charges[0].p,away=vec(SHELTER.x,0,SHELTER.z).sub(charge).setY(0).normalize()
  assert.ok(near.spot.clone().sub(vec(SHELTER.x,0,SHELTER.z)).setY(0).dot(away)>1,'on the wrong side of it')
  assert.ok(!runs.spot&&!far.spot)
  arena.crowd=null
})

test('nothing of the quarry stands on a road around it, and no belt has its legs inside of a building',t=>{
  const {arena,role}=pit(t),roads=[[720.5,735.5,'x'],[832.5,847.5,'x'],[1000.5,1015.5,'x'],[-1631.5,-1616.5,'z'],[-1407.5,-1392.5,'z']]
  const on=(x,z)=>roads.find(([a,b,axis])=>axis==='x'?x>a+.05&&x<b-.05&&z>-1631&&z<-1400:z>a+.05&&z<b-.05&&x>728&&x<1008)
  const own=arena.city.props.filter(o=>['sign','fence','boulder','barrel','tyre','cone'].includes(o.kind)&&o.p.x>716&&o.p.x<1030&&o.p.z>-1640&&o.p.z<-1400)
  assert.ok(own.length>100)
  const wrong=own.filter(o=>on(o.p.x,o.p.z)).map(o=>`${o.kind} ${o.p.x.toFixed(1)},${o.p.z.toFixed(1)}`)
  assert.deepEqual(wrong.slice(0,6),[])
  const feet=role('belt').flatMap(s=>s.members).filter(m=>/Leg/.test(m.id)).flatMap(m=>m.parts.filter(a=>a.p.y<.5).map(a=>({id:m.id,x:a.p.x,z:a.p.z})))
  assert.ok(feet.length>=24)
  const others=arena.structures.list.filter(s=>s.area==='quarry'&&s.def.role!=='belt').flatMap(s=>s.members)
  for(const f of feet){
    assert.ok(!on(f.x,f.z),`${f.id} stands on a road`)
    const inside=others.find(m=>m.shapes.some(h=>[2,7,13,19].some(y=>{
      const d=vec(f.x,y,f.z).sub(m.structure.p).sub(h.p).applyQuaternion(h.q.clone().invert())
      return Math.abs(d.x)<h.s.x/2&&Math.abs(d.y)<h.s.y/2&&Math.abs(d.z)<h.s.z/2
    })))
    assert.ok(!inside,`${f.id} stands inside of ${inside?.structure.name}`)
  }
})

test('the countdown is only told in the pit, and goes on when the player comes back',t=>{
  const {quarry,player,alone}=pit(t),told=()=>{let n=0;quarry.marks(()=>n++);return n+(quarry.hud()?1:0)}
  quarry.blasting.at=.01
  alone(3)
  assert.equal(told(),2)
  player.eye.set(0,2,0)
  alone(1)
  const {left}=quarry.blasting
  alone(5)
  assert.equal(told(),0)
  assert.equal(quarry.blasting.left,left)
  player.eye.set(930,3,-1480)
  alone(3)
  assert.ok(told()===2&&quarry.blasting.left<left)
})

test('the pit has room for the trucks: their way stays clear of everything that stands there',t=>{
  const {arena,quarry}=pit(t),down=vec(0,-1,0)
  for(const o of quarry.haul.trucks)arena.physics.remove(o.u)
  for(let i=0;i<quarry.haul.road.length;i+=3){
    const a=quarry.haul.road[i],hit=arena.physics.ray(vec(a.x,a.y+5.2,a.z),down,9)
    assert.ok(hit&&Math.abs(hit.p.y-a.y)<.5,`${hit?.obj.name??hit?.obj.kind} at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}: ${hit?.p.y.toFixed(1)} m instead of ${a.y.toFixed(1)}`)
    assert.ok(a.x>PIT.x0&&a.x<PIT.x1&&a.z>PIT.z0&&a.z<PIT.z1)
  }
})
