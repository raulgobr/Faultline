import {KINDS} from './birds-kinds.js'

// All birds near the player as flat lists of numbers: nothing is made or thrown
// away while they fly. A bird is an index into these lists. A flock is one of a few
// objects that are used again and again.
export const POOL=320,FLOCKS=26,CREW=200,NEAR=6
// What a bird does: nobody, on its feet, in the air, coming down to its own spot.
export const GONE=0,REST=1,FLY=2,LAND=3
// What it does on its feet.
export const STAND=0,PECK=1,WALK=2,LOOK=3
const floats=['x','y','z','vx','vy','vz','ax','ay','az','yaw','pitch','roll','phase','beat','drawn','brake','down','turn','wait','since','sx','sy','sz','tx','ty','tz','size','face','low']

export class Pool{
  constructor(){
    for(const name of floats)this[name]=new Float32Array(POOL)
    this.kind=new Uint8Array(POOL)
    this.coat=new Uint8Array(POOL)
    this.state=new Uint8Array(POOL)
    this.act=new Uint8Array(POOL)
    this.hop=new Uint8Array(POOL)
    this.flock=new Int16Array(POOL).fill(-1)
    this.near=new Int16Array(POOL*NEAR).fill(-1)
    this.free=Int16Array.from({length:POOL},(_,i)=>POOL-1-i)
    this.left=POOL
    this.top=0                 // nobody at or behind this index
    this.random=1
    this.flocks=Array.from({length:FLOCKS},(_,id)=>new Flock(id))
  }
  get count(){return POOL-this.left}
  // Small numbers of its own, so that the birds never disturb the dice of the city.
  dice(){
    let s=this.random=this.random+0x6d2b79f5|0
    s=Math.imul(s^s>>>15,1|s)
    s=s+Math.imul(s^s>>>7,61|s)^s
    return((s^s>>>14)>>>0)/4294967296
  }
  // A whole number below n. Unlike a fraction it costs no memory where it is not inlined.
  pick(n){
    let s=this.random=this.random+0x6d2b79f5|0
    s=Math.imul(s^s>>>15,1|s)
    s=s+Math.imul(s^s>>>7,61|s)^s
    return((s^s>>>14)>>>2)%n
  }
  gather(){
    for(const f of this.flocks)if(!f.alive){f.clear();f.alive=true;return f}
    return null
  }
  // A bird joins a flock and starts on its feet. -1 when there is no room.
  hatch(flock,x,y,z){
    if(!this.left||flock.count>=CREW)return -1
    const i=this.free[--this.left],k=flock.kind
    if(i>=this.top)this.top=i+1
    this.x[i]=this.tx[i]=x;this.y[i]=this.ty[i]=y;this.z[i]=this.tz[i]=z
    this.vx[i]=this.vy[i]=this.vz[i]=this.ax[i]=this.ay[i]=this.az[i]=0
    this.pitch[i]=this.roll[i]=this.beat[i]=this.drawn[i]=this.brake[i]=this.down[i]=0
    this.turn[i]=.5
    this.low[i]=-1e6           // height of the ground below it, known after its first look
    this.since[i]=9
    this.hop[i]=0
    this.yaw[i]=this.dice()*Math.PI*2
    this.phase[i]=this.dice()*Math.PI*2
    this.wait[i]=this.dice()*2.5
    this.act[i]=STAND
    this.state[i]=REST
    this.kind[i]=k
    this.coat[i]=coatOf(k,this.dice())
    this.size[i]=(KINDS[k].size??1)*(.93+.14*this.dice())
    // Its place in a flying flock, inside a ball.
    let a,b,c
    do{a=this.dice()*2-1;b=this.dice()*2-1;c=this.dice()*2-1}while(a*a+b*b+c*c>1)
    this.sx[i]=a;this.sy[i]=b;this.sz[i]=c
    this.flock[i]=flock.id
    flock.crew[flock.count++]=i
    for(let n=0;n<NEAR;n++)this.near[i*NEAR+n]=-1
    return i
  }
  lose(i){
    const f=this.flocks[this.flock[i]]
    for(let n=0;n<f.count;n++)if(f.crew[n]===i){f.crew[n]=f.crew[--f.count];break}
    this.release(i)
    if(!f.count)this.disperse(f)
  }
  release(i){
    this.state[i]=GONE
    this.flock[i]=-1
    this.free[this.left++]=i
    while(this.top&&this.state[this.top-1]===GONE)this.top--
  }
  disperse(f){
    for(let n=0;n<f.count;n++)this.release(f.crew[n])
    f.count=0
    f.alive=false
    if(f.place?.flock===f)f.place.flock=null
    f.place=null
  }
}
// Pigeons come in four coats, of every four gulls one is young.
const coatOf=(k,r)=>KINDS[k].name==='pigeon'?r<.5?0:r<.76?1:r<.9?2:3:KINDS[k].name==='gull'&&r<.25?1:0

class Flock{
  constructor(id){
    this.id=id
    this.crew=new Int16Array(CREW)
    this.boxes=new Float32Array(12*5)     // towers around it: x, z, half sizes, top
    this.threats=new Float32Array(8*4)    // people and cars that come close: x, z, reach, speed
    this.clear()
  }
  clear(){
    this.alive=false
    this.count=this.kind=this.boxCount=this.threatCount=0
    this.mode='rest'
    this.place=null
    // Where the flock belongs, and the point that it follows in the air.
    this.x=this.y=this.z=0
    this.lx=this.ly=this.lz=this.lvx=this.lvy=this.lvz=0
    this.wide=this.deep=14
    this.high=12
    this.cx=this.cz=0            // middle of the oval that it flies
    this.fx=this.fz=0            // where the last fright came from
    this.floor=-1e9              // how low a leaving flock may sink
    this.nerves=0                // how often it was frightened lately
    this.nextDown=0
    this.angle=0
    this.sense=1
    this.calm=this.lift=0
    this.age=0
    this.spread=2
    this.flying=this.landed=0
    this.follow=null
    this.leaving=false
    this.far=false               // too far away to see how it moves in detail
  }
}
