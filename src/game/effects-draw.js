import {vec,quat,clamp,UP,AMBER,CYAN,VIOLET,TOOLS} from './common.js'
import {wellEnvelope} from './sighting.js'
import {GLOW,CORE,FLARE,WELL,WAVE,FIRE} from './effects-kinds.js'
import {hue} from './effects-lights.js'
import {SLOT as SHOTGUN} from './shotgun.js'
import {MUZZLE,onScreen} from './shotgun-model.js'
import {drawShells} from './effects-shotgun.js'

const dimensions=vec(),state=quat(),axis=vec(),mid=vec(),temp=vec(),muzzle=vec(),turn=quat()

// The rotation of a camera-facing sprite carries its age, seed and heat.
// For lights the heat is a brightness: 1 when left at zero.
export function billboard(batch,p,d,color,mat,opacity,angle=0,stretch=1,age=0,seed=0,heat=0){
  batch.add('billboard',p,dimensions.set(d,d*stretch,1),state.set(age,seed,heat,1),color,mat,angle,opacity)
}
export function beam(batch,a,b,radius,tint,alpha,material=31,glare=0){
  axis.subVectors(b,a)
  const len=axis.length()
  if(len<.002)return
  mid.lerpVectors(a,b,.5)
  turn.setFromUnitVectors(UP,axis.multiplyScalar(1/len))
  batch.add('rod',mid,dimensions.set(radius,len,radius),turn,tint,material,glare,alpha)
}
// Room for `extra` more instances of one shape, for direct writes.
const nowhere=vec()
export function writer(batch,shape,extra){
  let list=batch.shapes.get(shape)
  if(!list){
    batch.add(shape,nowhere,nowhere)
    list=batch.shapes.get(shape)
    list.count=0
  }
  const need=(list.count+extra)*16
  if(need>list.array.length){
    const grown=new Float32Array(Math.max(need,list.array.length*2))
    grown.set(list.array.subarray(0,list.count*16))
    list.array=grown
  }
  list.dirty=true
  return list
}

export function tracer(fx,shot,view,from=null){
  const {p,v,heavy}=shot,{glow}=fx
  const distance=p.distanceTo(view.eye),width=Math.max(heavy?.123:.047,distance*.00161)
  const tint=heavy?0xff822c:from?0xffc662:0xff6837
  const tail=temp.copy(p).addScaledVector(v,-(heavy?.027:.018))
  if(from&&distance<17)tail.lerp(from,clamp((17-distance)/14,0,1))
  beam(glow,p,tail,width*1.88,tint,.37)
  beam(glow,p,tail,width*.72,0xffdeb1,.97,31,3)
  billboard(glow,p,width*4.2,tint,CORE,.96)
  if(fx.software)billboard(glow,p,width*11,tint,GLOW,heavy?.57:.4)
  if(distance<90)fx.lit.add(p,heavy?9:3,hue.SPARK)
}

