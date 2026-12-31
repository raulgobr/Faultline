import {vec,quat,rand,pick,TAU,UP} from './common.js'
import {CORE,FIRE,GLOW,SMOKE,signed} from './effects-kinds.js'
import {SHARD,shardShare} from './effects-shards.js'
import {ignite,lobe} from './effects-fire.js'
import {dust,shockRing} from './effects-dust.js'
import {hue} from './effects-lights.js'
import {onLand} from './world.js'

// Water columns, gas flames, manhole covers and the sparks of the power grid.
// The simulation keeps the jets and leaks (utilities.js). What is drawn follows
// their records, so nothing here has to be told when one of them ends.
const SEEN=230,NEAR=130                  // the whole column, its single drops
const SPRAY=0xdfeaee,FOAM=0xeef4f5,STREAM=0xc4dde7
const SMOKY=[0x3b3734,0x46413c,0x312e2b]
const at=vec(),flow=vec(),still=vec(),next=vec(),side=vec(),dimensions=vec(),state=quat()
const near=(fx,p)=>Math.sqrt(p.distanceToSquared(fx.eye))

// --- water --------------------------------------------------------------------

// The drops are flown by the graphics card: only their start costs time here.
const drops={spread:.16,speed:2.4,normal:null,up:0,size:[.012,.05],life:[1.7,3.1],colors:[0xeaf4f7,0xcfe2ea,0xb9d2de],time:0,craters:null,drift:vec()}
const splash={spread:.5,speed:3.4,normal:UP,up:.3,size:[.01,.034],life:[.3,.8],colors:drops.colors,time:0,craters:null,drift:vec()}
// How fast a drop has to leave the ground to rise that high through the air.
const launch=height=>Math.sqrt(19.62*height)*(1+.0617*height)

