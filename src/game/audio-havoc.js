import {TAU,limit,finite,random,afar} from './audio-space.js'
import {MID,LOW,rand,ring,burst,hiss,hum,shock,wander,howl,strike,step,drive,finish} from './audio-paint.js'

// Disasters: the ground that shakes, the tornado and the water that comes up
// the streets. The simulation is only read, and none of it has to exist.

export const havoc={
  // The ground itself. Most of it is felt rather than heard, so saturation adds
  // the overtones that small speakers can play.
  tremor:{seconds:8,rate:LOW,paint(out,rate){
    const heave=wander(1.3,rate),shake=wander(4.6,rate),grind=wander(9,rate),span=out.length/rate
    hiss(out,0,out.length,rate,16,62,2,()=>.55+.34*heave(32)+.24*shake(32))
    hiss(out,0,out.length,rate,62,230,1.05,()=>(.5+.5*shake(32))**1.4*(.75+.25*grind(32)))
    for(let i=0;i<42;i++){
      const at=step(rand(0,span),rate),level=rand(.3,1)
      ring(out,at,rate,rand(29,54),rand(.1,.28),level)
      burst(out,at,rate,150,.07,level*.7)
    }
    drive(out,1.7)
  }},
  // Everything in the houses that is not screwed down, and the windows. Each
  // thing hops at a pace of its own, for as long as it is pushed.
  rattle:{seconds:4.5,rate:MID,paint(out,rate){
    const span=out.length/rate
    for(const [base,pace,decay,part] of [[620,11,.012,1],[1350,17,.006,.7],[2300,23,.004,.5],[410,8,.02,.9],[3300,19,.009,.35],[880,13,.008,.7],[4700,27,.005,.22]]){
      const push=wander(1.1,rate)
      for(let t=rand(0,.1);t<span;t+=rand(.6,1.4)/pace){
        const level=Math.max(0,.35+.65*push(Math.floor(rate/pace)))*rand(.4,1)*part
        if(level<.06)continue
        const at=step(t,rate)
        ring(out,at,rate,base*rand(.95,1.05),decay,level*.55)
        ring(out,at,rate,base*1.71*rand(.95,1.05),decay*.6,level*.3)
        burst(out,at,rate,Math.min(9000,base*3),.0014,level*.5)
      }
    }
    drive(out,1.2)
  }},
  // A tornado roars like a goods train that never ends. Its wall turns, so the
  // roar comes in waves, and the edges of what it tears howl in it.
  twister:{seconds:9,rate:MID,paint(out,rate){
    const turn=wander(1.5,rate),gust=wander(.5,rate),flap=wander(15,rate)
    let at=0
    const wave=n=>{at+=n/rate;return .5+.5*Math.sin(TAU*(2.67*at+.4*Math.sin(TAU*at/9)))}
    hiss(out,0,out.length,rate,22,125,2.1,()=>.7+.22*gust(32)+.1*turn(32))
    hiss(out,0,out.length,rate,125,760,1.25,()=>(.42+.42*wave(32))*(.8+.25*turn(32)))
    hiss(out,0,out.length,rate,760,4300,.4,()=>(.55+.2*turn(32))*(.8+.32*flap(32)))
    const bend=wander(.7,rate),blow=wander(.45,rate)
    howl(out,rate,n=>330*(1+.3*bend(n)),n=>.5*(.5+.5*blow(n))**1.6,.09)
    drive(out,1.25)
  }},
  // The town's siren: two rotors on one shaft, chopping air at five to six. It
  // takes seconds to come up and longer to run down.
  warden:{count:1,seconds:8.6,rate:LOW,paint(out,rate){
    const speed=u=>u<.36?1-(1-u/.36)**2.1:u<.52?1:Math.exp(-(u-.52)*3.4)
    const partials=[[1,1],[2,.52],[3,.34],[4,.17],[5,.12],[7,.06]]
    for(const [top,part] of [[466,1],[388,.92]]){
      hum(out,0,out.length,rate,u=>70+(top-70)*speed(u),u=>part*speed(u)**1.6*limit((1-u)/.12,0,1),partials)
    }
    hiss(out,0,out.length,rate,300,1500,.14,u=>speed(u)**3)
    drive(out,.7)
    finish(out,rate,.95,.1)
  }},
  // A wall of water comes up the street: first a rumble with no direction, then
  // everything that it pushes along, then it breaks against the houses.
  surge:{count:1,seconds:7,rate:MID,paint(out,rate){
    const churn=wander(3.4,rate),boil=wander(8,rate),come=u=>limit(u/.36,0,1)**2.2,go=u=>Math.exp(-Math.max(0,u-.4)*2.6)
    hiss(out,0,out.length,rate,24,150,2,u=>limit(u/.24,0,1)**1.4*go(u)*(.8+.2*churn(32)))
    hiss(out,0,out.length,rate,150,1100,1.3,u=>come(u)*go(u)*(.72+.3*churn(32)))
    hiss(out,0,out.length,rate,1100,7000,.75,u=>come(u)**1.6*go(u)*(.7+.3*boil(32)))
    const crash=step(2.55,rate)
    shock(out,crash,rate,.011,1.1)
    burst(out,crash,rate,2400,.32,.8)
    burst(out,crash,rate,360,.4,1)
    for(let i=0;i<26;i++){
      const at=step(2.1+3.4*rand(0,1)**1.4,rate),base=rand(120,520),level=rand(.1,.42)
      strike(out,at,rate,[base,base*1.9,base*3.1],.03,level)
      burst(out,at,rate,900,.02,level)
    }
    finish(out,rate,1.7)
    drive(out,1)
    finish(out,rate)
  }}
}