// Everything the player holds or fires: cutter beam, tether, grip, muzzle.
function drawTools(fx,arena,view,player,right){
  const {glow,opaque}=fx,soft=fx.software
  if(arena.beam){
    beam(glow,muzzle,arena.beam,.028,0xffede5,1,31,3)
    beam(glow,muzzle,arena.beam,.082,0xff390c,.41)
    beam(glow,muzzle,arena.beam,.17,0xff290a,.087)
    billboard(glow,arena.beam,soft?4.2:1.1,0xff4a14,GLOW,.83,0,1,0,0,5)
    fx.lit.add(arena.beam,34,hue.RED,18)
  }
  if(player.tether){
    const a=temp.set(-.36,-.67,-.39).applyQuaternion(view.q).add(view.eye)
    beam(opaque,a,player.tether,.05,AMBER,1)
    beam(glow,a,player.tether,.09,0xffdb79,.28)
    billboard(glow,player.tether,soft?2.1:.5,AMBER,CORE,1)
  }
  if(arena.held){
    const o=arena.held,d=Math.max(o.s.x,o.s.y,o.s.z)
    billboard(glow,o.p,d*(soft?2.3:1.7),CYAN,GLOW,soft?.32:.16)
    for(const k of [-1,1])beam(glow,muzzle,temp.copy(o.p).addScaledVector(right,k*d*.32),.014,CYAN,.43)
    fx.lit.add(o.p,3,hue.BLUE)
  }
  if(!fx.burst&&!arena.beam&&!arena.held)return
  const color=arena.held?CYAN:TOOLS[player.weapon]?.color??AMBER
  const strength=fx.burst?Math.min(1,fx.burst*15):.48,big=player.weapon===SHOTGUN&&fx.burst?2.1:1
  billboard(glow,muzzle,(soft?.85:.34)*big,color,GLOW,.66*strength,0,1,0,0,fx.burst?2:1)
  billboard(glow,muzzle,(soft?.23:.12)*big,color,CORE,.88*strength,0,1,0,0,soft?0:.5)
  if(fx.burst){
    if(soft)billboard(glow,muzzle,1.51,0xffc990,FLARE,.6*strength,0,.24)
    fx.lit.add(muzzle,11*strength*big,hue.HOTTER)
  }
}
function drawWell(fx,field){
  const {ring,beat,final}=wellEnvelope(field),{alpha,glow}=fx,soft=fx.software
  // The envelope follows simulation time in both standard and slow play.
  // The outer wave reaches its minimum on each physical pull.
  const d=(.79+.21*ring-.32*beat)*(final?.26+.74*ring:1)
  billboard(alpha,field.p,d*22,VIOLET,WELL,1)
  billboard(glow,field.p,7+28*ring,final?0xbff5ff:0xb18bff,WAVE,.69)
  if(soft)billboard(glow,field.p,d*29,0x9a52ff,GLOW,.097+beat*.24)
  billboard(glow,field.p,d*(soft?33:24),final?0xe2fcff:0xcf93ff,FLARE,(.41+beat*.45)*(soft?1:.5),.243,.29)
  if(final)billboard(glow,field.p,12*beat+3,0x95edff,CORE,.8)
  const power=315*(d+beat*.63)
  fx.lit.add(field.p,power*1.5,final?hue.BLUE:hue.VIOLET,-power)
}
function drawShot(fx,shot){
  const {p,v,kind}=shot,meteor=kind==='meteor',d=meteor?3.19:.47,{glow}=fx
  if(fx.software)billboard(glow,p,d*4.15,0xff711a,GLOW,.65)
  billboard(glow,p,d*(fx.software?1.63:1.25),0xffc833,CORE,.97)
  beam(glow,p,temp.copy(p).addScaledVector(v,-.023),d*.48,0xffc947,.72)
  fx.lit.add(p,d*d*(meteor?70:40),hue.FLAME,d*d*12)
}
// One tall flame body per fire. The fragment shader gives it moving
// tongues, so a fire needs no crowd of overlapping sprites.
function drawFire(fx,f){
  if(f.blaze)return // see effects-blaze.js
  const r=f.r*Math.min(1,f.life*.84),time=fx.time
  const beat=Math.sin(time*7.3+f.seed*40)*.5+Math.sin(time*17+f.seed*90)*.3+Math.sin(time*29+f.p.z)*.2
  const height=r*(2.5+beat*.22),wide=r*2.1
  if(!fx.software){
    temp.copy(f.p).y+=height*.42
    fx.alpha.add('billboard',temp,dimensions.set(wide,height,r),state.set(time*.13%1,f.seed,1.5,2),0xff872a,FIRE,0,.95)
  }
  temp.copy(f.p).y+=r*.9
  fx.lit.add(temp,f.r*r*(9+1.9*beat),hue.FLAME,f.r*f.r*(1.38+beat*.3)*Math.min(1,f.life))
}

export function drawWeapons(fx,arena,view,player,camera){
  // A tool fired from a vehicle flashes at the seat, not beside the camera.
  if(player.craft)muzzle.copy(player.eye).addScaledVector(player.dir,1.2)
  else{
    if(player.weapon!==SHOTGUN)muzzle.set(.30,-.254,-1.08)
    else onScreen(MUZZLE,arena.time-(arena.shotgun?.firedAt??-9),view.aspect||16/9,view.fov||72,muzzle)
    muzzle.applyQuaternion(view.q).add(view.eye)
  }
  drawTools(fx,arena,view,player,camera.right)
  if(arena.shotgun)drawShells(fx.opaque,arena.shotgun.shells,arena.time,view.eye)
  for(const shot of arena.projectiles){
    if(shot.kind==='auto'||shot.kind==='shell')tracer(fx,shot,view,shot.mounted||shot.heavy?null:muzzle)
    else drawShot(fx,shot)
  }
  for(const shot of arena.response?.shots||[])if(!shot.dark)tracer(fx,shot,view)
  for(const field of arena.wells)drawWell(fx,field)
  for(const f of fx.fires)drawFire(fx,f)
  for(const l of fx.bursts){
    const fade=(1-l.age/l.life)**2,power=l.power*fade
    // Turbulent burning flickers. Violet and small sparks stay steady.
    const flicker=l.power>60?1+.16*Math.sin(l.age*83+l.seed)+.1*Math.sin(l.age*151+l.seed*3):1
    fx.lit.add(l.p,Math.abs(power)*(l.power<0?1.5:l.power>60?3.4:2)*flicker,
      l.power<0?hue.VIOLET:l.age<.07&&l.power>60?hue.HOTTER:l.power>60?hue.FLAME:hue.SPARK,power)
  }
}
