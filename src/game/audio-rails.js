import {limit,finite,random,place} from './audio-space.js'
import {MID,rand,ring,burst,hiss,hum,shock,wander,strike,step,drive,finish} from './audio-paint.js'

// The elevated railway: wheels on steel over the street, stations, the horn, the
// brakes, and what is left of all that when a girder is missing.

// Metres a second for which the wheels are painted, metres of one car and where
// its four axles are. Together they make the rhythm that everybody knows.
export const PACE=12,CAR=18
const AXLES=[1.9,4.1,13.9,16.1]
export const rails={
  // Four cars run over a joint. Each wheel drops into the gap and climbs out of
  // it, and the girders below boom like a drum.
  wheels:{seconds:4*CAR/PACE,rate:MID,turns:true,paint(out,rate){
    const seconds=out.length/rate,laps=Math.ceil(seconds*PACE/CAR),rough=wander(23,rate),roll=wander(5,rate)
    // The noise swells with every bogie.
    const near=u=>{
      const x=u*seconds*PACE%CAR
      let sum=0
      for(const c of [3,15])for(const lap of [-CAR,0,CAR])sum+=Math.exp(-(((x-c-lap)/3.4)**2))
      return sum
    }
    hiss(out,0,out.length,rate,260,1500,.42,u=>(.38+.5*near(u))*(.82+.24*rough(32)))
    hiss(out,0,out.length,rate,1500,5200,.13,u=>(.4+.5*near(u))*(.8+.3*rough(32)))
    hiss(out,0,out.length,rate,45,210,.9,u=>(.45+.45*near(u))*(.8+.25*roll(32)))
    for(let car=0;car<laps;car++)for(const [i,x] of AXLES.entries())for(const [late,part] of [[0,1],[.31,.36]]){
      const at=step((car*CAR+x)/PACE+late,rate),level=part*rand(.8,1.05)*(i%2?.86:1)
      if(at>=out.length)continue
      shock(out,at,rate,.0016,level*.5)
      burst(out,at,rate,3000,.0032,level*.7)
      burst(out,at,rate,620,.013,level*.75)
      strike(out,at,rate,[540,870,1390,2240],.012,level*.42)
      // The bridge below.
      for(const [hz,decay,share] of [[72,.09,.75],[121,.075,.6],[214,.05,.4],[338,.035,.25]])ring(out,at,rate,hz*rand(.98,1.02),decay,level*share)
    }
    drive(out,1.25)
  }},
  // Iron blocks on iron wheels stick and slip a thousand times a second. The
  // pitch sags while the train slows down, and a coupling closes at the end.
  squeal:{count:2,seconds:3.9,rate:MID,paint(out,rate){
    const base=rand(1950,2300),bite=wander(9,rate),grip=wander(31,rate),stop=.86
    const level=u=>limit(u/.1,0,1)*limit((stop-u)/.1,0,1)*(.62+.3*bite(32))*(.78+.3*grip(32))
    for(const [ratio,part,late] of [[1,.5,0],[1.53,.34,.12],[2.31,.24,.2],[3.42,.13,.05]]){
      const sag=rand(.05,.12)
      hum(out,0,out.length,rate,u=>base*ratio*(1-sag*u*u)*(1+.004*grip(32)),u=>part*level(u)*limit((u-late)/.08,0,1),[[1,1]])
    }
    hiss(out,0,out.length,rate,800,4600,.36,u=>level(u))
    hiss(out,0,out.length,rate,90,420,.5,u=>limit((stop-u)/.5,0,1)*.7)
    const shut=step(.88*3.9,rate)
    burst(out,shut,rate,900,.03,.6)
    strike(out,shut,rate,[96,240,410,760],.06,.6)
    drive(out,1.3)
    finish(out,rate)
  }},
  // Four trumpets on one valve, tuned to a chord of this town only. The air has
  // to build up in them, so each one climbs into its note.
  trumpets:{count:1,seconds:2.7,rate:MID,paint(out,rate){
    const blow=(from,long)=>{
      for(const [i,hz] of [277,349,415,523].entries()){
        const late=rand(0,.018)+i*.006
        hum(out,step(from+late,rate),step(long,rate),rate,u=>hz*(1-.045*Math.exp(-u*long/.035)),
          u=>.24*limit(u*long/.045,0,1)*limit((1-u)*long/.09,0,1)*(1-.12*u),
          [[1,1],[2,.8],[3,.62],[4,.42],[5,.3],[6,.2],[7,.13],[9,.07]])
      }
      hiss(out,step(from,rate),step(long,rate),rate,1200,5200,.09,u=>limit((1-u)*long/.1,0,1))
    }
    blow(0,1.45)
    blow(1.72,.62)
    drive(out,1.5)
    finish(out,rate,.95,.05)
  }},
  // Wheels run over the sleepers, then steel ploughs steel, and one car after
  // the other comes down.
  wreck:{count:2,seconds:5.6,rate:MID,paint(out,rate){
    for(let t=0,gap=.075;t<1.35;t+=gap*rand(.8,1.2),gap*=1.035){
      const at=step(t,rate),level=.4+.3*t
      burst(out,at,rate,900,.012,level)
      strike(out,at,rate,[86,190,420,980,1730],.03,level*.7)
    }
    const drag=wander(12,rate),judder=wander(38,rate)
    const plough=u=>limit((u-.12)/.1,0,1)*(1-u)**1.2*(.55+.42*drag(32))*(.75+.32*judder(32))
    hiss(out,0,out.length,rate,500,3900,.85,plough)
    hiss(out,0,out.length,rate,60,420,.95,plough)
    const cry=rand(1100,1500)
    for(const ratio of [1,1.37,2.21])hum(out,0,out.length,rate,u=>cry*ratio*(1-.35*u+.05*drag(32)),u=>.12*plough(u),[[1,1],[2.02,.3]])
    for(const [t,part] of [[.95,.8],[1.7,1],[2.65,.85],[3.6,.5]]){
      const at=step(t+rand(-.1,.1),rate),base=rand(48,72)
      shock(out,at,rate,rand(.005,.008),part)
      burst(out,at,rate,1900,.04,part*.8)
      burst(out,at,rate,380,.12,part*.8)
      strike(out,at,rate,[1,2.76,5.4,8.93,13.3,18.6].map(r=>base*r),.3,part)
      for(let n=0;n<16;n++){
        const j=at+step(-.14*Math.log(rand(.02,1)),rate)
        burst(out,j,rate,rand(2600,8000),.003,part*rand(.08,.36))
        ring(out,j,rate,rand(700,3600),rand(.008,.04),part*rand(.05,.24))
      }
    }
    drive(out,1.5)
    finish(out,rate)
  }}
}

