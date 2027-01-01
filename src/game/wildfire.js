import {vec,clamp} from './common.js'
import {CELL} from './terrain.js'
import {FireLand,FUELS,NONE,TOWN,WOOD,BARE} from './wildfire-land.js'
import {Front,SOAKED} from './wildfire-front.js'
import {hear,strays} from './wildfire-causes.js'
import {Plumes} from './wildfire-plumes.js'
import {harm} from './wildfire-harm.js'
import {Town} from './wildfire-town.js'
import {Watch} from './wildfire-watch.js'
import {Country} from './country.js'

// Fire in the open country: grass, crops and trees burn, the wind carries it on.
// A system of systems.js: arena.wildfire. wildfire-land.js knows what can burn,
// wildfire-front.js how the flames go from square to square, wildfire-causes.js
// what starts them, wildfire-town.js what happens where houses begin,
// wildfire-harm.js whom the heat reaches, and wildfire-watch.js is the answer of
// the rangers. Without a fire nothing here costs time. The roads of the country and the
// power line in the wood are in country.js, which has its turn from here.
//
//   cells        one byte per point of the grid of terrain.js, by rows from north
//                to south: 0 whole .. 255 burnt out. `revision` counts the changes.
//   wet          the same for water, 255 soaked .. 0 dry, undefined before the first fire
//   heat(x,z)    0..1 on the ground there, hot(x,z) whether it stands in flames
//   ignite(p,size)        sets the ground on fire within `size` metres
//   douse(p,r,share=1)    water: puts out and keeps wet, returns the squares put out
//   clear(p,r)            bare soil: nothing left there that could burn
const SLICES=15           // every square in flames has its turn four times a second
const GLOW=90             // the embers take longer
const SEEN=10             // steps between two revisions for the picture of the ground
const WET=70,DRYING=240   // seconds of heavy rain until all is wet, and of sun until it is dry again
const FLARE=.012          // chance per second that glowing ground lights the green next to it
const BRANDS=.02          // sparks per second from a burning crown that may light something
const FAR=150             // metres that they fly at most
const GUSTY=16            // m/s of wind that carry them there
const CROWNS=2,AROUND=15  // so many trees within so many metres burn from crown to crown
const FELLED=8            // metres that a falling tree clears around it
const at=vec()

export class Wildfire{
  constructor(arena,player){
    this.name='wildfire'
    this.arena=arena
    this.player=player
    this.land=new FireLand((x,z,r)=>this.standing(x,z,r))
    this.cells=new Uint8Array(this.land.wide*this.land.deep)
    this.front=new Front(this.land,this.cells)
    this.front.onBurnt=(k,paid)=>this.burnt(k,paid)
    this.plumes=new Plumes(this)
    this.town=new Town(this)
    this.watch=new Watch(this)
    this.country=arena.country=new Country(arena)
    this.revision=0
    this.changed=false
    this.wetness=arena.weather?.rain??0
    this.dry=1                // 0 after long rain .. 1 on a dry day
    this.turn=this.glowTurn=this.next=0
    this.hectares=0           // burnt in this run
    this.saved=0              // squares that somebody has put out
    this.own=0                // those of them that the player has put out, or kept from burning
    this.hosed=0              // times that fire engines have put one out
    this.brands=[]            // sparks on their way: {from,to,age,time}
    this.due=[]               // places that will catch fire in a moment
    this.caught=(k,m,n)=>this.catch(m,this.front.paid[n])
    this.edge=(k,m,n)=>this.town.reach(k,m,n)
  }
  get burning(){return this.front.count}
  get glowing(){return this.front.glowing}
  get active(){return this.front.count+this.front.glowing>0}
  // How wet water has left each square, as `cells`: 255 soaked .. 0 dry.
  get wet(){return this.front.wet}
  random(){return this.arena.random()}

