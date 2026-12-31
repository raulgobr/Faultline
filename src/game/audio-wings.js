import {TAU,limit,finite,random,nearest} from './audio-space.js'
import {MID,rand,ring,burst,hiss,hum,shock,wander,step,drive,finish} from './audio-paint.js'

// The aircraft under the player: rotor and turbine, the jet with its burner,
// the air that rushes past, the wheels on the ground and the horn that says
// that the wing has let go. Jets and helicopters of others are heard through
// audio-flight.js and audio-scape.js.

// Blows a second of the painted rotor.
const BEAT=18
export const wings={
  // Blades that cut through the wake of the one before them slap the air.
  chop:{seconds:2,rate:MID,exact:true,paint(out,rate){
    for(let i=0;i<2*BEAT;i++){
      const at=step(i/BEAT,rate),level=i%2?.84:1
      shock(out,at,rate,.0034,level)
      burst(out,at,rate,1500,.009,level*.55)
      burst(out,at,rate,300,.02,level*.6)
      ring(out,at,rate,71,.018,level*.5)
      shock(out,at+step(.0072,rate),rate,.0026,level*.42)
    }
    drive(out,1.4)
    // The last blow rings out into the first one.
    const top=out.reduce((m,x)=>Math.max(m,Math.abs(x)),1e-6)
    for(let i=0;i<out.length;i++)out[i]*=.92/top
  }},
  // Reed horn of a stall warning, five times a second.
  reed:{seconds:.8,rate:MID,exact:true,paint(out,rate){
    for(let i=0;i<out.length;i++){
      const t=i/rate,u=t%.2/.2,gate=limit(Math.min(u/.03,(.56-u)/.04),0,1),w=TAU*615*t
      out[i]=gate*(.5*Math.sin(w)+.16*Math.sin(2*w)+.22*Math.sin(3*w)+.12*Math.sin(5*w))
    }
  }},
  // Igniters tick, the compressor runs up, and after a second and a half the
  // fuel lights with a soft thud.
  starter:{count:1,seconds:5.6,rate:MID,paint(out,rate){
    for(let t=.25;t<2.6;t+=.082){
      const at=step(t,rate)
      burst(out,at,rate,7500,.0009,.35)
      ring(out,at,rate,3900,.0012,.18)
    }
    const waver=wander(6,rate),up=u=>1-Math.exp(-u*2.6)
    hum(out,0,out.length,rate,u=>(130+1330*up(u))*(1+.004*waver(32)),u=>.34*limit(u/.12,0,1)*limit((1-u)/.3,0,1),[[1,1],[1.5,.34],[2,.2]])
    hiss(out,0,out.length,rate,300,2600,.26,u=>up(u)*limit((1-u)/.3,0,1))
    const light=step(1.55,rate),flame=wander(17,rate)
    burst(out,light,rate,210,.12,1)
    hiss(out,light,out.length-light,rate,40,340,.75,u=>limit(u/.03,0,1)*limit((1-u)/.5,0,1)*(.7+.35*flame(32)))
    drive(out,1.2)
    finish(out,rate,.95,.12)
  }},
  // The pressure of a supersonic jet jumps up at the nose and again at the tail.
  // On the ground that is two bangs, and every pane rattles after them.
  nwave:{count:2,seconds:2.2,rate:MID,paint(out,rate){
    const gap=rand(.1,.15)
    for(const [t,part] of [[0,1],[gap,.92]]){
      const at=step(t,rate)
      shock(out,at,rate,.013,1.5*part)
      burst(out,at,rate,2600,.006,.9*part)
      burst(out,at,rate,420,.05,.9*part)
      burst(out,at,rate,95,.16,.8*part)
      // It comes back from the ground at once.
      shock(out,at+step(.011,rate),rate,.009,.6*part)
    }
    hiss(out,step(gap,rate),out.length,rate,30,190,.7,u=>Math.exp(-u*5))
    for(let i=0;i<24;i++){
      const at=step(gap+.02-.22*Math.log(rand(.02,1)),rate)
      ring(out,at,rate,rand(900,3000),rand(.003,.012),rand(.02,.1))
    }
    drive(out,1.7)
    finish(out,rate)
  }}
}

