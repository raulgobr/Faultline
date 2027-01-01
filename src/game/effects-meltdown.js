import {TAU,clamp,rand,vec} from './common.js'
import {GLOW,SMOKE,signed} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {DEPTH,RADIUS} from './reactor-bowl.js'

// The pit in which the reactor stood, once its cloud has left: molten ground lights
// the walls and the smoke above it. It dims over minutes and never goes out. The blast
// and its cloud are in effects-reactor.js.
const SEEN=1500                  // metres from the player to a plume that is worth its puffs
const BEAT=.34                   // seconds between two puffs
const SMOULDERS=.3               // of its glow is left after a long time
const COOLS=240                  // seconds
const at=vec(),v=vec()
const glowOf=zone=>SMOULDERS+(1-SMOULDERS)*Math.exp(-zone.age/COOLS)
let next=0

export const meltdownEffects={
  step(fx,dt,arena){
    const {zone}=arena.reactor??{}
    if(!zone||(next-=dt)>0)return
    next=BEAT
    const {p}=zone,far=Math.hypot(fx.eye.x-p.x,fx.eye.z-p.z)
    if(far>SEEN)return
    const turn=rand(0,TAU),r=RADIUS*.45*Math.sqrt(Math.random()),glow=glowOf(zone)
    at.set(p.x+Math.cos(turn)*r,2-DEPTH,p.z+Math.sin(turn)*r)
    fx.puff(at,v.set(signed(),rand(3.4,6.2),signed()),rand(9,17),rand(7,11),0x5d564f,SMOKE,.30+.16*glow,0,.5)
    if(far>420||Math.random()>glow)return
    fx.puff(at,v.set(signed()*.6,rand(1,2.4),signed()*.6),rand(5,9),rand(.9,1.7),0xff8a3a,GLOW,.16*glow)
  },
  draw(fx,arena){
    const {zone}=arena.reactor??{}
    if(!zone)return
    const beat=.9+.07*Math.sin(fx.time*2.1)+.05*Math.sin(fx.time*5.3),{p}=zone
    // High enough not to bleach the crust on the molten ground.
    fx.lit.add(at.set(p.x,4,p.z),clamp(420*glowOf(zone)*beat,0,420),hue.FLAME)
  }
}
