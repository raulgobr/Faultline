import {clamp,vec} from './common.js'
import {WATER,onLand} from './world.js'

// The water that the blast has pushed away. It runs out of the channels around Dynamo
// Flats into the bay as one long swell, churned white at first, lifts the boats and
// breaks on the quays. The water shader paints it as the ring of a single huge splash,
// see splashes() in render/materials/wakes.js.
const WIDE=310                   // size of that splash
const LASTS=19                   // seconds
const RAYS=72,FROM=140,STEP=6    // directions in which a quay is looked for, and every so many metres
const TALL=12                    // size of what goes up at the nearest quay
const PER_STEP=2,LOOKS=8         // quays that it reaches in one step, and directions in one step of the countdown
const at=vec(),way=vec()

// Seconds until the ring has come `d` metres far, the reverse of what the shader does,
// and the metres after which it has run out.
export const arrives=d=>LASTS*Math.max(0,(d/WIDE-.12)/1.57)**2
export const RUNS=WIDE*1.69

export class Surge{
  constructor(arena,p){
    this.arena=arena
    this.p=vec(p.x,WATER,p.z)
    this.time=0
    this.next=this.ray=0
    this.quays=[]                // where it breaks, the nearest first
    this.lifted=new Set()
  }
  // Finds them, a few directions at a time. True once all of them are known.
  survey(){
    for(let n=0;n<LOOKS&&this.ray<RAYS;n++)this.look(this.ray++/RAYS*Math.PI*2)
    if(this.ray<RAYS)return false
    this.quays.sort((a,b)=>a.d-b.d)
    return true
  }
  // The first quay behind open water in this direction.
  look(angle){
    const {p,quays}=this,x=Math.cos(angle),z=Math.sin(angle)
    let wet=false
    for(let d=FROM;d<RUNS*.9;d+=STEP){
      const land=onLand(p.x+x*d,p.z+z*d)
      if(land&&wet){quays.push({d,x:p.x+x*(d-STEP),z:p.z+z*(d-STEP)});return}
      wet||=!land
    }
  }
  begin(){this.arena.fx?.foam?.unshift({p:this.p.clone(),size:WIDE,life:LASTS,age:0})}
  // False once it has run out.
  step(dt){
    this.time+=dt
    const {arena,quays,time}=this
    for(let n=0;n<PER_STEP&&this.next<quays.length&&arrives(quays[this.next].d)<=time;n++){
      const {d,x,z}=quays[this.next++]
      arena.emit('splash',at.set(x,WATER,z).clone(),TALL*clamp(1.25-d/RUNS,.3,1))
    }
    for(const boat of arena.boats??[])this.lift(boat)
    return time<LASTS
  }
  lift(boat){
    const {p,lifted,time}=this
    if(!boat.afloat||lifted.has(boat))return
    const d=Math.hypot(boat.p.x-p.x,boat.p.z-p.z)
    if(d>RUNS||arrives(d)>time)return
    lifted.add(boat)
    const force=clamp(1.15-d/RUNS,.1,1)
    way.set(boat.p.x-p.x,0,boat.p.z-p.z).divideScalar(Math.max(1,d))
    boat.push?.addScaledVector(way,3.4*force)
    if(boat.spin){boat.spin.x+=way.z*force*.55;boat.spin.z-=way.x*force*.55}
  }
}