  // 0..1 on the ground at this place: the square itself and those beside it.
  heat(x,z){
    const {front,land}=this
    if(!front.count)return 0
    const k=land.at(x,z)
    if(k<0)return 0
    let most=0
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const n=front.slot[k+j*land.wide+i]
      if(n<0)continue
      const d=Math.hypot(land.x(k)+i*CELL-x,land.z(k)+j*CELL-z)
      most=Math.max(most,front.power[n]*(1-Math.max(0,d-CELL*.5)/CELL))
    }
    return Math.min(1,most)
  }
  // Whether the player has lit what burns there. Lightning and the city's own
  // forces light forests as well, and that is not his doing.
  guilt(x,z){
    const {front,land}=this,k=front.count?land.at(x,z):-1
    if(k<0)return false
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const n=front.slot[k+j*land.wide+i]
      if(n>=0&&front.paid[n])return true
    }
    return false
  }
  hot(x,z){
    const k=this.front.count?this.land.at(x,z):-1
    return k>=0&&this.front.slot[k]>=0
  }

  // The nearest squares that can burn, within `size` metres. One of them always
  // burns if there is any, the others by lot. Returns how many it was.
  // A bolt of lightning lights a tree from inside, in any rain: `sure`.
  ignite(p,size=4,paid=!this.arena.unpaid,sure=false){
    const {land,front}=this,k=land.at(p.x,p.z)
    if(k<0||this.dry<.12&&!sure)return 0
    front.open()
    const reach=clamp(Math.ceil(size/CELL),1,6)
    let lit=0,best=-1,least=Infinity
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const m=land.at(p.x+i*CELL,p.z+j*CELL)
      if(m<0)continue
      const d=Math.hypot(land.x(m)-p.x,land.z(m)-p.z),kind=front.fuel(m,this.arena.time)
      if(kind===NONE||kind===TOWN||d>size+CELL*.8)continue
      if(d<least){least=d;best=m}
      if(d<size&&this.random()<.55*this.dry)lit+=this.catch(m,paid)
    }
    if(!lit&&best>=0)lit=this.catch(best,paid)
    // For whoever wants to know where the player has lit it: see operations-country.js.
    if(lit&&paid)this.arena.emit('woodLit',at.set(p.x,0,p.z).clone(),lit)
    return lit
  }
  catch(k,paid){
    const {front,land,arena}=this,kind=front.fuel(k,arena.time)
    if(kind===NONE||kind===TOWN)return 0
    const crown=kind===WOOD&&this.dry>.55&&this.crowned(k)
    front.light(k,crown,paid)
    land.place(k,at)
    this.trees(at,i=>{if(!arena.forest.trees?.state?.[i])arena.forest.burn?.(i)})
    if(crown)arena.emit('treeBurn',at.clone(),front.high[front.count-1])
    this.changed=true
    return 1
  }
  // Trees that stand close together burn from crown to crown. Those that are black
  // already have handed it on.
  crowned(k){
    const {forest}=this.arena
    if(!forest?.near)return this.land.ease[k]>1.02
    return this.standing(this.land.x(k),this.land.z(k),AROUND)>=CROWNS
  }
  standing(x,z,r){
    const {forest}=this.arena
    let count=0
    forest?.near?.(x,z,r,i=>{if(!(forest.trees?.state?.[i]>2))count++})
    return count
  }
  trees(p,each,r=CELL*.72){this.arena.forest?.near?.(p.x,p.z,r,each)}
  burnt(k,paid){
    const {arena,land}=this
    this.changed=true
    this.hectares+=CELL*CELL/1e4
    this.watch.burnt(paid)
    this.trees(land.place(k,at),i=>{if(!(arena.forest.trees?.state?.[i]>1))arena.forest.char?.(i)})
  }

  douse(p,r,share=1){
    const {land,front,arena}=this
    if(!front.slot&&!this.active)return 0
    let out=0
    const reach=Math.ceil(r/CELL)+1
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const k=land.at(p.x+i*CELL,p.z+j*CELL)
      if(k<0||Math.hypot(land.x(k)-p.x,land.z(k)-p.z)>r+CELL*.4||share<1&&this.random()>share)continue
      if(front.soak(k,arena.time))out++
    }
    this.saved+=out
    this.changed=true
    return out
  }
  clear(p,r){
    const {land,front}=this
    land.open()
    let out=0
    const reach=Math.ceil(r/CELL)
    for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
      const k=land.at(p.x+i*CELL,p.z+j*CELL)
      if(k<0||Math.hypot(land.x(k)-p.x,land.z(k)-p.z)>r+CELL*.3)continue
      const kind=land.kind(k)
      if(kind===NONE||kind===TOWN)continue
      land.kinds[k]=BARE
      if(front.slot?.[k]>=0&&front.soak(k,this.arena.time))out++
    }
    if(out)this.changed=true
    return out
  }

  // Somebody has cut a tree or knocked it over: the ground around it is torn up. Trees
  // that fall because they have burnt change nothing for the flames beside them, wherever
  // their tops come down, see wildfire-causes.js.
  felled(p){
    const {land,front}=this,own=land.at(p.x,p.z)
    if(own<0||this.cells[own]||front.slot?.[own]>=0)return
    land.open()
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const k=land.at(p.x+i*CELL,p.z+j*CELL)
      if(k<0||this.cells[k]||front.slot?.[k]>=0||Math.hypot(land.x(k)-p.x,land.z(k)-p.z)>FELLED)continue
      const kind=land.kind(k)
      if(kind===NONE||kind===TOWN||kind===BARE)continue
      land.kinds[k]=BARE
      if(this.town.threat&&!this.arena.unpaid)this.own++
    }
  }

  // 1 on a dry day. Rain soaks everything within a minute or so.
  damp(dt){
    const rain=this.arena.weather?.rain??0
    this.wetness=clamp(this.wetness+(rain>.05?rain*dt/WET:-dt/DRYING),0,1)
    this.dry=this.front.dry=clamp(1-1.15*this.wetness-.45*rain,0,1)
  }
  step(dt){
    this.damp(dt)
    if((this.next-=dt)<=0){
      this.next+=.5
      strays(this)
      this.country.look(.5)
      // Wet ground dries and burnt fences fall over after the last flame as well.
      if(!this.active&&!this.plumes.list.length&&!this.watch.busy&&!this.front.pools&&!this.town.alight.length)return
      this.look(.5)
    }
    const {front,arena}=this
    this.watch.step(dt)
    if(this.changed&&arena.physics.steps%SEEN===0){
      this.changed=false
      this.revision++
    }
    if(!this.active)return
    const {wind}=arena.weather??{}
    front.wind.x=wind?.x??0
    front.wind.z=wind?.z??0
    this.turn=(this.turn+1)%SLICES
    for(let n=this.turn;n<front.count;n+=SLICES)front.burn(n,dt*SLICES,arena.time,this.caught,this.edge)
    this.embers(dt)
    this.fly(dt)
  }
  embers(dt){
    const {front}=this
    this.glowTurn=(this.glowTurn+1)%GLOW
    for(let i=this.glowTurn;i<front.glowing;i+=GLOW){
      const k=front.ember[i],paid=front.guilty[i]
      if(front.cool(i,dt*GLOW)){this.changed=true;continue}
      if(this.random()>FLARE*GLOW*dt*this.dry)continue
      const m=k+front.step8[Math.floor(this.random()*8)]
      this.catch(m,paid)
    }
  }
  // Burning bark and needles fly ahead of a crown fire.
  spark(n){
    const {front,land}=this,{x,z}=front.wind,speed=Math.hypot(x,z)
    const reach=FAR*Math.min(1,(.18+speed/GUSTY)*(.3+.9*this.random())),turn=(this.random()-.5)*.9,way=Math.atan2(z,x)+turn
    const from=land.place(front.k[n],vec()),to=land.at(from.x+Math.cos(way)*reach,from.z+Math.sin(way)*reach)
    from.y+=front.high[n]
    if(to<0)return
    this.brands.push({from,to:land.place(to,vec()),k:to,age:0,time:2+reach/(6+speed),paid:front.paid[n]})
  }
  fly(dt){
    const {front,brands}=this
    if(front.count&&brands.length<12&&this.random()<dt*this.dry*3){
      const n=Math.floor(this.random()*front.count)
      if(front.crown[n]&&front.power[n]>.5&&this.random()<BRANDS*Math.min(front.count,150)/3)this.spark(n)
    }
    for(let i=brands.length-1;i>=0;i--){
      const b=brands[i]
      if((b.age+=dt)<b.time)continue
      brands.splice(i,1)
      if(this.random()>this.dry*.75)continue
      if(this.land.kind(b.k)===TOWN)this.town.ember(b.to,b.paid)
      else this.catch(b.k,b.paid)
    }
  }
  // The slow part, twice a second.
  look(seconds){
    this.plumes.gather(seconds)
    if(this.front.pools&&(this.drying=!this.drying)){this.front.drain(seconds*2);this.changed=true}
    harm(this,seconds)
    this.town.look(seconds)
    this.watch.look(seconds)
  }

  event(kind,p,size,dir,obj){hear(this,kind,p,size,dir,obj)}
  hud(){return this.active?this.watch.card():null}
  marks(add){if(this.active)this.watch.marks(add)}
  dispose(){
    this.watch.dispose()
    this.front.count=this.front.glowing=this.brands.length=0
    this.plumes.list.length=0
    this.arena.country=this.country=this.player=null
  }
}
export {FUELS,SOAKED}
export function createWildfire(arena,player){return new Wildfire(arena,player)}
