import test from 'node:test'
import assert from 'node:assert/strict'
import {vec} from '../src/game/common.js'
import {cell} from '../src/game/crowd-grid.js'
import {MOOD} from '../src/game/crowd-mood.js'
import {inView} from '../src/game/spawn-sight.js'
import {FallPose} from '../src/game/crowd-pose.js'
import {RAISED} from '../src/game/medic-gear.js'
import {rescueScene} from './helpers/rescue-scene.js'
import {blame} from '../src/game/score.js'

const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// Somebody is hurt, and an ambulance stands there with both medics outside.
function onScene(s,a){
  s.run(.2)
  if(a)s.wound(a,true)
  assert.ok(s.run(40,()=>s.medics.crews[0]?.lead)<Infinity)
  assert.equal(s.paramedics.length,2)
  return s.medics.crews[0]
}

test('MEDICS-02 no ambulance and no work for the medics while nobody is hurt',()=>{
  const s=rescueScene()
  for(let i=0;i<6;i++)s.walker(8,40+i*9)
  s.arena.emit('blast',vec(300,0,300),3)
  s.run(25)
  assert.ok(!s.ambulances.length&&!s.medics.sites.length&&!s.medics.crews.length&&!s.medics.gear.length)
  let looked=0
  s.medics.look=()=>{looked++}
  s.run(3)
  assert.equal(looked,0)
})

test('MEDICS-03 an ambulance comes by itself without a single star',()=>{
  const s=rescueScene()
  s.walker(-8,60)
  const a=s.walker(8,66)
  s.run(.2)
  s.kill(a)
  assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
  const [u]=s.ambulances
  assert.ok(!inView(s.arena,u.p,1.5,u)&&u.speed>8)
  const took=s.run(25,()=>u.stopped)
  assert.ok(s.arena.time>8&&s.arena.time<20&&took<Infinity)
  assert.ok(flat(u.p,a.p)<40)
  assert.equal(s.response.level,0)
  s.run(2)
  assert.equal(s.paramedics.length,2)
})

test('MEDICS-04 someone who can walk is treated and goes along to the ambulance',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.wound(a)
  let treated=0,together=0
  assert.ok(s.run(110,()=>{
    if(s.paramedics.some(m=>m.mood===MOOD.TREATING&&flat(m.p,a.p)<1.4))treated++
    if(a.escort&&flat(a.escort.p,a.p)<1)together++
    return s.score.rescued
  })<Infinity)
  assert.ok(treated>200&&together>60)
  assert.ok(!s.crowd.people.includes(a)&&!a.dead&&s.score.injured===0)
  assert.equal(s.events.filter(e=>e==='stretcher').length,0)
})

test('MEDICS-05 someone who cannot is wheeled through the rear doors by both of them',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(60,()=>crew.litter?.load)<Infinity)
  // It is the same person, on the deck of the stretcher under the blanket.
  assert.ok(crew.rider===a&&a.carried===crew.litter&&s.crowd.people.includes(a)&&a.injury.treated)
  const head=a.ragdoll.body.p.subarray(45),{deck}=crew.litter
  assert.ok(Math.hypot(head[0]-deck.p.x,head[2]-deck.p.z)<.85&&head[1]>deck.p.y+.2)
  assert.ok(crew.angle>1.8,'the doors are open')
  let carried=0
  assert.ok(s.run(60,()=>{
    const {litter,lead,mate}=crew
    if(crew.job===crew.roll&&flat(lead.p,litter.p)<1.7&&flat(mate.p,litter.p)<1.9)carried++
    return s.score.rescued
  })<Infinity)
  assert.ok(carried>60)
  assert.ok(flat(crew.litter.p,crew.u.p)<2&&flat(a.p,crew.u.p)<2&&s.events.filter(e=>e==='stretcher').length===3)
  // Once the doors are shut there is nobody left in the street.
  assert.ok(s.run(20,()=>crew.phase===crew.leaving)<Infinity&&!s.crowd.people.includes(a))
})

test('MEDICS-06 the dead are covered with a sheet and collected later',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.kill(a)
  assert.ok(s.run(60,()=>s.medics.sheets.length)<Infinity)
  assert.ok(!s.crowd.people.includes(a)&&flat(s.medics.sheets[0].p,a.p)<.4)
  assert.ok(s.run(120,()=>!s.medics.sheets.length)<Infinity)
  assert.equal(s.score.rescued,0)
  assert.equal(s.score.fatalities.civilian,1)
})