const everywhere={gate:.6,fade:2.6,weight:2.2,deep:true,exposed:true,send:.3,radius:()=>700}
// `size` of an earthquake is its strength, 1 for the main one.
const force=size=>limit(finite(size,1),.25,1.6)
// Half the width of the front of a house, in metres.
const wide=size=>limit(Math.sqrt(size/12),.45,1.35)
function quake(s,share){
  const big=force(s.size)*share
  s.take('thump',{level:1.1*big,rate:.44,deep:true})
  s.take('roll',{level:1.3*big,rate:.5,deep:true,at:.1})
  s.take('thunder',{level:.8*big,rate:.8,deep:true,at:.15})
  s.take('groan',{level:.3*big,rate:.5,at:random(.4,.9)})
  s.take('debris',{level:.35*big,rate:.8,at:random(.7,1.2)})
  s.take('shards',{level:.22*big,rate:.8,at:random(.5,1.4)})
}
export const calamity={
  quakeStart:{...everywhere,family:'quake',sources:6,most:2,loud:size=>1.3*force(size),play(s){quake(s,1)}},
  aftershock:{...everywhere,family:'quake',sources:6,most:2,loud:size=>.75*force(size),play(s){quake(s,.6)}},
  // The last of it comes down when the ground is already quiet.
  quakeEnd:{...everywhere,sources:3,most:1,loud:()=>.5,play(s){
    s.take('debris',{level:.4,rate:.75})
    s.take('groan',{level:.34,rate:.62,at:.5})
    s.take('debris',{level:.22,rate:.9,at:1.9})
  }},
  tornadoStart:{...everywhere,sources:3,most:1,loud:()=>.8,play(s){
    s.sweep('air',150,620,.5,4.6,0,2.6,.8)
    s.sweep('bass',60,95,.9,5,0,2.4,.5)
    s.take('thunder',{level:.7,rate:.9,deep:true,at:.3})
  }},
  // What it had carried falls out of the sky.
  tornadoEnd:{...everywhere,sources:4,most:1,loud:()=>.6,play(s){
    s.sweep('air',700,120,.45,4.2,0,.3,.7)
    s.take('scrap',{level:.35,rate:.9,at:.9})
    s.take('debris',{level:.4,rate:.85,at:1.5})
    s.take('scrap',{level:.22,rate:1.1,at:2.6})
  }},
  floodWarning:{...everywhere,gate:4,sources:2,most:2,weight:3,send:.8,loud:()=>.7,play(s){
    s.take('warden',{level:.36})
    s.take('warden',{level:.15,rate:.955,at:.7})
  }},
  floodWave:{...everywhere,gate:1.5,sources:4,most:2,radius:()=>160,loud:()=>1.3,play(s){
    s.take('surge',{level:1.4,rate:random(.95,1.03)})
    s.take('thump',{level:.8,rate:.5,deep:true,at:2.4})
    s.take('roll',{level:.9,rate:.6,deep:true,at:2.2})
    s.sweep('air',420,1700,.6,4,.3,2,.5)
  }},
  // The front meets a house: a slap as from a hand of concrete, spray up to the
  // roofs, and then all of it comes down again. One house after the other.
  floodHit:{...everywhere,gate:.24,sources:4,most:4,fade:1.6,weight:1.2,radius:size=>8+limit(size,2,24),loud:size=>.75*wide(size),play(s){
    const share=wide(s.size)
    s.take('thump',{level:1.1*share,rate:random(.7,.84),deep:true})
    s.sweep('air',1500,340,.9*share,1.2,0,.012,.35)
    s.sweep('gush',760,420,.7*share,2.4,.1,.16,.3)
    s.sweep('air',4300,1500,.34*share,2.2,.3,.4,.5)
  }},
  // The tornado lets go of whoever stood in its heart.
  thrown:{at:'ear',gate:2,sources:3,fade:1.2,weight:1.6,loud:()=>.8,play(s){
    s.sweep('air',260,1500,.62,2.8,0,.45,.5)
    s.sweep('bass',74,48,.6,1.6,0,.04,.5)
    s.take('thump',{level:.5,rate:.66,deep:true})
  }}
}