const world={send:.35,deep:true}
export const flying={
  rotorStart:{...world,gate:1,sources:2,most:2,fade:2,weight:1.6,loud:()=>.45,radius:()=>4,play(s){
    s.take('hatch',{level:.2,rate:1.5})
    s.take('starter',{level:.42,rate:random(.98,1.03),at:.2})
  }},
  jetStart:{...world,gate:1,sources:3,most:2,fade:2.4,weight:1.6,loud:()=>.6,radius:()=>4,play(s){
    s.take('starter',{level:.55,rate:.8})
    s.take('inferno',{level:.3,rate:1.4,at:2})
    s.take('thump',{level:.25,rate:1.1,deep:true,at:1.98})
  }},
  // A rocket leaves its tube: a bang, a hiss that pulls away, and it is gone. A
  // missile has a size of 1.8. It is heavier and burns longer.
  rocketFire:{...world,gate:.05,sources:4,most:4,fade:.45,weight:1.7,near:()=>true,loud:size=>.95*limit(size,1,1.8)**.4,play(s){
    const large=limit(s.size,1,1.8)
    s.take('crack',{level:.8,rate:1.3/large**.5})
    s.take('fireball',{level:.75*large**.5,rate:1.75/large})
    s.sweep('air',5600/large,900/large,.8*large**.4,.85*large,.01,.03,.8)
    s.take('thump',{level:.45*large,rate:1.6/large**.7,deep:true})
  }},
  // The hook lets go. The tone of a falling bomb sinks while it gathers speed.
  bombDrop:{...world,gate:.09,sources:4,most:4,fade:1.6,weight:1.5,loud:()=>.4,play(s){
    s.take('hatch',{level:.4,rate:1.25})
    s.take('knock',{level:.4,rate:.9,at:.03})
    s.sweep('sine',2050,760,.055,3.4,.25,1.3,.7,.4)
    s.sweep('air',2050,760,.4,3.4,.25,1.3,9,.4)
  }},
  // Four burning lumps are thrown out behind, one after the other.
  flares:{...world,gate:.3,sources:9,most:2,fade:.8,loud:()=>.5,play(s){
    for(let k=0;k<4;k++){
      const at=k*.11+random(0,.03)
      s.take('knock',{level:.26,rate:random(1.4,1.7),at})
      s.sweep('air',3600,1500,.17,1.1,at+.01,.01,.6,.1)
    }
  }},
  sonicBoom:{...world,gate:.4,sources:4,most:2,fade:1.3,weight:2.2,exposed:true,send:.55,radius:()=>90,loud:()=>1.7,play(s){
    // Whoever breaks the barrier runs ahead of the bang and feels a heavy knock.
    const ahead=s.distance<60?.7:1
    s.take('nwave',{level:1.7*ahead,rate:random(.95,1.05)*(ahead<1?.7:1)})
    s.take('thump',{level:.9*ahead,rate:.72,deep:true})
    s.take('roll',{level:(.6+.4*s.built)*ahead,rate:.85,deep:true,at:.1})
    if(s.distance<220&&ahead===1)s.take('shards',{level:.14,rate:.9,at:.12})
  }}
}

const PLANES={helicopter:true,jet:true,fighter:true}
export const aircraft=obj=>!!PLANES[obj?.kind]
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
const NAMES=['wing rotor','wing chop','wing turbine','wing roar','wing tear','wing air','wing shake','wing wheels','wing wash','wing horn','wing lock']
// Metres a second at which each of them is fast.
const FAST={helicopter:62,jet:230}
// What the flame of a jet shows at full power without its burner, see flyJet().
const DRY=.22

