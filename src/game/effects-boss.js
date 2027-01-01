import {vec,quat,rand,clamp,UP} from './common.js'
import {WATER,groundAt,onLand} from './world.js'
import {SMOKE,GLOW,CORE,WAVE,FLARE} from './effects-kinds.js'
import {beam,billboard} from './effects-draw.js'
import {hue} from './effects-lights.js'
import {shockRing} from './effects-dust.js'
import {explosion} from './effects-fire.js'
import {ventAt} from './boss-armor.js'
import {lighting} from './looks.js'

// The machine of the seventh star: steam and heat before the shot, the shot itself,
// dust under its feet, the light that it searches with, and its end.
const FAR=520                     // metres from which nobody sees its smoke
const FUNNELS=.17,LEAKS=.24       // seconds between two puffs
const STEAM=0xc9ccc9,SOOT=0x2b2a29,GREY=0x6f6c67
const REACH=150                   // metres of the searching light
const SPREAD=.17                  // metres that it widens with each metre
const SIGHTED=430                 // and of the line that it aims along

const at=vec(),to=vec(),dir=vec(),flow=vec(),side=vec(),still=vec(),size=vec(),turn=quat()
const on=(o,x,y,z,out=at)=>out.set(x,y,z).applyQuaternion(o.q).add(o.p)
const forward=(o,out=dir)=>out.set(0,0,-1).applyQuaternion(o.q)

function footfall(fx,p,r){
  if(r<1){
    fx.splash(p,8)
    return
  }
  const slam=r>2
  fx.dust(p,slam?9:4.2,UP,slam?1.3:.8)
  fx.spray('stone',p,slam?64:16,slam?4:2.4,slam?15:6,UP)
  if(!slam)return
  shockRing(fx,p,16)
  fx.puff(at.copy(p).setY(p.y+.7),still,30,.42,0xe8ddc8,WAVE,.5)
}
function muzzle(fx,p,r,way){
  fx.flash(p,430,.34)
  fx.puff(p,still,7.5,.13,0xfff0cf,CORE,.95)
  fx.puff(p,still,13,.24,0xff9d46,GLOW,.6)
  // The brake throws half of the blast out to both sides.
  side.crossVectors(way,UP).normalize()
  for(const s of [-1,1])for(let i=1;i<4;i++){
    fx.puff(at.copy(p).addScaledVector(side,s*i*1.3),flow.copy(side).multiplyScalar(s*(13-i*2)),2.4+i*.7,.2+i*.05,0xffb765,GLOW,.55)
    fx.puff(at,flow.multiplyScalar(.5),3+i*1.2,rand(1.5,2.3),GREY,SMOKE,.5)
  }
  for(let i=0;i<4;i++)fx.puff(at.copy(p).addScaledVector(way,i*2.3),flow.copy(way).multiplyScalar(15-i*2),3.4+i,rand(1.4,2.2),GREY,SMOKE,.5)
  fx.spray('spark',p,48,.8,52,way)
  // Dust jumps up from the street below.
  if(p.y-groundAt(p.x,p.z)<24&&onLand(p.x,p.z))fx.dust(at.set(p.x,fx.street(p)+.3,p.z),7,null,.9)
}
function fall(fx,p,r,way,boss){
  if(r>=3){
    // The blast itself comes from the explosion that breaks the city around it.
    fx.flash(p,900,.8)
    fx.spray('slag',p,30,5,42,UP)
    fx.spray('ember',p,90,6,24,UP)
    for(let i=0;i<9;i++)fx.puff(at.copy(p).addScaledVector(UP,i*2.1),flow.set(rand(-3,3),7+i*1.7,rand(-3,3)),9+i*1.3,rand(4,7),SOOT,SMOKE,.8)
    return
  }
  if(r>=2){
    if(!onLand(p.x,p.z))return
    shockRing(fx,at.copy(p).setY(fx.street(p)+1),22)
    fx.collapseDust(p,16,UP)
    return
  }
  const hull=boss?.model?.hull
  if(!hull)return
  for(const [x,y,z] of [[3,1,-3],[-3,2,4],[1,6,1]])explosion(fx,on(hull,x,y,z).clone(),3.6,null)
}

