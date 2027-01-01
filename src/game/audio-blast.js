import {SOUND,limit,finite,bearing,afar} from './audio-space.js'
import {AREAS,CENTRAL,NORTH} from './world.js'
import {PITCH} from './common.js'

// Sirens wail over the whole land while the reactor runs hot, faster when
// nothing can stop it any more, and a calm voice counts. Then a flash, and the
// world falls silent until the shock front is here: one crack, a long double
// boom, the wind that rushes past and comes back, half a minute of thunder below
// the ground, and the hush under falling ash.
// `arena.reactor` tells all of it: {state,heat,left,p,front}. The front crawls
// over the land at its own pace, so the crack waits for it and not for the
// speed of sound.

const NAMES=['land siren','far siren','reactor vent']
const AFTER=['blast ground','blast wind','blast rumble']
const FLOOR=.2                    // a siren never sinks below this share, wherever the listener is
const PACE=170                    // metres a second of the front, if nobody says where it is
const WIND=3.6,PAUSE=1.3,BACK=5.4 // seconds of the wind, of the calm after it, and of its way back
const RUMBLE=34,HUSH=80           // seconds of thunder below the ground, and of ash
// What is left of the voice of the land from a moment after the front on, and
// how slowly it changes: [seconds, share, seconds].
const ASH=[[1,.08,.5],[13,.36,3],[HUSH,1,26]]
const LEAD=2.2                    // seconds that the ground is ahead of the front
// So far away that the silence would outlast the fright: a little of the world comes
// back until the front is here. Seconds after the flash, and its share.
const EASE=3.2,LITTLE=.3
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})
const middle=(a,k=1)=>({x:(a.left+a.right)*.5*k,y:22,z:(a.top+a.bottom)*.5*k})
// One mast in every town.
const POSTS=[middle(CENTRAL),middle(NORTH),...AREAS.map(a=>middle(a,PITCH))]
const away=(eye,p)=>Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)

// How hard the wind blows `age` seconds after the front: out first, then back.
export function gale(age){
  if(age<0)return 0
  if(age<WIND)return limit(age/.12,0,1)*(1-age/WIND)**1.2
  const back=age-WIND-PAUSE
  return back>0&&back<BACK?-.55*Math.sin(Math.PI*back/BACK)**1.3:0
}