test('MEDICS-07 with everybody aboard it closes its doors and drives away',()=>{
  const s=rescueScene(),crew=onScene(s,s.walker(8,66)),{u}=crew,from=u.p.clone()
  assert.ok(s.run(120,()=>crew.phase===crew.leaving)<Infinity)
  assert.ok(s.score.rescued===1&&s.paramedics.length===0&&crew.angle<.03)
  assert.equal(s.medics.gear.length,0)
  assert.ok(s.run(40,()=>flat(u.p,from)>60)<Infinity)
  // It never vanishes in front of the player.
  s.run(60,()=>!s.arena.objects.includes(u))
  assert.ok(s.arena.objects.includes(u)||!inView(s.arena,u.p,1.5,u))
})

test('MEDICS-08 they duck and run from a blast and come back when it is quiet',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(30,()=>crew.lead.act===MOOD.TREATING)<Infinity)
  const before=crew.lead.p.clone()
  s.arena.emit('blast',a.p.clone().add(vec(9,0,-9)),4)
  s.run(3)
  assert.ok(crew.hiding&&crew.lead.act!==MOOD.TREATING&&flat(crew.lead.p,before)>3)
  assert.equal(s.score.rescued,0)
  s.run(1)
  assert.ok(crew.hiding)
  assert.ok(s.run(100,()=>s.score.rescued)<Infinity)
  assert.ok(!crew.hiding&&s.arena.time>10)
})

test('MEDICS-09 when one of them is shot the other drives off, and nobody shoots back',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a),{lead,u}=crew
  s.kill(lead)
  assert.equal(s.score.fatalities.medic,1)
  assert.ok(s.run(25,()=>crew.phase===crew.leaving)<Infinity)
  assert.ok(s.score.rescued===0&&s.paramedics.length===0)
  const calls=s.medics.crews.length
  s.run(20)
  assert.ok(s.medics.crews.length<=calls,'nobody else comes for a while')
  assert.ok(!s.events.includes('enemyShot')&&u.hp>0)
})

test('MEDICS-10 an ambulance can be destroyed on the way, and another one is sent',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.wound(a,true)
  assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
  const [u]=s.ambulances,points=s.response.points
  s.response.damage(u,u.p.clone(),500)
  assert.equal(s.score.counts.ambulance,1)
  assert.ok(s.response.points>points+30)
  s.run(.1)
  assert.ok(!s.ambulances.includes(u)&&!s.medics.crews.some(c=>c.u===u))
  assert.ok(s.run(40,()=>s.score.rescued)<Infinity||s.run(60,()=>s.score.rescued)<Infinity)
})

test('MEDICS-11 whoever dies in a wrecked ambulance was not rescued',()=>{
  const s=rescueScene(),crew=onScene(s,s.walker(8,66))
  assert.ok(s.run(100,()=>s.score.rescued)<Infinity)
  assert.equal(s.score.fatalities.civilian,0)
  s.response.damage(crew.u,crew.u.p.clone(),500)
  s.run(.1)
  assert.ok(s.score.rescued===0&&s.score.fatalities.civilian===1)
})

test('MEDICS-47 whoever dies in an ambulance that a disaster has wrecked raises no star',()=>{
  for(const unpaid of [true,false]){
    const s=rescueScene(),crew=onScene(s,s.walker(8,66))
    assert.ok(s.run(100,()=>s.score.rescued)<Infinity)
    s.response.points=0
    blame(s.arena,unpaid,()=>s.response.damage(crew.u,crew.u.p.clone(),500))
    s.response.points=0
    s.run(.1)
    assert.equal(s.score.fatalities.civilian,1)
    assert.equal(s.response.points>0,!unpaid)
  }
})

test('MEDICS-12 three ambulances and six paramedics are the limit',()=>{
  const s=rescueScene(),folk=[]
  for(let i=0;i<24;i++)folk.push(s.walker(i%2?8+i%3:-8-i%3,38+i*2.4))
  s.run(.2)
  folk.forEach((a,i)=>i%2?s.kill(a):s.wound(a,i%4===0))
  let most=0,medics=0
  s.run(90,()=>{
    most=Math.max(most,s.ambulances.length)
    medics=Math.max(medics,s.paramedics.length)
  })
  assert.ok(most===3&&medics===6,`${most} ${medics}`)
  assert.ok(s.score.rescued>=3)
})

