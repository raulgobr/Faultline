import test from 'node:test'
import assert from 'node:assert/strict'
import {flightRun} from './helpers/flight.js'
import {vec} from '../src/game/common.js'
import {turnBack} from '../src/game/pilot-air-tools.js'
import {WATER,inWorld,onLand,areaAt} from '../src/game/world.js'
import {arrival} from '../src/map-places.js'
import {board} from '../src/game/pilot.js'

// What the hangar shows of itself at this moment.
function shown(run){
  const marks=[]
  run.hangar.marks((p,text)=>marks.push({text,x:p.x,y:p.y,z:p.z}))
  return {marks,card:run.hangar.hud()}
}
// Eyes on a place, as one does who wants to get there.
function head(run,u,[x,y,z]){
  const to=vec(x,y,z).sub(u.p).normalize()
  run.face(Math.atan2(-to.x,-to.z),Math.asin(to.y))
}

test('only Fort Calder has armed aircraft, all standing ready',t=>{
  const run=flightRun(t,{areas:['airport','fort']}),{hangar}=run
  const armed=hangar.stands.filter(s=>s.paint!=='civil'),list=kind=>armed.filter(s=>s.kind===kind)
  assert.equal(list('jet').length,2)
  assert.equal(list('helicopter').length,6)
  run.step(1)
  for(const s of armed){
    assert.equal(areaAt(s.x,s.z)?.id,'fort')
    assert.ok(s.entry?.obj?.body,`nothing stands at ${s.x}, ${s.z}`)
    assert.ok(Math.abs(s.entry.obj.p.x-s.x)+Math.abs(s.entry.obj.p.z-s.z)<.6,`the one at ${s.x}, ${s.z} has moved`)
  }
})

test('the flight range marks the nearest helicopter at first, and not after a flight',t=>{
  const run=flightRun(t),{player}=run
  player.dir.set(0,.6,-1).normalize()
  run.step(.6)
  const start=shown(run).marks
  assert.deepEqual(start.map(m=>m.text),['Helicopter'],'the one on the plaza, seen from the start')
  assert.ok(Math.hypot(start[0].x-28,start[0].z-93.4)<1)
  run.launch(run.find('helicopter',[28,93.4]),vec(0,60,190),0)
  run.step(4)
  assert.equal(shown(run).marks.length,0)
  player.dismount(run.arena)
  run.step(1)
  assert.equal(shown(run).marks.length,0,'who has flown one knows them')
})

test('the card of the helicopter: spin up, lift off, fly, get out',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4])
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
  assert.equal(shown(run).card.text,'E gets you out')
})

test('a jet takes off at Fort Calder, crosses the city and lands at Breakwater Field',t=>{
  const run=flightRun(t,{areas:['fort','airport','airfield']}),{player}=run,u=run.find('jet'),craft=run.sit(u)
  assert.ok(Math.abs(player.yaw+Math.PI/2)<.01,'ready to take off eastward')
  run.hold('KeyW','ShiftLeft')
  run.step(1)
  const start=shown(run).card
  assert.equal(start.title,'Take-off')
  assert.ok(start.bar>.03&&start.bar<.5,`${start.bar}`)
  run.step(6,()=>craft.speed<63)
  assert.equal(shown(run).card.text,'Space lifts off')
  run.hold('KeyW','ShiftLeft','Space')
  run.step(1,()=>craft.flight.ground)
  assert.ok(!craft.flight.ground&&u.p.x< -500,`still on the ground at ${u.p.x}`)
  assert.equal(craft.hp,craft.maxHp,'nothing in the way')
  // Follow the west channel, then turn over the water beside the airport.
  const toward=place=>run.step(20,()=>{
    head(run,u,place)
    return player.craft===craft&&Math.hypot(place[0]-u.p.x,place[2]-u.p.z)>110
  })
  run.hold('KeyW')
  for(const place of [[-325,140,-340],[-350,180,210],[-700,150,470]])toward(place)
  assert.ok(player.craft===craft&&craft.hp===craft.maxHp)
  run.hold('KeyS')
  toward([-1040,110,640])
  let aim=null,wheels=false
  run.step(30,()=>{
    const {marks,card}=shown(run),runway=marks.find(m=>m.text==='Runway')
    if(runway)aim=[runway.x,runway.y,runway.z]
    wheels||=/Wheels out/.test(card?.text??'')
    // Close to the start of the runway one looks along it.
    if(aim&&Math.hypot(aim[0]-u.p.x,aim[2]-u.p.z)>150&&!craft.flight.ground)head(run,u,aim)
    else run.face(Math.atan2(-120,u.p.z-(aim?.[2]??1064)))
    return !craft.flight.ground||craft.speed>1
  })
  assert.ok(player.craft===craft,'in one piece')
  assert.ok(wheels,'the card has told about the wheels')
  assert.ok(craft.flight.ground&&craft.speed<=1,`${craft.speed} m/s, ${craft.height} m up at ${u.p.x}, ${u.p.z}`)
  assert.ok(aim,'nothing marks the runway')
  assert.ok(Math.abs(u.p.z-1064)<24&&Math.abs(u.p.x)<925,`stopped at ${u.p.x}, ${u.p.z}`)
  assert.ok(craft.hp>craft.maxHp*.9,`${craft.hp} left`)
  run.step(.1)
  assert.equal(shown(run).card.text,'E gets you out')
})

