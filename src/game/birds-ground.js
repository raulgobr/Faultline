import {KINDS} from './birds-kinds.js'
import {REST,LAND,STAND,PECK,WALK,LOOK} from './birds-pool.js'
import {STARTLED,launch} from './birds-flock.js'

// Birds on their feet: they stand, look about, peck, walk or hop to the next crumb
// and make way for whoever comes by. What startles one goes to its neighbours.
const {sin,cos,sqrt,atan2,abs,min,max,PI}=Math
const mod=a=>a-PI*2*Math.round(a/(PI*2))
const toward=(v,target,step)=>v+(target-v)*(step>1?1:step)
const hops=KINDS.map(k=>k.name==='sparrow'||k.name==='starling')
const pace=KINDS.map(k=>({pigeon:.42,gull:.5,crow:.46,starling:.55,sparrow:.6,goose:.36,eagle:.25,swallow:.3,swarm:0})[k.name])
const PECKS=2.6          // of the beak, a second

function choose(pool,f,i){
  const r=pool.dice(),{place}=f
  if(place?.asleep){pool.act[i]=STAND;pool.wait[i]=6+pool.dice()*12;return}
  if(!place?.ground){
    // On a ledge there is little to do but to look about.
    pool.act[i]=LOOK
    pool.wait[i]=.7+pool.dice()*3
    pool.hop[i]=pool.dice()*200
    return
  }
  if(r<.46){pool.act[i]=PECK;pool.wait[i]=(1+(pool.dice()*4|0))/PECKS}
  else if(r<.80){
    const turn=pool.yaw[i]+(pool.dice()-.5)*2.4,far=.25+pool.dice()*.9
    place.step(pool,f,i,pool.x[i]-sin(turn)*far,pool.z[i]-cos(turn)*far)
  }else{pool.act[i]=r<.93?LOOK:STAND;pool.wait[i]=.4+pool.dice()*1.8;pool.hop[i]=pool.dice()*200}
}
export function walkTo(pool,i,x,z,seconds=4){
  pool.act[i]=WALK
  pool.tx[i]=x;pool.tz[i]=z
  pool.wait[i]=seconds
}
// Someone comes close: aside on foot when they stroll (0), a flutter to the next free
// spot when they nearly step on it (1), up and away when they run (2).
function makeWay(pool,f,i){
  const {threats}=f,x=pool.x[i],z=pool.z[i]
  for(let n=0;n<f.threatCount;n++){
    const o=n*4,dx=x-threats[o],dz=z-threats[o+1],reach=threats[o+2],d=dx*dx+dz*dz
    if(d>reach*reach)continue
    if(threats[o+3]>2.4||d<.2*reach*reach||!f.place?.ground){
      f.fx=threats[o];f.fz=threats[o+1]
      return threats[o+3]>2.4||!f.place?.ground?2:1
    }
    if(pool.act[i]!==WALK||pool.since[i]>.5){
      const l=sqrt(d)||1
      f.place.step(pool,f,i,x+dx/l*1.1,z+dz/l*1.1)
      pool.since[i]=0
    }
    return 0
  }
  return 0
}
// Returns how many took off by themselves in this step.
export function standFlock(pool,f,dt,tick){
  const kind=f.kind,k=KINDS[kind],speed=pace[kind],hopping=hops[kind]
  let gone=0
  for(let n=0;n<f.count;n++){
    const i=f.crew[n]
    if(pool.state[i]!==REST)continue
    pool.since[i]+=dt
    pool.wait[i]-=dt
    const act=pool.act[i]
    if(act===STARTLED){
      pool.down[i]=toward(pool.down[i],0,14*dt)
      pool.beat[i]=0
      if(pool.wait[i]<=0){launch(pool,f,i);gone++}
      continue
    }
    if(f.threatCount&&(i+tick&7)===0){
      const fear=makeWay(pool,f,i)
      if(fear===2){
        pool.act[i]=STARTLED
        pool.wait[i]=pool.dice()*.12
        continue
      }
      if(fear===1){
        launch(pool,f,i)
        f.place.spot(pool,f,i)
        pool.state[i]=LAND
        f.flying++
        continue
      }
    }
    let down=0,step=0
    if(act===PECK)down=sin(pool.wait[i]*PI*2*PECKS)>-.35?1:.52
    else if(act===WALK){
      const dx=pool.tx[i]-pool.x[i],dz=pool.tz[i]-pool.z[i],d=sqrt(dx*dx+dz*dz)
      if(d<.04||pool.wait[i]<=0)pool.wait[i]=0
      else{
        const hurry=pool.since[i]<1?1.9:1,v=min(d/dt,speed*hurry)
        pool.yaw[i]+=mod(atan2(-dx,-dz)-pool.yaw[i])*min(1,8*dt)
        pool.x[i]+=dx/d*v*dt;pool.z[i]+=dz/d*v*dt
        if(f.place?.wild)pool.ty[i]=f.place.height(pool.x[i],pool.z[i])
        if(hopping)pool.phase[i]+=dt*PI*3.4*hurry
        pool.y[i]=pool.ty[i]+(hopping?abs(sin(pool.phase[i]))*.035:0)
        if(!hopping){
          pool.phase[i]+=v*dt/k.legs[2]*PI*.86
          step=1
        }
      }
    }
    if(f.place&&!f.place.ground)pool.yaw[i]+=mod(pool.face[i]-pool.yaw[i])*min(1,5*dt)
    // A bird looks with one eye at a time, in jerks.
    const glance=act===LOOK?(pool.hop[i]%5)*.25:.5
    pool.turn[i]=toward(pool.turn[i],f.place?.asleep?.96:glance,13*dt)
    pool.down[i]=toward(pool.down[i],f.place?.asleep?.10:down,(down>pool.down[i]?26:15)*dt)
    pool.beat[i]=toward(pool.beat[i],step,12*dt)
    if(pool.phase[i]>PI*2)pool.phase[i]-=PI*2
    if(pool.wait[i]<=0){
      if(act===WALK)pool.y[i]=pool.ty[i]
      choose(pool,f,i)
    }
  }
  return gone
}