// `many` jets share the ring of drops, or the sparks of a blast would find no room.
function column(fx,jet,dt,many){
  const {p}=jet,d=near(fx,p)
  if(d>SEEN||jet.height<.4)return
  const share=(.35+.33*fx.quality)*shardShare(d,fx.quality)/(.65+.35*many),capped=jet.top<p.y+jet.height-.6
  jet.owed=(jet.owed??0)+dt
  if(jet.owed<.033)return
  const time=jet.owed
  jet.owed=0
  drops.time=splash.time=fx.time
  drops.craters=splash.craters=fx.craters
  if(!fx.software&&d<NEAR){
    // Under a car the water goes out to all sides instead.
    drops.speed=capped?9:2.2
    drops.life[1]=capped?1.2:3.1
    drops.drift.set(signed()*.5,capped?1.5:launch(jet.height)*rand(.84,1),signed()*.5)
    fx.shards.burst(SHARD.WATER,at.set(p.x,capped?Math.max(p.y+.1,jet.top-.15):p.y+.2,p.z),Math.round(520*time*share),drops)
    // What comes down again patters on the street.
    const a=rand(0,TAU),r=1+2.6*Math.sqrt(Math.random())
    fx.shards.burst(SHARD.WATER,at.set(p.x+Math.cos(a)*r,p.y+.05,p.z+Math.sin(a)*r),Math.round(150*time*share),splash)
  }
  if((jet.veil=(jet.veil??0)-time)<=0)veil(fx,jet,capped,d)
}
// Soft white in the crown, and the curtain that falls out of it.
function veil(fx,jet,capped,d){
  const {p}=jet,a=rand(0,TAU),cos=Math.cos(a),sin=Math.sin(a)
  jet.veil=rand(.05,.085)*(2.4-fx.quality*.7)*(1+d/150)
  const top=capped?jet.top:p.y+jet.height*rand(.55,1),out=capped?rand(3,5.5):rand(.5,1.9)
  const s=fx.puff(at.set(p.x+cos*.25,top,p.z+sin*.25),flow.set(cos*out,capped?rand(-.4,1):rand(-.6,2.4),sin*out),
    rand(.8,1.7)*(capped?.8:1),rand(.8,1.45),SPRAY,SMOKE,capped?.3:.34,0,rand(1.1,1.8))
  if(s){s.spray=true;s.angle=rand(-.3,.3);s.spin*=.2}
  if(Math.random()<.45){
    const low=fx.puff(at.set(p.x+cos*rand(.4,2.6),p.y+.25,p.z+sin*rand(.4,2.6)),flow.set(cos*.7,rand(.5,1.2),sin*.7),rand(.9,1.9),rand(.6,1.1),FOAM,SMOKE,.2)
    if(low)low.spin*=.3
  }
}
// The solid part of the column: a rope of water that frays towards the top. The
// last argument is what makes the shader (particles-light.js) let its edges
// dissolve into drops, where the thin jet of a fire engine has a bright rim.
const SEGMENTS=8,THICK=2
function drawColumn(fx,jet,time){
  const {p}=jet,free=jet.height*.86,high=Math.min(free,Math.max(.15,jet.top-p.y))
  at.set(p.x,p.y-.1,p.z)
  for(let i=1;i<=SEGMENTS;i++){
    const t=i/SEGMENTS,h=t*high/Math.max(1,free)
    const sway=h*h*.32
    next.set(p.x+Math.sin(time*3.1+jet.wave+h*2)*sway,p.y+high*t,p.z+Math.cos(time*2.6+jet.wave*2+h*2)*sway)
    fx.beam(fx.alpha,at,next,.24+.36*h,STREAM,1-.45*h,32,THICK)
    if(fx.quality)fx.beam(fx.alpha,at,next,.42+1.05*h,FOAM,.5-.2*h,32,THICK+.4)
    at.copy(next)
  }
}
// A main that pours into a crater: a low dome of brown and white water.
function boil(fx,pool,dt){
  const d=near(fx,pool.p)
  if(!pool.flow||d>SEEN)return
  pool.owed=(pool.owed??0)+dt
  if(pool.owed<.05)return
  const time=pool.owed,high=pool.level-pool.p.y<1.2?1:.4,{p}=pool
  pool.owed=0
  drops.time=fx.time
  drops.craters=fx.craters
  drops.speed=2.8
  drops.life[1]=1.3
  drops.drift.set(0,(5.5*high+1.5)*pool.flow,0)
  at.set(p.x+signed()*.4,Math.max(p.y,pool.level)+.1,p.z+signed()*.4)
  if(!fx.software&&d<NEAR)fx.shards.burst(SHARD.WATER,at,Math.round(420*time*shardShare(d,fx.quality)*pool.flow),drops)
  if(Math.random()<time*9){
    const a=rand(0,TAU),s=fx.puff(at,flow.set(Math.cos(a)*1.6,rand(1.6,3.4)*high,Math.sin(a)*1.6),rand(.8,1.6),rand(.5,.95),FOAM,SMOKE,.34*pool.flow)
    if(s)s.spray=true
  }
}
function drawMain(fx,pool){
  if(!pool.flow)return
  const {p}=pool,top=Math.max(p.y+.6,pool.level+.75*pool.flow)
  fx.beam(fx.alpha,at.set(p.x,p.y-.2,p.z),next.set(p.x,top,p.z),.55,STREAM,.9*pool.flow,32,THICK)
  fx.beam(fx.alpha,at,next.setY(top-.25),1,FOAM,.5*pool.flow,32,THICK+.4)
}

// --- gas ----------------------------------------------------------------------

