import {rand,vec,pick} from '../common.js'
import {GLOW,SMOKE,signed} from '../effects-kinds.js'
import {CEMENT,CRUSHER,TOWER} from './quarry-plan.js'

// Dust of the quarry: out of the drill holes, from falling rock, behind the trucks and
// over the crusher. It is the pale grey of the stone.
const DUST=[0xb9b3a7,0xa8a297,0xc6c0b4],FUME=[0x55514c,0x67625b],CEMENTS=[0xd3d0c8,0xc4c1b8,0xdcd9d2]
const SIGHT=260                  // metres at which the small clouds of the machines are seen
const STILL=vec(),at=vec(),flow=vec(),back=vec()
const cloud=(fx,p,v,size,life,opacity,swell=1.6,color=pick(DUST))=>{
  const s=fx.puff(p,v,size,life,color,SMOKE,opacity)
  if(s)s.swell=swell
}
const clock={work:0,wheels:0,exhaust:0,stack:0}
const BIT={x:974.9,y:10.3,z:-1590}   // where the drill rig works, on the rock

export const quarryEffects={
  cues:{
    // Stones and dust shoot up out of the hole, and the rock lifts.
    quarryCharge(fx,p,size){
      for(let i=0;i<3+fx.quality*2;i++)cloud(fx,at.copy(p).add(vec(signed()*1.6,rand(0,2),signed()*1.6)),flow.set(signed()*2.4,rand(9,19)-i*1.2,signed()*2.4),rand(2.6,4.4),rand(2.2,3.6),.62,2.4)
      fx.puff(p,STILL,size*1.4,.12,0xffb25e,GLOW,.8)
    },
    quarryFall(fx,p,size,dir){
      fx.dust(p,size,dir,.9)
      for(let i=0;i<2+fx.quality*2;i++)cloud(fx,at.copy(p).add(vec(signed()*4,rand(-3,3),signed()*4)),
        flow.copy(dir).multiplyScalar(rand(2,6)).add(vec(signed()*2,rand(.4,2.6),signed()*2)),rand(5,8),rand(4.5,7.5),.5,2.1)
    },
    quarrySettled(fx,p,size){
      for(let i=0;i<4+fx.quality;i++)cloud(fx,at.copy(p).add(vec(signed()*size*.7,.8,signed()*size*.7)),flow.set(signed()*2.5,rand(.3,1),signed()*2.5),rand(3.5,6),rand(4,7),.34,1.9)
    },
    // Tonnes of cement blow out of a silo and roll along the ground.
    quarryDust(fx,p,size){
      for(let i=0;i<3+fx.quality*2;i++)cloud(fx,at.copy(p).add(vec(signed()*3,rand(-4,3),signed()*3)),flow.set(signed()*5,rand(-1.5,2.4),signed()*5),
        rand(4,6.5)+size*.3,rand(5,9),.55,2.3,pick(CEMENTS))
    },
    quarryTip(fx,p,size){
      for(let i=0;i<2+fx.quality;i++)cloud(fx,at.copy(p).add(vec(signed()*1.4,rand(-1.4,.4),signed()*1.4)),flow.set(signed()*1.3,rand(-1,.8),signed()*1.3),size*rand(.5,.8),rand(1.8,3.2),.42)
    }
  },
  step(fx,dt,arena){
    const works=arena.quarry
    if(!works?.busy||!fx.quality)return
    const running=works.running
    if((clock.work-=dt)<=0){
      clock.work=.55/fx.quality
      if(running&&near(fx,CRUSHER))cloud(fx,at.set(CRUSHER.x+rand(-4,4),7+rand(0,2),CRUSHER.z+rand(-4,4)),flow.set(1.2,rand(.5,1.4),signed()*.6),rand(2.4,4),rand(3,5),.2)
      if(running&&near(fx,TOWER))cloud(fx,at.set(TOWER.x+signed()*5,rand(8,24),TOWER.z+signed()*5),flow.set(1.4,.3,signed()*.5),rand(2,3.4),rand(3,5),.16)
    }
    if((clock.stack-=dt)<=0){
      // The kiln smokes over its stack for as long as it burns.
      clock.stack=.5/fx.quality
      const {stack,drill}=works.seen
      if(running&&stack?.standing)cloud(fx,at.set(CEMENT.stack.x+signed()*.8,CEMENT.stack.high+2.5,CEMENT.stack.z+signed()*.8),flow.set(1.8+rand(0,.8),rand(2.2,3.4),signed()*.5),rand(3.4,5),rand(7,10),.30,2.4,0xd8d5cd)
      if(running&&drill?.standing&&near(fx,BIT))cloud(fx,at.set(BIT.x+signed()*.3,BIT.y,BIT.z+signed()*.3),flow.set(signed()*.8,rand(.7,1.6),signed()*.8),rand(.9,1.5),rand(1.4,2.4),.34)
    }
    if((clock.wheels-=dt)<=0){
      clock.wheels=.16/fx.quality
      for(const t of works.haul.trucks){
        if(t.speed<2||t.free||!near(fx,t.u.p))continue
        back.set(signed()*2.2,0,t.u.reversing?-4:4.6).applyQuaternion(t.u.q)
        cloud(fx,at.copy(t.u.p).add(back).setY(t.u.p.y-2.2),flow.set(signed(),rand(.4,1.2),signed()),rand(1.6,3)*(.6+t.speed*.07),rand(2,3.6),.24)
      }
    }
    if((clock.exhaust-=dt)<=0){
      clock.exhaust=.3/fx.quality
      const d=works.digger
      if(running&&d?.s.ids.get('house').standing&&near(fx,d.s.p)){
        at.set(1.3,4,2.3).applyQuaternion(d.world.house.q).add(d.world.house.p)
        cloud(fx,at,flow.set(.6,rand(2,3.4),signed()*.3),rand(.6,1.1),rand(.9,1.6),.34,2,pick(FUME))
      }
    }
  }
}
const near=(fx,p)=>(p.x-fx.eye.x)**2+(p.z-fx.eye.z)**2<SIGHT*SIGHT
