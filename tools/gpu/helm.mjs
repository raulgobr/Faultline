// Boats that wait at the quay and boats that the player steers: every vessel
// from the promenade and from the water, then the picture behind the wheel.
const still=(name,spot,fov=55)=>({shot:name,spot,fov})
// Cameras in the frame of the boat, on the quay behind it and over the water.
const cameras=i=>`(()=>{
  const boat=run.arena.boats[${i}],p=boat.p,l=boat.s.x,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,y,p.z-sin*x+cos*z]
  // The sea is east of Fort Calder and south of the city.
  const fort=boat.course.alongZ,s=fort||cos<0?-1:1
  run.spots={
    quay:{eye:fort?from(-l*.42,2.2,11):[p.x-l*.42*s,2.2,231],target:from(l*.08,l*.03,0)},
    street:{eye:fort?from(l*.5+6,2.6,33):[p.x+l*.5*s+6,2.6,214],target:[p.x,l*.05-1,p.z]},
    bow:{eye:from(l*.72+4,l*.05-.5,(l*.42+3)*s),target:[p.x,l*.025-2,p.z]},
    stern:{eye:from(-l*.7-4,l*.08+1,(l*.5+3)*s),target:[p.x,l*.03-2,p.z]},
    beam:{eye:from(0,l*.1,(l*.95+6)*s),target:[p.x,l*.05-2,p.z]},
    air:{eye:from(l*.5,l*.75,l*.85*s),target:[p.x,-2,p.z]}}
  return [boat.craft,...boat.p.toArray().map(v=>+v.toFixed(1)),+boat.yaw.toFixed(2),+boat.hp.toFixed(1)]
})()`
const look=(i,name,spots,fov)=>[{eval:cameras(i)},...spots.map(s=>still(name+'-'+s,s,fov))]
export const berths=[{tick:20},
  ...look(4,'freighter',['quay','street','bow','stern','beam','air']),
  ...look(5,'cutter',['quay','street','bow','stern','beam','air']),
  ...look(6,'motorboat',['quay','street','bow','stern','beam','air'])
]
berths.areas=['fort']
// Takes the wheel, holds keys for a while and leaves the camera of the player.
const take=i=>`(async()=>{
  const {arena,player}=run,pilot=await import('/src/game/pilot.js')
  const boat=arena.boats[${i}]
  if(player.craft)pilot.alight(arena,player)
  const offset=boat.s.z*.5+3
  if(boat.course.alongZ)player.eye.set(boat.p.x-offset,2.4,boat.p.z)
  else player.eye.set(boat.p.x,2.4,boat.p.z-offset)
  return [pilot.board(arena,player),player.craft?.name]
})()`
const steer=(seconds,keys,sight=[0,-.12])=>`(async()=>{
  const {arena,player}=run,pilot=await import('/src/game/pilot.js')
  const held=new Set(${JSON.stringify(keys)}),input={held:k=>held.has(k),consumeFire:()=>held.has('Fire'),stickX:0,stickY:0}
  const {quat}=await import('/src/game/common.js')
  for(let i=0;i<${Math.round(seconds*60)};i++){
    arena.step(1/60,player.craft?pilot.drive(arena,player,input,1/60):{origin:player.eye,dir:player.dir})
    arena.crowd?.step?.(1/60,player.eye,player);run.fx?.step?.(1/60,arena);arena.dust?.step?.(1/60,arena)
    if(!player.craft)continue
    player.yaw=player.craft.obj.yaw-Math.PI/2+${sight[0]};player.pitch=${sight[1]};player.orient()
    const view={eye:player.eye.clone(),q:player.q.clone(),alpha:1}
    pilot.look(arena,player,view,1/60)
    run.spots={seat:{eye:view.eye.toArray(),target:view.eye.clone().add(player.dir.clone().multiplyScalar(20)).toArray()}}
  }
  const c=player.craft
  return c&&[c.name,'v',+c.speed.toFixed(1),'hp',+c.hp.toFixed(0),...c.obj.p.toArray().map(v=>+v.toFixed(1)),'eye',...run.spots.seat.eye.map(v=>+v.toFixed(1))]
})()`
const drive=(name,seconds,keys,sight,fov=72)=>[{eval:steer(seconds,keys,sight)},still(name,'seat',fov)]
export const wheel=[{tick:20},
  {eval:take(6)},...drive('motorboat-0-start',1.6,[]),...drive('motorboat-1-fast',6,['KeyW','ShiftLeft','KeyA']),...drive('motorboat-2-turn',3,['KeyW','ShiftLeft','KeyD']),
  {eval:take(5)},...drive('cutter-0-start',2,[]),...drive('cutter-1-way',12,['KeyW','ShiftLeft','KeyA']),...drive('cutter-2-gun',1.4,['KeyW','Fire'],[.7,-.05]),
  {eval:take(4)},...drive('freighter-0-start',2,[]),...drive('freighter-1-way',30,['KeyW','ShiftLeft','KeyD']),
  {eval:take(0)},...drive('ferry-1-way',6,['KeyW','ShiftLeft'])
]
// The way of a boat in a turn, from the air and from close by.
const watch=(x,y,z,ahead=0)=>`(()=>{
  const {p,yaw,s}=run.player.craft.obj,cos=Math.cos(yaw),sin=Math.sin(yaw)
  run.spots={seat:{eye:[p.x+cos*${x}+sin*${z},${y},p.z-sin*${x}+cos*${z}],target:[p.x+cos*${ahead},-3,p.z-sin*${ahead}]}}
  return +run.player.craft.speed.toFixed(1)
})()`
const from=(name,x,y,z,ahead,fov=60)=>[{eval:watch(x,y,z,ahead)},still(name,'seat',fov)]
export const track=[{tick:20},
  {eval:take(6)},{eval:steer(7,['KeyW','ShiftLeft','KeyA'])},{eval:steer(5,['KeyW','ShiftLeft','KeyD'])},
  ...from('motorboat-a-air',-30,60,30,-22),...from('motorboat-b-side',7,.6,11,0),...from('motorboat-c-back',-15,1.2,4,4),...from('motorboat-d-bow',14,-.8,-5,0),
  {eval:take(5)},{eval:steer(10,['KeyW','ShiftLeft','KeyA'])},{eval:steer(9,['KeyW','ShiftLeft','KeyD'])},
  ...from('cutter-a-air',-60,110,60,-50),...from('cutter-b-side',20,4,30,0),...from('cutter-c-bow',34,1,-9,0),
  {eval:take(4)},{eval:steer(34,['KeyW','ShiftLeft','KeyD'])},
  ...from('freighter-a-air',-60,150,130,-40),...from('freighter-b-side',30,9,75,0)
]
// What damage does to the new ones: containers overboard, a hull going down.
const hit=(i,x,y,z,radius,times=1)=>`(()=>{
  const b=run.arena.boats[${i}],v=b.p.clone().set(${x},${y},${z}).applyQuaternion(b.q).add(b.p)
  for(let i=0;i<${times};i++){if(run.fx.emit)run.arena.emit('blast',v,${radius});run.arena.blast(v,${radius})}
  return [b.craft,+b.hp.toFixed(1),b.afloat,run.arena.flotsam.length]
})()`
const stand=i=>[{eval:cameras(i)}]
export const losses=[{tick:20},
  {eval:cameras(4)},{eval:hit(4,-19,8,7,9.6,3)},{tick:50},still('freighter-0-hit','beam'),{tick:240},still('freighter-1-crates','beam'),
  {eval:hit(4,10,0,7.5,12,14)},{tick:400},still('freighter-2-sinking','beam'),still('freighter-2-sinking-quay','quay'),{tick:700},still('freighter-3-down','beam'),
  ...stand(5),{eval:hit(5,-3,1,3.4,9.6,3)},{tick:200},still('cutter-1-hit','beam'),{tick:500},still('cutter-2-down','beam'),
  ...stand(6),{eval:hit(6,0,.4,1.4,6,3)},{tick:90},still('motorboat-1-hit','beam')
]
// The deck gun at work, seen from the wheelhouse roof and from abeam.
export const gunner=[{tick:20},{eval:take(5)},{eval:steer(6,['KeyW','KeyA'])},
  {eval:steer(1.5,['KeyW','Fire'],[1,.02])},...from('gun-close',18,5,8,8,45),{eval:steer(.3,['KeyW','Fire'],[1,.02])},still('gun-view','seat',72)
]
// Spray and foam of the fast ones from close by.
export const spray=[{tick:20},
  {eval:take(6)},{eval:steer(4,['KeyW','KeyA'])},...drive('fast-c-wheel',3.5,['KeyW','ShiftLeft']),
  ...from('fast-a-side',4,.2,9,-2),...from('fast-b-back',-13,1.6,3,3),
  {eval:steer(3,['KeyW','ShiftLeft','KeyD'])},...from('turn-a-air',-24,34,20,-14),...from('turn-b-side',2,.4,-10,-2)
]
// A container ship goes through the east bridge, from behind the wheel and from
// the water. Then a cutter is lost under the player, as they see it themselves.
const put=(x,z,yaw,speed)=>`(()=>{
  const b=run.player.craft.obj
  Object.assign(b.p,{x:${x},z:${z}});b.yaw=${yaw}
  b.v.set(Math.cos(b.yaw)*${speed},0,-Math.sin(b.yaw)*${speed})
})()`
const beside=(name,eye,target,fov=60)=>[{eval:`run.spots={seat:{eye:${JSON.stringify(eye)},target:${JSON.stringify(target)}}},1`},still(name,'seat',fov)]
const lose=`(()=>{const c=run.player.craft,p=c.obj.p.clone();p.y=1;c.strike(1e9,p);return !run.player.craft})()`
const adrift=`(()=>{
  const {player}=run,eye=player.eye
  run.spots={seat:{eye:eye.toArray(),target:eye.clone().add(player.dir.clone().multiplyScalar(20)).toArray()}}
  return eye.toArray().map(v=>+v.toFixed(1))
})()`
const overboard=(name,seconds)=>[{eval:steer(seconds,[])},{eval:adrift},still(name,'seat',72)]
export const ram=[{tick:20},{eval:take(4)},{eval:put(350,22,Math.PI/2,8)},
  ...[[2.2,'a-before'],[2.6,'b-blow'],[1.6,'c-through'],[4,'d-after']].flatMap(([seconds,name])=>[
    ...drive('ram-'+name+'-wheel',seconds,['KeyW','ShiftLeft']),...beside('ram-'+name+'-water',[262,9,6],[350,3,-52])]),
  {eval:take(5)},{eval:put(-60,290,0,6)},{eval:steer(3,['KeyW'])},...drive('lost-a-aboard',.5,['KeyW']),
  {eval:lose},...overboard('lost-b-blast',.35),...overboard('lost-c-2s',1.6),...overboard('lost-d-8s',6),
  ...beside('lost-e-side',[-40,8,330],[-45,-2,290])
]