export const bossEffects={
  cues:{
    bossArrive(fx,p){
      for(let i=0;i<6;i++)fx.puff(at.copy(p).add(flow.set(rand(-8,8),1,rand(-8,8))),flow.set(rand(-1,1),rand(2,5),rand(-1,1)),rand(8,13),rand(2.5,4),STEAM,SMOKE,.55)
      fx.splash(p,12)
    },
    bossStep:footfall,
    bossCharge(fx,p,r,way,boss){
      for(const w of boss?.model?.wings??[]){
        ventAt(w,to)
        for(let i=0;i<4;i++)fx.puff(to,flow.set(rand(-3,3),rand(2,6),rand(-3,3)),rand(2.2,3.6),rand(.9,1.6),STEAM,SMOKE,.6)
      }
    },
    bossFire:muzzle,
    bossFall:fall
  },
  step(fx,dt,arena){
    const boss=arena.boss,model=boss?.model
    if(!model||boss.state==='wreck'||boss.p.distanceToSquared(fx.eye)>FAR*FAR)return
    const {deck,hull,wings,legs}=model,t=fx.time
    if(t>=(fx.funnelAt??0)&&boss.p.y>4){
      fx.funnelAt=t+FUNNELS
      const busy=boss.guns?.vents??0
      for(const x of [-.72,.72]){
        on(deck,x,7.2,3.55)
        fx.puff(at,flow.set(rand(.3,1),rand(3.4,5.4)+busy*3,rand(-.4,.4)),rand(1.5,2.1),rand(1.7,2.6),SOOT,SMOKE,.42+busy*.2)
      }
    }
    if(t<(fx.leakAt??0))return
    fx.leakAt=t+LEAKS
    if(boss.state==='rising'||boss.walk?.wet>0){
      on(hull,rand(-4,4),rand(-2,1),rand(-7,7))
      if(at.y>WATER)fx.spray('water',at,7,.8,2,null)
    }
    // It smokes where it is hurt, and the more the less there is left of it.
    const left=boss.hp/boss.maxHp
    if(left<.55){
      on(deck,rand(-2,2),2.6,rand(-2,3))
      fx.puff(at,flow.set(rand(-.6,1),rand(2.4,4.6),rand(-.6,.6)),rand(3,4.6)*(1.3-left),rand(2.4,3.8),SOOT,SMOKE,.7)
      if(left<.28)fx.puff(at,flow.set(0,rand(2,4),0),rand(1.6,2.8),rand(.3,.6),0xff8a35,GLOW,.6)
    }
    for(const leg of legs)if(leg.broken&&Math.random()<.4)fx.spray('spark',leg.knee,9,.5,7,UP)
    if((boss.guns?.vents??0)>.6)for(const w of wings){
      ventAt(w,to)
      fx.puff(to,flow.set(rand(-1,1),rand(2.6,4.4),rand(-1,1)),rand(1.4,2.3),rand(.7,1.2),0xffb27a,SMOKE,.26)
    }
  },
  draw(fx,arena,view){
    const boss=arena.boss,model=boss?.model
    if(!model||!boss.alive||!boss.guns)return
    const {eye}=view,g=boss.guns
    light(fx,arena,boss,eye,lighting(view.look).night)
    if(g.charge>.02)charge(fx,arena,boss,eye)
    if(g.vents>.2)for(const w of model.wings){
      ventAt(w,to)
      fx.lit.add(to,52*g.vents*g.idle,hue.FLAME)
      if(!fx.software)billboard(fx.glow,to,4.4,0xff6a1e,GLOW,.2*g.vents*g.idle)
    }
    for(const c of model.hull.chins)if(c.flash>.05){
      at.set(0,-.05,-3.3).applyQuaternion(c.q).add(c.origin).applyQuaternion(model.hull.q).add(model.hull.p)
      billboard(fx.glow,at,1.1+c.flash*1.3,0xffd491,FLARE,.9*c.flash)
      fx.lit.add(at,60*c.flash,hue.FLAME)
    }
    const s=boss.slug
    if(!s)return
    dir.copy(s.v).normalize()
    const tail=Math.min(34,s.p.distanceTo(s.from))
    at.copy(s.p).addScaledVector(dir,-tail)
    beam(fx.glow,at,s.p,.5,0xffa24a,.7)
    beam(fx.glow,at.lerp(s.p,.4),s.p,.22,0xfff3d8,1)
    billboard(fx.glow,s.p,5,0xffd9a0,FLARE,.95)
    fx.lit.add(s.p,420,hue.HOTTER)
  }
}

// How far the eye is from the middle of the beam, in half widths that it has there.
function besideBeam(eye){
  side.subVectors(eye,at)
  const ahead=side.dot(dir)
  return ahead>0?side.addScaledVector(dir,-ahead).length()/(.8+ahead*SPREAD*.5):Infinity
}
// A light that looks for the player. The street shines where it ends.
function light(fx,arena,boss,eye,night){
  const {head}=boss.model
  on(head,0,-.35,-4.7)
  if(at.y<WATER)return
  forward(head)
  const hit=arena.physics.first?.(at,dir,REACH,(1<<16)|1,null,null,true),long=hit?.timeOfImpact??REACH
  billboard(fx.glow,at,3.2,0xfff0d2,FLARE,.55*clamp(dir.dot(side.subVectors(eye,at).normalize())*1.6-.35,.12,1))
  // The air in the beam shines at night. Whoever it points at would look into the
  // round end of the cone, a disc across the whole picture. It fades out for them.
  const shine=fx.software?0:night*clamp((besideBeam(eye)-1)/1.5,0,1)
  if(shine>0){
    to.copy(at).addScaledVector(dir,long*.5)
    turn.setFromUnitVectors(UP,side.copy(dir).negate())
    const wide=1.6+long*SPREAD
    fx.glow.add('cone',to,size.set(wide,long,wide),turn,0xfff0d2,31,0,.076*shine)
  }
  if(hit)fx.lit.add(to.copy(at).addScaledVector(dir,long-1.6),70,hue.FLAME)
}
// The glow in the barrel grows, and for the last moment a line shows where it goes.
function charge(fx,arena,boss,eye){
  const {gun}=boss.model,g=boss.guns,c=g.charge
  on(gun,0,0,-13)
  forward(gun)
  const beat=1+.12*Math.sin(fx.time*38)
  billboard(fx.glow,at,(1.4+c*c*6.5)*beat,0xffb066,FLARE,.35+c*.6)
  billboard(fx.glow,at,(.6+c*1.9)*beat,0xfff2d6,CORE,.4+c*.6)
  fx.lit.add(at,30+c*c*330,hue.HOTTER)
  const hit=arena.physics.first?.(at,dir,SIGHTED,(1<<16)|1,null,null,true),long=hit?.timeOfImpact??SIGHTED
  to.copy(at).addScaledVector(dir,long)
  beam(fx.glow,at,to,g.held?.13:.05,g.held?0xff4a1c:0xff8a4a,g.held?.75:.12+c*.2)
  if(hit)billboard(fx.glow,to.addScaledVector(dir,-.4),g.held?2.6:1,0xff5a24,FLARE,g.held?.8:.3)
}
