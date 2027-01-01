import {vec} from './common.js'
import {KINDS,BIRD,SITS,COAT} from './birds-kinds.js'
import {loaded} from './close-ups.js'

// What is left of a bird that was hit: a small body that tumbles down and a few
// feathers that take their time. No points and no blood.
const {sin,cos,sqrt,max,min,PI}=Math
const BODIES=16,PLUMES=96,G=9.8
const LIES=22,FEATHER=11            // seconds until a body and a feather are gone
const EMPTY=100
const floats=n=>new Float32Array(n)
const list=(n,...names)=>Object.fromEntries(names.map(name=>[name,floats(n)]))
const push=vec()

export class Fallen{
  constructor(birds){
    this.birds=birds
    this.bodies=list(BODIES,'x','y','z','vx','vy','vz','yaw','pitch','roll','spin','age','floor','size','kind','coat')
    this.plumes=list(PLUMES,'x','y','z','vx','vy','vz','turn','swing','age','floor','size','kind','coat')
    this.bodies.age.fill(1e9)
    this.plumes.age.fill(1e9)
    this.nextBody=this.nextPlume=0
    this.busy=0                // steps until there is nothing left to move
  }
  // Bird i is hit, `push` is what it takes along.
  take(i,vx,vy,vz){
    const {pool}=this.birds,b=this.bodies,n=this.nextBody=(this.nextBody+1)%BODIES
    b.x[n]=pool.x[i];b.y[n]=pool.y[i]+.05;b.z[n]=pool.z[i]
    b.vx[n]=pool.vx[i]*.7+vx;b.vy[n]=pool.vy[i]*.4+vy;b.vz[n]=pool.vz[i]*.7+vz
    b.yaw[n]=pool.yaw[i];b.pitch[n]=pool.pitch[i];b.roll[n]=pool.roll[i]
    b.spin[n]=(pool.dice()-.5)*14
    b.age[n]=0
    b.floor[n]=this.ground(b.x[n],b.y[n],b.z[n])
    b.size[n]=pool.size[i];b.kind[n]=pool.kind[i];b.coat[n]=pool.coat[i]
    for(let k=0;k<6;k++)this.pluck(b.x[n],b.y[n],b.z[n],b.vx[n]*.35,b.vz[n]*.35,b.floor[n],b.size[n],b.kind[n],b.coat[n])
    const {place}=pool.flocks[pool.flock[i]]
    pool.lose(i)
    // Where the last one was shot nobody comes for a while.
    if(place&&!place.flock)place.quiet=max(place.quiet,this.birds.arena.time+EMPTY)
    this.busy=1
  }
  pluck(x,y,z,vx,vz,floor,size,kind,coat){
    const {pool}=this.birds,a=this.plumes,n=this.nextPlume=(this.nextPlume+1)%PLUMES,r=()=>pool.dice()-.5
    a.x[n]=x+r()*.2;a.y[n]=y+r()*.2;a.z[n]=z+r()*.2
    a.vx[n]=vx+r()*3;a.vy[n]=r()*2.4+.6;a.vz[n]=vz+r()*3
    a.turn[n]=pool.dice()*PI*2;a.swing[n]=pool.dice()*PI*2
    a.age[n]=0;a.floor[n]=floor+.012;a.kind[n]=kind;a.coat[n]=coat
    a.size[n]=size*KINDS[kind].legs[3]*(55+pool.dice()*45)
    this.busy=1
  }
  // The first solid thing below, asked once per bird that falls.
  ground(x,y,z){
    const {physics}=this.birds.arena
    let floor=this.birds.places.floors.at(x,z)
    if(physics?.ray){
      const hit=physics.ray(push.set(x,y,z).clone(),down,120)
      if(hit&&hit.p.y>floor)floor=hit.p.y
    }
    return floor
  }
  step(dt){
    if(!this.busy)return
    this.busy=0
    const wind=this.birds.arena.weather?.wind,wx=wind?.x??0,wz=wind?.z??0,b=this.bodies,a=this.plumes
    for(let n=0;n<BODIES;n++){
      if((b.age[n]+=dt)>LIES)continue
      this.busy=1
      if(b.vy[n]===0&&b.y[n]<=b.floor[n]+.001)continue
      b.vy[n]-=G*dt
      const drag=1-min(.9,.55*dt)
      b.vx[n]*=drag;b.vz[n]*=drag;b.vy[n]*=1-min(.9,.28*dt)
      b.x[n]+=b.vx[n]*dt;b.y[n]+=b.vy[n]*dt;b.z[n]+=b.vz[n]*dt
      b.roll[n]+=b.spin[n]*dt;b.pitch[n]+=b.spin[n]*.4*dt
      const rest=b.floor[n]+KINDS[b.kind[n]].joint[0]*b.size[n]
      if(b.y[n]<rest){
        b.y[n]=rest
        if(b.vy[n]<-2.2){b.vy[n]*=-.22;b.vx[n]*=.4;b.vz[n]*=.4;b.spin[n]*=.3}
        else{
          b.vx[n]=b.vy[n]=b.vz[n]=0
          b.floor[n]=rest
          // On its back or on its side.
          b.pitch[n]=.05;b.roll[n]=b.roll[n]>0?2.7:-2.2
        }
      }
    }
    for(let n=0;n<PLUMES;n++){
      if((a.age[n]+=dt)>FEATHER)continue
      this.busy=1
      if(a.y[n]<=a.floor[n])continue
      const s=a.swing[n]+=dt*4.4,drag=min(1,3.2*dt)
      // A feather slides from side to side while it sinks.
      a.vx[n]+=(wx*.6+cos(a.turn[n])*sin(s)*.9-a.vx[n])*drag
      a.vz[n]+=(wz*.6+sin(a.turn[n])*sin(s)*.9-a.vz[n])*drag
      a.vy[n]+=(-.62-.3*cos(s*2)-a.vy[n])*drag
      a.turn[n]+=dt*.7
      a.x[n]+=a.vx[n]*dt;a.y[n]=max(a.floor[n],a.y[n]+a.vy[n]*dt);a.z[n]+=a.vz[n]*dt
    }
  }
  draw(scene){
    if(!this.busy||!loaded.names.has('birdFeather'))return
    const {eye}=scene,b=this.bodies,a=this.plumes
    for(let n=0;n<BODIES;n++){
      const left=LIES-b.age[n]
      if(left<=0||!scene.visible(b.x[n]-eye.x,b.y[n]-eye.y,b.z[n]-eye.z,1))continue
      const near=(b.x[n]-eye.x)**2+(b.z[n]-eye.z)**2<900,k=b.kind[n]
      put(scene,KINDS[k].shape+(near?'+':''),b.x[n],b.y[n],b.z[n],b.size[n]*min(1,left),k+COAT*b.coat[n],b.yaw[n],b.pitch[n],b.roll[n],1.9,.5,.95,.25)
    }
    for(let n=0;n<PLUMES;n++){
      const left=FEATHER-a.age[n],dx=a.x[n]-eye.x,dy=a.y[n]-eye.y,dz=a.z[n]-eye.z
      if(left<=0||dx*dx+dz*dz>2500||!scene.visible(dx,dy,dz,.2))continue
      const lies=a.y[n]<=a.floor[n]
      put(scene,'birdFeather',a.x[n],a.y[n],a.z[n],a.size[n]*min(1,left),a.kind[n]+SITS+COAT*a.coat[n],a.turn[n],lies?0:.5*sin(a.swing[n]),lies?0:.6*cos(a.swing[n]*.7),0,0,0,.5)
    }
  }
}
const down=vec(0,-1,0)
function put(scene,shape,x,y,z,size,param,yaw,pitch,roll,r,g,b,w){
  const to=scene.moving.list(shape),at=to.extend(1),a=to.array
  const cy=cos(yaw*.5),sy=sin(yaw*.5),cx=cos(pitch*.5),sx=sin(pitch*.5),cz=cos(roll*.5),sz=sin(roll*.5)
  a[at]=x;a[at+1]=y;a[at+2]=z;a[at+3]=param
  a[at+4]=a[at+5]=a[at+6]=size;a[at+7]=BIRD
  a[at+8]=cy*sx*cz+sy*cx*sz;a[at+9]=sy*cx*cz-cy*sx*sz;a[at+10]=cy*cx*sz-sy*sx*cz;a[at+11]=cy*cx*cz+sy*sx*sz
  a[at+12]=r;a[at+13]=g;a[at+14]=b;a[at+15]=w
}

