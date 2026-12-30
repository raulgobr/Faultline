// Boats in the harbour: whole, hit, burning, sinking and gone. Cameras follow
// the boat, so an eval step writes them to run.spots just before each picture.
const still=(name,spot,fov=50)=>({shot:name,spot,fov})
// Cameras in the frame of the boat, and on the promenade south of the city.
const cameras=i=>`(()=>{
  const {boats}=run.arena,boat=boats[${i}],hulks=run.arena.hulks.filter(o=>o.boat===boat),o=boat.broken?hulks[0]??boat:boat,a=v=>v.toArray().map(x=>+x.toFixed(2))
  const p=run.mid=boat.broken&&!hulks.length?run.mid:o.p.clone().setY(-3.6),cos=Math.cos(boat.yaw),sin=Math.sin(boat.yaw)
  const from=(x,y,z)=>[p.x+cos*x+sin*z,y,p.z-sin*x+cos*z],z=boat.p.z>236?1:-1
  run.spots={
    shore:{eye:[p.x-34,2.3,Math.min(233,p.z-40)],target:[p.x,.2,p.z]},
    close:{eye:from(-20,3.5,-24*z),target:[p.x,-1,p.z]},
    air:{eye:from(-46,34,-50*z),target:[p.x,-3,p.z]},
    high:{eye:from(20,70,-80*z),target:[p.x,-3,p.z]},
    stern:{eye:from(-44,4,-10*z),target:[p.x,-1,p.z]}}
  return {p:a(boat.p),hp:+boat.hp.toFixed(1),way:+boat.way.toFixed(2),list:+boat.list.toFixed(2),trim:+boat.trim.toFixed(2),
    draft:+boat.draft.toFixed(1),parts:boat.parts.length,marks:boat.marks,fires:run.fx.fires.length,hulks:hulks.length,score:run.arena.score.total,gone:boat.gone}
})()`
// Turn the player to where the boat will be when the shot arrives.
const aim=(i,speed,height=1.5,along=0)=>`(()=>{
  const {arena,player}=run,boat=arena.boats[${i}]
  player.eye.copy(run.camera.eye.clone().set(boat.p.x+(${along})*3-20,2.4,Math.min(233,boat.p.z-40)))
  const to=boat.p.clone().addScaledVector(vec(Math.cos(boat.yaw),0,-Math.sin(boat.yaw)),${along}).setY(-3.6+${height})
  to.addScaledVector(boat.v,player.eye.distanceTo(to)/${speed})
  const d=to.sub(player.eye).normalize()
  player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y);player.orient()
  arena.cooldowns.fill(0)
  return 1
})()`
const bolt=(i,height,along,wait=45)=>[{eval:aim(i,156,height,along)},{tick:wait,fire:1,weapon:0}]
const look=(i,name,spots,fov)=>[{eval:cameras(i)},...spots.map(s=>still(name+'-'+s,s,fov))]
export const boats=[
  {tick:20},...look(0,'ferry-0-whole',['shore','close','air']),
  ...bolt(0,4.5,-7,70),...look(0,'ferry-1-hit',['shore','close','air']),
  ...bolt(0,4,8,30),{tick:260},...look(0,'ferry-2-burning',['shore','close','air']),
  ...bolt(0,2,-14,200),...look(0,'ferry-3-listing',['shore','close','air']),
  {tick:560},...look(0,'ferry-4-sinking',['shore','close','air']),
  {tick:330},...look(0,'ferry-5-last',['shore','close','air']),
  {tick:420},...look(0,'ferry-6-gone',['shore','close','air'])
]
// Smaller craft, and what a meteor does.
const meteor=i=>`(()=>{
  const {arena}=run,boat=arena.boats[${i}],from=boat.p.clone().add(vec(4,150,60))
  arena.projectiles.push({kind:'meteor',p:from,v:boat.p.clone().addScaledVector(boat.v,1).setY(-1).sub(from).normalize().multiplyScalar(148),life:3.3,first:true})
  return 1
})()`
const blast=(i,x,y,z,r)=>`(()=>{
  const {arena}=run,boat=arena.boats[${i}]
  arena.blast(vec(${x},${y},${z}).applyQuaternion(boat.q).add(boat.p),${r})
  return +boat.hp.toFixed(1)
})()`
export const craft=[
  {tick:20},...look(1,'launch-0-whole',['close','air'],34),
  {eval:blast(1,-3,3,2,6)},{tick:75},...look(1,'launch-1-burning',['close','air'],34),
  {eval:blast(1,2,2,2,7)},{tick:240},...look(1,'launch-2-sinking',['close','air'],34),
  {tick:300},...look(1,'launch-3-raft',['close','air'],34),
  {eval:meteor(3)},{tick:95},...look(3,'meteor-1-strike',['close','air']),
  {tick:330},...look(3,'meteor-2-halves',['close','air','high']),
  {tick:520},...look(3,'meteor-3-raft',['close','air']),
  {tick:10},...look(2,'tug-0-whole',['close','high']),
  {eval:blast(2,3,3,2,9.65)},{tick:20},{eval:blast(2,3,3,2,9.65)},{tick:420},...look(2,'tug-1-sinking',['close','high'])
]
// The same moment drawn by the card and by the processor. Compare the files:
// nothing but noise may differ.
const twin=i=>[...look(i,'twin-'+i+'-card',['close']),{eval:`run.arena.boats[${i}].loose=true`},still(`twin-${i}-cpu-close`,'close')]
export const twins=[{tick:200},...[0,1,2,3].flatMap(twin)]
