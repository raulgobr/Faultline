import {vec,quat,UP,clamp} from './common.js'
import {MOOD,begin,interrupt} from './crowd-mood.js'
import {tile,cell} from './crowd-grid.js'
import {treat} from './crew-duty.js'

// How the two paramedics of an ambulance get about: the places around their
// vehicle, the way from one to the next, its rear doors, and their bags.
const {TREATING}=MOOD
// Metres in the frame of the ambulance: x to its right, z to the rear.
export const HALF=3.3,BEHIND=HALF+1.15
export const WIDE=1.92 // how far a door opens
const SWING=2.6,CARE=5.5,RUN=3.9
// Whoever has got nowhere for so many seconds squeezes through for a while.
const HELD=1.7,SQUEEZE=1.5
// Metres that they keep from the side of a car at the very least, a little
// less where it is narrow, and how fast they make way.
const BODY=.18,NARROW=.05,ASIDE=4.2,WALLED=.6,PAST=.15
// Metres that they go round a corner to somebody.
const ROUND=60
const RIGHT=vec(1,0,0)
const WALL={tower:true,ruin:true,ground:true}
const spot=vec(),from=vec(),ahead=vec(),corner=vec(),inverse=quat()
export const sq=(x,z)=>x*x+z*z
export const smooth=t=>t*t*(3-2*t)

// They slow down over the last metre to a goal, so behind one that moves away
// at `speed` they stay back this far. Whoever keeps up aims ahead by as much.
const START=.4,CHASE=2.6
export const lag=speed=>Math.max(0,(speed-START)/CHASE)
const goal=()=>({p:vec(),pace:0,near:.3,act:0,look:vec(),touch:false})
export const near=(a,g,more=.12)=>sq(a.p.x-g.p.x,a.p.z-g.p.z)<(g.near+more)**2

export class Team{
  constructor(medics,u){
    this.medics=medics
    this.arena=medics.arena
    this.u=u
    this.lead=this.mate=null
    this.leadGoal=goal()
    this.mateGoal=goal()
    this.guestGoal=goal()
    this.result=0
    this.bags=[]
    this.open=false
    this.angle=0
    // Which way the vehicle points, level even if that is not.
    this.frame=quat()
  }
  get crowd(){return this.arena.crowd}

