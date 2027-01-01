import {vec,rand,clamp,TAU} from './common.js'
import {NATURE,onLand,WATER} from './world.js'
import {surfaceUnder} from './terrain-contact.js'
import {SMOKE,FIRE,GLOW,CORE,WAVE,TORCH,signed,spriteLimit} from './effects-kinds.js'

const delta=vec()

// One cloud, flame or flash. Every field exists from the start and expired
// sprites are used again, so a collapse leaves nothing for the collector.
class Sprite{
  constructor(){
    this.p=vec();this.v=vec();this.sweptFrom=vec();this.flowNormal=vec()
    this.reset()
  }
  reset(){
    this.type=SMOKE
    this.size=this.life=this.opacity=this.stretch=this.shade=1
    this.age=this.color=this.heat=this.angle=this.spin=this.seed=0
    // Hot lobes of an explosion: seconds until most heat is gone, rate of
    // the first expansion, drag against it, and buoyant speed.
    this.burn=this.swell=this.drag=this.rise=0
    this.spray=this.guided=false
    this.probeAt=this.blockedUntil=this.flowLimit=this.wallRevision=0
    this.depth=this.d=this.alpha=0
  }
}
export function spawn(fx,type,p,v){
  const s=fx.spare.pop()??new Sprite()
  s.reset()
  s.type=type
  s.p.copy(p)
  if(v)s.v.copy(v);else s.v.set(0,0,0)
  s.seed=Math.random()
  fx.sprites.push(s)
  return s
}
export function puff(fx,p,v,size,life,color,type,opacity=1,heat=0,stretch=1,delay=0){
  if(size<.01||life<=0)return null
  const upright=type===FIRE&&heat>TORCH,s=spawn(fx,type,p,v)
  s.size=size;s.life=life;s.color=color;s.opacity=opacity;s.heat=heat;s.stretch=stretch
  s.age=-delay
  s.angle=upright?signed()*.22:rand(0,TAU)
  s.spin=signed()*(upright?.31:1.04)
  return s
}

// Keep a share of the budget for recently suspended dust. Shower after
// shower of short-lived exhaust would otherwise erase a whole collapse in
// the middle of its descent.
export function trimSprites(fx){
  const list=fx.sprites
  let skip=list.length-spriteLimit[fx.quality]
  if(skip<=0)return
  let keep=8+fx.quality*24,end=0
  for(let i=0;i<list.length;i++){
    const s=list[i]
    if(skip){
      if(keep&&s.heat===-2&&s.age<s.life*.62)keep--
      else{skip--;fx.spare.push(s);continue}
    }
    list[end++]=s
  }
  list.length=end
}

// Upward speed that the air around a cloud drives it towards.
function lift(a,t){
  if(a.burn)return a.rise*Math.exp(-a.age*.42)+1.1
  if(a.type===FIRE)return 5
  if(a.heat>=0)return a.heat>0?4.6-.41*t:1.55-t*2.04
  const height=clamp((a.p.y-1.6)/11,0,1)
  return a.heat===-2?.91-t*1.29-height*1.45:1.64-t*2.26-height*3.71
}
export function pullTowards(a,wells,dt,chip){
  for(const field of wells){
    const dx=field.p.x-a.p.x,dy=field.p.y-a.p.y,dz=field.p.z-a.p.z
    const length=Math.sqrt(dx*dx+dy*dy+dz*dz)
    if(length>36||length<.001)continue
    const speed=(chip?38:24)*clamp((length-2.7)/9,-.31,1)/length
    const tangent=(chip?15:9)/length,mix=1-Math.exp(-dt*5.2)
    a.v.x+=(dx*speed-dz*tangent-a.v.x)*mix
    a.v.y+=(dy*speed+3-a.v.y)*mix
    a.v.z+=(dz*speed+dx*tangent-a.v.z)*mix
    if(chip){a.sleeping=false;a.slide=null}
  }
}
export function moveSprites(fx,dt,arena){
  const list=fx.sprites,time=fx.time,wind=2.7+Math.sin(time*.69)*.76
  const wells=arena.wells.length?arena.wells:null
  // What a storm adds to the breeze: little in the streets, all of it above.
  const gale=arena.weather?.storm>0?arena.weather.wind:null,gx=gale?gale.x-wind:0,gz=gale?gale.z+.76:0
  const slow=1-Math.exp(-dt*1.07),dusty=1-Math.exp(-dt*1.35),hot=1-Math.exp(-dt*1.69)
  let n=0
  for(let i=0;i<list.length;i++){
    const a=list[i]
    a.age+=dt
    if(a.age>=a.life){fx.spare.push(a);continue}
    list[n++]=a
    if(a.age<0)continue
    const {p,v}=a
    if(a.spray){
      const keep=1-dt*1.45
      v.x*=keep;v.y=(v.y-dt*12.7)*keep;v.z*=keep
    }else if(a.type===SMOKE||a.type===FIRE){
      const mineral=a.heat<0,t=a.age/a.life
      const swirl=Math.sin(a.seed*TAU+time*(mineral?1.04:2.35)+p.y*.19)
      let k=a.type===FIRE?hot:mineral?dusty:slow
      if(a.drag){k=dt*(1.1+a.drag*Math.exp(-a.age*2.6));k/=1+k}
      const high=gale?Math.min(1,.38+p.y*.009):0
      v.x+=((wind+gx*high)*(mineral?.48:1)+swirl-v.x)*k
      v.y+=(lift(a,t)+swirl*.38-v.y)*k
      v.z+=(swirl*1.35-.76+gz*high*(mineral?.48:1)-v.z)*k
      if(wells)pullTowards(a,wells,dt,false)
    }
    p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt
    if(a.blockedUntil>time&&a.wallRevision===arena.revision){
      const m=a.flowNormal
      p.addScaledVector(m,Math.max(0,a.flowLimit-p.dot(m)))
      v.addScaledVector(m,Math.max(0,-v.dot(m)))
    }
    if(p.z<NATURE.bottom)p.y=Math.max(surfaceUnder(fx,p.x,p.z)+.08,p.y)
    else if(p.y<1.08)p.y=Math.max(onLand(p.x,p.z)?fx.street(p)+.08:WATER+.03,p.y)
  }
  list.length=n
}

