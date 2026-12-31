import {W,HIP,SHOULDER,KNEE,CHEST,HEAD} from './ragdoll.js'
import {gravity} from './gravity.js'

// How hard a falling body is stopped. Gravity and muscles change the motion of
// the trunk a little from tick to tick. The street, a wall or a bonnet change
// it at once, and that is what can be heard. Hands and feet weigh too little.
const HEAVY=[HIP,HIP+1,SHOULDER,SHOULDER+1,KNEE,KNEE+1,CHEST,HEAD]
const ALL=HEAVY.reduce((sum,i)=>sum+1/W[i],0),SHARE=HEAVY.map(i=>1/W[i]/ALL),BITS=HEAVY.reduce((bits,i)=>bits|1<<i,0)
// More than so many metres a second within a second is a blow. What follows
// within a moment belongs to it, and below SOFT it is only a rustle.
const SUDDEN=27,MOMENT=.045,SOFT=1.1
const from=[0,0,0],to=[0,0,0]
function motion(v,out){
  out[0]=out[1]=out[2]=0
  for(let n=0;n<HEAVY.length;n++){
    const j=HEAVY[n]*3,k=SHARE[n]
    out[0]+=v[j]*k;out[1]+=v[j+1]*k;out[2]+=v[j+2]*k
  }
}

// Advances the body of the fall `f` and returns how many metres a second the
// blow took that ends in this tick, or 0.
export function advance(f,dt,damping){
  const {body}=f
  motion(body.v,from)
  body.advance(dt,damping)
  motion(body.v,to)
  const jolt=Math.hypot(to[0]-from[0],to[1]-from[1]+gravity*dt,to[2]-from[2])
  if((f.blow||body.touched&BITS)&&jolt>SUDDEN*dt){
    f.blow+=jolt
    f.blowing+=dt
    if(f.blowing<MOMENT)return 0
  }else if(!f.blow)return 0
  const force=f.blow
  f.blow=f.blowing=0
  return force>SOFT?force:0
}
