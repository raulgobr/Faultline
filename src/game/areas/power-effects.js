import {clamp,vec,H} from '../common.js'
import {SMOKE} from '../effects-kinds.js'
import {hue} from '../effects-lights.js'
import {SHELL,shellRadius} from './power-shapes.js'
import {mouths} from './reactor-signs.js'

// The breath of the power station. White vapour over the cooling towers as long as it
// runs: a few large clouds each, so the plume can be seen from the whole city and
// costs nearly nothing. Once the city is dark the diesels smoke, and with the core
// out of control (`arena.reactor`) red lamps turn and the relief valves blow off.
const EVERY=.75,SEEN=1000        // seconds, metres
const SMOKES=.5                  // seconds between two puffs of an exhaust
const JETS=.07                   // the same for a valve that is wide open
const TURN=3.6                   // rad/s of a red lamp
const FLASH=5                    // the same for the red light in the control room
const CLOSE=420                  // metres from which a red lamp lights its surroundings
const INSIDE=18                  // metres from the middle of a dome at which one stands in it
const MOST=4                     // lamps with a beam of their own at the same time
const DOWN=vec(0,-1,0),at=vec(),v=vec(),way=vec(),RIM=SHELL.rings.at(-1),WIDE=shellRadius(RIM),EXHAUST=vec(5.6,13.9,2)
const far=(p,eye,reach)=>!!eye&&(p.x-eye.x)**2+(p.z-eye.z)**2>reach*reach
const troubled=arena=>arena.reactor?.state==='alarm'||arena.reactor?.state==='critical'

function vapour(fx,shell){
  const {p}=shell.s,turn=Math.random()*Math.PI*2,r=WIDE*.5*Math.sqrt(Math.random())
  at.set(p.x+Math.sin(turn)*r,RIM-2+Math.random()*4,p.z+Math.cos(turn)*r)
  v.set(.6+Math.random(),5.4+Math.random()*1.8,(Math.random()-.5)*1.4)
  fx.puff(at,v,21+Math.random()*7,14+Math.random()*4,0xf2f3f1,SMOKE,.34,0,1.7)
}
// The engines under load: dark at first, then thin and grey.
function exhaust(fx,s,started){
  const fresh=clamp(1-started/6,0,1)
  for(let side=-1;side<2;side+=2){
    at.copy(EXHAUST);at.z*=side;at.add(s.p)
    v.set(.5+Math.random()*.6,3.4+Math.random(),(Math.random()-.5)*.8)
    fx.puff(at,v,2.6+2.4*fresh,3.4,fresh?0x33312e:0x6f6d69,SMOKE,.22+.3*fresh,0,1.5)
  }
}
// White and straight up, so fast that it is a column before it is a cloud.
function jet(fx,p,force){
  at.copy(p);at.y+=Math.random()*2
  v.set((Math.random()-.5)*2.4,(21+Math.random()*9)*force,(Math.random()-.5)*2.4)
  fx.puff(at,v,3.2+Math.random()*2.6,1.5+Math.random()*.8,0xf6f8f8,SMOKE,.62*force,0,2.6)
}

// Whether a hole in the wall lets the lamps behind it shine out. Counted again only
// when something of the building has gone.
function broken(dome){
  const {s}=dome
  if(dome.counted!==s.revision){
    dome.counted=s.revision
    dome.holed=s.members.some(m=>!m.standing&&m.id.startsWith('wall'))
  }
  return dome.holed
}
const within=(b,p)=>Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2&&p.y>0&&p.y<b.top
const state={clock:0,smoke:0,jets:0,dark:0}
// By plant, and not in `state`: that would keep the last city in memory.
const valves=new WeakMap()
function valvesOf(plant){
  if(!valves.has(plant))valves.set(plant,plant.domes.map(d=>({wall:d.s.ids.get('wall1-7'),mouths:mouths(d.s.p)})))
  return valves.get(plant)
}
function blowOff(fx,arena,eye){
  const {reactor,plant}=arena,wide=reactor.state==='critical'
  // In an alarm the first pair opens for a second now and then, later all stay open.
  if(!wide&&(arena.time%5)>1.3)return
  for(const {wall,mouths:list} of valvesOf(plant)){
    if(!wall.standing||far(list[0],eye,SEEN))continue
    for(let i=0;i<list.length;i+=wide?1:3)jet(fx,list[i],wide?1:.55)
  }
}
export const plantEffects={
  cues:{},
  step(fx,dt,arena){
    const {plant,viewer:eye}=arena
    if(!plant||!fx.quality)return
    if(plant.live){
      state.dark=0
      if((state.clock+=dt)>=EVERY){
        state.clock=0
        for(const shell of plant.shells)if(shell.standing&&!far(shell.s.p,eye,SEEN))vapour(fx,shell)
      }
    }else if(arena.reactor?.state!=='blast'&&arena.reactor?.state!=='after'){
      state.dark+=dt
      if((state.smoke+=dt)>=SMOKES){
        state.smoke=0
        for(const s of plant.diesels)if(s.ids.get('engine')?.standing&&s.ids.get('stacks')?.standing&&!far(s.p,eye,SEEN*.6))exhaust(fx,s,state.dark)
      }
    }
    if(troubled(arena)&&(state.jets+=dt)>=JETS){
      state.jets=0
      blowOff(fx,arena,eye)
    }
  },
  // The lamps are drawn with every picture, for they turn.
  draw(fx,arena){
    const {plant,viewer:eye}=arena
    if(!plant)return
    for(let i=0;i<plant.domes.length;i++){
      const dome=plant.domes[i],{p}=dome.s
      if(!dome.standing||far(p,eye,CLOSE)||far(p,eye,INSIDE)&&!broken(dome))continue
      // One in the middle, high enough to leave the yard outside alone, and the lamps
      // under the crown, which shine straight down on the vessel.
      fx.lit.add(at.set(p.x,30,p.z),300,hue.FLAME)
      fx.lit.beam(at.set(p.x,47,p.z),DOWN,1500,hue.FLAME,.94,58,.004)
    }
    if(!troubled(arena))return
    const {control}=plant
    if(eye&&control?.rows.length&&within(control,eye)){
      // The ceiling of the room flashes red around whoever is on duty.
      const flash=34*Math.max(0,Math.sin(arena.time*FLASH)),y=Math.floor(eye.y/H)*H+3.1
      for(let s=-1;s<2;s+=2)fx.lit.add(at.set(control.x+s*control.w*.24,y,control.z),flash,hue.RED)
    }
    let beams=0
    for(let i=0;i<plant.lamps.length;i++){
      const l=plant.lamps[i]
      if(far(l.p,eye,SEEN)||!l.lives())continue
      const a=arena.time*TURN+l.turn,c=Math.cos(a),s=Math.sin(a)
      way.set(c*.985,-.17,s*.985)
      if(!far(l.p,eye,CLOSE)){
        fx.lit.add(l.p,34,hue.RED)
        if(beams<MOST){beams++;fx.lit.beam(l.p,way,260,hue.RED,.93,64,.006)}
      }
    }
  }
}
