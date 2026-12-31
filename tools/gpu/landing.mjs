// Landing craft: under way, at the quay, unloading, hit and sinking. Cameras
// follow the craft, so an eval step writes them to run.spots before a picture.
const still=(name,spot,fov=55)=>({shot:name,spot,fov})
// The player stands where he cannot see the start, with stars enough.
const begin=`(async()=>{
  const {ferryOver}=await import('/src/game/landing-craft.js'),{buildUnit}=await import('/src/game/fleet.js')
  const {arena,player}=run,r=arena.response
  Object.assign(r,{level:4,points:800,coolAt:1e9,advance:1e9,dispatch:1e9,nextFire:1e9})
  arena.trafficGrid.player=player
  const target=vec(0,0,140),health={apc:160,tank:240,engine:95,patrol:75,truck:130}
  run.call=kind=>{
    const u=buildUnit(kind)
    Object.assign(u,{military:true,maxHp:health[kind],hp:health[kind],v:vec(),speed:0,age:0,fired:0,burst:0,stopped:false,
      cooldown:9,site:target.clone(),p:vec(),q:player.q.clone().identity(),order:++r.serial})
    if(!ferryOver(arena,u,target))return false
    arena.objects.push(u);arena.physics.attach(u,true);r.units.push(u)
    return true
  }
  return 1
})()`
const call=(...kinds)=>`[${kinds.map(k=>`'${k}'`)}].map(k=>run.call(k)).join()`
// Cameras in the frame of the craft and of the slip.
const look=`(()=>{
  const {landings}=run.arena,o=run.craft=landings[0]??run.craft,{slip}=o
  if(!o)return 'gone'
  const p=o.p,cos=Math.cos(o.yaw),sin=Math.sin(o.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,y,p.z-sin*x+cos*z]
  const quay=(d,y,s)=>[slip.x+slip.dx*d-slip.dz*s,y,slip.z+slip.dz*d+slip.dx*s]
  run.spots={
    bow:{eye:from(34,3.5,-15),target:from(0,-.5,0)},side:{eye:from(4,2.4,-31),target:from(0,0,0)},
    stern:{eye:from(-36,6,19),target:from(-4,0,0)},air:{eye:from(-30,30,-34),target:from(0,-2,0)},
    top:{eye:from(-8,52,-.5),target:from(4,-3,0)},deck:{eye:from(-8.4,4.6,-1.2),target:from(16,.2,.6)},
    quay:{eye:quay(4,1.7,11),target:quay(-15,-.5,-1)},street:{eye:quay(26,1.7,-3.5),target:quay(-16,1,0)},
    ramp:{eye:quay(-3,1.6,8.5),target:quay(-7,-.6,0)},wide:{eye:quay(2,8,30),target:p.toArray()},
    house:{eye:from(-1,5.4,-2.4),target:from(-12,2.6,1.2)},close:{eye:from(-17,4.4,13),target:from(-11,1,0)}}
  return {t:+run.arena.time.toFixed(1),stage:o.stage.name,ramp:+o.ramp.toFixed(2),v:+o.speed.toFixed(1),hp:+o.hp.toFixed(0),
    cargo:o.cargo.length,rolling:o.rolling.length,parts:o.parts.length,hulks:run.arena.hulks.length,craft:landings.length}
})()`
const views=(name,...spots)=>[{eval:look},...spots.map(s=>still(name+'-'+s,s))]
const place=[{aim:[[0,1.7,150],[0,1.7,60]]},{tick:3}]
export const landing=[
  ...place,{eval:begin},{eval:call('apc')},{tick:62},{eval:call('patrol')},{tick:60},{eval:call('tank')},
  {tick:360},...views('1-inbound','bow','side','stern','air','house','close'),
  {tick:330},...views('2-approach','quay','street','air'),
  {tick:150},...views('3-docked','quay','ramp','deck','top'),
  {tick:110},...views('4-rolling','quay','ramp','street','air'),
  {tick:160},...views('5-second','ramp','deck','top'),
  {tick:700},...views('6-astern','quay','air')
]
const hit=(x,y,z,r)=>`(()=>{const o=run.craft;run.arena.blast(vec(${x},${y},${z}).applyQuaternion(o.q).add(o.p),${r});return +o.hp.toFixed(1)})()`
export const sinking=[
  ...place,{eval:begin},{eval:call('apc','tank','patrol')},{tick:560},...views('6-whole','side'),
  {eval:hit(-10,4,3,8)},{tick:50},...views('7-hit','stern','side'),
  {eval:hit(-2,1,4,9.6)},{tick:20},{eval:hit(3,1,4,9.6)},{tick:120},...views('8-sinking','side','air'),
  {tick:330},...views('9-last','side','air')
]
