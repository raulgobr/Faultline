import {vec,rand,clamp,TAU,UP} from './common.js'
import {SMOKE,signed} from './effects-kinds.js'
import {spray} from './effects-chips.js'

const at=vec(),dir=vec(),temp=vec(),next=vec()

// Droplets shaken loose along the arc of a fire hose.
export function mist(fx,start,end,rise){
  const d=end.distanceTo(start)
  for(let i=0;i<5;i++){
    const t=rand(.08,.99)
    at.lerpVectors(start,end,t).y+=t*(1-t)*rise
    const before=fx.chips.length
    spray(fx,'water',at,1,.1,1.72)
    if(fx.chips.length>before){
      const v=fx.chips.at(-1).v
      v.addScaledVector(temp.subVectors(end,start),Math.min(1,21/Math.max(1,d)))
      v.y+=(1-2*t)*rise
    }
  }
  fx.puff(end,dir.set(signed(),1.72,signed()),2.64,.86,0xdbe3e4,SMOKE,.56)
}

export function splash(fx,p,size){
  const r=clamp(size,.42,12),distance=p.distanceToSquared(fx.eye)
  // Merge neighbouring entry points within a solver step. Otherwise a
  // shower of small debris can erase the wake from a falling deck.
  for(const f of fx.foam)if(f.age<.12&&f.p.distanceToSquared(p)<(f.size*.55+1)**2){
    f.size=Math.max(f.size,r)
    return
  }
  if(fx.foam.length>=8){
    let weak=0
    const strength=f=>f.size*(1-f.age/f.life)
    for(let i=1;i<8;i++)if(strength(fx.foam[i])<strength(fx.foam[weak]))weak=i
    if(strength(fx.foam[weak])>r*1.65)return
    fx.foam.splice(weak,1)
  }
  fx.foam.push({p:p.clone(),size:r,life:1.04+Math.sqrt(r)*.89,age:0})
  if(distance>280**2)return
  const start=fx.chips.length
  spray(fx,'water',p,9+4*r,.18*r,4+4.4*Math.sqrt(r),UP)
  for(let i=start;i<fx.chips.length;i++){
    const a=fx.chips[i]
    a.life=rand(.38,1.19)+.049*r
    a.s.x*=1+.25*r
    a.v.y=Math.abs(a.v.y)+1.2
  }
  const count=Math.ceil((2+r*.85)*(.51+fx.quality*.245))
  for(let i=0;i<count;i++){
    const angle=i*TAU/count+rand(-.4,.4)
    dir.set(Math.cos(angle),0,Math.sin(angle))
    at.copy(p).addScaledVector(dir,r*rand(.12,.48))
    dir.multiplyScalar(rand(1.7,3.8)*Math.sqrt(r)*.6).y=rand(3.5,7.3)*Math.sqrt(r)
    const s=fx.puff(at,dir,r*rand(.49,.93)+.71,rand(.71,1.31),0xd6e8ed,SMOKE,.68,0,rand(1.24,2.1))
    s.spray=true
    s.angle=rand(-.34,.34)
    s.spin*=.18
  }
  fx.trim()
}
// Age the wakes and hand the water shader their rings.
export function advanceFoam(fx,dt){
  if(!fx.foam.length)return
  fx.ripples.fill(0)
  let n=0
  for(const f of fx.foam){
    f.age+=dt
    if(f.age>=f.life)continue
    const k=n*4
    fx.ripples[k]=f.p.x
    fx.ripples[k+1]=f.p.z
    fx.ripples[k+2]=f.age/f.life
    fx.ripples[k+3]=f.size
    fx.foam[n++]=f
  }
  fx.foam.length=n
}

export function drawJet(fx,{nozzle,jet}){
  if(!jet)return
  const count=clamp(Math.ceil(nozzle.distanceTo(jet.end)*.65),6,16)
  temp.copy(nozzle)
  for(let i=1;i<=count;i++){
    const t=i/count
    next.lerpVectors(nozzle,jet.end,t).y+=jet.rise*t*(1-t)
    const width=.062+t*.093
    fx.beam(fx.alpha,temp,next,width,0xb6d8e5,.88-.29*t,32)
    if(fx.quality&&t>.25)fx.beam(fx.alpha,temp,next,width*(1.4+t),0xe6f4f7,.25,32)
    temp.copy(next)
  }
}