test('MEDICS-13 they wait for a leaning building and keep away from flames',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  const tower={x:26,z:66,w:20,d:20,top:60}
  const section={kind:'falling',tower,materialVolume:900,s:vec(20,20,20),p:vec(26,9,66)}
  s.arena.falling.push(section)
  s.crowd.event('collapse',vec(20,30,66),14,vec(-1,0,0),section)
  s.run(.2)
  s.kill(a)
  s.run(12)
  assert.ok(s.crowd.danger.zones[0].leanUntil>s.arena.time)
  assert.equal(s.ambulances.length,0)

  const f=rescueScene(),b=f.walker(8,66),fire={p:vec(6,1,66),r:2,life:900}
  f.arena.fx.fires.push(fire)
  f.run(.2)
  f.kill(b)
  assert.ok(f.run(40,()=>f.ambulances[0]?.stopped)<Infinity)
  assert.ok(flat(f.ambulances[0].p,fire.p)>9)
})

test('MEDICS-14 they walk round a car that stands between them and the patient',()=>{
  const s=rescueScene(),dead=s.walker(8,66)
  s.run(.2)
  s.kill(dead)
  const crew=onScene(s),{u}=crew,z=u.p.z+3.9
  const car={kind:'car',vehicle:true,p:vec(4.95,.7,z),s:vec(1.9,1.4,4.6),q:u.q.clone(),v:vec(),
    axis:0,sign:-1,velocity:0,serial:1}
  s.arena.cars.push(car)
  s.wound(s.walker(8.1,z),true)
  let through=0
  const inside=p=>Math.abs(p.x-car.p.x)<.95&&Math.abs(p.z-car.p.z)<2.3
  const took=s.run(90,()=>{
    for(const m of s.paramedics)if(inside(m.p))through++
    if(crew.litter)for(const k of [-1,0,1])if(inside(crew.litter.at(0,k,vec())))through++
    return s.score.rescued
  })
  assert.ok(took<75&&through===0,`${took} ${through}`)
})

test('MEDICS-15 a patient who is shot on the stretcher falls off it and gets a sheet',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(60,()=>crew.job===crew.roll&&crew.rider===a)<Infinity)
  const {litter}=crew
  s.crowd.kill(a,vec(1,0,0),2)
  s.run(1)
  assert.ok(!crew.rider&&!litter.load&&!litter.rider&&!a.carried)
  assert.ok(s.run(60,()=>s.medics.sheets.length)<Infinity)
  assert.ok(s.score.rescued===0&&!s.crowd.people.includes(a))
})

test('MEDICS-16 a stretcher left behind under fire is fetched by the next crew',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(60,()=>crew.job===crew.roll&&crew.rider===a)<Infinity)
  s.kill(crew.mate)
  s.run(1)
  const [stray]=s.medics.strays
  assert.ok(stray&&stray.rider===a&&a.carried===stray.litter&&!a.dead)
  assert.ok(s.run(140,()=>s.score.rescued)<Infinity)
  assert.ok(!s.medics.strays.length&&s.score.fatalities.medic===1)
})

// Close to the player a badly hurt person is a body of joints, and the crowd
// puts them back on its hips on every step.
test('MEDICS-17 a patient with joints gets onto the stretcher in front of the player',()=>{
  const s=rescueScene(vec(2,3,90)),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(a.ragdoll&&a.injury.severity===3)
  assert.ok(s.run(60,()=>crew.job===crew.lift)<Infinity)
  // Nobody is dragged about, and nobody jumps onto the deck.
  const hip=()=>a.ragdoll.body.p.slice(0,3)
  let before=hip(),furthest=0
  const took=s.run(12,()=>{
    const now=hip()
    furthest=Math.max(furthest,Math.hypot(now[0]-before[0],now[1]-before[1],now[2]-before[2]))
    before=now
    return crew.job===crew.roll
  })
  assert.ok(took<9&&a.carried===crew.litter,`${took}`)
  assert.ok(furthest<.09,`${furthest}`)
  assert.ok(s.run(60,()=>s.score.rescued)<Infinity&&!a.dead)
})

test('MEDICS-18 treatment stops the bleeding, however long the stretcher takes',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(60,()=>crew.job===crew.fetch)<Infinity)
  assert.ok(a.injury.treated&&a.injury.bleeding===0)
  // Longer than somebody waits who was only helped by a passer-by.
  crew.medics.crews.length=0
  s.run(45)
  // They still lie there and wait, and have not got up by themselves.
  assert.ok(!a.dead&&a.injury.severity===3&&s.crowd.wounded.includes(a))
})

