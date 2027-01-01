import {MEASURES} from './wildlife-pose.js'
import {onLand,WATER} from './world.js'

// An animal that was hit is a loose body: it flies, tumbles, slides and comes to
// rest on its side. No blood and no points, and it is gone when nobody looks.
const SIDE=1.42       // how far it leans when it lies
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

export function knock(a,vx,vy,vz){
  if(a.dead){a.vx+=vx*.5;a.vy+=vy*.5;a.vz+=vz*.5;a.rests=false;return}
  const m=MEASURES[a.kind],across=vx*Math.cos(a.yaw)-vz*Math.sin(a.yaw)
  // From now on its middle is what moves, not its feet.
  a.pivot=m.rest[4]*.92
  a.y+=a.hover+a.pivot*a.size
  Object.assign(a,{dead:true,rests:false,hover:0,vx,vy,vz,speed:0,want:0,mood:'go',fear:0,limp:.05,down:0,lie:0,side:across>=0?-1:1})
  a.roll=(a.side)*(1.2+Math.hypot(vx,vz)*.32)
  a.spin=(a.seed-.5)*Math.hypot(vx,vz)*.35
}
export function tumble(a,land,dt){
  if(a.rests)return
  const m=MEASURES[a.kind],s=a.size,low=m.tall*.15*s,floor=land.height(a.x,a.z),lying=smooth(Math.abs(Math.sin(a.lean)))
  a.limp=Math.min(1,a.limp+dt*4)
  a.vy-=9.8*dt
  a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt
  a.lean+=a.roll*dt
  a.yaw+=a.spin*dt
  a.look+=(a.side*.5-a.look)*dt*3
  a.nod+=(-.25-a.nod)*dt*2
  a.blink=Math.min(.8,a.blink+dt)
  const wet=floor<WATER&&!onLand(a.x,a.z),rest=(wet?WATER-low*.4:floor)+low+(1-lying)*(a.pivot*s*.72-low)
  a.swing+=(Math.max(-1,Math.min(1,a.vy*.12))-a.swing)*dt*6
  if(a.y<rest){
    a.y+=(rest-a.y)*Math.min(1,dt*22)
    if(a.vy<0)a.vy=a.vy<-3?a.vy*-.24:0
    const grip=Math.exp(-dt*(wet?1.6:lying>.8?3.4:1.8))
    a.vx*=grip;a.vz*=grip;a.spin*=grip
    // Over its legs and down on the side, more than once if it was fast.
    const turn=Math.PI,near=Math.round((a.lean-a.side*SIDE)/turn)*turn+a.side*SIDE,slow=Math.hypot(a.vx,a.vz)
    a.roll+=((near-a.lean)*(slow<4?26:4)-a.roll*(slow<4?7:1.2))*dt
    if(slow<.12&&Math.abs(a.roll)<.08&&Math.abs(near-a.lean)<.06)a.rests=true
  }
}
