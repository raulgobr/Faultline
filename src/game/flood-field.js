import {clamp} from './common.js'
import {LANDS,NATURE,WATER,flatAt} from './world.js'
import {heightAt} from './terrain.js'
import {NEAR,PAST,SPEED,FAST,arrivalAlong,smooth} from './flood-wave.js'

// When the front gets to every place in the world and how much of it arrives
// there. The course of a wave between buildings is the shortest way in time, so
// arrival times follow from one sum over a grid (fast sweeping), once per flood.
// Cells of 7 m fit the lattice of the streets: 4 cells of street, 4 of block.
// Flat land all of it, from the quarry in the north to the sea behind the runways.
export const CELL=7
export const FIELD={left:-1092,top:-1652,nx:364,nz:454}
// Rows that are summed up per step: ready before the wave shows.
export const ROWS=40
const {left,top,nx,nz}=FIELD,COUNT=nx*nz,RIGHT=left+nx*CELL,BOTTOM=top+nz*CELL
// Between buildings it is slower than over open ground, and it only seeps
// through a building.
const NARROW=.8,SEEP=2.4
const NEVER=1e6
// Where the wave comes from, and the way it runs.
export const COURSES={south:[0,-1],east:[-1,0],west:[1,0]}

// 1 on land, 0 at sea, and what lies between within 45 m of a quay. The beaches of
// the open country fall off by themselves: there the depth of the bed decides.
const NEAR_LAND=45,BED=3
const sides=LANDS.map(a=>[a.left,a.right,a.top,a.bottom])
function shoreward(x,z){
  let least=NEAR_LAND
  for(let i=0;i<sides.length;i++){
    const a=sides[i],dz=Math.max(a[2]-z,0,z-a[3]),dx=Math.max(a[0]-x,0,x-a[1])
    if(dz<least&&dx<least)least=Math.min(least,dx&&dz?Math.hypot(dx,dz):dx+dz)
  }
  const built=1-least/NEAR_LAND
  if(built===1||z>=NATURE.bottom)return built
  return Math.max(built,clamp(1-(WATER-heightAt(x,z))/BED,0,1))
}
// Ground that no wave climbs: it runs round it, up the valleys.
const HIGH=6
const isHill=(x,z)=>z<NATURE.bottom&&!flatAt(x,z)&&heightAt(x,z)>HIGH
const column=x=>clamp((x-left)/CELL-.5,0,nx-1.001)
const line=z=>clamp((z-top)/CELL-.5,0,nz-1.001)
function sample(grid,x,z){
  const u=column(x),v=line(z),i=u|0,j=v|0,a=u-i,b=v-j,n=j*nx+i
  return (grid[n]*(1-a)+grid[n+1]*a)*(1-b)+(grid[n+nx]*(1-a)+grid[n+nx+1]*a)*b
}