test('MEDICS-19 a crew climbs out of an overturned ambulance and helps on foot',()=>{
  const s=rescueScene(),a=s.walker(8,66),b=s.walker(8,60)
  s.run(.2)
  s.wound(a,true)
  s.kill(b)
  assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
  const [u]=s.ambulances
  assert.ok(s.run(25,()=>flat(u.p,a.p)<32)<Infinity&&!u.stopped)
  // Rammed: the solver has it now, and it comes to rest on its side.
  Object.assign(u,{route:null,dislodged:true,stopped:false})
  u.q.setFromAxisAngle(vec(0,0,1),Math.PI/2)
  assert.ok(s.run(8,()=>s.paramedics.length===2)<Infinity)
  const crew=s.medics.crews.find(c=>c.u===u)
  for(const m of s.paramedics)assert.ok(Math.abs(m.p.x-u.p.x)>1.5)
  assert.ok(s.run(40,()=>a.injury.treated)<Infinity&&crew.lead.p.distanceTo(a.p)<2)
  // The next ambulance has the stretcher. The first one does not count any more.
  assert.ok(s.run(150,()=>s.score.rescued)<Infinity)
  assert.ok(!a.dead&&!s.response.units.includes(u)&&!s.medics.crews.includes(crew))
})

test('MEDICS-20 an ambulance that gets nowhere does not keep its place for ever',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.kill(a)
  assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
  const [u]=s.ambulances
  // Nothing moves it any more, as if it were on the deck of a ship.
  u.aboard=true
  const took=s.run(90,()=>!s.medics.crews.some(c=>c.u===u&&c.phase===c.coming))
  assert.ok(took>30&&took<75,`${took}`)
})

test('MEDICS-21 a patient who gets up and runs does not leave the crew waiting',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.wound(a)
  const crew=onScene(s)
  assert.ok(s.run(40,()=>crew.job===crew.tend&&a.act&&flat(crew.lead.p,a.p)<1.5)<Infinity)
  s.crowd.alarm(a,crew.lead.p)
  assert.ok(!a.act&&a.panic>0)
  s.run(2)
  assert.ok(crew.patient!==a&&!crew.lead.partner&&!a.partner)
  // They look after whoever else there is, and drive off in the end.
  assert.ok(s.run(60,()=>crew.phase===crew.leaving)<Infinity)
})

test('MEDICS-22 nobody waits for the stretcher of an ambulance that is gone',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a),{u}=crew
  assert.ok(s.run(60,()=>crew.job===crew.fetch)<Infinity&&a.carried)
  s.response.units.splice(s.response.units.indexOf(u),1)
  s.run(.1)
  assert.ok(crew.done&&!a.carried&&!a.partner&&!crew.lead.goal)
  assert.ok(s.run(140,()=>s.score.rescued)<Infinity&&!a.dead)
})

test('MEDICS-23 a bump down the street does not send them into cover, a heavy one does',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a),{u}=crew
  const beside=vec(u.p.x-20,.5,u.p.z+18)
  s.arena.emit('impact',beside,1.3)
  s.run(.1)
  assert.ok(!crew.hiding)
  s.arena.emit('impact',beside,5)
  s.run(.1)
  assert.ok(crew.hiding)
})

test('MEDICS-24 an ambulance drives to somebody who can still be saved first',()=>{
  const s=rescueScene()
  // Five calls from one end of the block, and a single one from the other.
  const gone=[88,90,92,94,96].map(z=>s.walker(8,z)),a=s.walker(8,36)
  s.run(.2)
  for(const b of gone)s.kill(b)
  s.wound(a,true)
  const {u}=onScene(s)
  assert.ok(flat(u.p,a.p)<30,`${flat(u.p,a.p)}`)
  assert.ok(s.run(120,()=>s.score.rescued)<Infinity&&!a.dead)
})

test('MEDICS-25 whoever lies on an abandoned stretcher gets help or gets up',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(60,()=>crew.job===crew.roll&&crew.rider===a)<Infinity)
  s.kill(crew.mate)
  s.run(60,()=>crew.done)
  // Long after the last call the place is still on the list.
  s.medics.sites.length=0
  s.run(1)
  assert.ok(s.medics.sites.some(q=>q.hurt===1&&flat(q.p,a.p)<30))
  // Nobody can come.
  s.medics.call=()=>false
  assert.ok(s.run(150,()=>!a.carried)<Infinity)
  assert.ok(s.run(12,()=>a.injury?.severity!==3&&a.down<=0)<Infinity&&!a.dead)
})