test('close to the end the pilot is told to get out, and what happens then',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(0,120,190),0)
  craft.hp=craft.maxHp*.2
  run.step(.1)
  assert.equal(craft.warning,'On fire. E to bail out')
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

test('the map sets one down with the aircraft in view, close enough to get in',t=>{
  const run=flightRun(t,{areas:['fort']}),{arena,player,hangar}=run
  for(const {kind,entry} of hangar.stands){
    const u=entry.obj
    const at=arrival({arena,x:u.p.x,z:u.p.z,mode:'street',selected:{ride:entry,x:u.p.x,z:u.p.z}})
    const away=Math.hypot(at.p.x-u.p.x,at.p.z-u.p.z)
    assert.ok(away>4.5&&away<9.5,`${kind}: ${away} m`)
    assert.ok(Math.abs(Math.atan2(at.p.x-u.p.x,at.p.z-u.p.z)-at.yaw)<.01,'turned to it')
    player.eye.copy(at.p)
    player.flying=false
    arena.time+=1
    assert.ok(board(arena,player)&&player.craft.obj===u,kind)
    player.dismount(arena)
  }
})

test('with C held above the harbor the helicopter stays dry',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(-420,20,-200),0)
  assert.ok(!onLand(u.p.x,u.p.z))
  run.hold('KeyC')
  run.step(7)
  assert.ok(run.player.craft===craft&&craft.hp===craft.maxHp)
  assert.ok(!craft.flight.down&&u.p.y>WATER+3&&u.p.y<WATER+6,`${u.p.y-WATER} m above the water`)
  run.hold('Space')
  run.step(3)
  assert.ok(u.p.y>WATER+15,`${u.p.y-WATER} m`)
})

test('nobody leaves the world through one of its corners',()=>{
  // The pilot looks where he likes, the jet turns towards it as fast as it can. The
  // world is no box: behind the west shore and around the new town it has corners too.
  const speed=230,radius=speed/.8,dt=1/60
  for(const [x,z,wish] of [[-200,200,[-1,.2]],[-200,200,[-.6,.8]],[200,300,[1,.05]],[200,-500,[.7,-.7]],[-200,-500,[-.1,-1]],[-200,300,[-1,.4]],
    [-1000,-1100,[-.1,1]],[-500,700,[-.7,-.6]],[1200,-1100,[.5,.9]],[900,1000,[.8,-.7]],[1000,0,[1,.3]]]){
    const p=vec(x,120,z),v=vec(wish[0],0,wish[1]).setLength(speed),d=vec()
    let side=1
    for(let t=0;t<40;t+=dt){
      d.set(wish[0],0,wish[1]).normalize()
      turnBack(p,v,d,radius)
      const now=Math.atan2(v.z,v.x),turn=Math.atan2(Math.sin(Math.atan2(d.z,d.x)-now),Math.cos(Math.atan2(d.z,d.x)-now))
      // Looking back over its tail it goes on turning to the same side.
      if(Math.abs(turn)<2.5)side=Math.sign(turn)||side
      const next=now+(Math.abs(turn)<2.5?Math.max(-.8*dt,Math.min(.8*dt,turn)):side*.8*dt)
      v.set(Math.cos(next)*speed,0,Math.sin(next)*speed)
      p.addScaledVector(v,dt)
      assert.ok(inWorld(p.x,p.z,-260),`at ${p.x.toFixed(0)}, ${p.z.toFixed(0)} from ${x}, ${z} towards ${wish}`)
    }
  }
})

test('a helicopter stops behind the west shore, where the world ends',t=>{
  const run=flightRun(t),u=run.find('helicopter',[28,93.4]),craft=run.launch(u,vec(-720,140,0),Math.PI/2,40)
  run.hold('KeyW','ShiftLeft')
  run.step(12,()=>run.player.craft===craft)
  assert.equal(run.player.craft,craft,'it was taken out of the world')
  assert.ok(inWorld(u.p.x,u.p.z,-60),`${u.p.x}, ${u.p.z}`)
  assert.ok(run.seen('notice').some(e=>e.obj?.text==='Edge of the map'))
})

test('right after the start the blades bounce off what they touch, later they break',t=>{
  const run=flightRun(t),{arena}=run,u=run.find('helicopter',[28,93.4]),craft=run.sit(u),s=craft.flight
  run.hold('Space')
  run.step(4,()=>s.height<1.5)
  const tower=arena.city.towers.find(b=>Math.abs(b.x-u.p.x)<70&&b.z<u.p.z)
  // On its way into the next wall.
  run.face(Math.atan2(u.p.x-tower.x,u.p.z-tower.z))
  run.hold('KeyW')
  let least=4
  run.step(5,()=>{least=Math.min(least,s.blades);return arena.time<s.mercy})
  assert.equal(least,4)
  assert.ok(run.player.craft===craft&&craft.hp>craft.maxHp*.5,`${craft.hp} left`)
})
