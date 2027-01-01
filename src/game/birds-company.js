import {vec,quat} from './common.js'
import {KIND} from './birds-kinds.js'
import {FLY,REST} from './birds-pool.js'
import {WATER,groundAt} from './world.js'
import {raise} from './birds-fright.js'
import {TYPES} from './airliner-types.js'
import {blame} from './score.js'

// Birds that keep to something that moves or has fallen: gulls behind a boat and on
// its wheelhouse, crows over a ruin or a wreck. And what happens when one meets an aircraft.
const {abs,max,min}=Math
const BOATS=230,RUINS=170         // metres to the player
const LATER=25                    // seconds until the first crow comes to a ruin
const FAST=24,WARNED=190          // m/s from which an aircraft can hit a bird, and how far off they hear it
const RARE=420                    // seconds between two engines that burn
const LANDS=new Set(['approach','around','landed'])
const crews={ferry:7,tug:5,launch:4,freighter:6,trawler:9,cutter:3,motorboat:0}
const house=/Bridge|Wheelhouse/

// The flock of one boat: some sit on the roof of its bridge, the others sail behind it.
class Wake{
  constructor(boat,count){
    Object.assign(this,{kind:KIND.gull,boat,follow:boat,count,sky:true,ground:false,wild:false,asleep:false,quiet:0,flock:null,fits:'day',
      sail:boat.craft==='ferry'||boat.craft==='freighter'?15:9,wide:9,deep:9,spread:3,r:10})
    this.seats=[]
    this.top=6
    for(const a of boat.parts??[])this.top=max(this.top,a.p.y+a.s.y*.5)
    for(const a of boat.parts??[])if(house.test(a.shape)&&this.seats.length<4){
      const top=a.p.y+a.s.y*.5
      for(const side of [-1,1])this.seats.push([a.p.x+a.s.x*.16*side,top,a.p.z+a.s.z*.34*side])
    }
  }
  get x(){return this.boat.p.x}
  get z(){return this.boat.p.z}
  get y(){return WATER}
  // Over the masts of a ship at its berth, low over the wake of one under way.
  get high(){
    const {v}=this.boat
    return v&&v.x*v.x+v.z*v.z>.3?this.sail:min(30,this.top+3)
  }
  stands(){return !this.boat.broken&&!this.boat.under&&!this.boat.gone&&!this.boat.hulk}
  spot(pool,f,i){
    const s=this.seats[pool.pick(this.seats.length)]
    pool.tx[i]=s[0];pool.ty[i]=s[1];pool.tz[i]=s[2]
  }
  step(){}
  // Those on the roof go where the boat goes.
  carry(pool,f){
    const {p,q,v}=this.boat
    for(let n=0;n<f.count;n++){
      const i=f.crew[n]
      if(pool.state[i]!==REST)continue
      const x=pool.tx[i],y=pool.ty[i],z=pool.tz[i]
      const ux=2*(q.y*z-q.z*y),uy=2*(q.z*x-q.x*z),uz=2*(q.x*y-q.y*x)
      pool.x[i]=p.x+x+q.w*ux+q.y*uz-q.z*uy
      pool.y[i]=p.y+y+q.w*uy+q.z*ux-q.x*uz
      pool.z[i]=p.z+z+q.w*uz+q.x*uy-q.y*ux
      // The picture between two steps moves them along with the deck.
      pool.vx[i]=v?.x??0;pool.vy[i]=v?.y??0;pool.vz[i]=v?.z??0
    }
  }
}
// Crows come to look what is left. They keep away as long as it burns.
const overRuin=(ruin,time)=>({kind:KIND.crow,x:ruin.p.x,z:ruin.p.z,y:max(groundAt(ruin.p.x,ruin.p.z),ruin.p.y??0),count:3+(abs(ruin.seed??5)%4),
  high:17,wide:13,deep:13,spread:4,r:14,sky:true,ground:false,asleep:false,quiet:time+LATER,flock:null,fits:'day',stands:()=>true,spot(){},step(){}})

