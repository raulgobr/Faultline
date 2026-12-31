import {limit,finite,afar} from './audio-space.js'

// The rides of the amusement park, each with the sound of its own machine. They
// follow the rides themselves (areas/pier-rides.js): the chain of the coaster
// clacks while it pulls, the wheels roar as fast as the train goes, the organ
// plays while the carousel turns, and the big wheel is heard when it rolls off.
const REACH=320                   // metres at which the last of it is gone
const NAMES=['big wheel','wheel roll','coaster chain','coaster run','organ','ride']
const FAST=21                     // metres a second of the coaster in its valley
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})

export class Fair{
  constructor(){
    this.wheel=spot();this.train=spot();this.organ=spot();this.ride=spot()
    this.reset()
  }
  reset(){this.power=1;this.time=null}
  step(ear,loops,arena,t){
    const rides=arena?.rides,home=rides?.wheel?.home??rides?.train?.middle??rides?.spinners?.[0]?.p
    if(!home||Math.hypot(home.x-ear.eye.x,home.z-ear.eye.z)>REACH)return loops.hush(NAMES,.5)
    const dt=limit(t-(this.time??t),0,.25),lit=arena.power?.lit?.(home.x,home.z)??true
    this.time=t
    // Without current the organ runs down like a tape, in about two seconds.
    this.power+=(lit-this.power)*(1-Math.exp(-dt/.9))
    if(rides.wheel)this.turn(ear,loops,rides.wheel,t)
    if(rides.train)this.coast(ear,loops,rides.train)
    this.spin(ear,loops,rides.spinners??[])
  }
  turn(ear,loops,wheel,t){
    const {wheel:from,power}=this,pace=limit(finite(wheel.roll?.speed)/14,0,1.4),rolls=wheel.state==='rolling'
    if(wheel.gone||wheel.state==='wreck')return loops.hush(['big wheel','wheel roll'],.4)
    afar(ear,wheel.p,18,from)
    // Its axle complains a little on every turn.
    loops.set('big wheel',{texture:'servo',hz:300,q:.3,level:rolls?0:.16*power*from.high*(.8+.2*Math.sin(t*.7)),pitch:.24+.18*power,smooth:.3,from})
    loops.set('wheel roll',{texture:'tremor',hz:120,q:.12,level:rolls?1.5*pace:0,pitch:.8+.5*pace,smooth:.15,from,solid:true,send:.1})
  }
  coast(ear,loops,train){
    const {train:from}=this,car=train.cars?.[1]??train.cars?.[0],v=Math.abs(finite(train.v))
    if(train.gone||!car?.p||v<.2)return loops.hush(['coaster chain','coaster run'],.2)
    afar(ear,car.p,3,from)
    const climbs=train.at<train.lift&&v>1,way=limit(v/FAST,0,1.3)
    loops.set('coaster chain',{texture:'ratchet',hz:900,q:.15,level:climbs?.4*from.high:0,pitch:limit(v/4.4,.5,1.3),smooth:.08,from,send:.1})
    loops.set('coaster run',{texture:'wheels',hz:460,q:.14,level:climbs?0:.95*way**1.3*from.high**.6,pitch:.55+1.15*way,smooth:.1,glide:.05,from,send:.12})
  }
  // Nobody hears two organs. The other rides share one motor.
  spin(ear,loops,spinners){
    const organ=spinners.find(o=>o.kind==='carousel'),{power}=this
    const plays=organ&&!organ.gone&&finite(organ.speed)>.04
    if(organ)afar(ear,organ.p,5,this.organ)
    loops.set('organ',{texture:'organ',hz:900,q:.12,level:plays?.34*power*(.3+.7*this.organ.high):0,pitch:.35+.65*power,smooth:.25,from:this.organ,send:.15})
    let best=null,near=Infinity
    for(const o of spinners){
      if(o===organ||o.gone||!(finite(o.speed)>.04))continue
      const d=(o.p.x-ear.eye.x)**2+(o.p.z-ear.eye.z)**2
      if(d<near){near=d;best=o}
    }
    if(best)afar(ear,best.p,5,this.ride)
    loops.set('ride',{texture:'motor',hz:420,q:.3,level:best?.22*power*this.ride.high:0,pitch:.5+.5*limit(finite(best?.speed),0,1),smooth:.3,from:this.ride})
  }
}