export class Wings{
  constructor(){this.reset()}
  reset(){
    this.craft=this.time=null
    this.spool=this.load=this.burner=this.disc=0
  }
  stop(loops){
    if(this.craft)this.reset()
    loops.hush(NAMES,.18)
  }
  step(ear,loops,player,t){
    const craft=player?.craft,{obj}=craft??{}
    if(!craft||!aircraft(obj)||!(finite(craft.hp,1)>0))return this.stop(loops)
    if(craft!==this.craft){
      this.reset()
      this.craft=craft
      // One that is taken over in the air already runs.
      this.spool=finite(craft.speed)>12?1:.12
    }
    const dt=limit(t-(this.time??t),0,.25)
    this.time=t
    // A rotor tells its revs. A turbine comes up within some seconds.
    const told=obj.kind==='helicopter'?obj.rotorPower:undefined
    this.spool=!Number.isFinite(told)?ease(this.spool,1,dt,2.4):limit(told,0,1.15)
    // The turbine runs on when the last blade is gone, the rotor is silent.
    this.disc=finite(craft.flight?.blades,4)>0?this.spool**2:0
    // The camera flies behind the machine, unless the craft says `cockpit`.
    const inside=!!craft.cockpit,pull=limit(finite(craft.throttle),-1,1)
    obj.kind==='helicopter'?this.rotor(loops,craft,dt,pull,inside):this.jet(loops,craft,dt,pull,inside)
    this.air(loops,ear,craft,inside,FAST[obj.kind]??FAST.jet)
  }
  // Blades slap when they are loaded: on the way up, in a hard turn, and on the
  // way down into their own wake. With one of them broken the rest hammer once a
  // turn, and the whole machine shakes with them.
  rotor(loops,craft,dt,pull,inside){
    const v=craft.v,sink=-finite(v?.y),g=finite(craft.obj.load,1)
    const goal=limit(.3+.35*Math.max(0,pull)+.55*Math.max(0,g-1)+.4*limit(sink/7,0,1),0,1.3)
    this.load=ease(this.load,goal,dt,.22)
    const {spool,load,disc}=this,pitch=limit(.16+.84*spool,.2,1.15),glide=.05
    const lame=finite(craft.flight?.blades,4)<4?1:0,beat=lame*Math.sin(this.time*TAU*BEAT/4),smooth=lame?.02:.06
    loops.set('wing rotor',{texture:'rotor',hz:inside?120:170,q:.24,level:(inside?.42:.55)*disc*(.75+.3*load)*(1+.5*beat),pitch:pitch*(1-.03*load),smooth,glide,solid:true})
    loops.set('wing chop',{texture:'chop',hz:inside?210:520,q:.16,level:(inside?.3:.52)*disc*load**1.5*(1+.5*lame+.9*beat),pitch:pitch*(1-.03*load-.12*lame),smooth,glide,solid:true,send:inside?0:.12})
    loops.set('wing turbine',{texture:'whine',hz:inside?700:1200,q:.4,level:(inside?.07:.1)*spool*(.8+.3*Math.max(0,pull)),pitch:.1+.62*spool+.02*pull+(disc?0:.3),smooth:.1,glide})
    // The whole cell hums with the gearbox.
    loops.set('wing shake',{texture:'bass',hz:68,q:.5,level:(inside?.42:.2)*disc*(.6+.5*load+.9*lame),smooth:.1,solid:true})
  }
  jet(loops,craft,dt,pull,inside){
    const push=limit(finite(craft.flight?.power,.5+.5*pull),0,1),lit=(finite(craft.obj.burner)-DRY)/(1-DRY)
    this.burner=ease(this.burner,limit(lit,0,1),dt,.16)
    this.load=ease(this.load,push,dt,.5)
    const {spool,load,burner}=this,power=spool*(.24+.76*load),glide=.06
    loops.set('wing roar',{texture:'roar',hz:(inside?95:150)-40*burner,q:.18,level:(inside?.42:.54)*power*(.62+.5*burner),pitch:1.05-.22*burner,smooth:.1,glide,solid:true})
    // Its own noise stays behind a fast jet, so the cockpit hears little of it.
    loops.set('wing tear',{texture:'tear',hz:inside?480:1000,q:.16,level:(inside?.14:.46)*power*(.3+.8*burner),pitch:1.08-.14*burner,smooth:.09,glide,solid:true,send:inside?0:.1})
    loops.set('wing turbine',{texture:'whine',hz:inside?1100:1700,q:.4,level:(inside?.085:.12)*spool*(.55+.45*load),pitch:.18+.5*spool+.42*load*spool,smooth:.12,glide})
  }
  air(loops,ear,craft,inside,fast){
    const v=craft.v,pace=Math.abs(finite(craft.speed,v?Math.hypot(finite(v.x),finite(v.y),finite(v.z)):0)),way=limit(pace/fast,0,1.4)
    const {flight}=craft,down=!!(flight?.ground||flight?.down),{warning}=craft,stall=warning==='Stall'?1:0,low=warning==='Pull up'&&this.time%.42<.24,lame=warning==='Rotor damaged'&&this.time%.8<.5
    const angle=limit(finite(craft.obj.load,1)-1,0,5)*.12
    loops.set('wing air',{texture:'air',hz:420+1500*way,q:.4,level:(inside?.3:.2)*(way**1.7+angle*way),smooth:.12,cut:inside?2400:20000,solid:true})
    // The wing shakes before it lets go, and the horn says why.
    if(craft.obj.kind!=='helicopter')loops.set('wing shake',{texture:'tremor',hz:120,q:.2,level:.26*stall+.14*limit(angle,0,1),pitch:1.5,smooth:.08,solid:true})
    loops.set('wing horn',{texture:'reed',hz:1100,q:.3,level:stall||low||lame?.13:0,pitch:low?1.5:lame?.62:1,smooth:.02,solid:true})
    loops.set('wing wheels',{texture:'crush',hz:260+3*pace,q:.2,level:down?.3*limit(pace/45,0,1)**.8:0,pitch:.5+.7*limit(pace/60,0,1),smooth:.09,solid:true})
    // The missile looks for its target, then it has it.
    const ready=finite(craft.lock?.ready,-1)
    loops.set('wing lock',{texture:'reed',hz:2300,q:.4,level:ready<0?0:ready<1?.045:.075,pitch:ready<1?1.7:2.5,smooth:.02,solid:true})
    // Close to the ground the wash of the rotor comes back up.
    const height=Math.max(0,ear.eye.y-2)
    loops.set('wing wash',{texture:'air',hz:620,q:.35,level:craft.obj.kind==='helicopter'?.16*this.disc/(1+(height/9)**2):0,smooth:.2,cut:inside?1200:9000})
  }
}

// Machines whose pilot has jumped out. They run down on their way to the ground.
const DOWN=['apron rotor','apron turbine']
export class Apron{
  step(ear,loops,arena,player){
    const list=arena?.hangar?.falling
    if(!list?.length)return loops.hush(DOWN)
    const own=player?.craft?.obj,other=nearest(ear,list,o=>o!==own&&o.failing!==false,80),{best}=other,heli=best?.kind==='helicopter'
    const spool=heli?limit(finite(best.rotorPower),0,1):.8
    loops.set('apron rotor',{texture:'rotor',hz:157,q:.42,level:heli?.6*spool**2:0,pitch:.3+.7*spool,smooth:.15,from:other,send:.2})
    loops.set('apron turbine',{texture:'whine',hz:1200,q:.4,level:(heli?.05:.16)*spool,pitch:.2+.6*spool,smooth:.15,from:other,send:.15})
  }
}
