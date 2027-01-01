import {MAT as M,ID,clamp,part,quat,vec,TAU,UP} from './common.js'
import {heightAt} from './terrain.js'
import {WATER} from './world.js'
import {ENGINE,FLOAT,PROP,TANKER} from './tanker-shapes.js'
import {Flyer} from './wildfire-flyer.js'

// The flying boat that fights forest fires. It skims over the lake or the bay until
// its tanks are full, climbs, turns, comes in low over the flames and lets a curtain
// of water go. wildfire-air.js sends it and says where. It keeps to its course until
// something hits it, see wildfire-flyer.js.
//
// A course is {x,z,dx,dz,long,y}: where the water begins or the flames do, the way
// across them and how many metres that takes; for a lake the height `y` of its surface,
// the height `clear` of what stands before it and the metres `fill` that fill the tanks.
const CENTRE=2.9                  // its middle above the keel
const CRUISE=60,SKIM=37,DROP=45   // m/s
const TURN=.26                    // radians per second at most, banked by 50 degrees
const RUN=430,CIRCLE=460          // metres before the course where it lines up, and beside it to turn around
const CLIMB=15,SINK=12,DIVE=18    // m/s, the last one between hills down to the water
const OVER=62,LOW=31              // metres above the ground on the way, and over the flames
const LEAD=30                     // the water flies on while it falls
const SLUG=.045,THICK=15          // seconds between two gushes, metres that each one wets
const PAINTS=[{hull:0xf2b01e,band:0xc4351f,tail:0xc4351f},{hull:0xc83c24,band:0xf4efe2,tail:0xf4efe2}]
const X=vec(1),Z=vec(0,0,1),SIDES=[-1,1]
const tilt=quat(),roll=quat(),from=vec(),way=vec()

// Every part has a rotation of its own, because the propellers turn theirs.
const piece=(name,color,x=0,y=0,z=0)=>{const [p,s]=TANKER[name];return part(p[0]+x,p[1]+y-CENTRE,p[2]+z,...s,color,M.CAB,quat(),name)}
const hull=(x,y,z,w,h,d)=>({p:vec(x,y-CENTRE,z),s:vec(w,h,d),q:ID})
function build(paint){
  const body=[piece('tankerHull',paint.hull),piece('tankerBand',paint.band)],tail=[piece('tankerTail',paint.tail)]
  const props=SIDES.map(s=>piece('tankerProp',paint.band,s*PROP[0],PROP[1],PROP[2]))
  const wings=SIDES.map((s,i)=>[piece(s<0?'tankerWingL':'tankerWingR',paint.hull),piece('tankerEngine',paint.hull,s*ENGINE[0],ENGINE[1],ENGINE[2]),
    piece('tankerFloat',paint.hull,s*FLOAT[0],FLOAT[1],FLOAT[2]),props[i]])
  const pieces=[{at:vec(0,-.4,-3.6),s:vec(2.7,4.2,11.4),mass:3.6,fuel:0,parts:body},{at:vec(0,2.2,8.6),s:vec(8.2,2.8,2.6),mass:.7,parts:tail},
    ...SIDES.map((s,i)=>({at:vec(s*7.4,2,-.4),s:vec(13.6,.8,3.4),mass:1.5,fuel:1,parts:wings[i]}))]
  return {kind:'plane',name:'Water bomber',category:'aircraft',p:vec(),q:quat(),s:vec(28.6,6,19.6),wide:17,mass:8,props,pieces,
    parts:[...body,...tail,...wings.flat()],casters:[...body,...tail,...wings.flat()],
    hulls:[hull(0,2.4,-2.4,2.6,4.4,13.4),hull(0,3.3,6.8,1.5,2,5.6),hull(0,5,-.4,28,.5,3),hull(0,4.8,8.8,8.2,2,2),
      ...SIDES.map(s=>hull(s*ENGINE[0],ENGINE[1],ENGINE[2],1.5,1.5,6))]}
}

export class Waterbomber extends Flyer{
  constructor(fire,n=0){
    super(fire)
    this.paint=PAINTS[n%PAINTS.length]
    this.thick=THICK
    this.course=null
    this.lined=false          // on the way to the course, or on it
    this.turned=this.next=this.missed=this.glance=this.want=0
  }
  // Appears far away, on its way to `course`.
  start(x,z,course){
    // The last one may lie in pieces somewhere.
    const craft=build(this.paint)
    this.load=this.climb=this.rate=0
    this.speed=CRUISE
    this.angle=Math.atan2(course.z-z,course.x-x)
    craft.p.set(x,Math.max(170,heightAt(x,z)+90),z)
    this.follow('scoop',course)
    this.enter(craft)
    this.pose()
  }
  follow(phase,course){
    this.phase=phase
    this.course=course
    this.lined=false
    this.missed=this.glance=0
  }
  // Metres along the course and beside it.
  along(){const {p}=this.craft,c=this.course;return (p.x-c.x)*c.dx+(p.z-c.z)*c.dz}
  beside(){const {p}=this.craft,c=this.course;return (p.z-c.z)*c.dx-(p.x-c.x)*c.dz}