export class FloodField{
  constructor(city,from,origin){
    [this.dx,this.dz]=COURSES[from]
    this.start=origin.x*this.dx+origin.z*this.dz
    this.solid=new Uint8Array(COUNT)
    this.near=new Uint8Array(COUNT)       // a building stands within two cells
    this.cost=new Float32Array(COUNT)
    this.time=new Float32Array(COUNT)
    this.gain=new Float32Array(COUNT).fill(1)
    this.land=new Float32Array(COUNT)
    this.revision=0
    this.ready=false
    this.towers=new Set()
    for(const b of city.towers)if(b.rows.length){
      this.towers.add(b)
      this.fill(b,1)
    }
    this.work=this.solve()
  }
  // Metres along the course.
  along(x,z){return x*this.dx+z*this.dz-this.start}
  arrival(x,z){
    if(!this.ready)return arrivalAlong(this.along(x,z))
    const t=sample(this.time,x,z)
    if(x>=left&&z>=top&&x<=RIGHT&&z<=BOTTOM)return t
    // Outside it goes on at its usual pace from the nearest edge, as the picture has it.
    return t+arrivalAlong(this.along(x,z))-arrivalAlong(this.along(clamp(x,left,RIGHT),clamp(z,top,BOTTOM)))
  }
  strength(x,z){return this.ready?sample(this.gain,x,z):1}
  ashore(x,z){return this.ready?sample(this.land,x,z):shoreward(x,z)}
  inside(x,z){return this.solid[(line(z)+.5|0)*nx+(column(x)+.5|0)]===1}
  // The way the front runs here, into `out` with length 1.
  heading(x,z,out){
    if(!this.ready)return out.set(this.dx,0,this.dz)
    const {time}=this
    out.set(sample(time,x+CELL,z)-sample(time,x-CELL,z),0,sample(time,x,z+CELL)-sample(time,x,z-CELL))
    const size=Math.hypot(out.x,out.z)
    return size>1e-4?out.multiplyScalar(1/size):out.set(this.dx,0,this.dz)
  }
  fill(b,value){
    const i0=Math.max(1,Math.ceil((b.x-b.w*.5-left)/CELL-.5)),i1=Math.min(nx-2,Math.floor((b.x+b.w*.5-left)/CELL-.5))
    const j0=Math.max(1,Math.ceil((b.z-b.d*.5-top)/CELL-.5)),j1=Math.min(nz-2,Math.floor((b.z+b.d*.5-top)/CELL-.5))
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)this.solid[j*nx+i]=value
    for(let j=Math.max(0,j0-2);j<=Math.min(nz-1,j1+2);j++)for(let i=Math.max(0,i0-2);i<=Math.min(nx-1,i1+2);i++)this.near[j*nx+i]=1
    return [i0,i1,j0,j1]
  }

  // Spread over the seconds in which the sirens sound. Returns true once the
  // whole field is there.
  advance(rows){
    if(this.ready)return true
    for(let i=0;i<rows;i++)if(this.work.next().done){
      this.work=null
      this.cost=null
      this.ready=true
      this.revision++
      return true
    }
    return false
  }
  *solve(){
    for(let j=0;j<nz;j++){
      this.prepare(j)
      yield
      // The heights of the open country take longer to read.
      if(top+j*CELL<NATURE.bottom)yield
    }
    // With the wave first: that is nearly the whole answer. The sweeps against
    // it fill what lies behind corners.
    const {dx,dz}=this,runs=dz?[[1,dz],[-1,dz],[1,-dz],[-1,-dz]]:[[dx,1],[dx,-1],[-dx,1],[-dx,-1]]
    for(let round=0;round<2;round++)for(const [di,dj] of runs)
      for(let k=1;k<nz-1;k++){this.sweep(dj>0?k:nz-1-k,di);yield}
    for(let j=1;j<nz-1;j++){this.measure(j);yield}
    const copy=this.gain.slice()
    yield
    for(let j=1;j<nz-1;j++){this.soften(j,copy);yield}
    for(let j=1;j<nz-1;j++){this.face(j);yield}
  }
  prepare(j){
    const {solid,near,cost,time,land,dx,dz}=this,z=top+(j+.5)*CELL
    for(let i=0,n=j*nx;i<nx;i++,n++){
      const s=(left+(i+.5)*CELL)*dx+z*dz-this.start,edge=i===0||j===0||i===nx-1||j===nz-1
      const pace=s<-NEAR||s>PAST?FAST:SPEED
      time[n]=edge?arrivalAlong(s):NEVER
      land[n]=shoreward(left+(i+.5)*CELL,z)
      cost[n]=CELL/(solid[n]||isHill(left+(i+.5)*CELL,z)?SEEP:edge||!near[n]?pace:pace*NARROW)
    }
  }
  sweep(j,di){
    const {time,cost}=this
    for(let k=1,n=j*nx+(di>0?1:nx-2);k<nx-1;k++,n+=di){
      const a=Math.min(time[n-1],time[n+1]),b=Math.min(time[n-nx],time[n+nx]),f=cost[n],gap=Math.abs(a-b)
      const t=gap>=f?Math.min(a,b)+f:(a+b+Math.sqrt(2*f*f-gap*gap))*.5
      if(t<time[n])time[n]=t
    }
  }
  // What has turned round a corner has lost height, streets are lower than
  // open ground, and in front of a wall the water piles up. Far behind the
  // player it has spent most of its force.
  measure(j){
    const {time,gain,solid,near,dx,dz}=this
    for(let i=1,n=j*nx+1;i<nx-1;i++,n++){
      if(solid[n]){gain[n]=0;continue}
      const x=time[n+1]-time[n-1],z=time[n+nx]-time[n-nx],size=Math.hypot(x,z)||1
      const on=clamp((x*dx+z*dz)/size,-.2,1),s=this.along(left+(i+.5)*CELL,top+(j+.5)*CELL)
      const wall=solid[n+dx+dz*nx]?1.22:1
      gain[n]=(.36+.64*on)*(near[n]?.98:1.05)*wall*(1-.4*smooth(PAST,PAST+800,s))
    }
  }
  soften(j,copy){
    const {gain,solid}=this
    for(let i=1,n=j*nx+1;i<nx-1;i++,n++){
      if(solid[n])continue
      let sum=copy[n]*2,weight=2
      for(const m of [n-1,n+1,n-nx,n+nx])if(!solid[m]){sum+=copy[m];weight++}
      gain[n]=sum/weight
    }
  }
  // Facades stand somewhere inside the outer cells of a building. These take
  // over from the street, so the surface meets the wall level.
  face(j){
    const {solid}=this
    for(let i=1,n=j*nx+1;i<nx-1;i++,n++)if(solid[n]===1)this.adopt(n,0)||(this.gain[n]=.45)
  }
  adopt(n,open){
    const {solid,time,gain}=this
    let sum=0,most=0,count=0
    for(let b=-nx;b<=nx;b+=nx)for(let a=-1;a<=1;a++){
      if(solid[n+a+b]!==open)continue
      const near=a&&b?.35:1
      sum+=time[n+a+b]*near
      most+=gain[n+a+b]*near
      count+=near
    }
    if(!count)return false
    time[n]=sum/count+.05
    gain[n]=most/count
    return true
  }
  // The same for the graphics card. Seconds are counted from the plain wave:
  // half a float is not exact enough for the whole.
  picture(){
    const {time,gain,land,dx,dz}=this,data=new Float32Array(COUNT*4)
    for(let j=0,n=0;j<nz;j++)for(let i=0;i<nx;i++,n++){
      const x=left+(i+.5)*CELL,z=top+(j+.5)*CELL
      data[n*4]=time[n]-arrivalAlong(x*dx+z*dz-this.start)
      data[n*4+1]=gain[n]
      data[n*4+2]=land[n]
    }
    return data
  }
  // Fallen buildings let the water through: their ground takes over from
  // what surrounds it, ring by ring.
  collapse(b){
    if(!this.towers.delete(b))return
    const [i0,i1,j0,j1]=this.fill(b,this.ready?2:0)
    if(!this.ready)return
    for(let ring=0;ring<8;ring++){
      const reached=[]
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
        const n=j*nx+i
        if(this.solid[n]===2&&this.adopt(n,0))reached.push(n)
      }
      for(const n of reached)this.solid[n]=0
      if(!reached.length)break
    }
    this.revision++
  }
}