const rail={deep:true,exposed:true,send:.5}
export const railway={
  trainHorn:{...rail,gate:1.2,sources:1,most:2,fade:1.6,weight:1.7,loud:()=>1.1,radius:()=>6,play(s){s.take('trumpets',{level:.85,rate:random(.985,1.015)})}},
  trainBrake:{...rail,gate:1.4,sources:3,most:2,fade:2,weight:1.2,loud:()=>.6,radius:()=>4,play(s){
    s.take('squeal',{level:.6,rate:random(.94,1.05)})
    // Air for the cylinders goes in, and out again when it stands.
    s.sweep('air',3300,2400,.16,.6,0,.02,.6,.2)
    s.sweep('air',4200,2600,.24,.9,3.3,.006,.6,.25)
  }},
  // A car that lies on its side slides on. It is heard again and again until
  // it rests. The size is its speed.
  trainScrape:{...rail,gate:.34,sources:3,most:3,fade:.5,loud:speed=>.7*limit(speed/12,.25,1.2),radius:()=>6,play(s){
    const force=limit(s.size/12,.25,1.2)
    s.take('squeal',{level:.34*force,rate:random(.42,.6)})
    s.sweep('grit',1300,800,.9*force,.55,0,.04,.4,.2)
    s.sweep('roar',260,140,.6*force,.6,0,.05,.5,.2)
  }},
  trainDerail:{...rail,gate:.7,sources:7,most:2,fade:2.4,weight:2.2,loud:()=>1.7,radius:()=>12,play(s){
    s.take('wreck',{level:1.6,rate:random(.93,1.02)})
    s.take('girder',{level:.7,rate:.8,at:.9})
    s.take('thump',{level:1.1,rate:.62,deep:true,at:.95})
    s.take('thump',{level:1.2,rate:.55,deep:true,at:1.75})
    s.take('roll',{level:.6+.4*s.built,rate:.7,deep:true,at:1})
    s.take('shards',{level:.45,rate:.85,at:1.1})
    s.take('crumple',{level:.6,rate:.6,at:1.75})
  }}
}

