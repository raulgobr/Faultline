import {steered} from './sealife-dolphins.js'

// Who comes too close to a group of ducks or swans, asked a few times a second.
// Somebody on foot only makes them paddle away. A boat that runs at them, or an
// aircraft close above, drives them up.
const {abs,hypot,max}=Math
const SHY=11,TAME=3.4,CLOSE=2.2,RUNS=5.2   // metres, metres, metres, m/s on foot
const BREAD=26,STILL=.4               // metres, m/s
const ROTOR=44,PLANE=105,LOW=46
const WAVE=-1.8                       // metres: a sea as high as that has never been
// Whether something at x, z with this way of moving meets the group within seconds.
function runsAt(raft,x,z,vx,vz,wide){
  const dx=raft.x-x,dz=raft.z-z,v=hypot(vx,vz),d=hypot(dx,dz)
  if(v<1.4||d>10+wide+v*2.2)return false
  const along=(dx*vx+dz*vz)/v,aside=abs(dx*vz-dz*vx)/v
  return d<wide+3||along>-2&&aside<wide+4.5
}
export function watch(sea,raft,eye){
  if(raft.aloft)return
  // A flood wave lifts them, and they do not wait for what comes behind it. None ever
  // reaches the lake behind the dam.
  if(sea.arena.flood?.active&&!raft.home.fresh&&raft.level>WAVE)return sea.startle(raft,raft.x-1,raft.z,true)
  const {arena,player}=sea,craft=player?.craft,boat=steered(player)
  const dx=raft.x-eye.x,dz=raft.z-eye.z,d=hypot(dx,dz),high=eye.y-raft.level
  const v=craft?.v??player?.velocity,speed=v?hypot(v.x,v.z):0
  if(!boat&&(craft||player?.flying)&&high<LOW&&d<38+speed*.5&&speed>8)return sea.startle(raft,eye.x,eye.z)
  if(!boat&&high<9&&d<BREAD){
    const {tame}=raft.home
    if(d<CLOSE||speed>RUNS&&d<9)return sea.startle(raft,eye.x,eye.z)
    if(d<(tame?TAME:SHY)+(speed>2?3:0))raft.shy(eye.x,eye.z)
    else if(tame&&speed<STILL)raft.greet(eye.x,eye.z)
  }
  const boats=arena.boats
  if(boats)for(let i=0;i<boats.length;i++){
    const o=boats[i]
    if(abs(o.p.x-raft.x)>90||abs(o.p.z-raft.z)>90||!o.v)continue
    const wide=max(o.s?.z??3,2)*.5
    if(runsAt(raft,o.p.x,o.p.z,o.v.x,o.v.z,wide))return sea.startle(raft,o.p.x,o.p.z)
    if(hypot(o.p.x-raft.x,o.p.z-raft.z)<(o.s?.x??8)*.5+12&&hypot(o.v.x,o.v.z)>.5)raft.shy(o.p.x,o.p.z)
  }
  const units=arena.response?.units
  if(units)for(let i=0;i<units.length;i++){
    const u=units[i]
    if(u.kind==='helicopter'&&u.hp>0&&hypot(u.p.x-raft.x,u.p.z-raft.z)<ROTOR&&u.p.y-raft.level<LOW)return sea.startle(raft,u.p.x,u.p.z)
  }
  const planes=arena.airtraffic?.planes
  if(planes)for(let i=0;i<planes.length;i++){
    const {p,speed:fast}=planes[i]
    if(p&&fast>20&&p.y-raft.level<PLANE&&hypot(p.x-raft.x,p.z-raft.z)<PLANE)return sea.startle(raft,p.x,p.z)
  }
}
