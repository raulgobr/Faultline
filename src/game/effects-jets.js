import {vec,clamp,rand} from './common.js'
import {displayed} from './motion.js'
import {NOZZLE,TIPS,ROOTS,LIGHTS} from './fighter-model.js'
import {billboard,beam} from './effects-draw.js'
import {SMOKE,GLOW,CORE} from './effects-kinds.js'
import {fighterPieces} from './fighter-mesh.js'
import {STREAM} from './effects-streamers.js'
import {hue} from './effects-lights.js'
import {eachJet,trails} from './effects-flight.js'

// Everything one sees of the jets and their missiles besides the machines
// themselves: flames, light, vapour in tight turns, smoke lines.
const PLUME=31,EXHAUST=vec(0,0,1.5)
const place=vec(),size=vec(),back=vec(),end=vec(),flow=vec()

// Once a tick: where each line of smoke or vapour is fed from.
export function followJets(fx,arena){
  const r=arena.response,{streamers,time}=fx
  if(!r)return
  streamers.begin()
  for(const u of r.units)if(u.kind==='fighter')followJet(streamers,u,time)
  for(const m of r.missiles||[])streamers.feed(m,0,m.burning?STREAM.ROCKET:STREAM.GLIDE,EXHAUST,1,time)
  trails(streamers,arena,time,followJet)
  streamers.end()
}
function followJet(streamers,u,time){
  if(u.failing)streamers.feed(u,4,STREAM.SOOT,NOZZLE,1,time)
  // The air condenses where the wing pulls hardest.
  const damp=clamp(((u.load||1)-4)/2.2,0,1)
  if(damp<=0||u.hp<=0)return
  for(let i=0;i<2;i++){
    streamers.feed(u,i,STREAM.TIP,TIPS[i],damp,time)
    streamers.feed(u,2+i,STREAM.ROOT,ROOTS[i],damp,time)
  }
}

// --- Drawing ----------------------------------------------------------------
// A flame of `length` metres that starts `z` metres behind p, which is a point
// of the nozzle.
function plume(glow,p,q,z,wide,length,color,alpha,glare=0){
  place.set(0,0,z+length*.5).applyQuaternion(q).add(p)
  glow.add('plume',place,size.set(wide,wide,length),q,color,PLUME,glare,alpha)
}
const flicker=(time,seed)=>1+.05*Math.sin(time*67+seed)+.035*Math.sin(time*113+seed*3)