// What the mixer reads of a train, whatever its owner calls it. Each car or the
// whole train has a place `p`, and the speed is given in metres a second.
// `v` is a number on the rails and a vector once a car has left them.
const speedOf=o=>Math.abs(typeof o?.v==='object'&&o.v?Math.hypot(finite(o.v.x),finite(o.v.y),finite(o.v.z)):finite(o?.v,finite(o?.speed)))
const carsOf=train=>train?.cars??train?.wagons??(train?.p?[train]:[])
const STATION=34                  // metres around its platform in which a hall answers
const NAMES=['train','train deck','train motor','train idle']

export class Railway{
  constructor(){this.from={level:1,rate:1,pan:0,distance:0,cut:20000};this.reset()}
  reset(){this.away=0;this.last={car:null,d:0,t:-1};this.look=0;this.train=this.car=null;this.spot=null;this.hall=false}
  // The nearest car that still stands on its rails, and its train.
  find(eye,trains){
    let near=Infinity
    this.train=this.car=null
    for(const train of trains)for(const car of carsOf(train)){
      if(!car?.p||car.fallen||car.derailed||car.wrecked)continue
      const d=(car.p.x-eye.x)**2+(car.p.y-eye.y)**2+(car.p.z-eye.z)**2
      if(d<near){near=d;this.train=train;this.car=car}
    }
    return Math.sqrt(near)
  }
  step(ear,loops,arena,player,t){
    const trains=arena?.train?.trains
    if(!trains?.length)return loops.hush(NAMES)
    const away=this.find(ear.eye,trains)
    if(!this.car||away>620)return loops.hush(NAMES)
    const {from,car,train}=this,speed=speedOf(train),way=limit(speed/PACE,0,1.8)
    if(t>=this.look){
      this.look=t+.13
      this.spot=place(ear,car.p,ear.towers,{radius:7,exposed:true})
      this.hall=(arena.train.stations??[]).some(s=>s&&inside(s.p??s,ear.eye))
    }
    const {spot,hall}=this,riding=away<4
    from.pan=riding?0:spot.pan
    from.cut=riding?2600:spot.cut
    from.distance=spot.distance
    // Doppler of something forty metres long that passes at a walking distance
    // is small, but the ear misses it when it is not there.
    from.rate=limit(1-this.leaving(ear,car,t)/343,.8,1.25)
    const near=riding?.7:spot.high,low=spot.low,echo=hall?.6:.16
    loops.set('train',{texture:'wheels',hz:760,q:.12,level:1.15*way**.8*near,pitch:limit(way,.34,1.5),smooth:.1,from,solid:true,send:echo})
    // Only the girders carry far. Seen from the street they are what roars.
    loops.set('train deck',{texture:'roar',hz:120,q:.2,level:.8*way**1.1*low*(hall?1.3:1),pitch:.75+.35*way,smooth:.14,from,solid:true,send:.14})
    loops.set('train motor',{texture:'whine',hz:900,q:.5,level:(.05+.09*limit(way,0,1))*near*(speed>.4?1:0),pitch:.12+.42*way,smooth:.12,from})
    loops.set('train idle',{texture:'grid',hz:240,q:.2,level:.16*near*(1-limit(way*3,0,.8)),smooth:.3,from})
  }
  // Metres per second at which the car leaves the listener. It is measured, so
  // that it does not matter how the railway stores its speed.
  leaving(ear,car,t){
    const {last}=this,{p}=car,{eye}=ear,x=p.x-eye.x,y=p.y-eye.y,z=p.z-eye.z,d=Math.max(6,Math.hypot(x,y,z)),dt=t-last.t
    const same=last.car===car&&dt>.001&&dt<.4,away=same?limit((d-last.d)/dt,-90,90):0
    Object.assign(last,{car,d,t})
    this.away=same?this.away+(away-this.away)*.5:0
    return this.away
  }
}
const inside=(p,eye)=>Number.isFinite(p?.x)&&Math.hypot(p.x-eye.x,p.z-eye.z)<STATION&&Math.abs(finite(p.y,8)+2-eye.y)<9
