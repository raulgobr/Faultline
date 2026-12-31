import {clear} from './people.mjs'

// The army of five stars: its truck in every state, and a squad in action.
const stage=[224,0,40]
const still=(name,eye,target,fov=50)=>({shot:name,eye:[stage[0]+eye[0],eye[1],stage[2]+eye[2]],
  target:[stage[0]+target[0],target[1],stage[2]+target[2]],fov})
// One truck on an empty stretch of the waterfront. `open` lets the squad out.
const truck=state=>`(async()=>{
  const {arena}=run,{buildUnit,updateUnit}=await import('/src/game/fleet.js')
  const army=await import('/src/game/army-truck.js')
  const here=o=>Math.hypot(o.p.x-${stage[0]},o.p.z-${stage[2]})<75
  arena.objects=arena.objects.filter(o=>!o.vehicle&&!o.military||!here(o))
  arena.cars=arena.cars.filter(o=>!here(o))
  const u=buildUnit('truck')
  Object.assign(u,{hp:100,military:true,active:false,viewDistance:5,p:vec(${stage[0]},u.s.y*.5+.035,${stage[2]}),q:run.camera.q.clone().identity()})
  if('${state}'==='open'){
    army.openGate(u)
    for(let i=0;i<5;i++)army.standUp(u)
  }
  if('${state}'==='burnt'){
    for(const a of u.full)a.color=((a.color&0xfcfcfc)>>>2)+0x110d09
    army.standUp(u,true)
    for(let t=0;t<4.2;t+=.1)army.burnCanvas(u,t)
  }
  for(let i=0;i<90;i++)updateUnit(u,1/60,i/60)
  arena.objects.push(u)
  return [u.full.length,u.distant.length,u.gate.swing]
})()`
const around=name=>[
  still(name+'-front',[-4.1,1.7,-6.6],[0,1.35,-.4],50),
  still(name+'-rear',[-3.6,1.75,7.4],[0,1.4,.6],50),
  still(name+'-side',[-8.2,1.6,.2],[0,1.4,0],50),
  still(name+'-right',[6.2,1.9,-5.4],[0,1.35,0],50)
]
export const truckShow=[{tick:1},{eval:truck('closed')},...around('truck'),still('truck-far',[-20,1.7,-38],[0,1.4,0],15),
  {eval:truck('open')},still('truck-open',[1.5,1.7,8.6],[0,1.5,1],50),still('truck-open-near',[-.4,1.75,6.3],[0,1.6,1],62),
  {eval:truck('burnt')},still('truck-burnt',[-5.4,2.1,6.4],[0,1.4,0],50)]

// Every posture of a soldier side by side, on the cleared avenue of people.mjs.
const south=100
const soldier=(x,d,turn,state,extra)=>[x,d,turn,state,.3,{role:'truck',soldier:{},...extra}]
const row=[
  soldier(-3.4,5.6,20,'aim',{}),
  soldier(-2.2,5.6,20,'aim',{crouch:1}),
  soldier(-.7,5.6,25,'aim',{prone:1}),
  soldier(.8,5.6,0,'aim',{lean:1}),
  soldier(1.9,5.6,0,'aim',{lean:-1}),
  soldier(3.2,5.6,60,'run',{aiming:true}),
  soldier(4.4,5.6,-90,'run',{aiming:true,crouch:.5})]
export const soldierPoses=[
  {tick:16},{eval:clear},{eval:`run.stage(${JSON.stringify(row)})`},
  {shot:'soldier-poses',eye:[.4,1.6,south],target:[.4,.95,south-5.6],fov:58},
  {shot:'soldier-poses-left',eye:[-2.1,1.25,south-2.2],target:[-2.1,.75,south-5.6],fov:52},
  {shot:'soldier-poses-side',eye:[-7.4,1.2,south-5.2],target:[-1,.7,south-5.6],fov:34}]