// How much sunlight the clouds nearer the sun leave for each cloud. The
// depth of smoke is summed on a grid seen from the sun, front to back.
const GRID=64,CELL=5,cells=new Float32Array(GRID*GRID)
const across=vec(),along=vec()
let order=new Uint16Array(2048),keys=new Float32Array(2048)
const BINS=1024,starts=new Uint32Array(BINS+1)
// Indices of `count` keys in rising order, in one pass over the bins. Keys
// in the same bin keep their order, so near ties never flicker.
export function binSort(count,lo,hi){
  const scale=(BINS-1)/Math.max(1e-3,hi-lo)
  const bin=i=>Math.max(0,Math.min(BINS-1,((keys[i]-lo)*scale)|0))
  starts.fill(0)
  for(let i=0;i<count;i++)starts[bin(i)+1]++
  for(let i=1;i<=BINS;i++)starts[i]+=starts[i-1]
  for(let i=0;i<count;i++)order[starts[bin(i)]++]=i
  return order
}
export function sortBuffer(count){
  if(keys.length<count){keys=new Float32Array(count*2);order=new Uint16Array(Math.min(65536,count*2))}
  return keys
}
export function shadeClouds(fx,sun){
  const list=fx.sprites,count=list.length
  if(!count)return
  across.set(sun.z,0,-sun.x)
  if(across.lengthSq()<1e-4)across.set(1,0,0)
  across.normalize()
  along.crossVectors(sun,across)
  const depth=sortBuffer(count)
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<count;i++){
    const p=list[i].p,d=-(p.x*sun.x+p.y*sun.y+p.z*sun.z)
    depth[i]=d
    if(d<lo)lo=d
    if(d>hi)hi=d
  }
  const sorted=binSort(count,lo,hi)
  cells.fill(0)
  for(let j=0;j<count;j++){
    const a=list[sorted[j]]
    if(a.type!==SMOKE||a.age<0)continue
    const {p}=a,t=a.age/a.life,r=a.size*.4
    const x=(p.x*across.x+p.y*across.y+p.z*across.z)/CELL+8192,y=(p.x*along.x+p.y*along.y+p.z*along.z)/CELL+8192
    const i=x|0,k=y|0,fx1=x-i,fy1=y-k
    const c00=(i&63)+(k&63)*GRID,c10=(i+1&63)+(k&63)*GRID,c01=(i&63)+(k+1&63)*GRID,c11=(i+1&63)+(k+1&63)*GRID
    const over=(cells[c00]*(1-fx1)+cells[c10]*fx1)*(1-fy1)+(cells[c01]*(1-fx1)+cells[c11]*fx1)*fy1
    const shade=.16+.84*Math.exp(-over)
    a.shade+=(shade-a.shade)*(a.age<.2?1:.4)
    const own=a.opacity*(1-t*t)*Math.min(1,r*.16)*Math.min(1.2,r*r*.045)
    cells[c00]+=own*(1-fx1)*(1-fy1);cells[c10]+=own*fx1*(1-fy1)
    cells[c01]+=own*(1-fx1)*fy1;cells[c11]+=own*fx1*fy1
  }
}