// Shots and blasts among the birds. A pellet or a round takes one that is in its way.
const CONE=.05,RANGE=170
export function shot(birds,p,dir,wide=false){
  if(!p||!dir)return 0
  const {pool,fallen}=birds
  let hits=0
  for(let i=pool.top-1;i>=0&&hits<4;i--){
    if(!pool.state[i])continue
    const dx=pool.x[i]-p.x,dy=pool.y[i]+.08-p.y,dz=pool.z[i]-p.z,along=dx*dir.x+dy*dir.y+dz*dir.z
    if(along<.5||along>(wide?42:RANGE))continue
    const ox=dx-dir.x*along,oy=dy-dir.y*along,oz=dz-dir.z*along,off=sqrt(ox*ox+oy*oy+oz*oz)
    if(off>KINDS[pool.kind[i]].joint[0]*2.4+.03+(wide?along*CONE:0)||wide&&pool.dice()>1.25-along/42)continue
    fallen.take(i,dir.x*3.5,dir.y*3.5+.8,dir.z*3.5)
    hits++
  }
  return hits
}
export function burst(birds,p,radius){
  if(!p)return 0
  const {pool,fallen}=birds,deadly=radius*.62,reach=radius*3
  let hits=0
  for(let i=pool.top-1;i>=0;i--){
    if(!pool.state[i])continue
    const dx=pool.x[i]-p.x,dy=pool.y[i]-p.y,dz=pool.z[i]-p.z,d=sqrt(dx*dx+dy*dy+dz*dz)||1
    if(d<deadly&&hits<BODIES){
      const v=min(16,radius*2)*(1-d/deadly*.6)
      fallen.take(i,dx/d*v,dy/d*v+3,dz/d*v)
      hits++
    }else if(d<reach&&pool.state[i]>1){
      // The others are thrown about.
      const v=(1-d/reach)*9
      pool.vx[i]+=dx/d*v;pool.vy[i]+=dy/d*v;pool.vz[i]+=dz/d*v
    }
  }
  return hits
}
