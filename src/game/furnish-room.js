import {TAU} from './common.js'

// One room while it is being furnished: what stands where, and what has to
// stay clear. Sides count as in floor-plan.js: 0 faces +z, 1 +x, 2 -z, 3 -x.
// Rectangles are [x0,x1,z0,z1] in the world.
const INWARD=[TAU/2,-TAU/4,0,TAU/4]
const DOOR_DEPTH=1.05,LANE=.96
const overlap=(a,b)=>a[0]<b[1]-.005&&a[1]>b[0]+.005&&a[2]<b[3]-.005&&a[3]>b[2]+.005
const grown=(a,m)=>[a[0]-m,a[1]+m,a[2]-m,a[3]+m]

export class Room{
  constructor(kit,r,pillars,rng){
    Object.assign(this,{kit,r,rng,x:(r.x0+r.x1)/2,z:(r.z0+r.z1)/2,w:r.x1-r.x0,d:r.z1-r.z0,taken:[],clear:[]})
    for(const {p,dir,width,open} of r.doors){
      const half=Math.min(open?1.7:9,Math.max(LANE,width+.1))/2,x=p.x-dir.x*DOOR_DEPTH,z=p.z-dir.z*DOOR_DEPTH
      this.clear.push(dir.x?[Math.min(p.x,x),Math.max(p.x,x),p.z-half,p.z+half]:[p.x-half,p.x+half,Math.min(p.z,z),Math.max(p.z,z)])
    }
    this.taken.push(...r.leaves??[])
    for(const {x,z,w} of pillars)this.taken.push([x-w/2,x+w/2,z-w/2,z+w/2])
  }
  get area(){return this.w*this.d}
  long(){return this.w>=this.d}
  length(side){return side%2?this.d:this.w}
  depth(side){return side%2?this.w:this.d}
  hasWindow(side){return this.r.windows.includes(side)}
  doorOn(side){return this.r.doors.some(d=>[d.dir.z>0,d.dir.x>0,d.dir.z<0,d.dir.x<0][side])}
  openTo(side){return this.r.doors.some(d=>d.open&&[d.dir.z>0,d.dir.x>0,d.dir.z<0,d.dir.x<0][side])}
  // Sides in the order in which a big piece would want them: a long solid
  // wall first, then one with a door, then the windows.
  walls({windows=false}={}){
    return [0,1,2,3].filter(s=>!this.openTo(s)&&(windows||!this.hasWindow(s)))
      .sort((a,b)=>this.doorOn(a)-this.doorOn(b)||this.length(b)-this.length(a))
  }
  // Ground covered by something w wide and d deep against a wall.
  strip(side,along,w,d,off=0){
    const {r}=this,a=(side%2?this.z:this.x)+along
    if(side===0)return [a-w/2,a+w/2,r.z1-off-d,r.z1-off]
    if(side===2)return [a-w/2,a+w/2,r.z0+off,r.z0+off+d]
    if(side===1)return [r.x1-off-d,r.x1-off,a-w/2,a+w/2]
    return [r.x0+off,r.x0+off+d,a-w/2,a+w/2]
  }
  isFree(box,gap=0){
    const wide=gap?grown(box,gap):box,{r}=this
    if(box[0]<r.x0-.01||box[1]>r.x1+.01||box[2]<r.z0-.01||box[3]>r.z1+.01)return false
    return !this.clear.some(c=>overlap(box,c))&&!this.taken.some(t=>overlap(wide,t))
  }
  // Where along a wall w times d still fits, nearest to `want`. Null if not.
  slot(side,w,d,want=0,off=0){
    const room=(this.length(side)-w)/2
    if(room<0)return null
    for(let shift=0;shift<=room*2;shift+=.1)for(const a of shift?[want-shift,want+shift]:[want]){
      if(Math.abs(a)<=room+1e-6&&this.isFree(this.strip(side,a,w,d,off)))return a
    }
    return null
  }
  // Put something against a wall. `draw` works in a frame on the wall line
  // with +z into the room. `front` stays free so that one can stand there.
  against(side,w,d,draw,{want=0,h=.8,front=.75,off=0,solid=true}={}){
    const along=this.slot(side,w,d,want,off)
    if(along===null)return false
    this.set(side,along,w,d,{off,front})
    this.kit.whole(k=>{
      draw(k)
      if(solid)k.solid(0,h/2,d/2,w,h,d)
    })
    return true
  }
  set(side,along,w,d,{off=0,front=0}={}){
    this.taken.push(this.strip(side,along,w,d,off))
    if(front)this.clear.push(this.strip(side,along,w,front,off+d))
    const {r}=this,at=(side%2?this.z:this.x)+along
    this.kit.at(side===1?r.x1-off:side===3?r.x0+off:at,side===0?r.z1-off:side===2?r.z0+off:at,INWARD[side])
  }
  // The same on the first wall that has room for it.
  somewhere(w,d,draw,options={}){
    return this.walls(options).some(side=>this.against(side,w,d,draw,options))
  }
  // Something in the middle of the floor. w and d count before turning.
  island(x,z,w,d,turn,draw,{h=.75,gap=.92,solid=true}={}){
    const quarter=Math.round(turn/(TAU/4))%2,a=(quarter?d:w)/2,c=(quarter?w:d)/2,box=[x-a,x+a,z-c,z+c]
    if(!this.isFree(box,gap))return false
    this.taken.push(box)
    this.kit.at(x,z,turn).whole(k=>{
      draw(k)
      if(solid)k.solid(0,h/2,0,w,h,d)
    })
    return true
  }
  // Corners away from the doors, for plants and lamps.
  corner(size,draw,h=1,solid=false){
    const {r}=this,m=size/2+.06
    const list=[[r.x0+m,r.z0+m],[r.x1-m,r.z1-m],[r.x0+m,r.z1-m],[r.x1-m,r.z0+m]],first=Math.floor(this.rng()*4)
    for(let i=0;i<4;i++){
      const [x,z]=list[(first+i)%4],box=[x-size/2,x+size/2,z-size/2,z+size/2]
      if(!this.isFree(box))continue
      this.taken.push(box)
      this.kit.at(x,z,Math.atan2(this.x-x,this.z-z)).whole(k=>{
        draw(k)
        if(solid)k.solid(0,h/2,0,size,h,size)
      })
      return true
    }
    return false
  }
}
