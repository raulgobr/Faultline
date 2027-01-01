import {vec} from './common.js'
import {MEASURES,strideOf} from './wildlife-pose.js'
import {NAMES} from './wildlife-kinds.js'
import {blocked,wrap,yawOf} from './wildlife-land.js'

// It is autumn: two stags of a herd walk up to each other, lock their antlers and
// push to and fro until one of them gives in and the other one bellows. They hear
// little meanwhile, so somebody who is quiet can come close and watch.
//   duel  {a, b, x, z, yaw, v, to, spin, lock, until}: a looks along yaw and pushes
//         with v metres per second, b stands against him, the antlers meet at x, z
const STAG=NAMES.indexOf('stag'),APART=1.56     // metres from a stag of size 1 to the antlers of the other one
const MEET=11                                   // metres between two that see each other as rivals
const clamp=(v,a,b)=>v<a?a:v>b?b:v

// Once per thought of a calm herd. True while two of them are at it.
export function rivals(mind,g){
  const {time,rng,land}=mind
  if(g.duel){
    const d=g.duel
    if(d.a.dead||d.b.dead||d.lock<1&&time>d.until-12){part(g);g.spar=time+30;return false}
    if(d.lock<1)return true
    d.to=(rng()-.5)*2.3;d.spin=(rng()-.5)*.5
    if(rng()<.55)mind.wild.cry('antlers',d.x,d.a.y+.75,d.z,1,{species:'antlers'})
    if(time>d.until)yieldTo(mind,g)
    return true
  }
  if(g.task!=='graze'||time<(g.spar??=time+6+rng()*22))return false
  const [a,b]=g.members.filter(o=>o.kind===STAG&&!o.dead)
  g.spar=time+20
  if(!b||Math.hypot(a.x-b.x,a.z-b.z)>g.nature.spread*2.2)return false
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2
  if(land.cost(x,z,false)>1||!land.clear(x,z))return false
  g.duel={a,b,x,z,yaw:yawOf(b.x-a.x,b.z-a.z),v:0,to:0,spin:0,lock:0,until:time+24+rng()*14}
  a.duel=b.duel=g.duel
  return true
}
export function part(g){
  const d=g.duel
  if(!d)return
  d.a.duel=d.b.duel=g.duel=null
}
// The one who gives in trots off, the other one tells everybody.
function yieldTo(mind,g){
  const {time,rng}=mind,{a,b}=g.duel,[won,lost]=rng()<.5?[a,b]:[b,a]
  part(g)
  g.spar=time+70+rng()*80
  lost.goal=yawOf(lost.x-won.x,lost.z-won.z);lost.want=MEASURES[STAG].trot;lost.mood='go';lost.busy=time+4.5
  lost.toX=lost.x+(lost.x-won.x)*9;lost.toZ=lost.z+(lost.z-won.z)*9
  won.mood='roar';won.want=0;won.busy=time+3.8
  mind.voice(g,won,'bellow')
}
// Every step: both walk to their places, then they push.
export function shove(a,bodies,m,dt){
  const d=a.duel,{land}=bodies,first=d.a===a,yaw=first?d.yaw:wrap(d.yaw+Math.PI),r=APART*a.size
  if(first&&d.lock===1){
    d.v+=(d.to-d.v)*Math.min(1,dt*2.4)
    d.yaw=wrap(d.yaw+d.spin*dt)
    const x=d.x-Math.sin(d.yaw)*d.v*dt,z=d.z-Math.cos(d.yaw)*d.v*dt
    if(blocked(land.cost(x,z,true))||!land.clear(x,z))d.v=d.to=-d.to
    else{d.x=x;d.z=z}
  }
  const far=d.lock===1?r:r+1.1,dx=d.x+Math.sin(yaw)*far-a.x,dz=d.z+Math.cos(yaw)*far-a.z,off=Math.hypot(dx,dz)
  const go=Math.min(off,(d.lock===1?2.6:1.5)*dt),turn=wrap(yaw-a.yaw)
  a.yaw=a.aim=a.goal=wrap(a.yaw+clamp(turn,-2.2*dt,2.2*dt))
  if(off>1e-5){a.x+=dx/off*go;a.z+=dz/off*go}
  // Hooves that are pushed back step backwards.
  const ahead=off>1e-5?-(dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw))/off*go:0
  a.speed=clamp(go/dt,d.lock===1?.45:0,1.6)
  a.phase+=ahead/(strideOf(m,Math.max(.6,a.speed))*a.size)
  a.ready=off<.12&&Math.abs(turn)<.12
  if(d.lock<1&&d.a.ready&&d.b.ready){
    d.lock=1
    bodies.arena.emit('antlers',vec(d.x,a.y+.75,d.z),2,null,{species:'antlers'})
  }
  a.mood=d.lock===1?'spar':'look'
  a.lookX=d.x;a.lookZ=d.z
}
