// Residents who are shot in their rooms: at a desk, on a sofa and in a lobby,
// each at eight moments, by the weapons of the game.
import {open} from './rooms.mjs'

const beside=[1.6,-1.6,2.1,-2.1,2.6,-2.6,1.1,-1.1,.6,-.6,0],before=[.6,-.6,1.1,-1.1,0,1.6,-1.6,2.1,-2.1]
// Stand where the line to a resident is free, `away` metres off, as if nobody
// had been hit before. `on` tells whether they sit, `use` names the room, `low`
// aims at the knees.
const face=(away,{on=true,use=null,round=beside,low=false}={})=>({eval:`(async()=>{
  const {arena}=run,{crowd,inside,physics}=arena,{tenantsOf}=await import('/src/game/tenants.js')
  const s=arena.storeys.find(s=>s.b===inside.tower&&s.f===inside.floor)
  s.alarm=crowd.occupants.walls.get(s.b).alarm=Infinity
  const room=p=>s.made.rooms.find(r=>p.x>r.x0&&p.x<r.x1&&p.z>r.z0&&p.z<r.z1)
  for(const aside of ${JSON.stringify(round)})for(const t of tenantsOf(crowd,s)){
    const {p}=t.seat
    if(!!t.seat.on!==${on}||t.lost||${use?`room(p)?.use!=='${use}'`:'false'})continue
    const yaw=t.seat.yaw+aside,eye=vec(p.x+Math.sin(yaw)*${away},p.y+1.62,p.z+Math.cos(yaw)*${away})
    const target=vec(p.x,p.y+(t.seat.on?.98:1.2),p.z),dir=target.clone().sub(eye),far=dir.length(),hit=physics.ray(eye,dir.normalize(),far,null,true)
    // Their own chair may be in the way, as it is for a shot, but no wall, and
    // the camera is not in a cupboard.
    if(room(eye)!==room(p)||hit&&hit.dist<far-.5||physics.ray(eye.clone().addScaledVector(dir,far-.5),dir.negate(),far-.5,null,true))continue
    run.spots.low={eye:eye.toArray(),target:[p.x,p.y+.5,p.z]}
    run.victim=t
    lab.aim(eye.toArray(),[p.x,${low}?p.y+.52:target.y,p.z])
    return {aside,busy:t.seat.busy,on:t.seat.on}
  }
  return 'nobody in the open'
})()`})
const moments=[4,8,12,18,36,90,900]
const film=(name,weapon)=>[
  {shot:'fall-'+name+'-0',spot:'low',fov:66},{tick:1,fire:1,weapon},
  ...moments.flatMap((n,i)=>[{tick:n,weapon},{shot:'fall-'+name+'-'+(i+1),spot:'low',fov:66}])]
export const tenantHit=[
  {tick:2},{eval:open(21,3)},{tick:2},face(2.4),...film('desk',8),
  face(2.4,{low:true}),...film('knee',8),
  {eval:open(21,0)},{tick:2},face(3,{use:'lobby',round:before}),...film('lobby',4),
  {eval:open(26,2)},{tick:2},face(2.6,{round:before}),...film('sofa',8),
  face(1.5,{round:before}),...film('sword',5),
  face(5,{round:before}),...film('rocket',0)
]
