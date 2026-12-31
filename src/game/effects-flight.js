import {vec,clamp,rand,pick,TAU} from './common.js'
import {billboard} from './effects-draw.js'
import {SMOKE,GLOW,CORE} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {STREAM} from './effects-streamers.js'
import {onLand} from './world.js'

// Rotors, jets and what they fire: the wind under a helicopter, flares, the light and
// the smoke of rockets. The flame, the canopy and the vapour of the player's jet are the
// same as those of the air wing, see effects-jets.js, which asks here for the machines.
const DUST=[0xb7b1a4,0xa39d91,0xc6c0b3],SPRAY=0xdfe9ec
const TAIL=vec(0,0,.8),WASH=17,NEAR=70
const at=vec(),flow=vec(),end=vec()

// Once a step from followJets(): where each line of smoke or vapour is fed from.
export function trails(streamers,arena,time,followJet){
  const {hangar}=arena
  if(!hangar)return
  for(const shot of hangar.shots)if(shot.kind!=='bomb')streamers.feed(shot,0,shot.burning?STREAM.ROCKET:STREAM.GLIDE,TAIL,1,time)
  for(const u of hangar.falling)if(u.kind==='fighter')followJet(streamers,u,time)
  const craft=arena.response?.player?.craft
  if(craft?.wings==='jet')followJet(streamers,craft.obj,time)
}
// The jets of the hangar that need more than their parts: the one in the air, those that
// fall, and close by the glass over the seat of a parked one.
export function eachJet(arena,view,draw){
  const {hangar}=arena
  if(!hangar)return
  const craft=arena.response?.player?.craft
  if(craft?.wings==='jet')draw(craft.obj)
  for(const u of hangar.falling)if(u.kind==='fighter'&&u.body)draw(u)
  for(const {entry} of hangar.stands){
    const u=entry?.obj
    if(u?.kind==='fighter'&&u.body&&u.hp>0&&!u.driven&&!u.failing&&u.p.distanceToSquared(view.eye)<NEAR*NEAR)draw(u)
  }
}

// The air that the rotor throws down spreads along the ground, or whips up the water.
function wash(fx,craft){
  const {flight:s,obj:u}=craft,height=s.height
  if(height>WASH||s.power<.25)return
  const force=(1-height/WASH)*s.power*s.power,sea=!onLand(u.p.x,u.p.z)&&s.floor.y<-3
  s.wash+=force*2.4
  while(s.wash>=1){
    s.wash--
    const a=rand(0,TAU),reach=rand(3.5,7.5)
    flow.set(Math.cos(a),.1,Math.sin(a))
    at.copy(s.floor).addScaledVector(flow,reach)
    at.y+=.25
    fx.puff(at,flow.multiplyScalar(17*force+4),sea?1.7:2.4,sea?.7:1.15,sea?SPRAY:pick(DUST),SMOKE,.42*force)
  }
}
function flares(fx,list){
  for(const a of list){
    if(a.age%.06>.0167)continue
    flow.copy(a.v).multiplyScalar(.2)
    fx.puff(a.p,flow,.7,1.7,0xe4e6e8,SMOKE,.42)
  }
}

const lamp=vec()
function glare(fx,p,size,color,power){
  billboard(fx.glow,p,size,0xfff4dc,CORE,.95)
  billboard(fx.glow,p,size*4.4,color,GLOW,.5)
  fx.lit.add(lamp.copy(p),power,hue.FLAME)
}
function drawShots(fx,shots,view,behind){
  for(const shot of shots){
    if(!shot.burning)continue
    end.copy(TAIL).applyQuaternion(shot.q).add(shot.p).addScaledVector(shot.v,behind)
    const far=end.distanceTo(view.eye),start=clamp(1-shot.age*5,0,1)
    glare(fx,end,Math.max(.75+1.6*start,far*.0052),0xff9a48,70+240*start)
  }
}
export const flightEffects={
  cues:{
    // The rack lights up and leaves a short burst of smoke behind the pod.
    rocketFire(fx,p,size,dir){
      if(!dir)return
      fx.flash?.(p,1.2*size,.07)
      for(let i=0;i<3;i++){
        at.copy(p).addScaledVector(dir,-.8-i)
        flow.copy(dir).multiplyScalar(18-9*i)
        flow.x+=rand(-2,2);flow.y+=rand(-2,2);flow.z+=rand(-2,2)
        fx.puff(at,flow,.9+i*.3,.6+i*.2,0xe6e8ea,SMOKE,.5)
      }
    },
    flares(fx,p){fx.flash?.(p,1.4,.12)},
    // A ring of vapour that stays behind.
    sonicBoom(fx,p,size,dir){
      if(!dir)return
      const side=at.set(dir.z,0,-dir.x).normalize().clone(),up=side.clone().cross(dir)
      for(let i=0;i<22;i++){
        const a=i*TAU/22
        flow.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a))
        at.copy(p).addScaledVector(flow,3.4)
        fx.puff(at,flow.multiplyScalar(21).addScaledVector(dir,60),2.6,.42,0xf4f7f9,SMOKE,.5)
      }
    }
  },
  step(fx,dt,arena){
    const {hangar}=arena
    if(!hangar)return
    const craft=arena.response?.player?.craft
    if(craft?.wings==='helicopter')wash(fx,craft)
    if(hangar.flares.length)flares(fx,hangar.flares)
  },
  draw(fx,arena,view){
    const {hangar}=arena
    if(!hangar||!hangar.shots.length&&!hangar.flares.length)return
    const behind=view.resetMotion?0:(clamp(view.alpha??1,0,1)-1)/60
    drawShots(fx,hangar.shots,view,behind)
    for(const a of hangar.flares){
      end.copy(a.p).addScaledVector(a.v,behind)
      const left=clamp((2.9-a.age)*1.6,0,1)*(.86+.14*Math.sin(a.age*71+a.v.x))
      glare(fx,end,Math.max(1.3*left,end.distanceTo(view.eye)*.006*left),0xffb060,150*left)
    }
  }
}