export class Meltdown{
  constructor(){
    this.near=spot();this.far=spot();this.vent=spot();this.cloud=spot();this.wind=spot()
    this.core={x:0,y:0,z:0}
    this.flash=this.hit=null
    this.clock=this.stage=0
    this.reset()
  }
  // The sound device runs on during a pause, and the blast does not: it has a clock
  // of its own. What the mixer was told holds until the front or a new city comes.
  reset(){this.post=this.told=this.seen=null}
  notice(ear,kind,p,t){
    if(kind==='reactorBlast')this.ignite(ear,p,t)
  }
  // The light is here. Nothing in the world makes a sound until the front is.
  ignite(ear,p,t){
    if(this.flash!==null)return
    this.flash=this.moved=this.clock
    this.front=this.stage=0
    this.eased=false
    // A place that is no place leaves it where the last one was.
    if(p&&Number.isFinite(p.x+p.z))Object.assign(this.core,{x:p.x,y:finite(p.y),z:p.z})
    this.silence(ear,t)
    // No band plays under the thunder either.
    ear.music.duck?.(t,1.2,away(ear.eye,this.core)/PACE+28)
  }
  silence({mix},t){
    mix.still(0,t,.035)
    mix.settle(0,t,.05)
  }
  // Where the front is. The reactor stops counting where it does no more harm, but
  // the sound of it travels on.
  reach(plant){
    const told=finite(plant.front)
    if(told>this.front){this.front=told;this.moved=this.clock}
    return this.front+(this.clock-this.moved)*PACE
  }
  arrive(ear,far,t){
    const {mix,world}=ear
    this.hit=this.clock
    mix.still(1,t,.012)
    mix.duck(t,1.2,9)
    if(far<900)mix.stun(t+.4,5*(1-far/1100))
    // Nothing that lives says a word for two minutes.
    if(world?.ambience)world.ambience.alarm=t+HUSH+30
    ear.play('reactorShock',this.core,1)
  }
  step(ear,loops,arena,t){
    const plant=arena?.reactor
    if(!plant)return
    this.clock+=limit(t-(this.seen??t),0,.25)
    this.seen=t
    const {state}=plant,alarm=state==='alarm'||state==='critical'
    if(alarm)this.warn(ear,loops,plant,t)
    else if(this.post){loops.hush(NAMES,.2);this.post=this.told=null}
    if(state==='running'&&this.hit!==null&&this.clock-this.hit>HUSH)this.flash=this.hit=null
    if(state==='blast'&&this.flash===null)this.ignite(ear,plant.p,t)
    if(this.flash!==null)this.blow(ear,loops,plant,t)
  }
  // The two masts that are nearest. Whoever leaves a town hears the next one.
  warn(ear,loops,plant,t){
    const {eye}=ear,critical=plant.state==='critical'
    let best=null,next=null,a=Infinity,b=Infinity
    for(const p of POSTS){
      const d=away(eye,p)-(p===this.post?40:0)
      if(d<a){next=best;b=a;best=p;a=d}
      else if(d<b){next=p;b=d}
    }
    if(best!==this.post||critical!==this.critical){
      if(this.post)for(const name of ['land siren','far siren'])loops.leave(name,.5)
      this.post=best
      this.critical=critical
    }
    const texture=critical?'urgent':'wail'
    this.mast(ear,best,this.near)
    this.mast(ear,next,this.far)
    loops.set('land siren',{texture,hz:640,q:.14,level:critical?.36:.3,smooth:.4,from:this.near,solid:true,send:.5})
    loops.set('far siren',{texture,hz:520,q:.16,level:critical?.2:.18,pitch:.965,smooth:.4,from:this.far,send:.6})
    // Steam has to go somewhere.
    if(plant.p){
      afar(ear,plant.p,34,this.vent)
      loops.set('reactor vent',{texture:'air',hz:1250,q:.16,level:(.25+.5*limit(finite(plant.heat),0,1))*(.3+.7*this.vent.high),smooth:.4,from:this.vent})
    }
    const left=Math.ceil(finite(plant.left,-1))
    if(!critical||left<0||left===this.told)return
    this.told=left
    // Every fifth number, and all of the last ten.
    if(left>0&&(left<=10||left%5===0))ear.play('reactorCount',null,left)
  }
  mast(ear,p,out){
    afar(ear,p,24,out)
    out.level=Math.max(FLOOR,out.level)
    out.cut=Math.max(out.cut,1200)
  }
  blow(ear,loops,plant,t){
    const {core}=this,far=away(ear.eye,core)
    if(this.hit===null){
      const left=(far-this.reach(plant))/PACE,since=this.clock-this.flash
      // The ground is faster than the air, and only the feet hear it.
      loops.set('blast ground',{texture:'bass',hz:52,q:.5,level:left<LEAD?.5*(1-left/LEAD)**2:0,pitch:.7,smooth:.2,solid:true})
      if(!this.eased&&since>EASE&&left>1.5){
        this.eased=true
        ear.mix.still(LITTLE,t,1.4)
        ear.mix.settle(LITTLE,t,1.4)
      }
      if(left<=0||since>far/SOUND*3+8)this.arrive(ear,far,t)
      return
    }
    const age=this.clock-this.hit
    if(this.stage<ASH.length&&age>=ASH[this.stage][0]){
      const [,share,smooth]=ASH[this.stage++]
      ear.mix.settle(share,t,smooth)
    }
    if(age<RUMBLE)this.rush(ear,loops,far,age,t)
    else loops.hush(AFTER,1.5)
  }
  rush(ear,loops,far,age,t){
    const {core,wind,cloud}=this,blow=gale(age),near=limit(1.25-far/2600,.2,1),inside=ear.home?.5:1
    // It comes from the plant, and what comes back goes there.
    wind.pan=bearing(ear,core,40)*(blow<0?-.7:.7)*(1-limit(age*1.4,0,1)*(blow<0?0:1.6))
    wind.cut=ear.home?700:20000
    loops.set('blast wind',{texture:'outrush',hz:blow<0?300:560,q:.12,level:1.5*Math.abs(blow)*near*inside,pitch:blow<0?.68:1.05,smooth:blow<0?.3:.06,from:wind,solid:true})
    loops.set('blast ground',{texture:'bass',hz:58,q:.4,level:1.1*Math.exp(-age/9)*near,pitch:.75,smooth:.2,solid:true})
    // The cloud goes on thundering while it climbs.
    afar(ear,core,300,cloud)
    const roll=limit(age/1.5,0,1)*limit((RUMBLE-age)/16,0,1)
    loops.set('blast rumble',{texture:'roar',hz:68,q:.16,level:1.15*roll*(.7+.3*Math.sin(t*.8+2*Math.sin(t*.33))),pitch:.46,smooth:.5,from:cloud,solid:true,send:.2})
  }
}
