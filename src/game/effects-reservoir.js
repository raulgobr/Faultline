import {UP,clamp,rand,vec} from './common.js'
import {SMOKE,signed} from './effects-kinds.js'
import {SHARD} from './effects-shards.js'

// Water in the air around Stillwater Dam: jets out of its cracks, the spray of the
// front on its way down the valley and the mist over the gap.
const WHITE=0xe3e7e4,BROWN=0xb3aa95,FOAM=[0xdfe4e2,0xc9cfcc,0xeef1ef],DUST=0xa8a195
const SEEN=620
const FRONT=26                  // places along the front that throw up water at a time
const RATE=[.06,.032,.02]       // seconds between two helpings, by quality
const at=vec(),v=vec()
const state={jet:0,front:0,gap:0,spill:0}

function water(fx,p,way,size,life,color,alpha=.66){
  const s=fx.puff(p,way,size,life,color,SMOKE,alpha)
  if(s)s.spray=true
  return s
}
// Pressed out under the weight of the lake, so it goes far before it falls.
function jetOf(fx,{p,dir,size,since},time){
  const d=p.distanceTo(fx.eye)
  if(d>SEEN)return
  const power=size*clamp((time-since)*1.4,.25,1),fast=15+13*power
  for(let i=0;i<2;i++){
    at.copy(p).addScaledVector(dir,rand(0,1.2))
    water(fx,at,v.copy(dir).multiplyScalar(fast*rand(.86,1.08)).addScaledVector(UP,rand(-.4,1.1)).add(vec(signed()*.7,0,signed()*.7)),
      (.5+.75*power)*rand(.8,1.3),rand(.8,1.35),WHITE,.74)
  }
  if(d<160&&!fx.software&&Math.random()<.5)fx.shards.burst(SHARD.WATER,at.copy(p),8+fx.quality*6,
    {spread:.5,speed:fast,normal:dir,up:.4,size:[.008,.03],life:[.8,1.7],colors:FOAM,time:fx.time,craters:fx.craters})
}
// Along the front, where the wave has just come to: water that shoots up from its foot,
// brown below and white above, and a veil that the crest drags behind it.
function frontSpray(fx,wave,eye){
  const {splashes,time}=wave,lately=splashes.length-FRONT
  for(let i=splashes.length-1;i>=0&&i>lately;i--){
    const s=splashes[i],age=time-s.at
    if(age>1.5||Math.random()>.5)continue
    const d=Math.hypot(s.x-eye.x,s.z-eye.z)
    if(d>SEEN)continue
    // The crest has gone on since.
    const run=age*14+rand(-2,5),big=.45+.75*s.size
    at.set(s.x+s.dx*run+signed()*3,s.y-rand(0,.35)*s.y*.5+rand(-.5,1),s.z+s.dz*run+signed()*3)
    water(fx,at,v.set(s.dx*rand(9,16)+signed()*2,rand(2.5,9)*big,s.dz*rand(9,16)+signed()*2),rand(2.2,5)*big,rand(.9,2),i%3?WHITE:BROWN,.62)
    if(d<170&&!fx.software&&i%2)fx.shards.burst(SHARD.WATER,at,10+fx.quality*10,
      {spread:2.8,speed:11,normal:v.set(s.dx,.9,s.dz).normalize(),up:.9,size:[.010,.045],life:[.7,1.8],colors:FOAM,time:fx.time,craters:fx.craters})
  }
}
// Mist over the place where the lake falls through the gap.
function gapMist(fx,reservoir){
  const {field}=reservoir,strong=clamp((reservoir.wave.left-.2)*1.6,0,1)
  if(strong<=0||Math.hypot(505-fx.eye.x,-1340-fx.eye.z)>SEEN+200)return
  const x=505+rand(-24,24),z=-1346+rand(0,22),level=field.levelAt(x,z)
  if(level===-Infinity)return
  water(fx,at.set(x,level+rand(.5,3),z),v.set(signed()*3,rand(3,9)*strong,rand(4,11)),rand(4,8.5)*(.5+.5*strong),rand(1.6,3.2),WHITE,.5)
}

// What the open gates let go falls down the wall and breaks on the rock at its foot.
function spillway(fx,{gates}){
  const much=gates.pouring
  for(const {m,from,to} of gates.falls){
    if(!m?.standing||from.distanceTo(fx.eye)>SEEN)continue
    for(let i=0;i<2;i++){
      const fall=Math.random()
      at.copy(from).lerp(to,fall).add(vec(signed()*2.6,-fall*fall*1.5,0))
      water(fx,at,v.set(signed()*.8,-4-15*fall,3.5+rand(0,1.5)),(1+1.5*fall)*(.6+.5*much),rand(.45,.8),WHITE,.6)
    }
    if(Math.random()<.5)water(fx,at.copy(to).add(vec(signed()*3,-4,rand(0,4))),v.set(signed()*3,rand(1,4),rand(2,7)),rand(2.5,5)*(.5+.6*much),rand(1.2,2.4),WHITE,.4)
  }
}

export const reservoirEffects={
  cues:{
    damCrack(fx,p,size,dir){
      for(let i=0;i<14;i++)fx.puff(at.copy(p).add(vec(signed()*7,signed()*5,0)),v.copy(dir??UP).multiplyScalar(rand(2,7)).add(vec(signed()*2,rand(-1,2),0)),rand(1.6,3.4),rand(1.6,3),DUST,SMOKE,.6)
    },
    damBreak(fx,p){
      for(let i=0;i<46+fx.quality*16;i++){
        at.set(p.x+signed()*27,rand(2,27),p.z+rand(-4,5))
        const s=fx.puff(at,v.set(signed()*4,rand(-1,7),rand(9,24)),rand(3.4,8),rand(1.6,3.6),i%4?WHITE:DUST,SMOKE,.72)
        if(s&&i%4)s.spray=true
      }
    }
  },
  step(fx,dt,arena){
    const r=arena.reservoir
    if(!r||r.state==='empty'||r.state==='whole'&&!r.jets.length&&!r.gates.lift)return
    const rate=RATE[fx.quality],eye=arena.viewer??fx.eye
    if(r.gates.lift>0&&!r.broken&&(state.spill-=dt)<=0){
      state.spill=rate*1.4
      spillway(fx,r)
    }
    if(r.jets.length&&(state.jet-=dt)<=0){
      state.jet=rate*2
      for(const j of r.jets)jetOf(fx,j,r.time)
    }
    if(!r.field.awake)return
    if((state.front-=dt)<=0){
      state.front=rate*2.5
      frontSpray(fx,r.wave,eye)
    }
    if((state.gap-=dt)<=0){
      state.gap=rate*2
      gapMist(fx,r)
    }
  }
}