// Unlit gas is invisible but for the dust and vapour that it tears along.
function hiss(fx,leak,dt){
  if((leak.owed=(leak.owed??0)-dt)>0)return
  leak.owed=rand(.04,.06)*(2.2-fx.quality*.6)
  flow.copy(leak.dir).multiplyScalar(rand(8,13)).add(side.set(signed()*.9,0,signed()*.9))
  fx.puff(at.copy(leak.p).addScaledVector(leak.dir,.15),flow,rand(.4,.8),rand(.4,.7),0xdfe6e6,SMOKE,rand(.16,.27),0,rand(1.6,2.6))
  if(Math.random()<.22)fx.spray('stone',leak.p,1,.12,5,leak.dir)
}
// How high the torch stands at this moment, in metres.
const torch=leak=>leak.high*Math.min(1,leak.age*3,(leak.life-leak.age)*.35)*(1+.06*Math.sin(leak.age*21+leak.p.x)+.04*Math.sin(leak.age*47))
// Tongues that tear off at the top of the torch, and thin smoke: gas burns clean.
function burn(fx,leak,dt){
  const high=torch(leak)
  if((leak.owed=(leak.owed??0)-dt)<=0){
    leak.owed=.05*(2.5-fx.quality*.75)
    flow.copy(leak.dir).multiplyScalar(rand(8,13)).add(side.set(signed()*1.3,0,signed()*1.3))
    fx.puff(at.copy(leak.p).addScaledVector(leak.dir,high*rand(.35,.8)),flow,high*rand(.11,.2),rand(.24,.42),0xff9a3a,FIRE,.85,rand(1.5,1.85),rand(1.7,2.6))
  }
  if((leak.smoke=(leak.smoke??0)-dt)<=0){
    leak.smoke=rand(.16,.26)*(2.4-fx.quality*.6)
    const s=fx.puff(at.set(leak.p.x+signed()*.6,leak.p.y+high*1.1,leak.p.z+signed()*.6),flow.set(signed()*.8,rand(5,7),signed()*.8),rand(1.3,2.2),rand(2.6,4.2),pick(SMOKY),SMOKE,.2)
    if(s)s.swell=1.4
  }
}
// One tall body of fire. The shader gives it moving tongues, as it does for
// every fire of the game. Close to the hole the gas burns blue.
function drawFlame(fx,leak){
  const high=torch(leak),{p,dir}=leak,time=fx.time,seed=Math.abs(p.x*.37+p.z*.61)%1
  if(high<.2)return
  if(!fx.software){
    const wide=1.1+high*.24
    fx.alpha.add('billboard',at.copy(p).addScaledVector(dir,high*.47),dimensions.set(wide,high,wide),state.set(time*.13%1,seed,1.7,2),0xff8a2c,FIRE,0,.96)
    // A second body inside it, narrow and white hot.
    if(fx.quality)fx.alpha.add('billboard',at.copy(p).addScaledVector(dir,high*.3),dimensions.set(wide*.55,high*.62,wide*.55),state.set(time*.17%1,1-seed,1.9,2),0xffb050,FIRE,0,.9)
  }
  fx.beam(fx.glow,p,next.copy(p).addScaledVector(dir,.75),.3,0x2f62ff,.07)
  fx.lit.add(at.copy(p).addScaledVector(dir,high*.42),15*high,hue.FLAME,1.8*high)
}
// The gas goes off: at the leak, or under a cover that flies away.
function gasBurst(fx,p,r,dir,leak){
  const quality=.45+fx.quality*.28,count=Math.round((8+r*4)*quality)
  fx.flash(at.copy(p).setY(p.y+1.4),180*r,.4)
  fx.puff(at,still,r*2.6,.11,0xfff0cf,CORE,.9)
  for(let i=0;i<count;i++){
    const a=TAU*(i+rand(0,.8))/count,out=rand(.4,2.2)*r,up=i%3?rand(8,17):rand(2,6)
    lobe(fx,at.set(p.x+Math.cos(a)*.4,p.y+rand(.2,.8),p.z+Math.sin(a)*.4),flow.set(Math.cos(a)*out,up,Math.sin(a)*out),
      rand(.75,1.35)*Math.sqrt(r),rand(1.5,2.8),rand(.28,.6),rand(1.05,1.35),rand(3,6),pick(SMOKY),rand(0,.09))
  }
  fx.spray('stone',at.set(p.x,p.y+.3,p.z),20+10*r,.7,17,dir)
  fx.spray('spark',at,14+8*r,.4,15,dir)
  dust(fx,p,2.2+r*.7)
  shockRing(fx,at.set(p.x,p.y+.4,p.z),2.4+r)
  if(onLand(p.x,p.z))fx.history.scorch(p,2+r,.8,fx.time)
  // What is left in the shaft burns on. At a leak it is the foot of the torch,
  // which keeps drivers away and brings the fire brigade.
  ignite(fx,at.set(p.x,p.y+.2,p.z),leak?1.3:.95,null,true,leak?leak.life-8:5+9*fx.rng())
}

// --- electricity --------------------------------------------------------------

