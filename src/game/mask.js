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
// surfaces say that they are people, and whoever is behind a wall or a car
// window has none in the picture. The list is read off the game for each
// picture while the mask is worn, and costs nothing otherwise.
export const BODIES=20,FLAMES=8,FLOATS=24
const REACH=230,BEHIND=9
// From the middle of the vehicle on the road, nose at -z, in metres. Engine:
// height, place along the body, reach. Wheels: track, first and last axle. A
// negative track stands for a belt or a row of wheels between the two.
const layouts={
  tanker:[1.15,-3.7,1.3,-1,-3.4,3.7],
  engine:[1.2,-4.2,1.4,-1.05,-3.58,4.02],
  apc:[1.6,-2.5,1.3,-1.27,-2.4,2.39],
  truck:[1.4,-2.7,1.3,-1.27,-2.4,2.39],
  tank:[1.55,2.9,1.5,-1.35,-2.9,2.9],
  helicopter:[3.15,1.4,1.5,0,0,0],
  fighter:[2.4,6.4,1.8,0,0,0]
}
const other=[0,0,0,0,0,0]
// Cars come in many lengths, so theirs follows from the size.
function carLayout({x,y,z}){
  other[0]=y*.45;other[1]=.7-z*.5;other[2]=clamp(z*.17,.92,1.35)
  other[3]=x*.42;other[4]=-z*.31;other[5]=z*.31
  return other
}
// Everything that floats has its engine near the stern, at the water line. On
// a motor boat it hangs over the stern.
function hullLayout({x,z}){
  const small=x<12
  other[0]=small?.8:1.2;other[1]=x*(small?.55:.27);other[2]=small?.9:clamp(z*.5,1.8,7)
  other[3]=other[4]=other[5]=0
  return other
}

const none=[],ahead=vec()
const pace=o=>o.v?.length?o.v.length():Math.abs(o.velocity??0)
const burning=(fires,o)=>{for(const f of fires)if(f.obj===o)return true;return o.fires?.length>0}
const radius=o=>o.radius??o.s.z*.5

// The nearest of many things, in order. The arrays stay the same for good.
class Nearest{
  constructor(size){
    this.items=Array(size).fill(null)
    this.gaps=new Float64Array(size)
    this.count=0
  }
  offer(o,gap){
    const {items,gaps}=this,full=this.count===items.length
    if(full&&gap>=gaps[this.count-1])return
    let i=full?this.count-1:this.count++
    for(;i>0&&gaps[i-1]>gap;i--){gaps[i]=gaps[i-1];items[i]=items[i-1]}
    gaps[i]=gap;items[i]=o
  }
  // Lets go of what is no longer listed, or it would live on in here.
  settle(){this.items.fill(null,this.count)}
}

export class WarmBodies{
  constructor(){
    this.data=new Float32Array(BODIES*FLOATS)
    this.flames=new Float32Array(FLAMES*4)
    this.bodies=new Nearest(BODIES)
    this.fires=new Nearest(FLAMES)
  }
  get count(){return this.bodies.count}
  get burning(){return this.fires.count}
  // Whatever has gone under is as cold as the river. A `weight` below 1 counts
  // as nearer.
  consider(o,weight=1){
    if(o.under||o.submerged)return
    const {eye}=this,x=o.p.x-eye.x,y=o.p.y-eye.y,z=o.p.z-eye.z,r=radius(o)
    const gap=Math.max(0,Math.sqrt(x*x+y*y+z*z)-r)
    if(gap<REACH&&x*ahead.x+y*ahead.y+z*ahead.z>-BEHIND-r)this.bodies.offer(o,gap*weight)
  }
  gather(arena,view){
    const {response}=arena,{bodies}=this,fires=arena.fx?.fires??none,own=arena.physics?.driven
    this.eye=view.eye
    bodies.count=0
    ahead.copy(FORWARD).applyQuaternion(view.q)
    if(own)this.consider(own)
    // Parked cars have been cold for hours.
    for(const car of arena.cars??none)if(car!==own&&(car.occupied||car.wrecked||car.speed>0))this.consider(car)
    for(const u of response?.units??none)this.consider(u,.5)
    for(const {u} of response?.wrecks??none)this.consider(u,.7)
    for(const boat of arena.boats??none)if(boat!==own)this.consider(boat)
    for(const craft of arena.landings??none)if(craft!==own)this.consider(craft,.7)
    bodies.settle()
    for(let i=0;i<bodies.count;i++)this.write(i*FLOATS,bodies.items[i],displayed(bodies.items[i],view),fires)
    this.light(fires)
    return this
  }
  // Six rows: from the world to the body, half its size and the warmth of its
  // hull, the engine, the wheels. Hulls point along x and stand on the water,
  // vehicles along -z and are measured from their middle.
  write(o,body,{p,q},fires){
    const {data}=this,{x,y,z,w}=q,{s}=body,plan=layouts[body.kind],floats=!plan&&s.x>s.z
    const ax=1-2*(y*y+z*z),ay=2*(x*y+z*w),az=2*(x*z-y*w),cx=2*(x*z+y*w),cy=2*(y*z-x*w),cz=1-2*(x*x+y*y)
    if(floats){this.row(o,cx,cy,cz,p);this.row(o+8,-ax,-ay,-az,p)}
    else{this.row(o,ax,ay,az,p);this.row(o+8,cx,cy,cz,p)}
    this.row(o+4,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),p)
    const [height,along,reach,track,first,last]=plan??(floats?hullLayout(s):carLayout(s))
    const wreck=!!body.wrecked,fire=burning(fires,body),half=floats?s.y*1.6:s.y*.5
    data[o+12]=floats?s.z*.5:s.x*.5;data[o+13]=half;data[o+14]=floats?s.x*.5+.6:s.z*.5
    data[o+15]=fire?1:wreck?.44:body.military?.22:0
    data[o+16]=floats?height:height-half;data[o+17]=along;data[o+18]=reach
    data[o+19]=fire?1:wreck?.6:body.moored?.35:body.occupied||body.hp>0?.8:.5
    data[o+20]=track;data[o+21]=first;data[o+22]=last
    data[o+23]=wreck?.4:.2+.34*Math.min(1,pace(body)/9)
  }
  row(o,x,y,z,p){
    const {data}=this
    data[o]=x;data[o+1]=y;data[o+2]=z
    data[o+3]=-(x*p.x+y*p.y+z*p.z)
  }
  // Fires heat what they burn on, and the walls beside them.
  light(list){
    const {flames,fires,eye}=this
    fires.count=0
    for(const f of list){
      const gap=f.p.distanceToSquared(eye)
      if(gap<REACH*REACH*2)fires.offer(f,gap)
    }
    fires.settle()
    for(let i=0;i<fires.count;i++){
      const {p,r}=fires.items[i],o=i*4
      flames[o]=p.x;flames[o+1]=p.y;flames[o+2]=p.z
      flames[o+3]=r*1.7
    }
  }
}
