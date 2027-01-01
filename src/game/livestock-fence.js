import {vec,rot,part,quat,MAT} from './common.js'
import {Batch} from './batches.js'
import {loaded} from './close-ups.js'
import {dice} from './livestock-animal.js'

// Fences of split rails around a pasture. Whole ones lie in one static sector on
// each side of it. What breaks through throws three rails and a post about.
export const BAY=2.75,HIGH=1.18
const GATE=2.2          // half the width of an open gate
const RAILS=[.36,.72,1.06],REACH=330
const SWING={n:[0,1],s:[0,-1],w:[1,0],e:[-1,0]}   // the way into the pasture
const WOOD=[0x8a7a63,0x7d6e58,0x94846d,0x857a68]
const MOST=6            // bays whose rails fly about after one blast
const one=vec(1,1,1)
// Rows of a batch without any size are not seen.
function hide(list,from,n){
  for(let k=from;k<from+n;k++)for(let j=4;j<7;j++)list.array[k*16+j]=0
  list.mark(from,from+n)
}

class Side{
  constructor(fence,name,x0,z0,x1,z1,gate){
    const long=Math.hypot(x1-x0,z1-z0),n=Math.round(long/BAY)
    Object.assign(this,{fence,name,x0,z0,x1,z1,long,n,gate,whole:new Uint8Array(n).fill(1)})
    this.ux=(x1-x0)/long
    this.uz=(z1-z0)/long
    this.bay=long/n
    if(gate!=null)for(let i=0;i<n;i++)if(Math.abs((i+.5)*this.bay-gate)<GATE)this.whole[i]=0
    this.way=this.whole.indexOf(0)     // first bay of the gate
  }
  // The bay in front of a point, or -1.
  at(x,z){
    const i=Math.floor(((x-this.x0)*this.ux+(z-this.z0)*this.uz)/this.bay)
    return i<0||i>=this.n?-1:i
  }
  point(t,out){out.x=this.x0+this.ux*t;out.z=this.z0+this.uz*t;return out}
  open(x,z){const i=this.at(x,z);return i>=0&&!this.whole[i]}
}
export class Fence{
  constructor(arena,{left,right,top,bottom,gate:[side,place],trough},luck){
    this.arena=arena
    this.luck=luck
    this.broken=0
    this.trough=trough
    const gate=(name,from)=>side===name?place-from:null
    this.sides=[new Side(this,'n',left,top,right,top,gate('n',left)),new Side(this,'s',left,bottom,right,bottom,gate('s',left)),
      new Side(this,'w',left,top,left,bottom,gate('w',top)),new Side(this,'e',right,top,right,bottom,gate('e',top))]
    this.made=0            // sides that the renderer has
  }
  height(x,z){return this.arena.streetHeight(vec(x,0,z))}
  // Adds the next side to the sectors of the renderer. False when all are there.
  build(sectors){
    const side=this.sides[this.made]
    if(!side)return false
    this.made++
    sectors.push(this.sector(side))
    return true
  }
  sector(side){
    // Dice of its own: no animal shall behave otherwise because somebody looks.
    const ready=loaded.names.has('livestock-rail'),luck=dice(Math.round(side.x0*31+side.z1*17)),q=quat()
    const batch=new Batch(side.n*3+6),p=vec(),a=vec(),b=vec()
    const post=ready?'livestock-post':'box',rail=ready?'livestock-rail':'box'
    side.rows=[]
    side.posts=[]
    for(let i=0;i<=side.n;i++){
      side.point(i*side.bay,p)
      const y=this.height(p.x,p.z),stands=i<side.n&&side.whole[i]||i>0&&side.whole[i-1]
      side.posts.push(stands?batch.list(post).count:-1)
      if(stands)batch.add(post,vec(p.x,y+(ready?0:HIGH*.5),p.z),ready?one:vec(.13,HIGH,.13),rot(luck.range(-.03,.03),luck.range(0,6),luck.range(-.03,.03)),luck.pick(WOOD),ready?0:MAT.WOOD)
    }
    for(let i=0;i<side.n;i++){
      side.rows.push(batch.list(rail).count)
      if(!side.whole[i])continue
      side.point(i*side.bay,a)
      side.point((i+1)*side.bay,b)
      a.y=this.height(a.x,a.z)
      b.y=this.height(b.x,b.z)
      for(const h of RAILS){
        const up=b.y-a.y+luck.range(-.04,.04)
        q.copy(rot(0,Math.atan2(-side.uz,side.ux))).multiply(rot(0,0,Math.atan2(up,side.bay))).multiply(rot(luck.range(-3,3)))
        batch.add(rail,vec((a.x+b.x)/2,(a.y+b.y)/2+h+luck.range(-.02,.02),(a.z+b.z)/2),ready?vec(Math.hypot(side.bay,up)*1.06,1,1):vec(side.bay,.09,.06),q,luck.pick(WOOD),ready?0:MAT.WOOD)
      }
    }
    if(ready)this.furnish(side,batch)
    side.batch=batch
    side.rail=rail
    side.post=post
    const center=side.point(side.long/2,vec())
    center.y=this.height(center.x,center.z)+1
    return {batch,center,radius:side.long*.5+14,reach:REACH,shadow:true,shade:70}
  }
  // The open gate, and the trough, which stands along the side that it is nearest to.
  furnish(side,batch){
    const [nx,nz]=SWING[side.name],along=rot(0,Math.atan2(-side.uz,side.ux)),p=vec()
    if(side.gate!=null){
      side.point(side.way*side.bay,p)
      p.y=this.height(p.x,p.z)
      side.leaf=true
      batch.add('livestock-gate',p,one,rot(0,Math.atan2(-nz,nx)-.22),0xffffff,0)
    }
    if(!this.trough||side!==this.beside())return
    const [x,z]=this.trough,y=this.height(x,z)
    batch.add('livestock-trough',vec(x,y,z),one,along,0xffffff,0)
    this.arena.physics.solid(vec(x,y+.27,z),vec(2.3,.54,.72),null,along)
  }
  beside(){
    const [x,z]=this.trough,off=s=>Math.abs((x-s.x0)*-s.uz+(z-s.z0)*s.ux)
    return this.sides.reduce((a,b)=>off(b)<off(a)?b:a)
  }
  // The side that somebody at (x,z) who goes along (dx,dz) is about to cross.
  facing(x,z,dx,dz,within){
    const [n,s,w,e]=this.sides
    if(dz<0&&Math.abs(z-n.z0)<within)return n
    if(dz>0&&Math.abs(z-s.z0)<within)return s
    if(dx<0&&Math.abs(x-w.x0)<within)return w
    if(dx>0&&Math.abs(x-e.x0)<within)return e
    return null
  }
  // Breaks the bay in front of a point. Its rails fly along (dx,dz).
  smash(side,x,z,dx,dz,speed){
    const i=side.at(x,z)
    if(i<0||!side.whole[i])return false
    const at=this.shatter(side,i,dx,dz,speed)
    this.arena.emit('snap',vec(at.x,at.y+.8,at.z),1.1,vec(dx,.2,dz))
    return true
  }
  // A blast tears out the bays around it, posts and all. Nobody sees rails fly who
  // is not near.
  blast(p,size,near=true){
    const reach=size*.55,deep=p.y-this.height(p.x,p.z)
    let thrown=0
    for(const side of this.sides){
      const along=(p.x-side.x0)*side.ux+(p.z-side.z0)*side.uz,off=(p.x-side.x0)*side.uz-(p.z-side.z0)*side.ux
      const half=Math.sqrt(reach*reach-off*off-deep*deep)
      if(!(half>0))continue
      for(let i=Math.max(0,Math.round((along-half)/side.bay)),last=Math.min(side.n,Math.round((along+half)/side.bay));i<last;i++){
        if(side.batch){
          for(let k=i;k<i+2;k++)if(side.posts[k]>=0)hide(side.batch.list(side.post),side.posts[k],1)
          if(i===side.way&&side.leaf)hide(side.batch.list('livestock-gate'),0,1)
        }
        if(!side.whole[i])continue
        const t=(i+.5)*side.bay-along,dx=side.ux*t-side.uz*off,dz=side.uz*t+side.ux*off,l=Math.hypot(dx,dz)||1
        this.shatter(side,i,dx/l,dz/l,Math.min(16,size*1.4),near&&thrown<MOST)
        thrown++
      }
    }
    return thrown
  }
  // Takes a bay away and throws its rails, if so many shall lie about.
  shatter(side,i,dx,dz,speed,rails=true){
    side.whole[i]=0
    this.broken++
    const {arena,luck}=this,at=side.point((i+.5)*side.bay,vec()),y=at.y=this.height(at.x,at.z),turn=rot(0,Math.atan2(-side.uz,side.ux))
    if(side.batch){
      const list=side.batch.list(side.rail),from=side.rows[i]
      hide(list,from,(side.rows[i+1]??list.count)-from)
    }
    if(!rails)return at
    const ready=loaded.names.has('livestock-rail')
    for(const h of RAILS){
      const s=vec(side.bay*luck.range(.45,.95),.1,.1),color=luck.pick(WOOD)
      const body={p:vec(at.x+side.ux*luck.range(-.4,.4),y+h,at.z+side.uz*luck.range(-.4,.4)),q:turn.clone(),s,mass:.011,rubble:true,active:true,kind:'rubble',
        parts:[ready?{shape:'livestock-rail',p:vec(),q:quat(),s:vec(s.x,1,1),color,mat:0}:part(0,0,0,s.x,.09,.06,color,MAT.WOOD)]}
      const v=vec(dx,0,dz).multiplyScalar(speed*luck.range(.35,.8))
      v.y=luck.range(.8,2.6)
      arena.addRubble(body,v)
    }
    return at
  }
}
