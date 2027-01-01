import {clamp} from './common.js'
import {WATER} from './world.js'
import {BACK,HOLD,RISE,STEEP,TOE,crestLeft,smooth} from './flood-wave.js'
import {AREA,CELL,cellOf,column,inArea,line} from './reservoir-field.js'
import {spread} from './reservoir-spread.js'

// The wave that runs ahead of the lake when the wall breaks: a steep front of ten
// metres and more that follows the brook, is fast where it is deep and lags behind on
// the banks, spills over the farm road and runs out in the fields of Goldfield. Every
// place knows from the start when the front gets there and how high the crest is then;
// all the rest follows from the time since. The picture bends its water by the same
// numbers, see render/materials/reservoir-wave.js.
const {left,top,nx,nz}=AREA,COUNT=nx*nz
export const DRY=-20                    // crest of a place where there is no wave
export const LOW=-1.2                   // what the level of the brook is at its mouth
export const TAIL=.42                   // share of the height that stays behind the crest
export const END=-3.75                  // where the surface is at the end: below the sea and all land, so nothing is left of it
const HIGH=14.7,REACH=480               // metres: height at the wall, and how far it carries
const SHORE=70,FADE=45                  // the last metres before the western and the other edges of the map
const THIN=.0045                        // metres of depth that it loses on every metre of its way
const STANDS=50,DRAINS=42               // seconds until the water falls, and that it takes
const ROAD=-1008,ROADSIDE=12
const FLOOR=1.6,CLIMB=22                // the floor of the valley, and the metres of way that a metre above it costs
const FARTHEST=REACH*1.9

export const drainedAt=t=>smooth(STANDS,STANDS+DRAINS,t)
const crestAfter=s=>LOW+HIGH*Math.exp(-((s/REACH)**1.5))
const noise=(x,z)=>.5+.25*(Math.sin(x*.13+1.7*Math.sin(z*.071))+Math.sin(z*.17+1.3*Math.sin(x*.093+2)))