test('MEDICS-26 paramedics take over from a passer-by, and the patient waits for them',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.wound(a,true)
  assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
  // On its way, but slower than anybody waits who thinks that nobody comes.
  const [u]=s.ambulances,helper=s.walker(8.7,66.4)
  u.aboard=true
  a.partner=helper
  helper.partner=a
  helper.spot=a.p
  s.run(42)
  assert.ok(a.injury?.severity===3&&a.injury.treated&&a.down>0)
  a.partner=helper
  helper.partner=a
  helper.spot=a.p
  u.aboard=false
  assert.ok(s.run(120,()=>s.score.rescued)<Infinity&&!a.dead&&!helper.partner)
})

test('MEDICS-27 an injured firefighter is bandaged and stays on duty',()=>{
  const s=rescueScene(),u=s.response.deploy('engine',vec(8,0,66))
  // Their own engine does not leave in the meantime.
  const busy=()=>{u.age=0;s.response.alarm=s.arena.time}
  assert.ok(s.run(40,()=>{busy();return u.crew?.length===2})<Infinity)
  const [a]=u.crew
  s.run(1)
  s.wound(a)
  let treated=0
  assert.ok(s.run(60,()=>{
    busy()
    if(s.paramedics.some(m=>m.partner===a&&m.act===MOOD.TREATING&&flat(m.p,a.p)<1.4))treated++
    return treated>200&&!a.partner
  })<Infinity,`${treated}`)
  assert.ok(a.role==='engine'&&a.unit===u&&a.limp<.4&&s.crowd.people.includes(a)&&s.score.rescued===0)
})

test('MEDICS-28 nobody walks through the flank of a car, wherever the patient lies behind it',()=>{
  for(const x of [7.2,7.8,8.5,8.9]){
    const s=rescueScene(),dead=s.walker(8,66)
    s.run(.2)
    s.kill(dead)
    const crew=onScene(s),{u}=crew,z=u.p.z+3.9
    const car={kind:'car',vehicle:true,p:vec(4.95,.7,z),s:vec(1.9,1.4,4.6),q:u.q.clone(),v:vec(),axis:0,sign:-1,velocity:0,serial:1}
    s.arena.cars.push(car)
    s.wound(s.walker(x,z),true)
    let deepest=0
    const depth=p=>Math.min(.95-Math.abs(p.x-car.p.x),2.3-Math.abs(p.z-car.p.z))
    const took=s.run(90,()=>{
      for(const m of s.paramedics)deepest=Math.max(deepest,depth(m.p))
      if(crew.litter)for(const k of [-1,0,1])deepest=Math.max(deepest,depth(crew.litter.at(0,k,vec())))
      return s.score.rescued
    })
    assert.ok(took<75&&deepest<=0,`${x}: ${took} s, ${deepest} m`)
  }
})

test('MEDICS-29 hands are on the bars of the stretcher, and somebody pushes it in',()=>{
  const s=rescueScene(vec(-6,1.7,72)),a=s.walker(8,66),crew=onScene(s,a)
  const hands=m=>s.crowd.capturePose(m,new FallPose(m)).points.filter((p,i)=>i%6===5).map(p=>p.clone().add(m.p).setY(p.y))
  // How far the closest hand of theirs is from the nearest of two bars.
  const gap=(m,end)=>Math.min(...[-1,1].flatMap(side=>{
    const bar=crew.litter.at(side*.27,end*1.18,vec())
    return hands(m).map(p=>Math.hypot(p.x-bar.x,p.z-bar.z,p.y-RAISED-.06))
  }))
  assert.ok(s.run(90,()=>crew.job===crew.roll&&crew.mate.tow===1&&s.arena.time>crew.began+2)<Infinity)
  assert.ok(gap(crew.lead,1)<.17&&gap(crew.mate,-1)<.17,`${gap(crew.lead,1)} ${gap(crew.mate,-1)}`)
  assert.ok(s.run(60,()=>crew.job===crew.load&&crew.slide>.4)<Infinity)
  const {mate,litter:{dir}}=crew
  assert.equal(mate.tow,1)
  assert.ok(mate.face.x*dir.x+mate.face.z*dir.z>.9&&gap(mate,-1)<.2,`${gap(mate,-1)}`)
})

