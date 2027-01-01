import {vec,rand,clamp,TAU} from './common.js'
import {SMOKE,FIRE,GLOW,signed} from './effects-kinds.js'
import {SHARD} from './effects-shards.js'
import {STREAM} from './effects-streamers.js'
import {groundAt,landAt,WATER} from './world.js'

// What the blast of the reactor throws: burning pieces of the station that fly
// in high arcs and draw soot after them, and the gust that comes to the player
// with the front of the wave.
const PIECES=[8,16,26],PULL=9.81,DRAG=.05
const GAP=30                      // metres between two fixed points of a trail
const DUST=0xb7a78d,SPRAY=0xe6eef0
const LITTER=[0xd8d2c2,0x5d5a50,0x6f7b45,0x8a6f4c]
const at=vec(),v=vec()

// They come out of the hull of the ball, most of them slowly and a few very fast.
export function launch(fx,{site,cloud}){
  const list=[],count=fx.software?0:PIECES[fx.quality],from=cloud.tube*.9
  for(let i=0;i<count;i++){
    const turn=(i+Math.random())*TAU/count,lift=rand(.25,1.2),speed=i%3?rand(42,88):rand(88,160)
    const x=Math.cos(turn)*Math.cos(lift),y=Math.sin(lift),z=Math.sin(turn)*Math.cos(lift)
    const p=vec(site.x+x*from,cloud.high+y*from,site.z+z*from),white=Math.random()<.45,strength=white?rand(.6,1):rand(.2,.55)
    list.push({p,v:vec(x*speed,y*speed,z*speed),burns:rand(3,7.5),full:strength,
      // The same fields as a line of effects-streamers.js, written by hand.
      start:p.clone(),last:p.clone(),way:vec(x,y,z),startWay:vec(x,y,z),kind:white?STREAM.ROCKET:STREAM.SOOT,
      startTime:fx.time,lastTime:fx.time,startStrength:strength,strength,at:fx.streamers.ring.slot()})
  }
  return list
}
export function fly(fx,list,dt){
  for(let i=list.length-1;i>=0;i--){
    const c=list[i],{p,v:way}=c
    way.multiplyScalar(1-DRAG*dt)
    way.y-=PULL*dt
    p.addScaledVector(way,dt)
    c.burns-=dt
    if(c.burns>-1)trail(fx,c)
    const wet=!landAt(p.x,p.z),floor=wet?WATER:groundAt(p.x,p.z)
    if(p.y>floor)continue
    land(fx,at.set(p.x,floor,p.z),wet)
    list.splice(i,1)
  }
}
function trail(fx,c){
  const {streamers,time}=fx
  if(c.last.distanceToSquared(c.start)>GAP*GAP){
    streamers.write(c,c.last,c.lastTime)
    c.start.copy(c.last);c.startWay.copy(c.way)
    c.startTime=c.lastTime;c.startStrength=c.strength
    c.at=streamers.ring.slot()
  }
  c.way.copy(c.v).normalize()
  c.last.copy(c.p)
  c.lastTime=time
  c.strength=clamp(c.burns+1,0,1)*c.full
  streamers.write(c,c.p,time)
}
function land(fx,p,wet){
  const far=p.distanceTo(fx.eye)
  if(far>900)return
  fx.puff(p,v.set(0,wet?17:7,0),rand(5,9),rand(1.2,2),wet?SPRAY:DUST,SMOKE,.7,wet?0:-1,wet?2:1)
  fx.puff(p,v.set(signed(),4,signed()),rand(7,12),rand(2,3.4),wet?SPRAY:0x5a5048,SMOKE,.5)
  if(wet)return
  fx.puff(p,v.set(0,2,0),rand(3,5),rand(.7,1.2),0xffa040,FIRE,.9,1)
  fx.puff(p,v.set(0,0,0),14,.3,0xff9a3c,GLOW,.6)
}

// Dust, leaves and rubbish that race past while the front goes by.
export function gust(fx,n,eye,dt){
  const dx=eye.x-n.site.x,dz=eye.z-n.site.z,d=Math.hypot(dx,dz),behind=n.front-d
  if(behind<-20||behind>150||d>1700||n.frontMass<=0||eye.y>140)return
  const x=dx/Math.max(d,1),z=dz/Math.max(d,1),power=n.frontMass*(1-Math.max(behind,0)/170)
  const wet=!landAt(eye.x,eye.z),speed=(26+38*power)
  n.gust=(n.gust??0)+dt*(24+34*fx.quality)*power
  for(;n.gust>1;n.gust--){
    const side=signed()*26,back=rand(2,34),high=Math.max(groundAt(eye.x,eye.z),WATER)+rand(.3,7)
    at.set(eye.x-x*back-z*side,Math.max(high,eye.y-6),eye.z-z*back+x*side)
    fx.puff(at,v.set(x*speed*rand(.7,1.2),rand(-1,3),z*speed*rand(.7,1.2)),rand(2.4,6.5),rand(.45,1.1),wet?SPRAY:DUST,SMOKE,.34*power+.08,0,1.6)
  }
  if(n.swept||behind<0||fx.software)return
  n.swept=true
  at.set(eye.x-x*16,Math.max(eye.y,1),eye.z-z*16)
  fx.shards.burst(SHARD.STONE,at,Math.round((26+30*fx.quality)*power),{spread:15,speed:9,up:.3,size:[.03,.17],life:[2.5,5],
    colors:LITTER,time:fx.time,craters:fx.craters,drift:v.set(x*speed*.8,5,z*speed*.8)})
}
