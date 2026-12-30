import {vec,clamp,TAU} from './common.js'
import {curbDistance} from './crowd-routing.js'

// Keep the combat capsule on the simulation clock. Only the displayed
// root, heading and unwrapped gait phase move between the sampled poses.
export function captureWalk(a,span){
  const m=a.motion??={p:vec(),face:vec()}
  // A move into a closer update band can interrupt the last interval.
  // Start the new one at that displayed sample to keep the stride continuous.
  if(m.span>a.pending+1e-6&&a.pending>0){
    const t=a.pending/m.span
    m.p.lerp(a.p,t)
    m.face.lerp(a.face,t).normalize()
    m.speed+=(a.speed-m.speed)*t
    m.phase+=(a.phase-m.phase)*t
  }else{
    m.p.copy(a.p)
    m.face.copy(a.face)
    m.speed=a.speed
    m.phase=a.phase
  }
  m.span=span
}

const smooth=t=>t*t*(3-2*t)
const pose={p:vec(),face:vec(),feet:null}
function surface(x,z,field){
  const y=field?.heightAt(x,z)
  if(y!=null)return y
  const edge=curbDistance(x,z)
  return edge<0?.02:edge<.39?.26:.22
}
const foot=()=>({cycle:-1,x:0,z:0})

// During stance the contact is a point in the world. During swing the
// foot targets the height of the predicted landing, including curb lips.
function plant(contact,side,phase,half,size,field){
  const {p,face}=pose
  const cycle=Math.floor(phase/TAU), angle=phase-cycle*TAU
  const x=.096*side
  const bx=p.x+x*face.z*size,bz=p.z-x*face.x*size
  let ground
  if(angle>=Math.PI){
    const along=half*(3-2*angle/Math.PI)
    if(contact.cycle!==cycle||(contact.x-bx)**2+(contact.z-bz)**2>.79**2){
      contact.x=bx+face.x*along
      contact.z=bz+face.z*along
      contact.cycle=cycle
    }
    const dx=contact.x-p.x,dz=contact.z-p.z
    contact.side=(face.z*dx-face.x*dz)/size
    contact.along=(face.x*dx+face.z*dz)/size
    ground=surface(contact.x,contact.z,field)
  }else{
    const t=angle/Math.PI
    const from=-half*(1+2*t),to=half*(3-2*t)
    const start=surface(bx+face.x*from,bz+face.z*from,field)
    const end=surface(bx+face.x*to,bz+face.z*to,field)
    const blend=smooth(clamp(t*1.35-(start>end?.35:0),0,1))
    ground=start+(end-start)*blend+Math.abs(end-start)*Math.sin(angle)*.36
    contact.side=x
    contact.along=-Math.cos(angle)*half/size
  }
  contact.height=clamp((ground-p.y)/size,-.39,.42)
}

export function displayWalk(a,view,dt,lod,field){
  if(a.dead||a.airborne||a.indoor||a.role!=='civilian')return a
  const m=a.motion
  if(!m)return a
  const t=m.span&&!view.resetMotion?clamp((a.pending+(view.alpha??1)*dt)/m.span,0,1):1
  pose.p.lerpVectors(m.p,a.p,t)
  pose.face.lerpVectors(m.face,a.face,t).normalize()
  if(pose.face.lengthSq()<.5)pose.face.copy(a.face)
  pose.phase=m.phase+(a.phase-m.phase)*t
  pose.speed=m.speed+(a.speed-m.speed)*t
  pose.feet=null
  if(lod===2||a.recover>0||pose.speed<.24||a.onRubble)return pose
  const stride=clamp(pose.speed/1.26,0,1)
  const half=(1.42+.235*Math.max(0,pose.speed-1.6))*.25*stride
  const {x,z}=pose.p
  pose.p.y=field?.heightAt(x,z)??(.02+.2*smooth(clamp(.5+curbDistance(x,z)/.96,0,1)))
  const feet=pose.feet=m.feet??=[foot(),foot()]
  if(view.resetMotion)feet[0].cycle=feet[1].cycle=-1
  plant(feet[0],-1,pose.phase,half,a.style.size,field)
  plant(feet[1],1,pose.phase+Math.PI,half,a.style.size,field)
  return pose
}
