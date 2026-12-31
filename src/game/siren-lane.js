import {PITCH,SIDE,clamp} from './common.js'
import {course} from './corridor.js'
import {laneOffset,outsideLane,streetAt,streetCount,streetsTotal} from './road-course.js'
import {northGrid} from './world.js'

// Emergency vehicles come through the middle of the road, between the two
// directions. Everybody on the streets ahead of one keeps to the right for as
// long as it takes to get past, and nobody drives onto its next junctions.
//
// Metres between the siren and the cars, and how early they hear it.
const MARGIN=.46,NEAR=75,SECONDS=4
// A junction is kept free for this long. After that others may go again, since
// a unit that is stuck must not stop the whole city.
const HOLD=30,HOLD_SECONDS=3.3,PATIENCE=2.5
// No bumper goes further right than this. The parked row begins there.
const KERB=4.42
// The corners of a long vehicle swing out in a bend. Around one, metres before
// and after it, everybody leaves this much more room.
const AROUND=17,SWING=.45

// The player goes where he likes. As long as he points along a street to within
// this cosine and moves at this pace, the street in front of him is cleared.
const STRAIGHT=.9,MOVING=3

const probe={x:0,z:0,fx:0,fz:0,scale:1}
const underWay=u=>!!u.route&&!u.stopped&&u.hp>0&&!u.aboard
// Beyond these the numbers belong to other streets, see streetAt().
const isStreet=(axis,i)=>i<=SIDE&&i>=(axis?northGrid.top:-SIDE)

export class SirenLane{
  constructor(){
    this.streets=Array.from({length:streetsTotal},()=>[])
    this.used=[]
    this.pool=[]
    this.count=0
  }
  mark(axis,line,from,to,width){
    const i=Math.round(line/PITCH)
    // The harbour roads and the causeway carry on the numbers of their street.
    const street=streetAt(axis,i),list=this.streets[street]
    if(!list)return
    const stretch=this.pool[this.count]??={low:0,high:0,width:0}
    this.count++
    stretch.low=Math.min(from,to)
    stretch.high=Math.max(from,to)
    stretch.width=width
    if(!list.length)this.used.push(list)
    list.push(stretch)
  }
  // Called once per step, before anyone decides. `driven` is a vehicle that the
  // player drives with its siren on.
  update(units,grid,driven=null){
    for(const list of this.used)list.length=0
    this.used.length=this.count=0
    if(units)for(const u of units)if(underWay(u))this.clearWay(u,grid)
    if(driven)this.clearStreet(driven,grid)
  }
  clearWay(u,grid){
    const r=u.route,reach=r.travel+NEAR+SECONDS*u.speed
    if(r.legs&&!r.out)for(const leg of r.legs){
      const from=Math.max(leg.from,r.travel-r.half-3),to=Math.min(leg.from+leg.length,reach)
      if(leg.from>reach)break
      if(to<=from)continue
      if(leg.radius){
        this.around(leg,r.width+SWING)
        continue
      }
      const a=from-leg.from,b=to-leg.from,axis=Math.abs(leg.fx)>.5?1:0
      if(axis)this.mark(1,leg.z+(leg.slip&&leg.length<30?leg.nz*leg.slip*.5:0),leg.x+leg.fx*a,leg.x+leg.fx*b,r.width)
      else this.mark(0,leg.x+(leg.slip&&leg.length<30?leg.nx*leg.slip*.5:0),leg.z+leg.fz*a,leg.z+leg.fz*b,r.width)
    }
    if(!grid||r.waiting>PATIENCE)return
    const end=Math.min(r.length,r.travel+HOLD+HOLD_SECONDS*u.speed)
    for(let d=r.travel+r.half;d<end;d+=9){
      const p=course(r,d,probe)
      this.hold(grid,p.x,p.z)
    }
  }
  // Nobody drives onto the junction around this point.
  hold(grid,x,z){
    const i=Math.round(x/PITCH),j=Math.round(z/PITCH)
    if(!isStreet(0,i)||!isStreet(1,j)||Math.abs(x-i*PITCH)>=7||Math.abs(z-j*PITCH)>=7)return
    const n=streetAt(1,j)*streetCount+streetAt(0,i)
    if(grid.inBox[n]!==undefined)grid.inBox[n]|=3
  }
  // Straight on from where the player is. He may be in any lane, and whoever is
  // in his own makes as much room as there is.
  clearStreet({p,q,s,velocity},grid){
    const hx=-2*(q.x*q.z+q.w*q.y),hz=2*(q.x*q.x+q.y*q.y)-1,axis=Math.abs(hx)>Math.abs(hz)?1:0,ahead=axis?hx:hz
    const at=axis?p.x:p.z,across=axis?p.z:p.x,i=Math.round(across/PITCH),line=i*PITCH,aside=Math.abs(across-line)
    if(Math.abs(ahead)<STRAIGHT||aside>KERB||!isStreet(axis,i))return
    const f=Math.sign(ahead),pace=Math.max(0,velocity||0)
    this.mark(axis,line,at-f*(s.z*.5+3),at+f*(NEAR+SECONDS*pace),s.x*.5+Math.min(1,aside))
    if(grid&&pace>MOVING)for(let d=s.z*.5;d<HOLD+HOLD_SECONDS*pace;d+=9)this.hold(grid,axis?at+f*d:line,axis?line:at+f*d)
  }
  around({x,z,fx,fz,nx,nz,radius},width){
    const axis=Math.abs(fx)>.5?1:0,ex=x+radius*(fx+nx),ez=z+radius*(fz+nz)
    if(axis){
      this.mark(1,z,x-fx*AROUND,x+fx*radius,width)
      this.mark(0,ex,ez-nz*radius,ez+nz*AROUND,width)
    }else{
      this.mark(0,x,z-fz*AROUND,z+fz*radius,width)
      this.mark(1,ez,ex-nx*radius,ex+nx*AROUND,width)
    }
  }
  // How far this car has to move over, in metres to the right of its lane.
  edge(car,lane=laneOffset){
    const list=this.streets[car.street]
    if(!list.length)return 0
    const at=car.axis?car.p.x:car.p.z,half=car.s.z*.5
    let width=0
    for(const s of list)if(at+half>s.low&&at-half<s.high)width=Math.max(width,s.width)
    if(!width||car.span&&car.outside&&outsideLane(car.p.z)>=width+MARGIN+car.s.x*.5)return 0
    return clamp(width+MARGIN+car.s.x*.5-lane,0,KERB-car.s.x*.5-laneOffset)
  }
  // Is a siren about to pass this place on the street of the car?
  passes(car,at){
    for(const s of this.streets[car.street])if(at>s.low&&at<s.high)return true
    return false
  }
}
