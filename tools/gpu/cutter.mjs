// The harbour cutter at Fort Calder from arm's length: how the close-up of its
// hull, deck and wheelhouse holds up beside somebody who stands on the quay.
const still=(name,fov=55)=>({shot:'cutter-'+name,spot:name,fov})
const cameras=`(()=>{
  const boat=run.arena.boats.find(b=>b.craft==='cutter'),p=boat.p,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,p.y+y,p.z-sin*x+cos*z],s=-1
  run.spots={
    side:{eye:from(3,2.4,9*s),target:from(-1,3.2,0)},
    foredeck:{eye:from(12.6,5.6,-3.4*s),target:from(5,3.3,0)},
    house:{eye:from(6.5,5.4,6.5*s),target:from(0,4.6,0)},
    aftdeck:{eye:from(-15.5,6.2,4.6*s),target:from(-7.5,3.4,0)},
    top:{eye:from(-6,11,9*s),target:from(-1,6,0)},
    stem:{eye:from(17.5,2.2,4.8*s),target:from(9,1.9,1*s)},
    water:{eye:from(15,1.4,11*s),target:from(0,3,0)},
    quarter:{eye:from(-20,4,9*s),target:from(-4,3.2,0)}}
  return p.toArray().map(v=>+v.toFixed(1))
})()`
export const cutter=[{tick:20},{eval:cameras},...['side','foredeck','house','aftdeck','top','stem','water','quarter'].map(name=>still(name))]
cutter.areas=['fort']

// The harbour tug on its course, boat number 2, from 4 to 15 metres.
const tugStill=(name,fov=55)=>({shot:'tug-'+name,spot:name,fov})
const tugCameras=`(()=>{
  const boat=run.arena.boats[2],p=boat.p,cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,p.y+y,p.z-sin*x+cos*z]
  run.spots={
    side:{eye:from(4,3.2,14),target:from(0,3.4,0)},
    stem:{eye:from(15,3.4,5.5),target:from(6,2.6,0)},
    house:{eye:from(8,5.6,7.5),target:from(2,5.2,0)},
    aftdeck:{eye:from(-11.5,6.6,5),target:from(-4,3.2,0)},
    foredeck:{eye:from(11.5,6.2,-3),target:from(6,3,0)},
    top:{eye:from(-5,11,9),target:from(1,5.6,0)},
    tyres:{eye:from(3.5,2,7.5),target:from(1.5,1.7,3)},
    far:{eye:from(30,14,60),target:from(0,3,0)}}
  return p.toArray().map(v=>+v.toFixed(1))
})()`
export const tug=[{tick:20},{eval:tugCameras},...['side','stem','house','aftdeck','foredeck','top','tyres'].map(name=>tugStill(name)),tugStill('far',20)]

// The tug and its barge hit, broken in two and going down, from 5 to 20 metres.
const wreckCameras=`(()=>{
  const {arena}=run,boat=arena.boats[2],hulks=arena.hulks.filter(o=>o.boat===boat),has=(o,...names)=>names.every(n=>o.parts.some(a=>a.shape===n))
  const cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw),mid=run.tugAt=hulks.length&&run.tugAt||boat.p.clone()
  const from=(p,x,y,z)=>[p.x+cos*x+sin*z,y-3.6,p.z-sin*x+cos*z],aim=(p,x,y)=>from(p,x,y,0)
  const bow=hulks.find(o=>has(o,'tugBow'))?.p??mid,stern=hulks.find(o=>has(o,'tugStern'))?.p??mid
  const lash=hulks.find(o=>has(o,'bargeHull'))?.p,barge=lash??mid.clone().set(mid.x-cos*37,0,mid.z+sin*37)
  run.spots={
    port:{eye:from(mid,4,6,-17),target:aim(mid,0,1.5)},
    star:{eye:from(mid,3,6,17),target:aim(mid,0,1.5)},
    bow:{eye:from(bow,-7,5,8),target:aim(bow,0,1)},
    stern:{eye:from(stern,7,5,-8),target:aim(stern,0,1)},
    keel:{eye:from(bow,9,1.6,8),target:aim(bow,0,1)},
    barge:{eye:from(barge,12,7,13),target:aim(barge,3,1)},
    bargeEnd:{eye:from(barge,-24,5,9),target:aim(barge,-10,1)}}
  return {hulks:hulks.map(o=>[o.parts.length,+o.draft.toFixed(1),+o.list.toFixed(2),+o.trim.toFixed(2),!!o.under]),parts:boat.parts.length,hp:+boat.hp.toFixed(1)}
})()`
const strike=(x,y,z,r)=>`(()=>{
  const {arena}=run,boat=arena.boats[2],p=boat.p.clone().set(${x},${y},${z}).applyQuaternion(boat.q).add(boat.p)
  arena.blast(p,${r});return +boat.hp.toFixed(1)
})()`
const falling=`(()=>{
  const {arena}=run,boat=arena.boats[2],p=boat.p.clone();p.x+=4;p.y+=150;p.z+=60
  arena.projectiles.push({kind:'meteor',p,v:boat.p.clone().addScaledVector(boat.v,1).setY(-1).sub(p).normalize().multiplyScalar(148),life:3.3,first:true})
  return 1
})()`
const wreckShots=(state,...spots)=>[{eval:wreckCameras},...spots.map(spot=>({shot:`tugwreck-${state}-${spot}`,spot,fov:55}))]
export const tugwreck=[{tick:20},{eval:strike(4,1.2,4.4,5)},{eval:strike(-36,2.6,5.6,6)},{tick:60},...wreckShots('1hit','star','barge'),
  {eval:strike(3,3.6,3,8)},{tick:150},...wreckShots('2down','star','port'),{tick:240},...wreckShots('3sinking','star','barge','bargeEnd')]
export const tugbreak=[{tick:20},{eval:falling},{tick:100},...wreckShots('1broken','star','port','bow','stern'),
  {tick:130},...wreckShots('2sinking','star','bow','stern','keel')]
