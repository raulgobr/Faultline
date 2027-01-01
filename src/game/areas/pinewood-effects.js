import {rand,vec} from '../common.js'
import {ASH,CORE,FIRE,GLOW,SMOKE,SOOT,signed} from '../effects-kinds.js'
import {FLOOR,LINE,SAW_AT} from './pinewood-plan.js'

// Smoke over the chimneys and the burner of the mill, the flames of the camp
// fire, dust at the saw and where trunks roll, and timber in flames. Each source
// has its own distance; what nobody sees is not made.
const CONE=9.6                    // metres from the foot of the burner to its cage
const at=vec(),flow=vec(),still=vec()
const near=(arena,p,r)=>{const eye=arena.viewer;return !eye||(p.x-eye.x)**2+(p.z-eye.z)**2<r*r}
const clocks={burner:0,hearth:0,fire:0,smoke:0,saw:0,timber:0,pall:0}
let turn=0,beam=0

const due=(name,dt,every)=>{
  if((clocks[name]+=dt)<every)return false
  clocks[name]=0
  return true
}
const wind=(arena,share)=>arena.weather?.wind?flow.copy(arena.weather.wind).multiplyScalar(share):flow.set(1.2*share,0,.3*share)

function burner(fx,arena,town){
  const {p}=town.cone
  at.set(p.x+signed()*.9,CONE+1.4,p.z+signed()*.9)
  wind(arena,.32).y=rand(3,4.4)
  fx.puff(at,flow,rand(3.4,5),rand(9,13),town.line?.running?0xb9b4aa:0xcfccc6,SMOKE,.34,0,1.7)
  if(Math.random()<.35){
    at.y-=.8
    fx.puff(at,flow.set(signed(),rand(2,4),signed()),rand(.12,.3),rand(.6,1.4),0xff9a3c,GLOW,.9)
  }
}
function hearth(fx,arena,list){
  // One chimney after the other. From the window one sees that somebody is at home.
  const h=list[turn=(turn+1)%list.length]
  if(!h.s.ids.get(h.id)?.standing||!near(arena,h.p,300))return
  at.copy(h.p)
  wind(arena,.2).y=rand(.9,1.5)
  fx.puff(at,flow,rand(.5,.8),rand(5,8),0xc4c2bd,SMOKE,.3,0,2.4)
}
function camp(fx,arena,o,dt){
  if(!near(arena,o.p,240)||o.out)return
  const y=o.p.y-.05
  if(due('fire',dt,.055)){
    at.set(o.p.x+signed()*.26,y+rand(0,.12),o.p.z+signed()*.26)
    flow.set(signed()*.24,rand(1.1,2),signed()*.24)
    fx.puff(at,flow,rand(.5,.95),rand(.32,.62),0xff8a2c,FIRE,.85,rand(1.5,1.9),rand(1.4,2.1))
  }
  if(due('smoke',dt,.42)){
    at.set(o.p.x,y+1.1,o.p.z)
    wind(arena,.16).y=rand(1.1,1.7)
    fx.puff(at,flow,rand(.6,1),rand(4,7),0xaaa49a,SMOKE,.2,0,2.6)
    fx.puff(at.setY(y+.3),still,2.6,.5,0xff7a2c,GLOW,.24)
    if(Math.random()<.6)fx.puff(at,flow.set(signed()*.5,rand(1.6,3),signed()*.5),.05,rand(.8,1.8),0xffa94a,CORE,.9)
  }
}
function sawdust(fx,arena){
  at.set(SAW_AT-.75,FLOOR+rand(.85,1.35),LINE-.1)
  if(!near(arena,at,70))return
  fx.puff(at,flow.set(-rand(.8,2.2),rand(-.6,.7),-rand(.3,1.4)),rand(.1,.26),rand(.4,.8),0xd9bd8a,SMOKE,.5,0,1.6)
}
// Flames along a beam, the more of them the longer it has burnt.
function timber(fx,arena,list,dt){
  const share=Math.min(.05,.12/list.length)
  clocks.timber+=dt
  while(clocks.timber>share){
    clocks.timber-=share
    const f=list[beam=(beam+1)%list.length],{m,heat}=f
    if(!m.standing||!near(arena,f.p,520))continue
    const {s,p}=m.box
    at.set(signed()*s.x*.5,signed()*s.y*.5,signed()*s.z*.5).applyQuaternion(m.box.q).add(p).applyQuaternion(m.structure.q).add(m.structure.p)
    wind(arena,.28).y=rand(2.4,4.6)
    fx.puff(at,flow,rand(.8,1.6)*(.5+1.5*heat),rand(.4,.8),0xff872a,FIRE,.85,rand(1.45,1.9),rand(1.4,2.2))
  }
  if(due('pall',dt,.3)){
    const f=list[Math.floor(Math.random()*list.length)]
    if(f.heat<.25)return
    at.copy(f.p).y+=2.5
    wind(arena,.5).y=rand(4.5,7)
    fx.puff(at,flow,rand(3,5)*(.6+f.heat),rand(8,13),Math.random()<.5?SOOT[1]:ASH[1],SMOKE,.5*f.heat+.12,0,1.9)
  }
}
export const pinewoodEffects={
  cues:{
    // The silo went up. What has not burnt hangs over the yard as a yellow cloud and
    // comes down as a fine rain of chips.
    sawdustBlast(fx,p,size){
      const n=8+fx.quality*9
      for(let i=0;i<n;i++){
        const a=i*2.4,far=.35+.65*Math.sqrt(i/n)
        at.set(p.x+Math.cos(a)*size*far*.5,p.y+rand(0,size*.7),p.z+Math.sin(a)*size*far*.5)
        flow.set(Math.cos(a)*rand(3,9)*far,rand(1,6),Math.sin(a)*rand(3,9)*far)
        fx.puff(at,flow,rand(3.4,6.4),rand(8,17),i%3?0xcbb083:0xa98f68,SMOKE,.62,-2,1,rand(0,.25))
      }
      for(let i=0;i<n*3;i++){
        at.set(p.x+signed()*3,p.y+rand(0,4),p.z+signed()*3)
        fx.puff(at,flow.set(signed()*9,rand(3,13),signed()*9),rand(.05,.14),rand(1.2,2.8),0xffb45a,CORE,.9)
      }
    },
    // Bark and earth where trunks come down.
    logsRoll(fx,p,size){
      for(let i=0;i<4+fx.quality*3;i++){
        at.set(p.x+signed()*3.4,Math.max(.4,p.y-1.2)+rand(0,.8),p.z+signed()*2.6)
        fx.puff(at,flow.set(signed()*2,rand(.4,1.4),signed()*2),rand(1,1.7)*size*.3,rand(1.6,3),0x9a8468,SMOKE,.42,0,1.7)
      }
    }
  },
  step(fx,dt,arena){
    const list=arena.timber?.list
    if(list?.length&&fx.quality)timber(fx,arena,list,dt)
    const town=arena.pinewood
    if(!town||!fx.quality)return
    if(town.cone?.standing&&due('burner',dt,.55)&&near(arena,town.cone.p,1100))burner(fx,arena,town)
    if(town.hearths?.length&&due('hearth',dt,.12))hearth(fx,arena,town.hearths)
    if(town.fire)camp(fx,arena,town.fire,dt)
    if(town.line?.cutting&&due('saw',dt,.05))sawdust(fx,arena)
  }
}
