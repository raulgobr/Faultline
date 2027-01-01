import {KINDS} from './birds-kinds.js'
import {REST,FLY,LAND} from './birds-pool.js'
import {WATER,groundAt} from './world.js'
import {clamp} from './common.js'

// What a flock does as one: rest at its place, go up together, circle once or twice,
// come down again, or leave. The point that it follows in the air moves here.
const {sin,cos,sqrt,abs,min,max,PI}=Math
const REACTION=.28       // seconds between the first and the last to notice
const SOUND=340
export const SWAY=20     // metres that the cloud of starlings rises and sinks

export const flies=f=>f.mode!=='rest'
// Somebody frightens the flock from (x,z). `loud` runs from 0 to 1.
export function rouse(pool,f,x,z,loud=.5,sound=false){
  const first=f.mode==='rest'
  f.calm=max(f.calm,6+loud*17+pool.dice()*4)
  if(f.mode==='settle')f.mode='circle'
  f.fx=x;f.fz=z
  let up=0,ahead=0
  for(let n=0;n<f.count;n++){
    const i=f.crew[n]
    if(pool.state[i]===LAND)pool.state[i]=FLY
    if(pool.state[i]!==REST||pool.act[i]===STARTLED){ahead++;continue}
    const dx=pool.x[i]-x,dz=pool.z[i]-z,d=sqrt(dx*dx+dz*dz)
    pool.act[i]=STARTLED
    // The nearest go first, and the noise takes its time as well.
    pool.wait[i]=(sound?d/SOUND:0)+pool.dice()*REACTION*(1.4-loud)+min(.35,d*.008)
    up++
  }
  // Those that went ahead by themselves take the flock along, even if nobody is left.
  if(first&&(up||ahead)){
    f.mode='circle'
    // They go round the way that leads away from the noise.
    f.angle=Math.atan2(f.z-z,f.x-x)
    f.sense=pool.dice()<.5?-1:1
    f.lx=f.x;f.ly=f.y+2;f.lz=f.z
    f.lvx=f.lvy=f.lvz=0
  }
  // Those that sail already go higher for a while.
  if(f.mode==='mill')f.lift=max(f.lift,6+loud*12)
  return up
}
export const STARTLED=4
// Off its feet with a clap of the wings, away from what frightened it.
export function launch(pool,f,i){
  const k=KINDS[f.kind]
  let dx=pool.x[i]-f.fx,dz=pool.z[i]-f.fz
  const d=sqrt(dx*dx+dz*dz)||1,side=(pool.dice()-.5)*1.3,push=1.6+pool.dice()*1.8
  dx/=d;dz/=d
  pool.state[i]=FLY
  pool.since[i]=0
  pool.vx[i]=(dx-dz*side)*push
  pool.vz[i]=(dz+dx*side)*push
  pool.vy[i]=k.climb*(.45+pool.dice()*.3)
  pool.beat[i]=1.1
  pool.phase[i]=pool.dice()*.8
  pool.down[i]=0
}
// The oval that a flock flies has to fit between the towers around it.
export function roomToFly(f){
  const height=f.y+f.high-3
  let east=30,west=30,south=30,north=30
  for(let n=0;n<f.boxCount;n++){
    const o=n*5,b=f.boxes
    if(b[o+4]<height)continue
    const dx=b[o]-f.x,dz=b[o+1]-f.z,px=abs(dx)-b[o+2]-2.6,pz=abs(dz)-b[o+3]-2.6
    if(px>pz){if(pz<9)dx>0?east=min(east,max(2.5,px)):west=min(west,max(2.5,px))}
    else if(px<9)dz>0?south=min(south,max(2.5,pz)):north=min(north,max(2.5,pz))
  }
  f.cx=f.x+(east-west)*.5;f.cz=f.z+(south-north)*.5
  f.wide=clamp((east+west)*.5,3,26);f.deep=clamp((south+north)*.5,3,26)
}
function moveLead(f,k,dt){
  if(f.mode==='circle'||f.mode==='settle'){
    const w=f.sense*k.cruise*.78/max(4,sqrt((f.wide*f.wide+f.deep*f.deep)*.5))
    f.angle+=w*dt
    const c=cos(f.angle),s=sin(f.angle),x=f.cx+f.wide*c,z=f.cz+f.deep*s
    const y=f.y+f.high*(f.mode==='settle'?.62:1)+1.8*sin(f.angle*1.7)
    // It starts where the flock is and catches up with the oval.
    const g=min(1,dt*(f.age<2?1.3:3.2))
    const lx=f.lx+(x-f.lx)*g,ly=f.ly+(y-f.ly)*g,lz=f.lz+(z-f.lz)*g
    f.lvx=(lx-f.lx)/dt;f.lvy=(ly-f.ly)/dt;f.lvz=(lz-f.lz)/dt
    f.lx=lx;f.ly=ly;f.lz=lz
  }else if(f.mode==='away'||f.mode==='vee'){
    f.lx+=f.lvx*dt;f.lz+=f.lvz*dt
    const high=max(WATER,groundAt(f.lx,f.lz))+f.high
    f.lvy=clamp((max(high,f.floor)-f.ly)*.4,-k.climb*.5,k.climb*.8)
    f.ly+=f.lvy*dt
  }else if(f.mode==='cloud'){
    const t=f.age,x=f.x+f.deep*(sin(.151*t)+.45*sin(.317*t+1.3)),z=f.z+f.deep*(cos(.123*t+.7)+.45*sin(.283*t))
    const y=f.y+f.high+SWAY*(.68*sin(.21*t)+.32*sin(.53*t+2.))
    if(f.age<=dt){f.lx=x;f.ly=y;f.lz=z}
    const g=min(1,dt*1.6),lx=f.lx+(x-f.lx)*g,ly=f.ly+(y-f.ly)*g,lz=f.lz+(z-f.lz)*g
    f.lvx=(lx-f.lx)/dt;f.lvy=(ly-f.ly)/dt;f.lvz=(lz-f.lz)/dt
    f.lx=lx;f.ly=ly;f.lz=lz
  }
}
// The flock goes for good, away from (x,z) or wherever it likes.
export function leave(pool,f,x=f.x,z=f.z){
  if(f.leaving)return
  const k=KINDS[f.kind]
  // Those that sit get up, on the ground as well as on the roof of a boat.
  rouse(pool,f,x,z,.6)
  let dx=f.x-x,dz=f.z-z
  const d=sqrt(dx*dx+dz*dz),turn=d<1?pool.dice()*PI*2:Math.atan2(dz,dx)
  f.leaving=true
  f.follow=null
  if(f.mode!=='vee'){
    f.mode='away'
    let sx=0,sy=0,sz=0
    for(let n=0;n<f.count;n++){const i=f.crew[n];sx+=pool.x[i];sy+=pool.y[i];sz+=pool.z[i];if(pool.state[i]===LAND)pool.state[i]=FLY}
    f.lx=sx/f.count;f.ly=sy/f.count+3;f.lz=sz/f.count
    f.lvx=cos(turn)*k.cruise;f.lvz=sin(turn)*k.cruise
    f.high=max(f.high,30)
    f.floor=f.ly+18
  }
  f.age=0
}
export function flockStep(pool,f,dt){
  const k=KINDS[f.kind]
  f.age+=dt
  if(f.follow){
    // Behind the boat, where the wake turns up what they eat.
    const {p,v,s}=f.follow,vx=v?.x??0,vz=v?.z??0,l=sqrt(vx*vx+vz*vz),back=l>.5?(s?.x??20)*.45/l:0
    f.x=p.x-vx*back;f.z=p.z-vz*back
    f.lvx=vx;f.lvz=vz;f.lvy=0
  }
  f.lift*=1-min(1,.05*dt)
  f.nerves*=1-min(1,.02*dt)
  if(f.mode==='rest')return
  moveLead(f,k,dt)
  if(f.mode==='circle'){
    f.calm-=dt
    if(f.calm<0&&f.place&&!f.leaving){f.mode='settle';f.nextDown=.3;f.age=0}
  }else if(f.mode==='settle'){
    f.nextDown-=dt
    if(f.nextDown>0)return
    f.nextDown=.05+pool.dice()*(2.4/max(4,f.count))
    let resting=0,chosen=-1,least=1e9
    for(let n=0;n<f.count;n++){
      const i=f.crew[n]
      if(pool.state[i]===REST)resting++
      else if(pool.state[i]===FLY&&pool.since[i]>1){
        const dx=pool.x[i]-pool.tx[i],dz=pool.z[i]-pool.tz[i],d=dx*dx+dz*dz
        if(d<least){least=d;chosen=i}
      }
    }
    if(chosen>=0){f.place.spot(pool,f,chosen);pool.state[chosen]=LAND;pool.since[chosen]=1}
    else if(resting===f.count){f.mode='rest';f.calm=0}
  }
}
