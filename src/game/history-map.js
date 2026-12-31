import {vec,clamp,TAU} from './common.js'

// A metre per pixel at street level. R is permanent scorch and G is
// settling powder. B and A hold density and incoming direction for sixteen
// slices of the district above it. Every part of the land has a bank of 512²,
// so effects stay put after travel in any direction. The banks follow each
// other in `data` and lie in rows in the texture.
const size=512,half=size/2,tile=size/4
const bankSize=size*size*4
export const ACROSS=4,DOWN=3
// The middle of each bank and the part of the world that is painted from it. The
// shaders choose by the same table, see pastAt() in render/materials/ground.js.
const bank=(x,z,left,right,top,bottom)=>({x,z,left,right,top,bottom})
export const BANKS=[
  bank(0,0,-392,392,-349,349),
  bank(0,-600,-392,392,-800,-349),
  bank(-634,-360,-890,-392,-620,-180),
  bank(-634,0,-890,-392,-180,180),
  bank(-634,360,-890,-392,180,620),
  bank(634,-360,392,890,-620,-180),
  bank(634,0,392,890,-180,180),
  bank(634,360,392,890,180,620),
  bank(-150,634,-392,0,349,890),
  bank(150,634,0,392,349,890),
  bank(-122,-996,-392,56,-1252,-800),
  bank(234,-996,56,490,-1252,-800)
]
// What falls close to the line between two parts goes into both banks, or it
// would end there in a straight edge.
const touches=(b,p,r)=>p.x+r>b.left&&p.x-r<b.right&&p.z+r>b.top&&p.z-r<b.bottom
const SEAM=2               // metres that both banks hold along such a line
const directions=Array.from({length:12},(_,i)=>vec(Math.cos(TAU*i/12),0,Math.sin(TAU*i/12)))
// Seconds between two fading steps. Powder lies for about two minutes until
// wind and tyres have cleared it. Soot stays for good.
const fadeStep=2.9
const still=vec()
const reach=new Float32Array(12),probe=vec()
const radiusIndex=(x,z)=>(Math.round(Math.atan2(z,x)*12/TAU)+12)%12
export class SurfaceHistory{
  constructor(){
    this.size=size
    this.across=ACROSS
    this.down=DOWN
    this.data=new Uint8Array(bankSize*BANKS.length)
    // Counts the changes of each bank, so that only those have to be sent.
    this.versions=new Uint32Array(BANKS.length)
    this.hot=[]
    this.dust=[]
    this.clumps=[]
    this.falls=[]
    this.version=0
    this.nextDust=this.fadeAt=this.phase=0
  }
  scorch(p,r,heat,time){
    r=clamp(r,1,45)
    for(let n=0;n<BANKS.length;n++)if(touches(BANKS[n],p,r))this.burn(n,p,r,heat)
    this.hot.push({x:p.x,z:p.z,r,heat,at:time})
    if(this.hot.length>8)this.hot.shift()
    this.version++
  }
  burn(n,p,r,heat){
    const x=p.x-BANKS[n].x+half,z=p.z-BANKS[n].z+half,inv=1/(r*r)
    const endX=Math.min(size,Math.ceil(x+r)),endZ=Math.min(size,Math.ceil(z+r))
    for(let j=Math.max(0,Math.floor(z-r));j<endZ;j++){
      for(let i=Math.max(0,Math.floor(x-r));i<endX;i++){
        const d=((i+.5-x)**2+(j+.5-z)**2)*inv
        if(d>1)continue
        const k=4*(i+j*size)+n*bankSize
        const edge=clamp(1.05-d*1.41+Math.sin(j*78+i*16.3)*.125,0,1)
        this.data[k]=Math.max(this.data[k],Math.round(heat*213*edge))
      }
    }
    this.versions[n]++
  }
  recent(out,time){
    out.fill(0)
    let offset=0
    for(const a of this.hot){
      const f=clamp(1-(time-a.at)/5,0,1)
      if(!f)continue
      out[offset++]=a.x
      out[offset++]=a.z
      out[offset++]=a.r
      out[offset++]=a.heat*f
    }
  }
  powder(k,amount){
    if(amount<.6)return
    if(!this.data[k])this.dust.push(k)
    this.data[k]=Math.min(239,this.data[k]+Math.round(amount))
  }
  // What water leaves on the ground along one row from west to east, a metre at a
  // time. `thick` tells how much lies at a place.
  silt(z,from,to,thick){
    for(let n=0;n<BANKS.length;n++){
      const b=BANKS[n],j=Math.floor(z-b.z)+half
      if(j<0||j>=size||z<b.top-SEAM||z>b.bottom+SEAM)continue
      const left=Math.max(from,b.left-SEAM,b.x-half),right=Math.min(to,b.right+SEAM,b.x+half)
      if(left>=right)continue
      const row=n*bankSize+4*j*size+1
      for(let x=left;x<right;x++)this.powder(row+4*(Math.floor(x-b.x)+half),thick(x,z))
      this.versions[n]++
    }
    this.version++
  }
  // Something heavy hit the street and threw up powder right there. A large
  // collapse reports hundreds of hits, so only 48 of them wait their turn.
  fall(p,r){
    if(this.falls.length>=48)return
    this.falls.push({p:p.clone(),v:still,size:clamp(r*5.2,15,62),opacity:clamp(r*.17,.45,1.8),age:1,life:4})
  }
  settle(a,physics){
    const {p,v}=a
    const radius=clamp(a.size*(.19+.23*Math.sqrt(a.age/a.life)),2.5,17)
    const energy=(1-a.age/a.life)*a.opacity*24
    if(energy<1.6)return
    probe.copy(p)
    probe.y=Math.max(.5,probe.y)
    // Share radial samples across all affected texels. A facade cuts off
    // deposition behind it while the face struck by the plume retains dust.
    for(let i=0;i<12;i++){
      const hit=physics?.ray?.(probe,directions[i],radius)
      const block=hit&&hit.dist>.025&&Math.abs(hit.normal.y)<.8&&
        (!hit.obj||['ruin','tower','falling','ground'].includes(hit.obj.kind))
      reach[i]=block?hit.dist+.42:radius
    }
    for(let n=0;n<BANKS.length;n++)if(touches(BANKS[n],p,radius))this.coat(n,p,v,radius,energy)
    this.version++
  }
  // Leaves the powder of one cloud in one bank, as far as reach[] lets it go.
  coat(n,p,v,radius,energy){
    const nx=p.x-BANKS[n].x+half,nz=p.z-BANKS[n].z+half
    const dirX=v.x+.38,dirZ=v.z-.13
    const inv=1/Math.max(.1,Math.hypot(dirX,dirZ))
    const wind=Math.round(255*(Math.atan2(dirZ,dirX)/TAU+.5))
    const imprint=(stride,layer,weight)=>{
      const x0=Math.max(0,Math.floor((nx-radius)/stride)),z0=Math.max(0,Math.floor((nz-radius)/stride))
      const x1=Math.min(size/stride,Math.ceil((nx+radius)/stride)),z1=Math.min(size/stride,Math.ceil((nz+radius)/stride))
      const base=n*bankSize+(layer<0?1:4*((layer%4)*tile+Math.floor(layer/4)*tile*size)+2)
      for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
        const x=(i+.5)*stride-nx,z=(j+.5)*stride-nz,d2=x*x+z*z
        if(d2>=radius*radius)continue
        const d=Math.sqrt(d2)
        if(d>reach[radiusIndex(x,z)]+(stride>1?1.39:0))continue
        const forward=clamp((x*dirX+z*dirZ)*inv/radius,-1,1)
        const pattern=(1-d2/(radius*radius))*(.84+.64*forward)
        const k=base+4*(i+j*size)
        this.powder(k,energy*pattern*weight)
        if(layer>=0&&this.data[k])this.data[k+1]=wind
      }
    }
    if(p.y<radius+3)imprint(1,-1,clamp((radius+3-p.y)/radius,0,1))
    const level=clamp((p.y-2)/8,0,15)
    for(let k=Math.max(0,Math.floor(level-1.6));k<=Math.min(15,Math.ceil(level+1.6));k++){
      const weight=1-Math.abs(level-k)/(.86+radius/12)
      if(weight>0)imprint(4,k,weight)
    }
    this.versions[n]++
  }
  update(time,sprites,arena,detail){
    if(time>=this.fadeAt&&this.dust.length){
      let end=0,last=-1
      for(const k of this.dust){
        this.data[k]=Math.max(0,Math.floor(this.data[k]*.967)-1)
        if(this.data[k])this.dust[end++]=k
        const n=Math.floor(k/bankSize)
        if(n!==last)this.versions[last=n]++
      }
      this.dust.length=end
      this.fadeAt=time+fadeStep
      this.version++
    }
    if(time<this.nextDust||!sprites.length&&!this.falls.length)return
    this.nextDust=time+.18
    for(const a of this.falls.splice(0,4))this.settle(a,arena.physics)
    this.clumps.length=0
    for(const a of sprites){
      if(a.heat<0&&a.age>.1&&a.age<a.life*.84&&a.size*a.opacity>3.1)this.clumps.push(a)
    }
    const n=this.clumps.length
    if(!n)return
    const count=Math.min(n,3+detail*2)
    for(let i=0;i<count;i++)this.settle(this.clumps[this.phase++%n],arena.physics)
    this.phase%=n
    this.clumps.length=0
  }
}