export class Front{
  // `first` is the column of blocks that gives way first.
  constructor(field,first=0){
    Object.assign(this,{field,time:0})
    this.arrival=new Float32Array(COUNT).fill(1000)
    this.crest=new Float32Array(COUNT).fill(DRY)
    this.wayX=new Float32Array(COUNT)
    this.wayZ=new Float32Array(COUNT)
    this.speed=new Float32Array(COUNT)
    this.order=[]                       // cells that it reaches, the first one first
    this.met=0
    this.ready=false
    this.work=this.make(first)
  }
  // The wall cracks for some seconds before it breaks: time enough to do this bit by
  // bit, and nobody sees a picture that comes late.
  prepare(){if(!this.ready)this.work.next()}
  finish(){
    while(!this.ready)this.work.next()
    return this
  }
  *make(first){
    yield* this.lay(first)
    yield
    this.even()
    yield
    this.aim()
    this.ready=true
  }
  *lay(first){
    const {field,arrival,crest,order}=this,{ground,lake,sea}=field,shut=Uint8Array.from(lake)
    for(const c of field.wall)shut[c.n]=1
    const starts=field.wall.filter(c=>Math.abs(c.k)<=3).map(c=>[c.n,.25+.3*Math.abs(c.k-first)])
    // Metres from the wall, where climbing counts many times, and the shallowest place
    // on the way there: what has come over a saddle is no higher on its other side.
    const gone=new Float32Array(COUNT),throat=new Float32Array(COUNT).fill(HIGH),peak=new Float32Array(COUNT).fill(FLOOR)
    const foot=ground.map(y=>Math.max(y,WATER)),uneven=this.uneven()
    const topOf=(n,s,pass)=>Math.min(crestAfter(s),Math.max(foot[n],0)+pass)
    // Deep water is fast, a film of it that came over a ridge creeps. Where the ground
    // lies above the crest it still goes on a little, so that the shore is where the
    // ground comes out of the water.
    const price=(n,m,steps)=>{
      const s=gone[n]+steps*CELL+Math.max(0,foot[m]-peak[n])*CLIMB
      if(shut[m]||s>FARTHEST)return Infinity
      const deep=topOf(m,s,throat[n])-foot[m],v=(8+.95*deep)*Math.min(1,.3+.5*deep)
      return steps*CELL/((v<3?3:v>19?19:v)*uneven[m])
    }
    const {cost}=yield* spread(nx,nz,starts,price,(n,from,steps)=>{
      if(from>=0){
        gone[n]=gone[from]+steps*CELL+Math.max(0,foot[n]-peak[from])*CLIMB
        peak[n]=Math.max(peak[from],foot[n])
        throat[n]=Math.min(Math.max(0,throat[from]-steps*CELL*THIN),Math.max(0,crestAfter(gone[n])-foot[n]))
      }
      const i=n%nx,j=(n-i)/nx,inside=Math.min(smooth(0,SHORE,i*CELL),smooth(0,FADE,Math.min(nx-1-i,nz-1-j)*CELL))
      crest[n]=LOW+(topOf(n,gone[n],throat[n])-LOW)*inside-2*(1-inside)
      if(crest[n]-foot[n]>.3)order.push(n)
    })
    for(let n=0;n<COUNT;n++){
      if(cost[n]<1000)arrival[n]=cost[n]
      else if(shut[n])arrival[n]=0
    }
  }
  // How easily it runs over a place: bushes and hollows make the front uneven, and the
  // farm road lies open and flat.
  uneven(){
    const out=new Float32Array(COUNT),{sea}=this.field
    for(let j=0,n=0;j<nz;j++)for(let i=0;i<nx;i++,n++){
      const x=left+(i+.5)*CELL,z=top+(j+.5)*CELL
      out[n]=(.74+.52*noise(x,z))*(Math.abs(z-ROAD)<ROADSIDE?1.35:sea[n]?1.1:1)
    }
    return out
  }
  // The ways over eight neighbours leave corners in the front.
  even(){
    const {arrival,crest}=this,before=new Float32Array(COUNT)
    for(let turn=0;turn<2;turn++){
      before.set(arrival)
      for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
        const n=j*nx+i
        if(crest[n]===DRY)continue
        let sum=before[n]*2,share=2
        for(const m of [n-1,n+1,n-nx,n+nx])if(crest[m]!==DRY){
          sum+=before[m]
          share++
        }
        arrival[n]=sum/share
      }
    }
  }
  aim(){
    const {arrival,crest,wayX,wayZ,speed}=this
    const slope=(n,a,b)=>{
      const p=crest[a]===DRY?n:a,q=crest[b]===DRY?n:b
      return p===q?0:(arrival[q]-arrival[p])/((p===n||q===n?1:2)*CELL)
    }
    for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
      const n=j*nx+i
      if(crest[n]===DRY)continue
      const x=slope(n,n-1,n+1),z=slope(n,n-nx,n+nx),l=Math.hypot(x,z)||1
      wayX[n]=x/l
      wayZ[n]=z/l
      speed[n]=clamp(1/l,4,20)
    }
    this.order.sort((a,b)=>arrival[a]-arrival[b])
  }

  step(dt){this.time+=dt}
  // Calls each(cell) for every place that the front has reached since the last time.
  reach(each){
    const {order,arrival,time}=this
    while(this.met<order.length&&arrival[order[this.met]]<=time)each(order[this.met++])
  }
  // Seconds until it gets to a place, Infinity if it never does or has been there.
  until(x,z){
    if(!inArea(x,z))return Infinity
    const n=cellOf(x,z),{crest,arrival,field}=this
    return crest[n]-Math.max(field.ground[n],WATER)>.4&&arrival[n]>this.time?arrival[n]-this.time:Infinity
  }
  mixed(map,x,z){
    const u=column(x),v=line(z),i=u|0,j=v|0,a=u-i,b=v-j,n=j*nx+i
    return (map[n]*(1-a)+map[n+1]*a)*(1-b)+(map[n+nx]*(1-a)+map[n+nx+1]*a)*b
  }
  // Seconds since it came by.
  since(x,z){return this.time-this.mixed(this.arrival,x,z)}
  // Its surface in metres above the street, -Infinity where there is none.
  levelAt(x,z,ground){
    if(!inArea(x,z))return -Infinity
    const tau=this.since(x,z)
    if(tau<=0)return -Infinity
    const crest=this.mixed(this.crest,x,z),tail=LOW+(crest-LOW)*TAIL
    if(crest<Math.max(ground,WATER))return -Infinity
    const whole=tail+(crest-tail)*crestLeft(tau),above=whole+(END-whole)*drainedAt(this.time),toe=Math.max(ground,WATER)+TOE*smooth(0,.16,tau)
    const level=toe+(above-toe)*smooth(STEEP,RISE,tau)
    return level>Math.max(ground,WATER)+.02?level:-Infinity
  }
  // As fast as the front itself in the crest, then it slows down to a strong stream.
  flowAt(x,z,out){
    const tau=this.since(x,z),n=cellOf(x,z)
    if(tau<=0)return out.set(0,0,0)
    const v=this.speed[n]*(.16+.84*crestLeft(tau*.7))*(1-.8*drainedAt(this.time))
    return out.set(this.wayX[n]*v,0,this.wayZ[n]*v)
  }
  // What the picture needs for each cell: seconds of its arrival, crest and way.
  picture(){
    const out=new Float32Array(COUNT*4)
    for(let n=0;n<COUNT;n++)out.set([this.arrival[n],this.crest[n],this.wayX[n],this.wayZ[n]],n*4)
    return out
  }
}
export {BACK,HOLD,RISE,STEEP,TOE}
