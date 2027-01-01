import {vec,clamp,FORWARD} from './common.js'
import {displayed} from './motion.js'
import {THICK,cloudAt} from './visibility.js'

// The vision mask: a long-wave infrared camera in front of the eyes, which
// sees through dust, smoke and mist. `player.mask` says whether it is worn.
// `player.visor` follows from 0 to 1 and goes to the renderer as `view.mask`.

// Seconds to pull it down or to push it up, by the clock of the player.
export const WEAR=.25
// `byHand` is the key. What it says holds until thick air has come and gone.
export function toggleMask(player,arena,byHand=false){
  player.mask=!player.mask
  player.maskByHand=byHand
  arena.emit(player.mask?'maskOn':'maskOff',player.eye.clone())
}
// Nobody has to think of it: it goes on by itself in air that stays thick for a second, and
// off again in air that stays clear. Between the two nothing changes, or it would flicker
// at the edge of a cloud. Called with the seconds of the player.
const LOOK=.5,SURE=3      // seconds between two looks, and how many of them have to agree
const CLEAR=.12           // less than this is clear air, more than THICK is thick
export function mindMask(player,arena,dt,wanted=true){
  const air=player.air??={wait:0,thick:0,clear:0,met:false}
  air.wait-=dt
  if(air.wait>0)return
  air.wait=LOOK
  // The dust outside does not matter behind a wall, and nobody has eyes who has vanished.
  const murk=player.vanished||arena.inside?0:cloudAt(arena,player.eye)
  air.thick=murk>THICK?air.thick+1:0
  air.clear=murk<CLEAR?air.clear+1:0
  air.met||=!!air.thick
  if(air.thick>=SURE&&wanted&&!player.mask&&!player.maskByHand){
    toggleMask(player,arena)
    air.own=true
  }
  if(air.clear<SURE||!air.met)return
  if(player.mask&&(wanted||air.own))toggleMask(player,arena)
  air.met=air.own=player.maskByHand=false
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
export const BODIES=20,FLAMES=8,CREW=16,FLOATS=24
const REACH=230,BEHIND=9
// Hundreds of cars are on the roads and few of them are near. Which ones changes slowly, so
// all of them are asked only now and then, and at once after a jump.
const ASK=.25,MARGIN=30   // seconds between two times, and metres that one may come closer
// Engines on the road, nose at -z, in metres: height, place along the body from
// its middle, reach.
const engines={
  tanker:[1.15,-3.7,1.3],
  engine:[1.2,-4.2,1.4],
  apc:[1.6,-2.5,1.3],
  truck:[1.4,-2.7,1.3],
  tank:[1.55,2.9,1.5],
  helicopter:[3.15,1.4,1.5],
  fighter:[2.4,6.4,1.8]
}
const engine=[0,0,0],running=[0,0,0]
// All other vehicles have theirs behind the grille, wherever that is.
function grille({y,z}){
  engine[0]=y*.45;engine[1]=.7-z*.5;engine[2]=clamp(z*.17,.92,1.35)
  return engine
}
// Everything that floats has its engine near the stern, at the water line. On
// a motor boat it hangs over the stern.
function engineRoom({x,z}){
  const small=x<12
  engine[0]=small?.8:1.2;engine[1]=x*(small?.55:.27);engine[2]=small?.9:clamp(z*.5,1.8,7)
  return engine
}
const placeOf=wheel=>wheel.origin?.z??0
// Radius of the wheels, first and last axle. Whatever serves the city knows its
// own wheels, those of cars follow from the size. More than two axles are one
// long row, like a belt, and get a negative radius.
function runningGear({kind,wheels,s:{z}}){
  let radius=.34,first=-z*.31,last=z*.31
  if(kind==='tanker'||kind==='lorry'||kind==='logger'||kind==='tipper'||kind==='straw'){radius=-.5;first=-3.4;last=3.7}
  else if(kind==='bus'){radius=.5;first=-2.95;last=2.75}
  else if(kind==='armytruck'){radius=-.55;first=-2.8;last=2.8}
  else if(wheels){
    first=last=0
    for(const w of wheels){first=Math.min(first,placeOf(w));last=Math.max(last,placeOf(w))}
    radius=wheels[0]?.radius??0
    for(const w of wheels)if(placeOf(w)>first+.3&&placeOf(w)<last-.3)radius=-Math.abs(radius)
  }
  running[0]=radius;running[1]=first;running[2]=last
  return running
}
const NO_WHEELS=[0,0,0]
// Armour keeps the warmth of its engine, thin bodywork and canvas do not.
const thin=new Set(['patrol','engine','ambulance','truck'])

const none=[],ahead=vec()
// Whoever is carried over the river does not roll.
const pace=o=>o.aboard?0:o.v?.length?o.v.length():Math.abs(o.velocity??0)
const burning=(fires,o)=>{for(const f of fires)if(f.obj===o)return true;return o.fires?.length>0}
const radius=o=>o.radius??o.s.z*.5

// A squad on the benches of its truck and the crew of a landing craft are part
// of the model. Their faces give them away. A list of parts is only looked
// through once: whoever changes a model makes a new one.
const FACES=new Set([0x8a6a55,0xa87e62]),CHEST=.5,known=new WeakMap(),chest=vec()
// The two on a landing craft are one model each, with the face at its top.
const sailors=new Set(['landerGunner','landerHand'])
const faceOf=({shape,p,s})=>sailors.has(shape)?vec(p.x,p.y+s.y*.5-.2,p.z):p
function facesOf(parts){
  let faces=known.get(parts)
  if(!faces)known.set(parts,faces=parts.filter(a=>FACES.has(a.color)&&(a.shape==='ball'||sailors.has(a.shape))).map(faceOf))
  return faces
}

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
    this.chests=new Float32Array(CREW*4)
    this.crew=0
    this.bodies=new Nearest(BODIES)
    this.fires=new Nearest(FLAMES)
    this.round={cars:null,from:vec(),until:0,near:[]}
  }
  get count(){return this.bodies.count}
  get burning(){return this.fires.count}
  // Who was warm in the last picture belongs to a city that is over.
  forget(){
    for(const list of [this.bodies,this.fires]){list.count=0;list.settle()}
    this.round.cars=null
    this.round.near.length=0
    this.crew=0
  }
  carsNear({cars=none,time=0}){
    const {round,eye}=this,{near,from}=round
    if(round.cars===cars&&time<round.until&&time>=round.until-ASK&&from.distanceToSquared(eye)<MARGIN*MARGIN/4)return near
    round.cars=cars
    round.until=time+ASK
    from.copy(eye)
    near.length=0
    const far=(REACH+MARGIN)**2
    for(const car of cars)if((car.p.x-eye.x)**2+(car.p.z-eye.z)**2<far)near.push(car)
    return near
  }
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
    for(const car of this.carsNear(arena))if(car!==own&&(car.occupied||car.wrecked||car.speed>0))this.consider(car)
    for(const u of response?.units??none)this.consider(u,.5)
    for(const {u} of response?.wrecks??none)this.consider(u,.7)
    for(const boat of arena.boats??none)if(boat!==own)this.consider(boat)
    for(const craft of arena.landings??none)if(craft!==own)this.consider(craft,.7)
    for(const hulk of arena.hulks??none)this.consider(hulk)
    bodies.settle()
    this.crew=0
    for(let i=0;i<bodies.count;i++){
      const body=bodies.items[i],place=displayed(body,view)
      this.write(i*FLOATS,body,place,fires)
      if(body.seated||body.craft==='lander')this.man(body.parts,place)
    }
    this.light(fires)
    return this
  }
  // Where the chests of its people are.
  man(parts,{p,q}){
    for(const face of facesOf(parts)){
      if(this.crew===CREW)return
      chest.copy(face).applyQuaternion(q).add(p)
      const o=this.crew++*4
      this.chests[o]=chest.x;this.chests[o+1]=chest.y-CHEST;this.chests[o+2]=chest.z
    }
  }
  // Six rows: from the world to the body, half its size and the warmth of its
  // hull, the engine, the wheels. Hulls point along x and stand on the water,
  // vehicles along -z and are measured from their middle.
  write(o,body,{p,q},fires){
    const {data}=this,{x,y,z,w}=q,{s}=body,plan=engines[body.kind],floats=!plan&&(body.kind==='boat'||s.x>s.z)
    const ax=1-2*(y*y+z*z),ay=2*(x*y+z*w),az=2*(x*z-y*w),cx=2*(x*z+y*w),cy=2*(y*z-x*w),cz=1-2*(x*x+y*y)
    if(floats){this.row(o,cx,cy,cz,p);this.row(o+8,-ax,-ay,-az,p)}
    else{this.row(o,ax,ay,az,p);this.row(o+8,cx,cy,cz,p)}
    this.row(o+4,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),p)
    const [height,along,reach]=plan??(floats?engineRoom(s):grille(s)),[radius,first,last]=floats?NO_WHEELS:runningGear(body)
    const wreck=!!body.wrecked,fire=burning(fires,body),half=floats?s.y*1.6:s.y*.5
    data[o+12]=floats?s.z*.5:s.x*.5;data[o+13]=half;data[o+14]=floats?s.x*.5+.6:s.z*.5
    data[o+15]=fire?1:wreck?.44:body.military&&!thin.has(body.kind)?.22:0
    data[o+16]=floats?height:height-half;data[o+17]=along;data[o+18]=reach
    data[o+19]=fire?1:wreck?.6:body.moored?.35:body.occupied||body.hp>0?.8:.5
    data[o+20]=radius;data[o+21]=first;data[o+22]=last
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