test('MEDICS-30 the arm beside the patient holds them up, not the one across the own back',()=>{
  const s=rescueScene(vec(-6,1.7,72)),a=s.walker(8,66)
  s.run(.2)
  s.wound(a)
  const crew=onScene(s)
  assert.ok(s.run(60,()=>crew.job===crew.walk&&crew.guest?.speed>1)<Infinity)
  s.run(1.5)
  const {lead:m,guest:b}=crew,{points}=s.crowd.capturePose(m,new FallPose(m))
  const side=p=>p.x*(b.p.x-m.p.x)+p.z*(b.p.z-m.p.z)
  for(const i of [3,9])assert.ok(side(points[i])*side(points[i+1])>0,'the elbow stays on the side of its shoulder')
  assert.ok(points.some((p,i)=>i%6===5&&side(p)>.2*flat(b.p,m.p)),'and one hand reaches the patient')
})

test('MEDICS-31 the stretcher finds a place although the patient lies along a wall',()=>{
  for(const z of [54,66,78]){
    const s=rescueScene(vec(-6,1.7,72)),a=s.walker(8,z),crew=onScene(s,a),{x}=a.p
    // The front of a building, a step beyond the patient.
    const b={x:x+6,z,w:10,d:60,rows:[1],top:40},block=s.crowd.blocks.get(cell(x,z))
    s.crowd.blocks.set(cell(x,z),{...block,towers:[b]})
    let inside=0
    const took=s.run(60,()=>{
      if(crew.job===crew.lift&&crew.litter.p.x>x+1)inside++
      return crew.job===crew.roll
    })
    assert.ok(took<34&&!inside,`${z}: ${took} s, ${inside} steps in the wall`)
  }
})

test('MEDICS-32 a crew that had to stop round the corner still gets to them',()=>{
  const s=rescueScene(vec(-6,1.7,72)),dead=s.walker(8,88),b={x:28,z:84,w:30,d:30,rows:[1],top:40}
  s.run(.2)
  s.kill(dead)
  const crew=onScene(s),{blocks}=s.crowd,key=cell(28,84)
  blocks.set(key,{...blocks.get(key),towers:[b]})
  s.arena.physics.ray=(from,dir,far)=>{
    for(let d=0;d<far;d+=.25)
      if(Math.abs(from.x+dir.x*d-b.x)<b.w/2&&Math.abs(from.z+dir.z*d-b.z)<b.d/2)return {obj:{kind:'tower'}}
    return null
  }
  const a=s.wound(s.walker(20,65),true)
  assert.ok(!s.arena.physics.ray(crew.u.p,vec(1,0,0),9)&&crew.u.p.z>74,'the ambulance stands in the other street')
  assert.ok(s.run(50,()=>crew.patient===a&&crew.lead.partner===a)<Infinity,'they go to them')
  assert.ok(s.run(95,()=>s.score.rescued)<Infinity,'and take them along')
})

// Dead for good and out of the crowd, as when more dead lie about than stay.
const takeAway=(s,a)=>{s.kill(a);s.crowd.remove(s.crowd.people.indexOf(a))}
// Somebody lies on the stretcher, and the crew is at this job with them.
function onStretcher(job,more=()=>true){
  const s=rescueScene(vec(-6,1.7,72)),a=s.walker(8,66),crew=onScene(s,a)
  assert.ok(s.run(120,()=>crew.job===crew[job]&&crew.litter?.rider===a&&more(crew))<Infinity)
  return {s,a,crew}
}
const goesOn=(s,crew,a)=>{
  assert.ok(crew.rider!==a&&crew.litter?.rider!==a,'nobody lies on it any more')
  assert.ok(s.run(90,()=>crew.phase===crew.leaving)<Infinity,'and they drive home in the end')
}

test('MEDICS-33 a patient who dies and is taken away while the crew hides',()=>{
  const {s,a,crew}=onStretcher('roll'),noise=()=>s.arena.emit('shoot',crew.u.p.clone(),1)
  noise()
  s.run(1)
  assert.ok(crew.hiding&&crew.litter.rider===a)
  takeAway(s,a)
  for(let i=0;i<3;i++){noise();s.run(1)}
  assert.ok(crew.hiding)
  goesOn(s,crew,a)
})

test('MEDICS-34 a patient who dies inside the ambulance and is covered by another crew',()=>{
  const {s,a,crew}=onStretcher('seek',c=>c.full)
  s.kill(a)
  s.medics.cover(a)
  assert.ok(!s.crowd.people.includes(a)&&s.medics.sheets.length===1)
  s.run(.5)
  goesOn(s,crew,a)
})

test('MEDICS-35 a patient who dies and is taken away at any other moment on the stretcher',()=>{
  for(const [job,more] of [['lift'],['lift',c=>c.litter.load],['gather'],['load',c=>c.slide>.3]]){
    const {s,a,crew}=onStretcher(job,more)
    takeAway(s,a)
    s.run(.5)
    goesOn(s,crew,a)
  }
})