  face(){
    const {x,y,z,w}=this.u.q
    this.frame.setFromAxisAngle(UP,Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y)))
  }
  at(x,z,out=spot){return out.set(x,0,z).applyQuaternion(this.frame).add(this.u.p)}
  // `touch`: right up to it, without the distance that people keep from things.
  go(g,p,pace,close,act=0,look=null,touch=false){
    g.p.set(p.x,0,p.z)
    g.pace=pace
    g.near=close
    g.act=act
    g.touch=touch
    if(look)g.look.set(look.x,.3,look.z)
    return g
  }
  stand(a,g){this.go(g,a.p,0,9)}
  // A wall in between means a long way round. One street corner is fine, if
  // both streets are open up to there. They slide along the wall to it.
  sees(p){
    const a=this.lead.p
    if(this.clear(a,p))return true
    if(Math.abs(p.x-a.x)+Math.abs(p.z-a.z)>ROUND)return false
    return this.clear(a,corner.set(a.x,p.y,p.z))&&this.clear(corner,p)||
      this.clear(a,corner.set(p.x,p.y,a.z))&&this.clear(corner,p)
  }
  clear(a,p){
    from.copy(a).y+=1.1
    ahead.set(p.x-from.x,p.y+.5-from.y,p.z-from.z)
    const d=ahead.length()
    if(d<1.5)return true
    const hit=this.arena.physics?.ray?.(from,ahead.multiplyScalar(1/d),d-.7,this.u,true)
    return !hit||!WALL[hit.obj?.kind]
  }
  // Nobody can stand inside a building or right against its wall.
  free(p){
    const block=this.crowd.blocks?.get(cell(p.x,p.z))
    if(block)for(const b of block.towers)
      if(b.rows.length&&Math.abs(p.x-b.x)<b.w*.5+WALLED&&Math.abs(p.z-b.z)<b.d*.5+WALLED)return false
    return true
  }

  // Called for each of them from the crowd, on every step.
  steer(a,dt,wish){
    if(a===this.lead&&a.partner&&this.job===this.tend&&!this.hiding){
      const {p}=a.partner
      this.result||=treat(this.crowd,a,dt,wish,CARE,RUN)
      if(wish.lengthSq())this.walkTo(a,p,RUN,false,dt,wish)
      return
    }
    const g=a===this.lead?this.leadGoal:a===this.mate?this.mateGoal:a===this.guest?this.guestGoal:null
    // The first one out waits at the door for the other one.
    if(!g){wish.set(0,0,0);return}
    const d=Math.sqrt(sq(g.p.x-a.p.x,g.p.z-a.p.z))
    if(d<=g.near){
      wish.set(0,0,0)
      a.stall=0
      if(g.act&&a.act!==g.act)begin(a,g.act,1,g.look)
      return
    }
    if(a.act)interrupt(a)
    this.walkTo(a,g.p,Math.min(g.pace,START+CHASE*d),g.touch,dt,wish)
  }
  walkTo(a,p,pace,touch,dt,wish){
    const {crowd}=this
    this.skirt(a.p,p,this.around(a.p,p,wish).setLength(pace),pace)
    // With a goal they also find the way round cars, see crowd-avoid.js.
    a.goal=p
    if(sq(a.p.x-a.heldX,a.p.z-a.heldZ)>.36){
      a.stall=0
      a.heldX=a.p.x
      a.heldZ=a.p.z
    }else if((a.stall+=dt)>HELD){
      a.stall=0
      a.squeeze=crowd.time+SQUEEZE
    }
    const wide=!touch&&a.squeeze<=crowd.time
    if(wide)crowd.avoid(a,wish,false)
    wish.clampLength(0,4)
    this.clearCars(a.p,wide?BODY:NARROW,ASIDE*dt)
  }
  // Whoever pushes against a wall only creeps along it. Along it at full pace
  // they get to the corner, and round it. To somebody who lies close beside the
  // next wall they have to go past the corner first.
  skirt(p,to,wish,pace){
    const block=this.crowd.blocks?.get(cell(p.x,p.z))
    if(block)for(const b of block.towers){
      const dx=p.x-b.x,dz=p.z-b.z,x=b.w*.5+WALLED-Math.abs(dx),z=b.d*.5+WALLED-Math.abs(dz)
      if(x<=0||z<=0||!b.rows.length)continue
      const side=x<z,gx=to.x-b.x,gz=to.z-b.z
      if(side?dx*wish.x>=0:dz*wish.z>=0)continue
      let left=side?to.z-p.z:to.x-p.x
      if(side){
        const reach=b.d*.5+WALLED
        if(Math.abs(gx)<b.w*.5&&Math.abs(gz)<reach)left=Math.sign(gz)*(reach+PAST)-dz
      }else{
        const reach=b.w*.5+WALLED
        if(Math.abs(gz)<b.d*.5&&Math.abs(gx)<reach)left=Math.sign(gx)*(reach+PAST)-dx
      }
      const along=Math.sign(left)*Math.min(pace,CHASE*Math.abs(left))
      wish.set(side?0:along,0,side?along:0)
    }
  }
  // Whoever is in a hurry cuts the flank of a car, and what is towed cuts every
  // corner. Out of there by no more than `most` metres at a time.
  clearCars(p,room,most){
    const {road,bins}=this.crowd,list=road.around(p),bin=bins.get(tile(p.x,p.z))
    if(list)for(let i=0;i<list.length;i++)if(road.noticed(list[i],p))giveWay(p,road.cars[list[i]],room,most)
    if(bin)for(let i=bin.movers;i<bin.length;i++)giveWay(p,bin[i],room,most)
  }
  // The straight way, or first to a corner of the ambulance if that is where
  // the straight way leads through.
  around(p,to,wish){
    const {u,frame}=this
    inverse.copy(frame).invert()
    from.set(p.x-u.p.x,0,p.z-u.p.z).applyQuaternion(inverse)
    ahead.set(to.x-u.p.x,0,to.z-u.p.z).applyQuaternion(inverse)
    if(crosses(from,ahead)){
      const side=Math.abs(from.x-1.95)+Math.abs(ahead.x-1.95)<Math.abs(from.x+1.95)+Math.abs(ahead.x+1.95)?1.95:-1.95
      const end=Math.abs(from.x)<1.6?from.z:ahead.z
      ahead.set(side,0,Math.sign(end||1)*(HALF+.7))
    }
    return wish.subVectors(ahead,from).applyQuaternion(frame).setY(0)
  }
  // In at a door, which takes a moment. True once they are inside.
  climbIn(a,dt){
    a.coverage=Math.max(0,a.coverage-dt*3.2)
    if(a.coverage)return false
    this.leaveStreet(a)
    return true
  }
  // Out of the crowd and into the vehicle.
  leaveStreet(a){
    a.goal=null
    const i=this.crowd.people.indexOf(a)
    if(i>=0)this.crowd.remove(i)
    const bag=this.bags.findIndex(b=>b.a===a)
    if(bag>=0)this.medics.drop(this.bags.splice(bag,1)[0].bag)
  }

  swing(dt){
    const want=this.open?WIDE:0
    if(this.angle===want||!this.u.rear)return
    this.angle+=clamp(want-this.angle,-SWING*dt,SWING*dt)
    for(const door of this.u.rear)door.rotation.setFromAxisAngle(UP,door.side*this.angle)
  }
  // On the back while they walk, beside them on the ground while they kneel.
  carryBags(dt){
    for(const item of this.bags){
      const {a,bag}=item,{face:f,p}=a,size=a.style.size
      item.put=clamp(item.put+(a.act===TREATING&&a.speed<.5?4:-4)*dt,0,1)
      const s=smooth(item.put)
      // Its base lies against the back, and stands on the ground later on.
      bag.p.set(p.x-f.x*.13*size,p.y+1.2*size,p.z-f.z*.13*size)
      if(s)bag.p.lerp(spot.set(p.x-f.z*.52+f.x*.2,p.y,p.z+f.x*.52+f.z*.2),s)
      bag.q.setFromAxisAngle(UP,Math.atan2(f.x,f.z)).multiply(inverse.setFromAxisAngle(RIGHT,(s-1)*Math.PI/2))
    }
  }
}