  fly(dt){
    const s=this.along(),working=this.phase==='scoop'||this.phase==='drop'
    this.steer(dt,s,this.beside(),working)
    if(this.phase==='scoop')this.skim(dt,s)
    else if(this.phase==='drop')this.spill(dt,s)
    this.pose(dt)
  }
  steer(dt,s,e,working){
    const {craft:{p},course:c}=this
    let tx=c.x,tz=c.z,want
    if(working&&!this.lined){
      // From behind it can join the line at once. From in front it flies past on one
      // side, far enough out that a half circle ends on the line.
      const wide=s>-RUN*.85?(e<0?-1:1)*CIRCLE:0
      tx-=c.dx*RUN+c.dz*wide
      tz-=c.dz*RUN-c.dx*wide
      if(Math.hypot(tx-p.x,tz-p.z)<170||!wide&&Math.abs(e)<(-s-170)*1.1)this.lined=true
    }
    if(this.lined){
      // Towards the line first, then along it.
      want=Math.atan2(c.dz,c.dx)-clamp(e/110,-1,1)*1.05
      if(working&&s>-70&&s<0&&Math.abs(e)>14+this.missed*10){this.lined=false;this.missed++;return this.steer(dt,s,e,working)}
    }else want=Math.atan2(tz-p.z,tx-p.x)
    let off=(want-this.angle)%TAU
    if(off>Math.PI)off-=TAU
    if(off<-Math.PI)off+=TAU
    this.rate+=(clamp(off*1.1,-TURN,TURN)-this.rate)*Math.min(1,dt*1.7)
    this.angle+=this.rate*dt
    const slow=this.lined&&working&&s>-260,pace=slow?this.phase==='scoop'?SKIM:DROP:CRUISE
    this.speed+=clamp(pace-this.speed,-6*dt,5*dt)
    p.x+=Math.cos(this.angle)*this.speed*dt
    p.z+=Math.sin(this.angle)*this.speed*dt
    this.level(dt,s,tx,tz)
  }
  // The height of the water that it skims, of the sea anywhere else.
  get surface(){return this.phase==='scoop'?this.course?.y??WATER:WATER}
  level(dt,s,tx,tz){
    const {p}=this.craft
    // The ground ahead is looked at ten times a second, the water all the time.
    if(this.glance--<=0||this.touching||this.phase==='scoop'&&s>-12&&s<this.course.long){
      this.glance=5
      this.want=this.wanted(s,tx,tz)
    }
    const {want}=this,down=this.phase==='scoop'&&this.lined
    const rise=clamp((want-p.y)*(down?1.4:.75),down?-DIVE:-SINK,CLIMB)
    this.climb+=(rise-this.climb)*Math.min(1,dt*1.9)
    p.y+=this.climb*dt
    const least=heightAt(p.x,p.z),{surface}=this
    if(least>surface)p.y=Math.max(p.y,least+CENTRE+5)
    else p.y=Math.max(p.y,surface+CENTRE-.5)
  }
  wanted(s,tx,tz){
    const {x,z}=this.craft.p,{long}=this.course
    if(this.phase==='scoop'&&this.lined){
      if(s>=long)return this.crest(260)+OVER
      return Math.max(this.surface+CENTRE-.42+Math.max(0,-s-12)*.1,s>-12?-99:Math.max(this.crest(110)+13,this.course.clear??0)+CENTRE)
    }
    if(this.phase==='drop'&&this.lined)return this.crest(s<-LEAD?200:90)+LOW+CENTRE
    // Looks along its nose and towards where it wants to go.
    const d=Math.hypot(tx-x,tz-z)||1
    return Math.max(this.crest(420,42),this.crest(Math.min(700,d),50,(tx-x)/d,(tz-z)/d))+OVER
  }
  skim(dt,s){
    const {arena,craft:{p}}=this
    this.touching=this.lined&&s>=0&&p.y<this.surface+CENTRE+.35
    if(this.touching){
      if(!this.load)arena.emit('splash',p.clone().setY(this.surface),7)
      this.load=Math.min(1,this.load+dt*this.speed/(this.course.fill??this.course.long*.6))
    }
    if(!this.lined||s<this.course.long)return
    this.touching=false
    // A second try if it came down too late.
    if(this.load<.25&&!this.missed)return this.follow('scoop',this.course),this.missed=1
    this.fire.watch.air.send(this)
  }
  spill(dt,s){
    const {long}=this.course
    if(!this.lined)return
    if(s>-LEAD&&s<long-LEAD&&this.load>0){
      if(!this.pouring)this.arena.emit('waterDrop',this.craft.p.clone(),long,vec(this.course.dx,0,this.course.dz),this.craft)
      this.pouring=true
      this.load=Math.max(.01,this.load-dt*this.speed/long)
      for(this.next-=dt;this.next<=0;this.next+=SLUG){
        from.set(0,-CENTRE,.4).applyQuaternion(this.craft.q).add(this.craft.p)
        this.gush(from,way.set(Math.cos(this.angle)*this.speed*.82,this.climb-3,Math.sin(this.angle)*this.speed*.82),4,3)
      }
    }
    if(s<long+40)return
    this.load=0
    this.pouring=false
    this.fire.watch.air.send(this)
  }
  pose(dt=0){
    const {craft}=this,{q,props}=craft
    const pitch=Math.atan2(this.climb,this.speed)*.8+(this.touching?.05:.03)
    q.setFromAxisAngle(UP,Math.atan2(-Math.cos(this.angle),-Math.sin(this.angle)))
      .multiply(tilt.setFromAxisAngle(X,pitch)).multiply(roll.setFromAxisAngle(Z,-Math.atan(this.rate*this.speed/9.8)))
    this.turned=(this.turned+dt*(this.phase==='lost'?6:41))%TAU
    for(const a of props)a.q.setFromAxisAngle(Z,this.turned)
  }
  home(){
    const {p}=this.craft,side=p.x<0?-1:1
    this.follow('home',{x:side*3200,z:p.z+300,dx:side,dz:0,long:1})
  }
}
