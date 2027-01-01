import {KINDS} from './birds-kinds.js'
import {FLY,LAND,REST,STAND,NEAR} from './birds-pool.js'
import {groundAt} from './world.js'

// How birds fly. Each one follows a point that its flock moves along, keeps its
// distance from the few birds next to it and takes over some of their velocity. It
// thinks in every second step and moves in every one.
const {sin,cos,sqrt,atan2,atan,abs,min,max,PI}=Math
const G=9.8,CLEAR=1.1          // metres between a bird in the air and the ground
// How each kind flies: the hardest pull, room to its neighbours, how much it beats
// its wings in level flight, and how much of a glide it takes in between.
const style={
  pigeon:{pull:15,room:.95,effort:.72,rest:.28},gull:{pull:7.5,room:2.1,effort:.10,rest:.9},
  crow:{pull:8,room:1.7,effort:.56,rest:.35},starling:{pull:24,room:.62,effort:.62,rest:.5},
  sparrow:{pull:20,room:.6,effort:.60,rest:.55},goose:{pull:3.6,room:1.7,effort:.74,rest:.05},
  eagle:{pull:3.4,room:12,effort:.02,rest:1},swallow:{pull:19,room:1.5,effort:.34,rest:.5},
  swarm:{pull:22,room:3.2,effort:.6,rest:0}
}
export const STYLE=KINDS.map(k=>style[k.name])
const mod=a=>a-PI*2*Math.round(a/(PI*2))
const toward=(v,target,step)=>v+(target-v)*(step>1?1:step)

// The six birds next to this one. They change slowly, so it asks the neighbours of a
// neighbour and two others by chance, a few birds at a time, never all about all.
const best=new Int16Array(NEAR),gap=new Float32Array(NEAR)
function offer(pool,i,j){
  if(j<0||j===i||pool.flock[j]!==pool.flock[i]||pool.state[j]<FLY)return
  for(let n=0;n<NEAR;n++)if(best[n]===j)return
  const dx=pool.x[j]-pool.x[i],dy=pool.y[j]-pool.y[i],dz=pool.z[j]-pool.z[i],d=dx*dx+dy*dy+dz*dz
  if(d>=gap[NEAR-1])return
  let n=NEAR-1
  while(n>0&&gap[n-1]>d){best[n]=best[n-1];gap[n]=gap[n-1];n--}
  best[n]=j;gap[n]=d
}
export function lookAround(pool,f,i){
  const {near}=pool,at=i*NEAR
  best.fill(-1);gap.fill(Infinity)
  for(let n=0;n<NEAR;n++)offer(pool,i,near[at+n])
  const friend=near[at+pool.pick(NEAR)]
  if(friend>=0)for(let n=0;n<NEAR;n++)offer(pool,i,near[friend*NEAR+n])
  for(let n=0;n<3;n++)offer(pool,i,f.crew[pool.pick(f.count)])
  for(let n=0;n<NEAR;n++)near[at+n]=best[n]
  // The ground a little ahead. To ask for it in every step would cost more than to fly.
  pool.low[i]=groundAt(pool.x[i]+pool.vx[i]*.12,pool.z[i]+pool.vz[i]*.12)
}