const ARC=.42
function transformerBlow(fx,p,size){
  const big=Math.min(3,size)
  ;(fx.arcs??=[]).push({p:p.clone(),age:0,life:ARC*(.8+.3*big),power:240*big})
  fx.puff(p,still,2.2+1.5*big,.13,0xd4e6ff,CORE,.95)
  fx.puff(p,still,5+4*big,.3,0x5f8dff,GLOW,.55)
  fx.spray('ion',p,26*big,.3,13)
  fx.spray('spark',p,26*big,.3,14,UP)
  for(let i=0;i<4+3*big;i++)fx.puff(at.copy(p).add(side.set(signed()*.4,rand(0,.6),signed()*.4)),flow.set(signed(),rand(1.6,3.8),signed()),rand(.9,1.5)*Math.sqrt(big),rand(1.6,3.2),0x3a3d42,SMOKE,.6,.3)
  if(size<3)return
  // Cooling oil burns for a while, black and low.
  const fire=ignite(fx,at.copy(p).setY(p.y+.2),1.2+.35*big,null,true,34+24*fx.rng())
  if(fire)fire.oil=true
  fx.spray('slag',p,8*big,.5,12)
}
function drawArcs(fx){
  for(const a of fx.arcs){
    const f=1-a.age/a.life,flicker=.45+.55*Math.abs(Math.sin(a.age*83+a.p.x))
    fx.lit.add(at.copy(a.p).setY(a.p.y+.6),a.power*f*flicker,hue.BLUE,9*f)
    fx.billboard(fx.glow,a.p,(1+a.power*.004)*f,0x9cc4ff,CORE,f*flicker)
  }
}

// The wet streets for the ground shader: the eight places next to the eye.
const SPOTS=8,spots=[]
function soak(fx,u){
  const {jets,water:{damp}}=u,out=fx.soaked??=new Float32Array(SPOTS*8)
  spots.length=0
  for(const a of jets)spots.push(a)
  for(const a of damp)spots.push(a)
  if(!spots.length&&!out[3])return
  out.fill(0)
  if(spots.length>SPOTS)spots.sort((a,b)=>a.p.distanceToSquared(fx.eye)-b.p.distanceToSquared(fx.eye))
  let k=0
  for(const {p,gutter:g,wet,age} of spots){
    if(wet<=0||k===out.length)continue
    out[k]=p.x;out[k+1]=p.z;out[k+2]=Math.min(5.6,1.2+age*.6);out[k+3]=wet
    out[k+4]=g.x;out[k+5]=g.z;out[k+6]=g.dx*g.long;out[k+7]=g.dz*g.long
    k+=8
  }
  spots.length=0
}

// --- the hooks ----------------------------------------------------------------

function step(fx,dt,arena){
  if(fx.arcs?.length){
    for(const a of fx.arcs)a.age+=dt
    if(fx.arcs[0].age>=fx.arcs[0].life)fx.arcs.shift()
  }
  const u=arena.utilities
  if(!u)return
  if(u.water.busy||fx.soaked?.[3])soak(fx,u)
  for(let i=0;i<u.jets.length;i++)column(fx,u.jets[i],dt,u.jets.length)
  for(let i=0;i<u.pools.length;i++)boil(fx,u.pools[i],dt)
  for(let i=0;i<u.leaks.length;i++){
    const a=u.leaks[i]
    if(a.p.distanceToSquared(fx.eye)<SEEN*SEEN)(a.lit?burn:hiss)(fx,a,dt)
  }
}
function draw(fx,arena){
  if(fx.arcs?.length)drawArcs(fx)
  const u=arena.utilities
  if(!u)return
  for(const jet of u.jets)if(near(fx,jet.p)<SEEN&&jet.height>.3)drawColumn(fx,jet,arena.time)
  for(const pool of u.pools)if(near(fx,pool.p)<SEEN)drawMain(fx,pool)
  for(const a of u.leaks)if(a.lit&&near(fx,a.p)<2*SEEN)drawFlame(fx,a)
}
export const utilityEffects={
  cues:{
    gasBurst,transformerBlow,
    // The first gush throws dirt and the last air in the pipe.
    hydrantBurst(fx,p,r){
      fx.spray('stone',p,9*r,.3,8,UP)
      dust(fx,p,1.2+r*.6)
    },
    gasJet(fx,p,r,dir,leak){
      if(leak?.lit)return
      fx.spray('stone',p,26,.4,11,dir)
      dust(fx,p,2.4,dir)
    }
  },step,draw
}