// Five stars: the convoy, the jump from the tailgate and the squad in cover.
// The player stands on the avenue and does nothing.
const war=`(async()=>{
  const {arena,player}=run,r=arena.response
  player.eye.set(3,1.67,100)
  player.flying=false
  player.grounded=true
  Object.assign(r,{level:5,points:1200,since:0,advance:1e9,coolAt:1e9})
  r.lastKnown.copy(player.eye)
  run.spots={}
  run.men=()=>(arena.crowd.army?.men||[]).filter(a=>!a.dead&&a.soldier)
  run.until=(ready,seconds)=>{
    for(let i=0;i<seconds*10&&!ready();i++){
      r.hp=100
      lab.tick(6)
    }
    return [arena.time.toFixed(1),run.men().length]
  }
  const see=(name,eye,target)=>{run.spots[name]={eye:eye.toArray(),target:target.toArray()}}
  run.behindTruck=(name,far=8.5,up=2)=>{
    const u=r.units.find(u=>u.kind==='truck'&&u.squad?.aboard<8)||r.units.find(u=>u.kind==='truck')
    const at=(x,y,z)=>vec(x,0,z).applyQuaternion(u.q).add(u.p).setY(y)
    see(name,at(far*.42,up,far+3),at(-.2,1.2,3.6))
    return u.squad?.aboard
  }
  // Beside or behind one soldier with this duty, preferably one near the others.
  run.beside=(name,duty,ahead,aside,up=1.65)=>{
    const men=run.men(),list=men.filter(a=>a.soldier.duty===duty)
    const near=a=>men.filter(b=>b.p.distanceTo(a.p)<9).length
    const a=list.sort((p,q)=>near(q)-near(p))[0]
    if(!a){run.spots[name]={eye:[3,1.7,100],target:[3,1,60]};return 'nobody'}
    const f=vec(a.aim.x,0,a.aim.z).normalize(),side=vec(f.z,0,-f.x)
    see(name,a.p.clone().addScaledVector(f,ahead).addScaledVector(side,aside).setY(up),a.p.clone().addScaledVector(f,ahead<0?6:0).setY(1))
    return [list.length,a.soldier.post.obj?.kind,a.soldier.squad.men.length]
  }
  return arena.crowd.people.length
})()`
const wait=(ready,seconds)=>({eval:`run.until(()=>${ready},${seconds})`})
const from=(call,shot,fov=60)=>[{eval:`run.${call}`},{shot,spot:shot,fov}]
export const armyAction=[{tick:4},{eval:war},
  // They drive in over a bridge, which takes most of a minute.
  wait("run.arena.response.units.some(u=>u.kind==='truck'&&u.p.distanceTo(run.player.eye)<95)",80),...from("behindTruck('army-convoy',9)",'army-convoy'),
  wait('run.men().length>2&&run.men().some(a=>a.airborne)',50),{eval:'lab.tick(12)&&1'},...from("behindTruck('army-jump')",'army-jump'),
  wait('run.men().length>5&&run.men().some(a=>a.airborne)',10),{eval:'lab.tick(16)&&1'},...from("behindTruck('army-jump-2',6)",'army-jump-2'),
  wait('run.men().length>7&&run.men().filter(a=>a.soldier.duty===4&&a.soldier.burst>0).length',20),
  ...from("beside('army-peek',4,3.4,1.6)",'army-peek'),...from("beside('army-shoulder',4,-2.6,1.1,1.9)",'army-shoulder'),
  ...from("beside('army-run',2,4.2,1.4)",'army-run'),...from("beside('army-hide',3,-2.4,2.4)",'army-hide'),
  wait('false',7),...from("beside('army-peek-2',4,3.2,-1.8)",'army-peek-2'),...from("beside('army-hide-2',3,-1.6,-2.6)",'army-hide-2'),
  {shot:'army-front',eye:[3,1.67,100],target:[3,1.4,60],fov:50}]

// He hides in the entrance hall of a house, and they come in after him.
const hall=`(async()=>{
  const {arena,player}=run,r=arena.response,{groundFloor}=await import('/src/game/soldier-rooms.js')
  const c=run.men()[0]?.p??player.eye,near=(p,q)=>Math.hypot(p.x-c.x,p.z-c.z)-Math.hypot(q.x-c.x,q.z-c.z)
  const b=arena.city.towers.filter(b=>b.rows.length).sort(near)[0],{doors,rooms}=groundFloor(b)
  const door=doors.filter(d=>d.to===-1).sort((p,q)=>near(p.p,q.p))[0],{p,dir}=door,room=rooms[door.from]
  const deep=Math.min(8,(dir.x?room.x1-room.x0:room.z1-room.z0)-.8)
  player.eye.set(p.x-dir.x*deep,b.base+1.64,p.z-dir.z*deep)
  // Doors, rooms and drivers look for the player here, as in the game.
  arena.trafficGrid.player=player
  r.lastKnown.copy(player.eye)
  const at=(out,aside,y)=>[p.x+dir.x*out-dir.z*aside,b.base+y,p.z+dir.z*out+dir.x*aside]
  run.spots['army-door']={eye:at(5.2,-3.4,1.7),target:at(.6,.4,1)}
  run.spots['army-storm']={eye:player.eye.toArray(),target:at(-1,0,1.1)}
  run.spots['army-storm-behind']={eye:at(1.6,.9,1.75),target:at(-4,-.4,1)}
  return [b.index,room.use,deep]
})()`
export const armyStorm=[{tick:4},{eval:war},
  wait('run.men().length>6',110),{eval:hall},wait('run.men().filter(a=>a.soldier.duty===10&&a.speed<.3).length>2',40),{shot:'army-door',spot:'army-door',fov:60},
  wait('run.men().some(a=>a.indoor&&a.soldier.sees)',30),{shot:'army-storm',spot:'army-storm',fov:75},
  wait('run.men().filter(a=>a.indoor).length>1&&run.men().some(a=>a.indoor&&a.soldier.burst>0)',12),
  {shot:'army-storm-2',spot:'army-storm',fov:75},{shot:'army-storm-behind',spot:'army-storm-behind',fov:70}]