// The goal of a bird in its flock and the velocity that goes with it.
const goal={x:0,y:0,z:0,vx:0,vy:0,vz:0,pull:1}
function follow(pool,f,i,n,k){
  const a=pool.sx[i],b=pool.sy[i],c=pool.sz[i],g=goal
  g.vx=f.lvx;g.vy=f.lvy;g.vz=f.lvz
  if(f.mode==='mill'){
    // Everybody on a circle of its own around the middle of the flock.
    const r=f.wide*(.42+.58*abs(a)),way=c<0?-1:1,w=way*k.cruise*.82/r,t=f.age*w+b*7,s=sin(t),q=cos(t)
    const deep=f.deep/f.wide
    g.x=f.x+r*q+a*2;g.z=f.z+r*s*deep+c*2
    g.y=f.y+f.high+f.lift+b*f.spread+sin(f.age*.33+a*6)*1.3
    g.vx-=r*w*s;g.vz+=r*w*q*deep
    g.vy=0;g.pull=.7
  }else if(f.mode==='vee'){
    // Behind the wing tip of the one ahead, where the air carries.
    const row=(n+1)/2|0,side=n&1?1:-1,l=sqrt(f.lvx*f.lvx+f.lvz*f.lvz)||1,dx=f.lvx/l,dz=f.lvz/l
    const back=row*(1.5+.25*a),out=side*row*(1.42+.16*c)
    g.x=f.lx-dx*back-dz*out;g.z=f.lz-dz*back+dx*out
    g.y=f.ly+row*.05+sin(f.age*.7+n)*.18
    g.pull=.55
  }else if(f.mode==='cloud'){
    // A sheet of birds that turns, stretches and folds over itself.
    const t=f.age,u=.21*t,v=.33*t+1.6*sin(.11*t),cu=cos(u),su=sin(u),cv=cos(v),sv=sin(v)
    const breath=1+.34*sin(.47*t),long=f.wide*breath,flat=f.wide*.72/breath,thin=f.wide*(.30+.16*sin(.83*t+1.))
    const x=a*long,y=b*thin+f.wide*.34*sin(a*3.1+t*1.15)*(.6+.4*sin(.29*t)),z=c*flat+f.wide*.22*sin(a*2.3-t*.9)
    const yy=y*cv-z*sv,zz=y*sv+z*cv
    g.x=f.lx+x*cu+zz*su;g.y=f.ly+yy*.72;g.z=f.lz-x*su+zz*cu
    g.pull=1.25
  }else{
    const s=f.spread
    g.x=f.lx+a*s*1.35;g.y=f.ly+b*s*.62;g.z=f.lz+c*s*1.35
    g.pull=1
  }
}
// Out of the walls of the towers around the flock.
function clearOfTowers(pool,f,i,s){
  const {boxes,boxCount}=f,{pull}=s
  for(let n=0;n<boxCount;n++){
    const o=n*5,top=boxes[o+4]+.7
    if(pool.y[i]>top)continue
    const dx=pool.x[i]-boxes[o],dz=pool.z[i]-boxes[o+1],px=boxes[o+2]+1.9-abs(dx),pz=boxes[o+3]+1.9-abs(dz)
    if(px<=0||pz<=0)continue
    // Close below the roof it is shorter to go over it.
    if(top-pool.y[i]<min(px,pz)){pool.ay[i]+=pull*2;continue}
    if(px<pz){
      const side=dx<0?-1:1
      pool.ax[i]+=side*pull*(.4+px)
      if(px>1.75){pool.x[i]=boxes[o]+side*(boxes[o+2]+.16);if(pool.vx[i]*side<0)pool.vx[i]*=-.2}
    }else{
      const side=dz<0?-1:1
      pool.az[i]+=side*pull*(.4+pz)
      if(pz>1.75){pool.z[i]=boxes[o+1]+side*(boxes[o+3]+.16);if(pool.vz[i]*side<0)pool.vz[i]*=-.2}
    }
  }
}
function think(pool,f,i,n,k,s){
  const {x,y,z,vx,vy,vz}=pool,lands=pool.state[i]===LAND,rises=pool.since[i]<.75&&!lands
  let wx,wy,wz,stiff=2.3
  if(lands){
    const dx=pool.tx[i]-x[i],dy=pool.ty[i]-y[i],dz=pool.tz[i]-z[i],d=sqrt(dx*dx+dz*dz)
    const v=min(k.cruise*.85,.75+d*1.05)/(d||1)
    wx=dx*v;wz=dz*v
    // Down a slope of a third, and the last bit from above.
    wy=max(-3.4,min(2.4,(dy+min(5,max(0,d-.25)*.36))*2.4))
    stiff=d<5?6:3
  }else{
    follow(pool,f,i,n,k)
    const g=goal,dx=g.x-x[i],dy=g.y-y[i],dz=g.z-z[i],p=g.pull
    wx=g.vx+dx*p;wy=g.vy+dy*p;wz=g.vz+dz*p
    let v=sqrt(wx*wx+wz*wz)||1
    const most=k.cruise*(v>k.cruise*2.2?1.45:1.18)
    v=v>most?most/v:v<k.slow?k.slow/v:1
    wx*=v;wz*=v
    wy=max(-k.climb*1.5,min(k.climb,wy))
    if(rises){wy=k.climb*1.12;wx=vx[i]*1.04;wz=vz[i]*1.04;stiff=5}
  }
  let ax=(wx-vx[i])*stiff,ay=(wy-vy[i])*stiff,az=(wz-vz[i])*stiff
  const room=s.room*(lands?.55:1),{near}=pool
  for(let m=0;m<NEAR;m++){
    const j=near[i*NEAR+m]
    if(j<0||pool.flock[j]!==f.id||pool.state[j]<FLY)continue
    const dx=x[i]-x[j],dy=y[i]-y[j],dz=z[i]-z[j],d=sqrt(dx*dx+dy*dy+dz*dz)+.001
    if(d<room){
      const push=s.pull*1.35*(room-d)/(room*d)
      ax+=dx*push;ay+=dy*push*.8;az+=dz*push
    }
    if(!lands&&d<room*5){ax+=(vx[j]-vx[i])*.22;ay+=(vy[j]-vy[i])*.16;az+=(vz[j]-vz[i])*.22}
  }
  const hard=sqrt(ax*ax+ay*ay+az*az),limit=s.pull*(lands||rises?1.7:1)
  const cut=hard>limit?limit/hard:1
  pool.ax[i]=ax*cut;pool.ay[i]=ay*cut;pool.az[i]=az*cut
  if(f.boxCount)clearOfTowers(pool,f,i,s)
  if(!lands){
    const low=pool.low[i]+CLEAR-y[i]
    if(low>0)pool.ay[i]+=low*s.pull*1.6
  }
}
export function touchDown(pool,f,i){
  pool.state[i]=REST
  pool.x[i]=pool.tx[i];pool.y[i]=pool.ty[i];pool.z[i]=pool.tz[i]
  pool.vx[i]=pool.vy[i]=pool.vz[i]=pool.ax[i]=pool.ay[i]=pool.az[i]=0
  pool.pitch[i]=pool.roll[i]=pool.down[i]=0
  pool.turn[i]=.5
  pool.since[i]=0
  pool.act[i]=STAND
  pool.wait[i]=.5+pool.dice()*1.6
}
function wings(pool,f,i,dt,k,s,time,steps){
  dt*=steps
  const {vx,vy,vz}=pool,v=sqrt(vx[i]*vx[i]+vz[i]*vz[i])
  // A bird looks where it flies and leans into its turns.
  if(v>.4)pool.yaw[i]+=mod(atan2(-vx[i],-vz[i])-pool.yaw[i])*min(1,9*dt)
  const c=cos(pool.yaw[i]),q=sin(pool.yaw[i]),aside=pool.ax[i]*c-pool.az[i]*q
  pool.roll[i]=toward(pool.roll[i],-atan(aside/G)*.92,5*dt)
  let brake=0
  if(pool.state[i]===LAND){
    const dx=pool.tx[i]-pool.x[i],dz=pool.tz[i]-pool.z[i],d=sqrt(dx*dx+dz*dz)
    brake=1-min(1,max(0,(d-.6)/3.2))
  }
  pool.brake[i]=toward(pool.brake[i],brake,7*dt)
  pool.pitch[i]=toward(pool.pitch[i],atan2(vy[i],v+2)*.72+pool.brake[i]*.66,6*dt)
  const pull=sqrt(pool.ax[i]*pool.ax[i]+pool.ay[i]*pool.ay[i]+pool.az[i]*pool.az[i])/s.pull
  let effort=s.effort+max(0,vy[i]/k.climb)*.75+pull*.22+max(0,1-v/k.cruise)*.5+brake*.8
  // Now and then it glides, the big ones for long.
  const own=pool.sx[i]*9,rhythm=sin(time*(1.1+.5*pool.sy[i])*(k.rate>6?2.6:.62)+own*3)
  if(effort<1&&vy[i]<.7)effort-=s.rest*(rhythm>.15?1:0)
  const beats=pool.since[i]<.9&&pool.state[i]===FLY?1.22:effort<.24?0:min(1.15,.62+effort*.4)
  pool.beat[i]=toward(pool.beat[i],beats,(beats>pool.beat[i]?9:4.5)*dt)
  const tight=beats===0?(k.rate>6?.62:.14+.42*min(1,max(0,-vy[i]/3))):0
  pool.drawn[i]=toward(pool.drawn[i],tight,6*dt)
  pool.phase[i]+=PI*2*k.rate*(.80+.30*min(1.4,effort))*dt
  if(pool.phase[i]>PI*2)pool.phase[i]-=PI*2
}
// One flock in the air, `tick` counts the steps.
export function flyFlock(pool,f,dt,tick,time){
  const k=KINDS[f.kind],s=STYLE[f.kind],{x,y,z,vx,vy,vz,ax,ay,az,state,crew=f.crew}=pool
  // Of a flock far away nobody sees that it thinks and beats its wings half as often.
  const rare=f.far?3:1,steps=f.far?2:1
  let up=0
  for(let n=0;n<f.count;n++){
    const i=crew[n]
    if(state[i]<FLY)continue
    up++
    pool.since[i]+=dt
    if((i+tick&7)===0)lookAround(pool,f,i)
    if((i+tick&rare)===0)think(pool,f,i,n,k,s)
    vx[i]+=ax[i]*dt;vy[i]+=ay[i]*dt;vz[i]+=az[i]*dt
    x[i]+=vx[i]*dt;y[i]+=vy[i]*dt;z[i]+=vz[i]*dt
    if(state[i]===LAND){
      const dx=pool.tx[i]-x[i],dz=pool.tz[i]-z[i],dy=y[i]-pool.ty[i]
      if(dy<0){y[i]=pool.ty[i];vy[i]=0}
      if(dx*dx+dz*dz<.05&&dy<.3){touchDown(pool,f,i);continue}
      // Nobody hovers over a spot for ever. Whoever is still far from it tries another.
      if(pool.since[i]>14){
        if(f.mode!=='settle'||dx*dx+dz*dz<4){touchDown(pool,f,i);continue}
        state[i]=FLY;pool.since[i]=2
      }
    }
    if(steps===1||(i+tick&1)===0)wings(pool,f,i,dt,k,s,time,steps)
  }
  f.flying=up
  return up
}
