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
// Distance covered by one full cycle of both legs. People lengthen their
// steps far more than they quicken them, most of all in a run.
export const strideLength=v=>v<2?.55+.65*v:1.85+.46*(v-2)
// Share of the cycle each foot spends on the ground. Below one half both
// feet are in the air for a moment, which is what makes a run a run.
export const grounded=v=>Math.min(clamp(.6-(v-1.5)*.118,.32,.6),1/strideLength(v))

// One foot at one moment: how far it lies ahead of the hips in metres, how
// high it is lifted and how it is pitched. The phase runs from 0, when the
// toe leaves the ground, through the swing to touchdown and back to TAU.
export function footfall(phase,speed,out){
  const cycle=Math.floor(phase/TAU),angle=phase-cycle*TAU
  const share=grounded(speed),swing=TAU*(1-share),travel=strideLength(speed)*share
  const run=clamp((speed-1.9)/2.3,0,1),effort=clamp(speed/.6,0,1)
  const front=Math.min(.36,travel*.41),land=-.34*(1-.85*run),leave=.98+.32*run
  out.cycle=cycle
  out.travel=travel
  if(angle>=swing){
    const t=out.planted=(angle-swing)/(TAU-swing)
    out.along=front-travel*t
    out.lift=0
    out.pitch=effort*(t<.18?land*(1-t/.18):t>.5?leave*smooth((t-.5)*2):0)
  }else{
    const t=angle/swing
    out.planted=-1
    out.along=front-travel*(1-smooth(t))
    out.lift=effort*(.045+.31*run)*Math.sin(Math.PI*t)*(1.3-.6*t)
    out.pitch=effort*(leave+(land-leave)*smooth(clamp(t*1.2-.12*run,0,1)))
  }
  out.t=angle/swing
  return out
}

const pose={p:vec(),face:vec(),phase:0,speed:0,feet:null}
function surface(x,z,field){
  const y=field?.heightAt(x,z)
  if(y!=null)return y
  const edge=curbDistance(x,z)
  return edge<0?.02:edge<.39?.26:.22
}
export const newFoot=()=>({cycle:-1,x:0,z:0,side:0,along:0,height:0,lift:0,pitch:0,travel:0,planted:-1,t:0,down:false})

// During stance the contact is a point in the world. During swing the
// foot targets the height of the predicted landing, including curb lips.
function plant(foot,side,phase,speed,size,field){
  const {p,face}=pose
  const held=foot.cycle
  footfall(phase,speed,foot)
  const x=.09*side
  const bx=p.x+x*face.z*size,bz=p.z-x*face.x*size
  const {along}=foot
  let ground
  if(foot.planted>=0){
    if(held!==foot.cycle||!foot.down||(foot.x-bx)**2+(foot.z-bz)**2>.79**2){
      foot.x=bx+face.x*along
      foot.z=bz+face.z*along
    }
    foot.down=true
    const dx=foot.x-p.x,dz=foot.z-p.z
    foot.side=(face.z*dx-face.x*dz)/size
    foot.along=(face.x*dx+face.z*dz)/size
    ground=surface(foot.x,foot.z,field)
  }else{
    foot.down=false
    const {t,travel}=foot,s=smooth(t)
    const from=along-travel*s,to=along+travel*(1-s)
    const start=surface(bx+face.x*from,bz+face.z*from,field)
    const end=surface(bx+face.x*to,bz+face.z*to,field)
    const blend=smooth(clamp(t*1.35-(start>end?.35:0),0,1))
    ground=start+(end-start)*blend+Math.abs(end-start)*Math.sin(t*Math.PI)*.36
    foot.side=x
    foot.along=along/size
  }
  foot.height=clamp((ground-p.y)/size,-.39,.42)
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
  if(lod===2||a.recover>0||a.onRubble)return pose
  const {x,z}=pose.p
  pose.p.y=field?.heightAt(x,z)??(.02+.2*smooth(clamp(.5+curbDistance(x,z)/.96,0,1)))
  const feet=pose.feet=m.feet??=[newFoot(),newFoot()]
  if(view.resetMotion)feet[0].cycle=feet[1].cycle=-1
  plant(feet[0],-1,pose.phase,pose.speed,a.style.size,field)
  plant(feet[1],1,pose.phase+Math.PI,pose.speed,a.style.size,field)
  return pose
}
