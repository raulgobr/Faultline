import {vec,clamp,FORWARD} from './common.js'
import {displayed} from './motion.js'

// The vision mask: a long-wave infrared camera in front of the eyes, which
// sees through dust, smoke and mist. `player.mask` says whether it is worn.
// `player.visor` follows from 0 to 1 and goes to the renderer as `view.mask`.

// Seconds to pull it down or to push it up, by the clock of the player.
export const WEAR=.25
export function toggleMask(player,arena){
  player.mask=!player.mask
  arena.emit(player.mask?'maskOn':'maskOff',player.eye.clone())
}
export function easeMask(player,dt){
  const step=Math.max(0,dt)/WEAR
  player.visor=clamp(player.visor+(player.mask?step:-step),0,1)
}
// It starts and stops gently.
export const maskShare=({visor})=>visor*visor*(3-2*visor)

// What is warm about vehicles, for the renderer. People need no list: their
// surfaces say that they are people. All of it is read off the game each frame
// while the mask is worn, and costs nothing otherwise.
export const BODIES=20,FLAMES=8,FLOATS=24
const REACH=230,BEHIND=9
// From the middle of the vehicle on the road, nose at -z, in metres. Engine:
// height, place along the body, reach. Wheels: track, first and last axle. A
// negative track stands for a belt or a row of wheels between the two.
const layouts={
  tanker:[1.15,-3.7,1.4,-1,-3.4,3.7],
  engine:[1.2,-4,1.5,-1.05,-3.58,4.02],
  apc:[1.5,-2.5,1.4,-1.27,-2.4,2.39],
  truck:[1.4,-2.7,1.4,-1.27,-2.4,2.39],
  tank:[1.55,2.7,1.6,-1.35,-2.9,2.9],
  helicopter:[3.15,1.3,1.6,0,0,0],
  fighter:[2.4,6.3,1.8,0,0,0],
  boat:[2.4,0,4,0,0,0]
}
const plain=[0,0,0,0,0,0]
// Cars come in many lengths, so theirs follows from the size.
function layoutOf(o){
  const known=layouts[o.kind]
  if(known)return known
  const {x,y,z}=o.s
  plain[0]=y*.45;plain[1]=.82-z*.5;plain[2]=.98
  plain[3]=x*.42;plain[4]=-z*.31;plain[5]=z*.31
  return plain
}

const ahead=vec()
const pace=o=>Math.abs(o.v?.length?.()??o.velocity??0)
const burning=(fires,o)=>{for(const f of fires)if(f.obj===o)return true;return false}
const none=[]

export class WarmBodies{
  constructor(){
    this.data=new Float32Array(BODIES*FLOATS)
    this.flames=new Float32Array(FLAMES*4)
    this.near=new Float64Array(BODIES)
    this.found=Array(BODIES).fill(null)
    this.count=this.burning=0
  }
  // Keeps the nearest, sorted by distance. `weight` below 1 ranks things nearer.
  consider(o,weight=1){
    const {eye}=this,dx=o.p.x-eye.x,dy=o.p.y-eye.y,dz=o.p.z-eye.z
    let d=dx*dx+dy*dy+dz*dz
    if(d>REACH*REACH||dx*ahead.x+dy*ahead.y+dz*ahead.z<-BEHIND)return
    d*=weight
    let i=this.count
    if(i===BODIES&&d>=this.near[--i])return
    if(this.count<BODIES)this.count++
    for(;i>0&&this.near[i-1]>d;i--){this.near[i]=this.near[i-1];this.found[i]=this.found[i-1]}
    this.near[i]=d;this.found[i]=o
  }
  gather(arena,view){
    const {response}=arena,fires=arena.fx?.fires??none
    this.eye=view.eye
    this.count=0
    ahead.copy(FORWARD).applyQuaternion(view.q)
    // Parked cars have been cold for hours.
    for(const car of arena.cars??none)if(car.occupied||car.wrecked||car.speed>0)this.consider(car)
    for(const u of response?.units??none)this.consider(u,.25)
    for(const {u} of response?.wrecks??none)this.consider(u,.5)
    for(const boat of arena.boats??none)if(!boat.under)this.consider(boat)
    for(let i=0;i<this.count;i++)this.write(i*FLOATS,this.found[i],displayed(this.found[i],view),fires)
    this.found.fill(null,this.count)
    this.light(fires)
    return this
  }
  // Six rows: from the world to the body, half its size and the warmth of its
  // hull, the engine, the wheels.
  write(o,body,{p,q},fires){
    const {data}=this,{x,y,z,w}=q,{s}=body
    this.row(o,1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),p)
    this.row(o+4,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),p)
    this.row(o+8,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),p)
    const [height,along,reach,track,first,last]=layoutOf(body)
    const wreck=!!body.wrecked,fire=burning(fires,body),half=s.y*.5,going=body.occupied||body.hp>0
    data[o+12]=s.x*.5;data[o+13]=half;data[o+14]=s.z*.5
    data[o+15]=fire?.95:wreck?.42:body.military?.2:.1
    data[o+16]=height-half;data[o+17]=along;data[o+18]=reach
    data[o+19]=fire?1:wreck?.62:going?.84:.5
    data[o+20]=track;data[o+21]=first;data[o+22]=last
    data[o+23]=wreck?.4:.2+.42*Math.min(1,pace(body)/9)
  }
  row(o,x,y,z,p){
    const {data}=this
    data[o]=x;data[o+1]=y;data[o+2]=z
    data[o+3]=-(x*p.x+y*p.y+z*p.z)
  }
  // Fires heat what they burn on, and the walls beside them.
  light(fires){
    const {flames,eye}=this
    this.burning=0
    for(const f of fires){
      if(this.burning===FLAMES)break
      if(f.p.distanceToSquared(eye)>REACH*REACH*2)continue
      const o=this.burning++*4
      flames[o]=f.p.x;flames[o+1]=f.p.y;flames[o+2]=f.p.z
      flames[o+3]=f.r*1.7
    }
  }
}