export function drawJets(fx,arena,view){
  const r=arena.response
  if(!r)return
  const alpha=view.alpha??1,time=fx.time+(view.resetMotion?0:(Math.min(alpha,1)-1)/60)
  fx.streamers.reach(view,time)
  if(fx.software)drawLines(fx,time)
  for(const u of r.units)if(u.kind==='fighter'&&u.hp>0)drawJet(fx,u,view,time)
  for(const m of r.missiles||[])drawMissile(fx,m,view,time)
  eachJet(arena,view,u=>drawJet(fx,u,view,time))
}
function drawJet(fx,u,view,time){
  const {p,q}=displayed(u,view),{glow}=fx,burner=clamp(u.burner||0,0,1)
  const far=place.copy(p).distanceTo(view.eye)
  back.copy(NOZZLE).applyQuaternion(q).add(p)
  if(burner>.03){
    const beat=flicker(time,p.y),length=(2.4+4.6*burner)*beat
    if(fx.software)softFlame(glow,q,1,length)
    else{
      plume(glow,back,q,-.5,1.22,length,0xff6a1e,.42*burner)
      plume(glow,back,q,-.4,.9,length*.74,0xff9a3c,.62*burner,.35)
      plume(glow,back,q,-.35,.62,length*.46,0xffe2b4,.95*burner,1.6)
      shocks(glow,q,burner,length)
    }
    // Seen from far below, the flame is a point of light.
    end.set(0,0,.5).applyQuaternion(q).add(back)
    billboard(glow,end,Math.max(1.5,far*.0052),0xffb469,CORE,.8*burner)
    billboard(glow,end,Math.max(5.6,far*.017),0xff7a30,GLOW,.3*burner)
    end.set(0,0,2.6).applyQuaternion(q).add(back)
    fx.lit.add(end,95*burner*beat,hue.FLAME)
  }
  if(u.parts===u.full&&!fx.software)canopy(fx.alpha,u,p,q)
  if(u.failing)burning(fx,q,time)
  if(fx.quality)lamps(glow,p,q,far)
}
const PANE=37,GOLD=0x776a4c   // a trace of metal in the glass keeps radar out
function canopy(alpha,u,p,q){
  const glass=fighterPieces().jetCanopy.box
  place.set(glass.p[0],glass.p[1]-u.s.y*.5,glass.p[2]).applyQuaternion(q).add(p)
  alpha.add('jetCanopy',place,size.set(...glass.s),q,GOLD,PANE,0,.85)
}
// Standing shock waves show as a row of bright beads in the core.
const bead=vec()
function shocks(glow,q,burner,length){
  for(let k=0;k<4;k++){
    bead.set(0,0,.55+k*length*.125).applyQuaternion(q).add(back)
    const d=.42-.055*k
    glow.add('ball',bead,size.set(d,d,d*1.5),q,0xffe9c8,PLUME,2.2,(.75-.13*k)*burner)
  }
}
function softFlame(glow,q,wide,length){
  end.set(0,0,length).applyQuaternion(q).add(back)
  beam(glow,back,end,wide*.8,0xff8a35,.55)
  end.lerp(back,.45)
  beam(glow,back,end,wide*.5,0xffe6b8,.9)
}
function burning(fx,q,time){
  const beat=.75+.25*Math.sin(time*41)*Math.sin(time*23)
  end.set(0,.2,-.8).applyQuaternion(q).add(back)
  if(!fx.software)plume(fx.glow,end,q,0,1.5,4.2*beat,0xff6a1e,.3,.2)
  billboard(fx.glow,end,4.2*beat,0xff7a28,GLOW,.6)
  fx.lit.add(end,170*beat,hue.FLAME)
}
function lamps(glow,p,q,far){
  for(const l of LIGHTS){
    end.copy(l.p).applyQuaternion(q).add(p)
    billboard(glow,end,Math.max(.5,far*.0031),l.color,GLOW,.8)
  }
}
function drawMissile(fx,m,view,time){
  if(!m.burning)return
  const {p,q}=displayed(m,view),{glow}=fx,far=place.copy(p).distanceTo(view.eye),beat=flicker(time,p.x)
  // The first tenths of a second light up the wing that it leaves.
  const start=clamp(1-(m.age||0)*5,0,1)
  back.copy(EXHAUST).applyQuaternion(q).add(p)
  if(fx.software)softFlame(glow,q,.3,2.4)
  else{
    plume(glow,back,q,-.1,.42,2.9*beat,0xff8a34,.6,.3)
    plume(glow,back,q,-.1,.25,1.5*beat,0xfff0d2,1,2.4)
  }
  end.set(0,0,.35).applyQuaternion(q).add(back)
  billboard(glow,end,Math.max(1.1+4*start,far*.0058),0xffd59a,CORE,.95)
  billboard(glow,end,Math.max(4+9*start,far*.019),0xff9a48,GLOW,.42)
  fx.lit.add(end,90+700*start,hue.HOTTER)
}
// The simple renderer draws each piece of a line as a stroke.
function drawLines(fx,time){
  const {alpha}=fx
  fx.streamers.each(time,(a,b,radius,opacity,color)=>beam(alpha,a,b,radius*2.2,color,opacity*.62,SMOKE))
}

// The rocket lights: a flash at the rail and a short burst of smoke behind it.
export function launched(fx,p,dir){
  if(!dir)return
  fx.puff(p,flow.copy(dir).multiplyScalar(90),4.6,.1,0xffcf96,CORE,.9)
  for(let i=0;i<5;i++){
    place.copy(p).addScaledVector(dir,-1.6-i*1.3)
    flow.copy(dir).multiplyScalar(30-16*i)
    flow.x+=rand(-3,3);flow.y+=rand(-3,2);flow.z+=rand(-3,3)
    fx.puff(place,flow,1.5+i*.45,.9+i*.25,0xe6e8ea,SMOKE,.6)
  }
}
