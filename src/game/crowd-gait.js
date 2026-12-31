import {clamp,TAU} from './common.js'

// The stride, as a function of speed, size and moment. The curves come from
// measured gaits: the leg reaches the ground almost straight, gives by some
// eighteen degrees, straightens over the foot, and the heel leaves the ground
// long before the toe. Lengths are for a person of size 1.
export const smooth=t=>t*t*(3-2*t)

// People of different height walk alike at the same speed for their legs, so
// tall ones take longer steps at a slower beat. A slow walk keeps some of the
// beat and shortens the steps: two strides in three seconds at the least.
const paced=u=>u<2?(u+1e-9)/(.678+.2*u):1.855+.46*(u-2)
const landed=u=>Math.min(clamp(.6-(u-1.5)*.118,.3,.6),1/paced(u))
// Distance covered by one full cycle of both legs. People lengthen their
// steps far more than they quicken them, most of all in a run.
export const strideLength=(v,size=1,reach=1)=>size===1&&reach===1?paced(v):size*reach*paced(v/Math.sqrt(size)/reach)
// Strides per second, also for somebody who only shuffles on the spot.
export const cadence=(v,size,reach)=>{
  const u=v/Math.sqrt(size)/reach
  return (u<2?.678+.2*u:u/paced(u))/Math.sqrt(size)
}
// Share of the cycle each foot spends on the ground. Below one half both
// feet are in the air for a moment, which is what makes a run a run.
export const grounded=(v,size=1)=>landed(size===1?v:v/Math.sqrt(size))

// The numbers that both feet of one person share, worked out once per pose.
// The feet ask for them first, and the rest of the body right after that.
export const gait={who:null,speed:.5,share:.5,swing:.5,length:.5,travel:.5,front:.5,run:.5,walk:.5,land:.5,leave:.5,rise:.5,width:.5,lift:.5}
export function measure(speed,m){
  if(speed===gait.speed&&m===gait.who)return gait
  gait.speed=speed
  gait.who=m
  const u=speed*m.brisk,pace=paced(u),share=Math.min(clamp(.6-(u-1.5)*.118,.3,.6),1/pace),length=pace*m.reach
  const run=u>1.9?u<4.2?(u-1.9)*.4348:1:0,walk=u<1.26?smooth(u*.7937):1
  gait.share=share
  gait.swing=TAU*(1-share)
  gait.length=length
  gait.travel=length*share
  gait.run=run
  gait.walk=walk
  gait.front=Math.min(.375,gait.travel*(.42-.07*run))
  gait.land=-(.1+.27*walk)*(1-.6*run)*m.heel
  gait.leave=(.5+.55*walk+.12*run)*(.4+.6*m.heel)
  gait.rise=.52-.2*run
  // Side by side when standing, one line in front of the other in a run.
  gait.width=m.base+(m.track-m.base)*walk-(m.track-.022)*run
  gait.lift=m.lift
  return gait
}

// Clearance under the lowest edge of the sole and pitch of the foot, for the
// swing at t from 0 to 1. The heel swings up behind first. The toes then pass
// the ground closely and turn up for the landing.
// `effort` is the vigour of the walk, `step` that of this one step: somebody
// who turns on the spot lifts the feet too.
export function swingFoot(out,t,effort,step=effort){
  const u=1-t,{run,land,leave}=gait,high=u*u
  out.planted=-1
  out.t=t
  out.lift=step*t*u*gait.lift*((1-run)*(.088+high*u*(.49*u+1.4*t))+run*(.5+high*(1.1+1.7*t))*t/(t+.03))
  out.pitch=(effort+(step-effort)*4*t*u)*((leave+land)*.5+(leave-land)*.541*Math.cos(3.927*(t-.1))+run*3.3*t*high)
}
// The same for the foot on the ground: over the heel, flat, over the ball.
export function stanceFoot(out,t,effort){
  out.planted=t
  out.lift=0
  if(t<.16){
    const k=1-t*6.25
    out.pitch=effort*gait.land*k*(.5+.5*k)
  }else{
    const k=(t-gait.rise)/(1-gait.rise)
    out.pitch=k>0?effort*gait.leave*k*k*(.4+.6*k):0
  }
}

// One foot at one moment without a memory of where it stood, for people whose
// way over the ground nobody watches. The phase runs from 0, when the toe
// leaves the ground, through the swing to touchdown and back to TAU. `along`
// is how far the foot lies ahead of the hips.
export function footfall(phase,effort,out){
  const {swing,length,travel,front}=gait,angle=phase-Math.floor(phase/TAU)*TAU
  if(angle>=swing){
    const t=(angle-swing)/(TAU-swing)
    stanceFoot(out,t,effort)
    out.along=front-travel*t
  }else{
    const t=angle/swing
    swingFoot(out,t,effort)
    out.along=front-travel+length*smooth(t)-(length-travel)*t
  }
  return out
}
