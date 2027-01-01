import {vec} from './common.js'
import {afar} from './audio-space.js'

// The generator behind the control tower and the engine on the test stand of Cargo City.
// They follow the machines themselves, see areas/cargo-works.js.
const NAMES=['emergency diesel','test engine','test engine whine','parcel belts']
const spot=()=>({level:1,high:1,pan:0,rate:1,distance:0,cut:20000})
const BELT=vec()
const REACH=620                  // metres at which the last of them is gone

export class CargoCity{
  constructor(){
    this.diesel=spot()
    this.jet=spot()
    this.hall=spot()
  }
  step(ear,loops,arena){
    const works=arena?.cargoworks,home=works?.engine?.mouth??works?.generator?.p
    if(!home||Math.hypot(home.x-ear.eye.x,home.z-ear.eye.z)>REACH+400)return loops.hush(NAMES,.5)
    const g=works.generator,e=works.engine
    if(g?.level>.03){
      afar(ear,g.p,6,this.diesel)
      loops.set('emergency diesel',{texture:'diesel',hz:210,q:.3,level:.85*g.level,pitch:.55+.5*g.level,smooth:.25,from:this.diesel,solid:true,send:.1})
    }else loops.hush(NAMES.slice(0,1),.4)
    if(e?.level>.03){
      afar(ear,e.mouth,16,this.jet)
      const {high}=this.jet
      loops.set('test engine',{texture:'roar',hz:190,q:.2,level:1.25*e.level**1.5,pitch:.6+.6*e.level,smooth:.25,from:this.jet,solid:true,send:.16})
      loops.set('test engine whine',{texture:'whine',hz:2100,q:.4,level:.3*e.level*high,pitch:.45+.75*e.level,smooth:.25,from:this.jet})
    }else loops.hush(NAMES.slice(1,3),.5)
    const b=works.belt
    if(b&&b.speed>.05&&Math.abs(b.p.x-ear.eye.x)<90&&Math.abs(b.p.z-ear.eye.z)<60){
      // It is heard along its whole length.
      BELT.copy(b.p).setX(Math.max(b.p.x-42,Math.min(b.p.x+42,ear.eye.x)))
      afar(ear,BELT,4,this.hall)
      loops.set('parcel belts',{texture:'ratchet',hz:640,q:.2,level:.16*b.speed,pitch:.5+.34*b.speed,smooth:.3,from:this.hall,send:.2})
    }else loops.hush(NAMES.slice(3),.5)
  }
}
