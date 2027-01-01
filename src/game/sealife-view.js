import {HIDE,SHAPES,hideCode,poseCode} from './sealife-models.js'
import {loaded} from './close-ups.js'
import {FAR} from './sealife-dolphins.js'
import {FLY,GONE,SWIM} from './sealife-fowl.js'

// The animals of the water in the picture: one row of sixteen numbers for each,
// written straight into the lists of the renderer. And their wakes, which the water
// draws itself, see src/render/materials/sealife.js.
const {sin,cos,min,hypot}=Math
// How far away somebody is still worth a row, in metres.
const reach={dolphin:260,whale:260,seal:150,silver:60,trout:60,duckling:50,drake:125,hen:125,swan:230}
const NEAR=24,WAKES=16,WASHED=95      // metres of the close-up, wakes, metres within which they show
for(const [name,a] of Object.entries(SHAPES)){a.near=a.name+'+';a.reach=reach[name.replace('Fly','')]??120}

// `back` is the part of a step that the picture lies behind the solver.
export function put(scene,name,m,back,dry=0){
  const a=SHAPES[name],{eye}=scene,x=m.x-m.vx*back,y=m.y-m.vy*back,z=m.z-m.vz*back
  const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z,d=dx*dx+dy*dy+dz*dz
  if(d>a.reach*a.reach||!scene.visible(dx,dy,dz,a.r*m.size))return 0
  const near=NEAR+a.r*2,list=scene.moving.list(d<near*near&&loaded.names.has(a.near)?a.near:a.name),o=list.extend(1),r=list.array
  // Heading about y, then the nose up about z, then over the side about x.
  const cy=cos(m.yaw*.5),sy=sin(m.yaw*.5),cz=cos(m.pitch*.5),sz=sin(m.pitch*.5),cx=cos(m.roll*.5),sx=sin(m.roll*.5)
  const ax=sy*sz,ay=sy*cz,az=cy*sz,aw=cy*cz
  r[o]=x;r[o+1]=y;r[o+2]=z;r[o+3]=hideCode(a.kind,m.one,dry)
  r[o+4]=a.size.x*m.size;r[o+5]=a.size.y*m.size;r[o+6]=a.size.z*m.size;r[o+7]=HIDE
  r[o+8]=aw*sx+ax*cx;r[o+9]=ay*cx+az*sx;r[o+10]=az*cx-ay*sx;r[o+11]=aw*cx-ax*sx
  r[o+12]=r[o+13]=r[o+14]=m.shade
  r[o+15]=m.code
  return 1
}
export function drawSealife(sea,scene,view){
  if(!loaded.names.has('duck'))return 0
  const back=(1-(view?.alpha??1))/60,{pod,rafts,fish,drift,whale,seals}=sea
  let drawn=0
  for(let i=0;i<rafts.length;i++){
    const {members}=rafts[i]
    for(let n=0;n<members.length;n++){
      const m=members[n]
      if(m.state===GONE)continue
      const air=m.state===FLY&&m.delay<=0
      m.code=poseCode(m.neck,m.head,air?m.beat:0)
      drawn+=put(scene,air?m.air:m.rest,m,back)
    }
  }
  if(pod.state!==FAR)for(let i=0;i<pod.count;i++){
    const m=pod.members[i]
    // The water hides whoever is below it.
    if(m.dead||m.rel<-.75)continue
    m.code=poseCode(m.beat,m.turn,m.bend)
    drawn+=put(scene,'dolphin',m,back)
  }
  if(whale.alive){
    whale.code=poseCode(whale.beat,whale.turn,whale.bend)
    drawn+=put(scene,'whale',whale,back)
  }
  if(seals.alive)for(const m of seals.members)if(!m.dead){
    m.code=poseCode(m.beat,m.turn,m.bend)
    drawn+=put(scene,'seal',m,back,m.dry)
  }
  if(fish.active)for(const f of fish.jumpers)if(f.on){
    f.code=poseCode(f.beat,f.turn,f.bend)
    drawn+=put(scene,f.name,f,back)
  }
  if(drift.count)for(const b of drift.bodies)if(b.on&&b.wait<=0){
    b.code=poseCode(b.beat,b.turn,b.bend)
    drawn+=put(scene,b.name,b,0)
  }
  wakes(sea,scene.eye)
  return drawn
}
// The narrow V behind everybody who moves, those of the dolphins first.
function wakes(sea,eye){
  const {wakes:w,pod,rafts}=sea,{school}=sea.fish
  let n=0
  const add=(x,z,vx,vz,wide,strength)=>{
    w.paddles[n*4]=x;w.paddles[n*4+1]=z;w.paddles[n*4+2]=vx;w.paddles[n*4+3]=vz
    w.hulls[n*2]=wide;w.hulls[n*2+1]=strength
    n++
  }
  if(pod.state!==FAR)for(let i=0;i<pod.count&&n<WAKES;i++){
    const m=pod.members[i],up=min(1,(m.rel+.75)*1.9)
    if(!m.dead&&up>0&&m.rel<.35&&(m.x-eye.x)**2+(m.z-eye.z)**2<(WASHED*2)**2)add(m.x,m.z,m.vx,m.vz,.27*m.size,up)
  }
  for(let i=0;i<rafts.length&&n<WAKES;i++){
    const {members}=rafts[i]
    for(let k=0;k<members.length&&n<WAKES;k++){
      const m=members[k],fast=m.state===SWIM?hypot(m.vx,m.vz):0
      if(fast<.1||(m.x-eye.x)**2+(m.z-eye.z)**2>WASHED**2)continue
      add(m.x,m.z,m.vx,m.vz,m.lead?.05:m.rest==='swan'?.2:.1,min(1,fast*2.2))
    }
  }
  w.count=n
  w.shoal[0]=school.x;w.shoal[1]=school.z;w.shoal[2]=4.6;w.shoal[3]=school.shown
}
