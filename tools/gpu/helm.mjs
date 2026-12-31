// Boats that wait at the quay and boats that the player steers: every vessel
// from the promenade and from the water, then the picture behind the wheel.
const still=(name,spot,fov=55)=>({shot:name,spot,fov})
// Cameras in the frame of the boat, on the quay behind it and over the water.
const cameras=i=>`(()=>{
  const boat=run.arena.boats[${i}],p=boat.p,l=boat.s.x,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,y,p.z-sin*x+cos*z],s=cos>0?1:-1
  run.spots={
    quay:{eye:[p.x-l*.42*s,2.2,231],target:[p.x+l*.08*s,l*.03,p.z]},
    street:{eye:[p.x+l*.5*s+6,2.6,214],target:[p.x,l*.05-1,p.z]},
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
// Takes the wheel, holds keys for a while and leaves the camera of the player.
const take=i=>`(async()=>{
  const {arena,player}=run,pilot=await import('/src/game/pilot.js')
  const boat=arena.boats[${i}]
  if(player.craft)pilot.alight(arena,player)
  player.eye.set(boat.p.x,2.4,boat.p.z-boat.s.z*.5-3)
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