test('MEDICS-36 the crew is attacked in the same instant in which their patient is taken away',()=>{
  const {s,a,crew}=onStretcher('load',c=>c.slide>.3)
  takeAway(s,a)
  crew.u.hp-=50
  s.run(.5)
  assert.ok(crew.fled&&!s.medics.strays.some(o=>o.rider===a||o.litter.rider===a))
  goesOn(s,crew,a)
})

test('MEDICS-37 a stretcher left in the street whose patient is taken away before the next crew has it',()=>{
  const {s,a,crew}=onStretcher('roll')
  crew.flee(s.arena.time)
  const [stray]=s.medics.strays
  assert.ok(stray.rider===a)
  takeAway(s,a)
  s.medics.nextLook=Infinity // nobody has looked after it since
  crew.fled=false
  crew.phase=crew.working
  crew.next=0
  crew.enter(crew.seek,s.arena.time)
  s.run(.1)
  assert.ok(crew.litter===stray.litter,'they take the stretcher')
  assert.ok(!crew.rider&&!crew.litter.rider)
})

test('MEDICS-38 somebody who walks along with them, or a body, that is no longer there',()=>{
  const s=rescueScene(vec(-6,1.7,72)),a=s.walker(8,66)
  s.run(.2)
  s.wound(a)
  const crew=onScene(s)
  assert.ok(s.run(60,()=>crew.job===crew.walk&&crew.guest===a)<Infinity)
  s.crowd.remove(s.crowd.people.indexOf(a))
  assert.ok(s.run(1,()=>!crew.guest)<Infinity&&!s.score.rescued,'nobody waits for them')
  const dead=s.kill(s.walker(9,70))
  assert.ok(s.run(30,()=>crew.job===crew.veil)<Infinity)
  s.crowd.remove(s.crowd.people.indexOf(dead))
  assert.ok(s.run(1,()=>crew.job!==crew.veil)<Infinity&&!s.medics.sheets.length,'nobody kneels before an empty place')
})

// Somebody on their feet, `x` and `z` metres from the ambulance, who can hardly walk.
function limping(s,u,x,z){
  const a=s.walker(u.p.x+x,u.p.z+z)
  s.run(.05)
  s.crowd.limp(a,.8,75)
  return a
}
const settled=(s,crew,seconds)=>s.run(seconds,()=>crew.phase===crew.leaving)

test('MEDICS-39 nobody runs after somebody who has limped far away, the dead are seen to at once',()=>{
  const s=rescueScene(),dead=s.walker(8,66)
  s.run(.2)
  s.kill(dead)
  const crew=onScene(s),{u}=crew
  const far=limping(s,u,6,-52)
  let chased=0
  const took=s.run(90,()=>{
    if(crew.patient===far||crew.guest===far)chased++
    return crew.phase===crew.leaving
  })
  assert.equal(chased,0)
  assert.ok(!s.crowd.people.includes(dead)&&took<60,`left after ${took.toFixed(0)} s`)
})

test('MEDICS-40 with somebody badly hurt inside, only those close by come along',()=>{
  for(const [z,along] of [[-34,false],[-7,true]]){
    const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a),{u}=crew
    assert.ok(s.run(90,()=>crew.job===crew.roll)<Infinity)
    const b=limping(s,u,4,z)
    let walked=0
    assert.ok(s.run(60,()=>{
      if(crew.guest===b)walked++
      return crew.phase===crew.leaving
    })<Infinity)
    assert.equal(walked>0,along,`${z} m`)
    assert.equal(s.score.rescued,along?2:1)
  }
})

test('MEDICS-41 whoever can hardly walk sits down and waits for the ambulance that stops close by',()=>{
  const s=rescueScene(),a=s.walker(8,66),crew=onScene(s,a),{u}=crew
  // The two are busy with somebody else for a good while.
  const b=limping(s,u,7,12),inTheRoad=limping(s,u,3,20)
  s.run(1)
  assert.ok(!inTheRoad.act,'nobody sits down among the cars')
  s.run(.5)
  const {x,z}=b.p,from={x,z}
  assert.ok(b.act===MOOD.FALLEN&&b.speed<.2&&!b.partner)
  s.run(12)
  assert.ok(flat(b.p,from)<.3&&b.limp>.6)
  // They do not wait for one that is gone, unless another is on its way.
  s.medics.nextCall=Infinity
  u.hp=0
  s.run(6)
  assert.ok(!b.act&&flat(b.p,from)>1)
})