const FUNNEL=26                   // metres from the middle of a tornado to its wall
const WET=.12                     // metres of water that begin to rush
const WALL=45                     // metres of it that are as near as its middle
const PROBES=[[0,0,1],[16,0,.7],[-16,0,.7],[0,16,.7],[0,-16,.7],[42,0,.35],[-42,0,.35],[0,42,.35],[0,-42,.35]]
const NAMES={quake:['quake','quake rattle'],tornado:['tornado','tornado wall','tornado spray'],flood:['flood','flood rush'],front:['flood front','flood crest']}
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})

export class Havoc{
  constructor(){this.funnel=spot();this.water=spot();this.wall=spot();this.reset()}
  reset(){this.shake=this.deep=0;this.look=0;this.time=null}
  step(ear,loops,arena,player,t){
    const dt=limit(t-(this.time??t),0,.25)
    this.time=t
    this.quake(ear,loops,arena,player,dt)
    this.tornado(ear,loops,arena)
    this.flood(ear,loops,arena,player,t,dt)
  }
  quake(ear,loops,arena,player,dt){
    const now=arena?.disasters?.active,shaking=now?.kind==='quake'
    // It swells and dies away in waves of its own, see swell() in quake.js. A
    // trembling of the ground is there from the first moment to the last.
    const goal=shaking?limit(finite(now.power,1),.12,1.4):0
    this.shake=ease(this.shake,goal,dt,goal>this.shake?.7:1.3)
    if(this.shake<.003){this.shake=0;return loops.hush(NAMES.quake)}
    // Nobody feels it in the air. In a room everything on the shelves joins in.
    const ground=1/(1+(Math.max(0,ear.eye.y-(ear.home?ear.eye.y:3))/16)**2),inside=ear.home?1:player?.craft?.45:.35+.3*finite(ear.built)
    loops.set('quake',{texture:'tremor',hz:80,q:.12,level:.9*this.shake*(.3+.7*ground),smooth:.2,solid:true})
    loops.set('quake rattle',{texture:'rattle',hz:1600,q:.15,level:.5*this.shake*ground*inside,smooth:.12,send:.2,cut:ear.home?20000:3400})
  }
  // It is heard long before it is seen, and from one side. The hiss of what it
  // carries only close by.
  tornado(ear,loops,arena){
    const now=arena?.disasters?.active,storm=now?.kind==='tornado'?now:null,p=storm?.p,run=arena?.disasters?.run
    if(!p||!Number.isFinite(p.x+p.z))return loops.hush(NAMES.tornado,.6)
    const {funnel}=this,strength=limit(finite(storm.power,1),0,1.3)
    this.at??={x:0,y:0,z:0}
    // The nearest part of a column that reaches from the street into the clouds.
    Object.assign(this.at,{x:p.x,y:Math.min(200,Math.max(4,ear.eye.y)),z:p.z})
    afar(ear,this.at,finite(run?.r,FUNNEL),funnel)
    const {high}=funnel
    loops.set('tornado',{texture:'twister',hz:120,q:.12,level:1.25*strength,smooth:.2,pitch:.86,from:funnel,solid:true,send:.1})
    loops.set('tornado wall',{texture:'twister',hz:900,q:.14,level:1.1*strength*high,smooth:.2,pitch:1.17,from:funnel,solid:true})
    loops.set('tornado spray',{texture:'grit',hz:2600,q:.3,level:.6*strength*high**2,smooth:.2,pitch:.8,from:funnel,solid:true})
  }
  // Fast water is loud, a flooded square only laps.
  current(ear,flood){
    if(!flood?.flowAt||!ear.eye.clone)return .7
    const v=flood.flowAt(ear.eye.x,ear.eye.z,this.flow??=ear.eye.clone())
    return limit(Math.hypot(finite(v?.x),finite(v?.z))/7,.35,1.3)
  }
  // The depth around the listener decides, and the side where most of it is.
  probe(ear,flood){
    const {eye}=ear,{water}=this
    let sum=0,x=0,z=0
    for(const [dx,dz,share] of PROBES){
      const depth=limit(finite(flood.depthAt(eye.x+dx,eye.z+dz)),0,2.4)*share
      sum+=depth;x+=dx*depth;z+=dz*depth
    }
    this.rush=limit(sum/4.2,0,1)
    water.pan=sum>WET?limit((z*ear.dir.x-x*ear.dir.z)/(sum*22),-.7,.7):0
  }
  // The wall of water roars for half a minute before it is here, from the side
  // that it comes from. It is hundreds of metres wide, so it carries far.
  front(ear,loops,flood){
    const {field,front}=flood??{}
    if(!flood?.active||!field||!Number.isFinite(front)||front<-120||flood.phase==='draining')return loops.hush(NAMES.front,.8)
    this.at??={x:0,y:0,z:0}
    Object.assign(this.at,{x:ear.eye.x-finite(field.dx)*front,y:3,z:ear.eye.z-finite(field.dz)*front})
    afar(ear,this.at,WALL,this.wall)
    const {high}=this.wall,past=front<0?1+front/120:1
    loops.set('flood front',{texture:'roar',hz:105,q:.12,level:1.25*past,pitch:.72,smooth:.3,from:this.wall,solid:true,send:.12})
    loops.set('flood crest',{texture:'gush',hz:900,q:.12,level:.9*high*past,pitch:.7,smooth:.3,from:this.wall,solid:true})
  }
  flood(ear,loops,arena,player,t,dt){
    const {flood}=arena??{}
    this.front(ear,loops,flood)
    if(!flood?.active||!flood.depthAt){
      this.rush=0
    }else if(t>=this.look){
      this.look=t+.24
      this.probe(ear,flood)
    }
    const {rush=0,water}=this,away=Math.max(0,ear.eye.y-6)
    this.deep=ease(this.deep,rush,dt,rush>this.deep?.8:2.2)
    if(this.deep<.004){this.deep=0;return loops.hush(NAMES.flood)}
    water.distance=away
    water.level=1/(1+away/30)*(ear.home?.5:1)
    water.cut=ear.home?700:20000
    const speed=this.current(ear,flood)
    loops.set('flood',{texture:'wash',hz:700,q:.12,level:.5*this.deep**.6*speed,smooth:.3,pitch:.72+.2*speed,from:water,solid:true})
    loops.set('flood rush',{texture:'gush',hz:260,q:.14,level:.55*this.deep*speed,smooth:.35,pitch:.55,from:water,solid:true})
  }
}
