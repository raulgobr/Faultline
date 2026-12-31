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
    drive(out,1.5)
    finish(out,rate)
  }}
}

const everywhere={gate:.6,fade:2.6,weight:2.2,deep:true,exposed:true,send:.3,radius:()=>700}
// `size` of an earthquake is its strength, 1 for the main one.
const force=size=>limit(finite(size,1),.25,1.6)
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
    s.take('warden',{level:.62})
    s.take('warden',{level:.24,rate:.955,at:.7})
  }},
  floodWave:{...everywhere,gate:1.5,sources:4,most:2,radius:()=>160,loud:()=>1.3,play(s){
    s.take('surge',{level:1.4,rate:random(.95,1.03)})
    s.take('thump',{level:.8,rate:.5,deep:true,at:2.4})
    s.take('roll',{level:.9,rate:.6,deep:true,at:2.2})
    s.sweep('air',420,1700,.6,4,.3,2,.5)
  }}
}

const FUNNEL=26                   // metres from the middle of a tornado to its wall
const WET=.12                     // metres of water that begin to rush
const PROBES=[[0,0,1],[16,0,.7],[-16,0,.7],[0,16,.7],[0,-16,.7],[42,0,.35],[-42,0,.35],[0,42,.35],[0,-42,.35]]
const NAMES={quake:['quake','quake rattle'],tornado:['tornado','tornado wall','tornado spray'],flood:['flood','flood rush']}
const ease=(from,to,dt,time)=>to+(from-to)*Math.exp(-dt/time)
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})
const hush=(loops,names,smooth)=>{for(const name of names)if(loops.live.has(name))loops.set(name,{level:0,smooth})}

export class Havoc{
  constructor(){this.funnel=spot();this.water=spot();this.reset()}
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
    // It comes up within a second and dies away over its last three.
    const goal=shaking?limit(finite(now.strength,finite(now.power,1)),.2,1.4)*limit(finite(now.left,9)/3,.15,1):0
    if(!goal&&this.shake<.003)return
    this.shake=ease(this.shake,goal,dt,goal>this.shake?.7:1.3)
    if(this.shake<.003)return hush(loops,NAMES.quake,.3)
    // Nobody feels it in the air. In a room everything on the shelves joins in.
    const ground=1/(1+(Math.max(0,ear.eye.y-(ear.home?ear.eye.y:3))/16)**2),inside=ear.home?1:player?.craft?.45:.35+.3*finite(ear.built)
    loops.set('quake',{texture:'tremor',hz:80,q:.12,level:1.15*this.shake*(.3+.7*ground),smooth:.2,solid:true})
    loops.set('quake rattle',{texture:'rattle',hz:1600,q:.15,level:.5*this.shake*ground*inside,smooth:.12,send:.2,cut:ear.home?20000:3400})
  }
  // It is heard long before it is seen, and from one side. The hiss of what it
  // carries only close by.
  tornado(ear,loops,arena){
    const {disasters}=arena??{},storm=disasters?.tornado??(disasters?.active?.kind==='tornado'?disasters.active:null),p=storm?.p??storm?.at
    if(!p||!Number.isFinite(p.x+p.z))return hush(loops,NAMES.tornado,.6)
    const {funnel}=this,strength=limit(finite(storm.strength,1),0,1.4)
    this.at??={x:0,y:0,z:0}
    // The nearest part of a column that reaches from the street into the clouds.
    Object.assign(this.at,{x:p.x,y:Math.min(200,Math.max(4,ear.eye.y)),z:p.z,v:storm.v})
    afar(ear,this.at,finite(storm.radius,FUNNEL),funnel)
    const {high}=funnel
    loops.set('tornado',{texture:'twister',hz:120,q:.12,level:1.25*strength,smooth:.2,pitch:.86,from:funnel,solid:true,send:.1})
    loops.set('tornado wall',{texture:'twister',hz:900,q:.14,level:1.1*strength*high,smooth:.2,pitch:1.17,from:funnel,solid:true})
    loops.set('tornado spray',{texture:'grit',hz:2600,q:.3,level:.6*strength*high**2,smooth:.2,pitch:.8,from:funnel,solid:true})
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
  flood(ear,loops,arena,player,t,dt){
    const {flood}=arena??{}
    if(!flood?.active||!flood.depthAt){
      if(!this.deep)return
      this.rush=0
    }else if(t>=this.look){
      this.look=t+.24
      this.probe(ear,flood)
    }
    const {rush=0,water}=this,away=Math.max(0,ear.eye.y-6)
    this.deep=ease(this.deep,rush,dt,rush>this.deep?.8:2.2)
    if(this.deep<.004)this.deep=0
    water.distance=away
    water.level=1/(1+away/30)*(ear.home?.5:1)
    water.cut=ear.home?700:20000
    const speed=limit(finite(flood?.speed,5)/8,.4,1.3)
    loops.set('flood',{texture:'wash',hz:700,q:.12,level:.5*this.deep**.6*speed,smooth:.3,pitch:.72+.2*speed,from:water,solid:true})
    loops.set('flood rush',{texture:'gush',hz:260,q:.14,level:.55*this.deep*speed,smooth:.35,pitch:.55,from:water,solid:true})
  }
}