export class Company{
  constructor(birds){
    this.birds=birds
    this.wakes=new Map()
    this.ruins=new Map()
    this.strikes=0             // no engine burns before this time
  }
  // The nearest of these places without a flock, or null.
  next(eye){
    const {arena}=this.birds
    for(const boat of arena.boats??[]){
      const many=crews[boat.craft]
      if(!many||abs(boat.p.x-eye.x)>BOATS||abs(boat.p.z-eye.z)>BOATS)continue
      let wake=this.wakes.get(boat)
      if(!wake)this.wakes.set(boat,wake=new Wake(boat,many))
      if(!wake.flock&&this.birds.open(wake))return wake
    }
    // Houses that fell and aircraft that came down, the latest first.
    for(const ruins of [arena.ruins,arena.airtraffic?.damage?.wrecks])for(let n=(ruins?.length??0)-1;n>=0;n--){
      const ruin=ruins[n]
      if(!ruin.p||ruin.heap||ruin.elevated||abs(ruin.p.x-eye.x)>RUINS||abs(ruin.p.z-eye.z)>RUINS)continue
      let place=this.ruins.get(ruin)
      if(!place){
        // One flock for the ruins of one block.
        for(const [other,known] of this.ruins)if(abs(other.p.x-ruin.p.x)<45&&abs(other.p.z-ruin.p.z)<45)place=known
        this.ruins.set(ruin,place??=overRuin(ruin,arena.time))
      }
      if(!place.flock&&this.birds.open(place))return place
    }
    return null
  }
  // Aircraft among the birds, asked in every step while one is fast.
  aircraft(){
    const {arena,player}=this.birds,planes=arena.airtraffic?.planes
    if(planes)for(let n=0;n<planes.length;n++){
      const plane=planes[n]
      if(plane.v>FAST)this.meet(plane,TYPES[plane.type])
    }
    const craft=player?.craft,v=craft?.v
    if(v&&craft.obj?.p&&v.x*v.x+v.y*v.y+v.z*v.z>FAST*FAST)this.meet(craft.obj,null)
  }
  // `type` describes an airliner, whose place is the ground below it.
  meet(plane,type){
    const {birds}=this,{pool}=birds,{p,q,s}=plane
    for(const f of pool.flocks){
      if(!f.alive)continue
      const dx=f.x-p.x,dz=f.z-p.z
      if(dx*dx+dz*dz>WARNED*WARNED||abs(p.y-f.y)>75)continue
      if(f.mode==='rest'){raise(birds,f,p.x,p.z,.9);continue}
      if((birds.tick+f.id)%2)continue
      turn.copy(q).conjugate()
      for(let n=f.count-1;n>=0;n--){
        const i=f.crew[n]
        if(pool.state[i]!==FLY)continue
        at.set(pool.x[i]-p.x,pool.y[i]-p.y,pool.z[i]-p.z)
        if(at.lengthSq()>s.z*s.z)continue
        at.applyQuaternion(turn)
        const engine=type&&intake(plane.engines,at)
        if(engine||touches(at,s,type))this.strike(plane,i,engine)
      }
    }
  }
  strike(plane,i,engine){
    const {birds}=this,{pool,arena}=birds
    hit.set(pool.x[i],pool.y[i],pool.z[i])
    birds.fallen.take(i,0,1,0)
    arena.emit('birdStrike',hit.clone(),1,null,plane)
    // An engine that swallows one burns. The plane lands all the same, and nobody
    // gets points for it. Once in a long while is enough.
    if(!engine||!LANDS.has(plane.state)||arena.time<this.strikes)return
    this.strikes=arena.time+RARE
    blame(arena,true,()=>arena.airtraffic.damage?.kindle(plane,hit.clone()))
  }
}
// Into which engine a bird flies, if any. The plane moves two metres between two looks.
function intake(engines,at){
  if(engines)for(let n=0;n<engines.length;n++){
    const e=engines[n],r=e.r+.4
    if(abs(at.x-e.x)<r&&abs(at.y-e.y)<r&&abs(at.z-e.z)<3.5)return e
  }
  return null
}
// The hull, or the leading edge of a wing that is swept back.
function touches(at,s,type){
  const r=(type?.r??1)+.3,out=abs(at.x)
  if(out<r&&abs(at.y-(type?.axis??0))<r&&abs(at.z)<s.z*.5)return true
  return out<s.x*.5&&abs(at.y-(type?.wing.y??0))<.8&&abs(at.z-(type?.wing.root??-1)-out*.45)<2.4
}
const at=vec(),hit=vec(),turn=quat()