test('MEDICS-42 the badly hurt come first, whoever can walk waits for their turn',()=>{
  const s=rescueScene(),dead=s.walker(8,66)
  s.run(.2)
  s.kill(dead)
  const crew=onScene(s),{u}=crew
  crew.next=s.arena.time+1
  const near=limping(s,u,7,3),grave=s.walker(u.p.x+7,u.p.z-20)
  s.run(.05)
  s.wound(grave,true)
  assert.equal(grave.injury.severity,3)
  s.run(2)
  assert.ok(crew.patient===grave)
  assert.ok(settled(s,crew,140)<Infinity)
  assert.ok(s.score.rescued===2&&!s.crowd.people.includes(near)&&!s.crowd.people.includes(grave))
})

test('MEDICS-43 somebody who does not get to the ambulance walks on, and does not fade away in the street',()=>{
  const s=rescueScene(),dead=s.walker(8,66)
  s.run(.2)
  s.kill(dead)
  const crew=onScene(s),{u}=crew,b=limping(s,u,7,12)
  assert.ok(s.run(60,()=>crew.guest===b)<Infinity)
  // Something holds them up, all the way.
  const at=b.p.clone()
  s.run(50,()=>{
    if(crew.guest!==b)return true
    b.p.x=at.x
    b.p.z=at.z
  })
  assert.ok(crew.guest!==b&&s.crowd.people.includes(b)&&b.coverage===1&&b.role==='civilian')
  assert.equal(s.score.rescued,0)
  assert.ok(settled(s,crew,90)<Infinity)
})

test('MEDICS-44 with the lane closed close by they get out and walk, from further off they do not',()=>{
  for(const [back,walks] of [[26,true],[75,false]]){
    const s=rescueScene(),a=s.walker(8,66)
    s.run(.2)
    s.wound(a,true)
    a.injury.dies=Infinity
    assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
    const [u]=s.ambulances,crew=u.care
    assert.ok(s.run(20,()=>flat(u.p,a.p)<back+2)<Infinity)
    // An empty car in the way: the planner waits for it to go away.
    const {travel}=u.route
    const took=s.run(80,()=>{
      if(crew.phase===crew.coming&&!u.stopped){u.route.travel=travel;u.speed=0}
      return crew.phase!==crew.coming
    })
    assert.equal(crew.phase===crew.working,walks,`${back} m`)
    assert.ok(walks?took<14:took<40,`${took}`)
    if(walks)assert.ok(s.run(100,()=>s.score.rescued)<Infinity)
  }
})

test('MEDICS-45 where nobody can get out, as on a bridge, it drives on as soon as the road is clear',()=>{
  const s=rescueScene(),a=s.walker(8,66)
  s.run(.2)
  s.wound(a,true)
  a.injury.dies=Infinity
  assert.ok(s.run(30,()=>s.ambulances.length)<Infinity)
  const [u]=s.ambulances
  assert.ok(s.run(20,()=>flat(u.p,a.p)<62)<Infinity)
  s.crowd.exitBlocked=()=>true
  // This is how the planner stops behind a queue, so that the crew can walk.
  u.stopped=true
  u.speed=0
  u.v.set(0,0,0)
  u.route.staged=s.arena.time+.72
  const {x,z}=u.p,took=s.run(20,()=>flat(u.p,{x,z})>10)
  assert.ok(took<6,`stood for ${took} s`)
  delete s.crowd.exitBlocked
  assert.ok(s.run(30,()=>u.care.phase===u.care.working)<Infinity&&flat(u.p,a.p)<30)
})

test('MEDICS-46 a medic gets round the corner to somebody who lies right against the next wall',()=>{
  for(const from of [2,.1]){
    const s=rescueScene(vec(-6,1.7,72)),a=s.walker(8,62),crew=onScene(s,a),{lead}=crew
    assert.ok(s.run(5,()=>crew.job===crew.tend&&lead.partner===a)<Infinity)
    // They lie along the side of a building, and he comes from its front.
    const {x,z}=a.p,b={x:x+10.3,z:z-5,w:20,d:20,rows:[1],top:40},key=cell(x,z+6),{blocks}=s.crowd
    blocks.set(key,{...blocks.get(key),towers:[b]})
    lead.p.x=x+from
    lead.p.z=z+9
    const took=s.run(20,()=>lead.act===MOOD.TREATING)
    assert.ok(took<8,`${took} s`)
  }
})