// Diameter and density of a cloud at its present age.
function form(a,t){
  let opacity=a.opacity,d=a.size*(.4+Math.sqrt(t)*.83)
  if(a.burn){
    // A lobe reaches most of its size in the first moments. It thins out
    // from its edges, over the second half of its life.
    d=a.size*(.3+.7*(1-Math.exp(-a.age*a.swell))+.5*t)
    a.alpha=opacity*Math.min(1,a.age*30+.3)*Math.min(1,(1-t)*1.9)
    a.d=d
    return
  }
  if(a.swell){
    // Smoke of a fire: a column from the first moment, wider as it rises.
    a.d=a.size*(.5+.35*(1-Math.exp(-a.age*a.swell))+.8*t)
    a.alpha=opacity*Math.min(1,a.age*5)*(1-t)**.7
    return
  }
  opacity*=1-t*t
  switch(a.type){
    case SMOKE:
      if(a.heat<0){
        // Fill the gap quickly, then let the edges expand and diffuse over
        // seconds. Fade by elapsed time even on long-lived veils.
        opacity*=Math.min(1,a.age*(a.heat===-2?2.54:6.4))*(1-.37*t)
        d=a.size*(.46+.33*(1-Math.exp(-a.age*1.78))+.36*t)
      }else opacity*=Math.min(1,t*9.5)
      break
    case FIRE:d*=1.24-t*.48;break
    case WAVE:d=a.size*Math.sqrt(t);opacity*=1-t;break
    case CORE:case GLOW:opacity*=1-t;break
  }
  a.d=d
  a.alpha=opacity
}
// Current heat of a cloud, 1 = white hot. Mineral dust stays negative.
const warmth=(a,t)=>a.burn?a.heat*Math.exp(-a.age/a.burn):a.type===SMOKE&&a.heat>0?a.heat*(1-t)**4*.34:a.heat

// Cull, budget and sort the clouds, then write them back to front.
export function drawClouds(fx,view,camera){
  const {forward,right,up,tanX,tanY}=camera,{sprites,visible}=fx,eye=view.eye
  const ahead=view.alpha==null||view.resetMotion?0:(view.alpha-1)/60
  let count=0
  for(let i=0;i<sprites.length;i++){
    const a=sprites[i]
    if(a.age<0)continue
    const p=a.p,x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z
    const depth=x*forward.x+y*forward.y+z*forward.z
    if(depth<.13)continue
    form(a,a.age/a.life)
    const bound=.69*a.d*Math.max(1,a.stretch)
    if(Math.abs(x*up.x+y*up.y+z*up.z)>tanY*depth+bound||Math.abs(x*right.x+y*right.y+z*right.z)>tanX*depth+bound)continue
    if(a.type===SMOKE||a.type===FIRE)a.alpha*=clamp((depth/a.d-.115)*2.65,0,1)
    if(a.alpha<.012)continue
    a.depth=depth
    visible[count++]=a
  }
  if(!count)return
  const keys=sortBuffer(count)
  for(let i=0;i<count;i++)keys[i]=Math.log2(visible[i].depth)
  const sorted=binSort(count,-3,11)
  // Budget large, overlapping sheets by projected area, nearest first.
  let dust=2.5+fx.quality*6.5,flame=2+fx.quality*4
  for(let i=0;i<count;i++){
    const a=visible[sorted[i]],cover=Math.min(1,(a.d/(2*tanY*a.depth))**2*a.stretch)
    if(a.type===SMOKE){a.alpha*=clamp(dust,0,1);dust-=cover*(a.burn?.5:1)}
    else if(a.type===FIRE){a.alpha*=clamp(flame,0,1);flame-=cover}
  }
  const clouds=fx.writer(fx.alpha,'billboard',count),lights=fx.writer(fx.glow,'billboard',count)
  for(let i=count-1;i>=0;i--){
    const a=visible[sorted[i]]
    if(a.alpha<.012)continue
    const t=a.age/a.life,cloud=a.type===SMOKE||a.type===FIRE,list=cloud?clouds:lights
    const o=list.count++*16,b=list.array,c=a.color,warm=warmth(a,t)
    b[o]=a.p.x+a.v.x*ahead;b[o+1]=a.p.y+a.v.y*ahead;b[o+2]=a.p.z+a.v.z*ahead;b[o+3]=a.angle+a.spin*t
    b[o+4]=a.d;b[o+5]=a.d*a.stretch;b[o+6]=a.size
    // Compatibility graphics have one flame picture for everything hot.
    b[o+7]=view.software&&a.burn&&warm>.34?FIRE:a.type
    b[o+8]=t;b[o+9]=a.seed+(a.burn?1:0);b[o+10]=warm;b[o+11]=a.shade
    b[o+12]=(c>>16&255)/255;b[o+13]=(c>>8&255)/255;b[o+14]=(c&255)/255;b[o+15]=a.alpha
  }
}
