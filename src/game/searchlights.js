import {BEAM} from './helicopter-shapes.js'
import {vec,quat,clamp} from './common.js'
import {displayed} from './motion.js'
import {hue} from './effects-lights.js'
import {billboard} from './effects-draw.js'
import {CORE,GLOW} from './effects-kinds.js'

// Helicopters carry a searchlight in the dark. The spot sweeps the streets
// around the place where somebody was last seen, runs to the player as soon as
// the crew knows where that is, and stays there. It is a light like any other:
// it shows walls, people and smoke, and the air shows its cone.
const NOSE=vec(...BEAM)      // of the lamp under the chin, from the middle of the airframe
const COSINE=Math.cos(.078),REACH=250,POWER=5600,GLARE=.0021
// Metres a second at which the spot runs over the ground, and how soon it gets
// where it wants to be.
const SWEEP=21,CHASE=44,FOLLOW=70,CLOSE=5
// Ticks between two looks at what the beam meets.
const LOOK=5
const lamps=new WeakMap()
const goal=vec(),nose=vec(),way=vec(),eye=vec(),spot=vec(),turned=quat()

// Dark enough for lamps: 0 by day, 1 at night, in between in a storm.
export const carries=u=>u.kind==='helicopter'&&u.hp>0&&!u.failing&&!!u.p

function lampOf(u,target){
  let l=lamps.get(u)
  if(!l){
    // Every crew searches in its own rhythm.
    const seed=(Math.abs(Math.sin(u.band*7.1+(u.bearing??u.orbit??0)*3.3))*40)%40
    l={at:vec(target.x+18+seed*.4,0,target.z-24+seed*.6),was:vec(),seed,found:false,reach:REACH,wait:0,tick:-1}
    l.was.copy(l.at)
    lamps.set(u,l)
  }
  return l
}
// Wide loops that come back over the middle, as a crew would search a block.
function sweep(l,centre,time,out){
  const t=time*.42+l.seed
  return out.set(centre.x+Math.sin(t)*31+Math.sin(t*.37+l.seed)*15,Math.max(0,Math.min(centre.y-1,60)),
    centre.z+Math.sin(t*1.31+1.2)*27+Math.cos(t*.53)*12)
}
// The crew knows the place while nobody hides or is being searched for.
export const knows=r=>r.level>0&&!r.hidden&&!r.searching

export function stepSearchlight(u,r,arena,dt){
  const l=lampOf(u,r.lastKnown),chase=knows(r)
  l.was.copy(l.at)
  if(chase)goal.copy(r.player.eye).y-=.9
  else sweep(l,r.lastKnown,arena.time,goal)
  const left=way.subVectors(goal,l.at).length()
  l.found=chase&&(l.found?left<CLOSE*4:left<CLOSE)
  const pace=l.found?FOLLOW:chase?CHASE:SWEEP
  if(left>1e-3)l.at.addScaledVector(way,Math.min(1-Math.exp(-(l.found?7:3.2)*dt),pace*dt/left))
  if(--l.wait<=0){
    l.wait=LOOK
    l.reach=measure(u,l.at,arena)
  }
  return l
}
// Whether the spot of this helicopter lies on a place.
export function shinesOn(u,p){
  const l=lamps.get(u)
  if(!l||!carries(u))return false
  nose.copy(NOSE).applyQuaternion(u.q).add(u.p)
  way.subVectors(l.at,nose)
  eye.subVectors(p,nose)
  return way.dot(eye)>COSINE*way.length()*eye.length()
}
// Metres to whatever stops the middle of the beam.
function measure(u,at,arena){
  nose.copy(NOSE).applyQuaternion(u.q).add(u.p)
  way.subVectors(at,nose).normalize()
  const hit=arena.physics?.ray(nose,way,REACH,u)
  // The rim of the spot lies a little further off than its middle.
  return hit?Math.min(REACH,hit.p.distanceTo(nose)*1.16+7):REACH
}

// The lamp itself: a white point, and a blinding star for whoever it finds.
export function drawLamp(fx,p,dir,view,power=1){
  const far=eye.subVectors(view.eye,p).length(),toward=clamp(eye.dot(dir)/Math.max(far,.1),0,1)
  const star=toward**60*clamp(1.5-far/320,.2,1)
  billboard(fx.glow,p,Math.max(.7,far*.0062)*(1+2.2*star),0xf4f8ff,CORE,.55*power+.4*star)
  if(star>.02)billboard(fx.glow,p,Math.max(5,far*.10)*(.6+star),0xdfeaff,GLOW,.32*star*power)
}
export function drawSearchlight(fx,u,view,strength){
  const l=lamps.get(u)
  if(!l)return
  const {p,q}=displayed(u,view)
  nose.copy(NOSE).applyQuaternion(turned.copy(q)).add(p)
  spot.lerpVectors(l.was,l.at,clamp(view.alpha??1,0,1))
  way.subVectors(spot,nose)
  const far=way.length()
  if(far<1)return
  way.multiplyScalar(1/far)
  fx.lit.beam(nose,way,POWER*strength,hue.WHITE,COSINE,l.reach,GLARE)
  drawLamp(fx,nose,way,view,strength)
}
