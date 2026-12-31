import test from 'node:test'
import assert from 'node:assert/strict'
import {flightRun} from './helpers/flight.js'
import {vec} from '../src/game/common.js'
import {turnBack} from '../src/game/pilot-air-tools.js'

// What the hangar shows of itself at this moment.
function shown(run){
  const marks=[]
  run.hangar.marks((p,text)=>marks.push({text,x:p.x,y:p.y,z:p.z}))
  return {marks,card:run.hangar.hud()}
}
const field=t=>{const run=flightRun(t,{areas:['airport']});return {...run,u:run.find('jet',[-214,632])}}
// Eyes on a place, as one does who wants to get there.
function head(run,u,[x,y,z]){
  const to=vec(x,y,z).sub(u.p).normalize()
  run.face(Math.atan2(-to.x,-to.z),Math.asin(to.y))
}

test('the airfield and the army base have their aircraft standing ready',t=>{
  const run=flightRun(t,{areas:['airport','fort']}),{hangar}=run
  const list=kind=>hangar.stands.filter(s=>s.kind===kind)
  assert.equal(list('jet').length,2)
  assert.equal(list('helicopter').length,6)
  run.step(1)
  for(const s of hangar.stands){
    assert.ok(s.entry?.obj?.body,`nothing stands at ${s.x}, ${s.z}`)
    assert.ok(Math.abs(s.entry.obj.p.x-s.x)+Math.abs(s.entry.obj.p.z-s.z)<.6,`the one at ${s.x}, ${s.z} has moved`)
  }
})

test('marks lead to the next aircraft until one of the kind has flown',t=>{
  const run=flightRun(t),{player}=run
  run.step(.6)
  const start=shown(run).marks
  assert.deepEqual(start.map(m=>m.text),['Helicopter'],'the one on the plaza, seen from the start')
  assert.ok(Math.hypot(start[0].x-28,start[0].z-100.6)<1)
  const u=run.find('helicopter',[28,100.6])
  run.launch(u,vec(0,60,190),0)
  run.step(1)
  assert.equal(shown(run).marks.length,0)
  player.dismount(run.arena)
  run.step(1)
  assert.equal(shown(run).marks.length,0,'who has flown one knows them')
})

test('the card of the helicopter: spin up, lift off, fly, get out',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,100.6])
  assert.ok(run.hangar.hud()===null,'nothing on foot')
  run.sit(u)
  run.step(.5)
  assert.ok(/spins up/.test(shown(run).card.text)&&shown(run).card.bar<.5)
  run.step(2)
  assert.equal(shown(run).card.text,'Space lifts off')
  run.hold('Space')
  run.step(1.5)
  assert.ok(/C sinks/.test(shown(run).card.text))
  run.hold()
  run.step(9)
  assert.ok(shown(run).card===null,'learned')
  run.hold('KeyC')
  run.step(14,()=>!run.player.craft.flight.down)
  run.step(.1)
  assert.equal(shown(run).card.text,'Z gets you out')
})

test('a jet takes off from its place at the airfield, comes round and lands on the runway',t=>{
  const run=field(t),{u,player}=run,craft=run.sit(u)
  run.face(Math.PI)
  run.hold('KeyW','ShiftLeft')
  run.step(1)
  const start=shown(run).card
  assert.equal(start.title,'Take-off')
  assert.ok(start.bar>.03&&start.bar<.5,`${start.bar}`)
  run.step(6,()=>craft.speed<63)
  assert.equal(shown(run).card.text,'Space lifts off')
  run.hold('KeyW','ShiftLeft','Space')
  run.step(1,()=>craft.flight.ground)
  assert.ok(!craft.flight.ground&&u.p.z<800,`still on the ground at ${u.p.z}`)
  assert.equal(craft.hp,craft.maxHp,'nothing in the way')
  // West over the water, round, and back to the runway from there.
  run.hold('KeyW')
  for(const place of [[-420,110,700],[-740,120,650]])
    run.step(20,()=>{head(run,u,place);return Math.hypot(place[0]-u.p.x,place[2]-u.p.z)>110})
  assert.ok(player.craft===craft&&craft.hp===craft.maxHp)
  run.hold('KeyS')
  let aim=null,wheels=false
  run.step(30,()=>{
    const {marks,card}=shown(run),runway=marks.find(m=>m.text==='Runway')
    if(runway)aim=[runway.x,runway.y,runway.z]
    wheels||=/Wheels out/.test(card?.text??'')
    // Close to the start of the runway one looks along it.
    if(aim&&Math.hypot(aim[0]-u.p.x,aim[2]-u.p.z)>150&&!craft.flight.ground)head(run,u,aim)
    else run.face(Math.atan2(-120,u.p.z-740))
    return !craft.flight.ground||craft.speed>1
  })
  assert.ok(player.craft===craft,'in one piece')
  assert.ok(wheels,'the card has told about the wheels')
  assert.ok(craft.flight.ground&&craft.speed<=1,`${craft.speed} m/s, ${craft.height} m up at ${u.p.x}, ${u.p.z}`)
  assert.ok(Math.abs(u.p.z-740)<24&&Math.abs(u.p.x)<290,`stopped at ${u.p.x}, ${u.p.z}`)
  assert.ok(craft.hp>craft.maxHp*.9,`${craft.hp} left`)
  run.step(.1)
  assert.equal(shown(run).card.text,'Z gets you out')
})

test('close to the end the pilot is told to get out, and what happens then',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,100.6]),craft=run.launch(u,vec(0,120,190),0)
  craft.hp=craft.maxHp*.2
  run.step(.1)
  assert.equal(craft.warning,'On fire. Z to bail out')
  run.player.dismount(run.arena)
  const [notice]=run.seen('notice').slice(-1)
  assert.equal(notice.obj.text,'Bailed out')
  assert.ok(/Space flies on/.test(notice.obj.sub))
  run.step(1)
  assert.ok(run.player.gliding)
  run.hold('Space')
  run.step(1)
  assert.ok(!run.player.gliding&&run.player.velocity.y>0,'and Space does it')
})

test('nobody leaves the world through one of its corners',()=>{
  // The pilot looks where he likes, the jet turns towards it as fast as it can.
  const speed=230,radius=speed/.8,dt=1/60
  for(const [x,z,wish] of [[-200,200,[-1,.2]],[-200,200,[-.6,.8]],[200,300,[1,.05]],[200,-500,[.7,-.7]],[-200,-500,[-.1,-1]],[-200,300,[-1,.4]]]){
    const p=vec(x,120,z),v=vec(wish[0],0,wish[1]).setLength(speed),d=vec()
    let most=0
    for(let t=0;t<40;t+=dt){
      d.set(wish[0],0,wish[1]).normalize()
      turnBack(p,v,d,radius)
      const now=Math.atan2(v.z,v.x),turn=Math.atan2(Math.sin(Math.atan2(d.z,d.x)-now),Math.cos(Math.atan2(d.z,d.x)-now))
      const next=now+Math.max(-.8*dt,Math.min(.8*dt,turn))
      v.set(Math.cos(next)*speed,0,Math.sin(next)*speed)
      p.addScaledVector(v,dt)
      most=Math.max(most,Math.abs(p.x)-806,p.z-806,-1140-p.z)
    }
    assert.ok(most<260,`${most.toFixed(0)} m out from ${x}, ${z} towards ${wish}`)
  }
})