function giveWay(p,car,room,most){
  if(car.p.y-car.s.y*.5>1.4)return
  const {q}=car,c=1-2*q.y*q.y,s=2*q.w*q.y,dx=p.x-car.p.x,dz=p.z-car.p.z
  const x=dx*c-dz*s,z=dx*s+dz*c,wide=car.s.x*.5+room-Math.abs(x),long=car.s.z*.5+room-Math.abs(z)
  if(wide<=0||long<=0)return
  const across=wide<long,k=Math.min(most,across?wide:long)*Math.sign(across?x:z)
  p.x+=across?k*c:k*s
  p.z+=across?-k*s:k*c
}

// Does the straight line between two places run through the vehicle? Every
// pair of parallel sides leaves the stretch of it from `enters` to `exits`.
let enters=0,exits=1
function between(p,d,m){
  if(Math.abs(d)<1e-6){
    if(Math.abs(p)>=m)exits=-1
    return
  }
  const u=(-m-p)/d,v=(m-p)/d
  enters=Math.max(enters,Math.min(u,v))
  exits=Math.min(exits,Math.max(u,v))
}
function crosses(a,b){
  enters=0
  exits=1
  between(a.x,b.x-a.x,1.45)
  between(a.z,b.z-a.z,HALF+.35)
  return enters<exits
}
