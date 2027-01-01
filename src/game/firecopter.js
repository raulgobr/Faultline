import {MAT as M,clamp,part,quat,rot,vec,TAU,UP} from './common.js'
import {HELI} from './helicopter-shapes.js'
import {TANKER} from './tanker-shapes.js'
import {heightAt} from './terrain.js'
import {WATER} from './world.js'
import {Flyer} from './wildfire-flyer.js'

// A helicopter with a bucket on a long line. It hovers over the lake until the bucket
// is full, carries it up to the flames and opens it there. The bucket swings on its
// line with every turn. wildfire-air.js sends it.
const CENTRE=1.85,LINE=17         // its middle above the wheels, metres from there to the bucket
const FAST=36,SLOW=11,PUSH=7      // m/s on the way and while it empties the bucket, m/s² at most
const OVER=46,LOW=30              // metres above the ground on the way, and over the flames
const FILL=5,EMPTY=1.7            // seconds
const SLUG=.05,THICK=11
const RED=0xd23f28,WHITE=0xf1ede2,DARK=0x2b3237,SUN=0xf2b01e,GLASS=0x193043,BLADE=0x1b2024
const X=vec(1),Z=vec(0,0,1),CONE=rot(0,0,.068),PLACES=[[-430,-1370],[-400,-1335],[-465,-1405],[350,-300],[-350,-300]]
const tilt=quat(),back=quat(),push=vec(),local=vec(),bag=vec()

const hull=(x,y,z,w,h,d)=>({p:vec(x,y-CENTRE,z),s:vec(w,h,d),q:quat()})
function build(){
  const piece=(name,color,mat=M.PLAIN)=>{const [p,s]=HELI[name];return part(p[0],p[1]-CENTRE,p[2],...s,color,mat,quat(),name)}
  const body=[piece('heliSkin',RED),piece('heliTrim',WHITE),piece('heliDark',DARK),piece('heliMarks',SUN),piece('heliRoom',DARK),piece('heliGlass',GLASS,M.GLASS)]
  const [,span]=HELI.heliBlade,fan=piece('heliFan',BLADE),blades=Array.from({length:4},()=>part(0,4.158-CENTRE,0,...span,BLADE,M.PLAIN,quat(),'heliBlade'))
  const [,size]=TANKER.tankerBucket,bucket=part(0,-LINE,0,...size,0xe0642a,M.CAB,quat(),'tankerBucket'),line=part(0,-LINE/2,0,.05,LINE,.05,BLADE,M.PLAIN,quat())
  const rotor=[piece('heliHead',DARK),...blades]
  return {kind:'plane',name:'Fire helicopter',category:'aircraft',p:vec(),q:quat(),s:vec(13,4.4,18),wide:22,closer:1.42,mass:3.2,flames:2.2,crash:9,whirl:2.4,
    fan,blades,bucket,line,parts:[...body,fan,...rotor,line,bucket],casters:[...body,...blades,bucket],
    hulls:[hull(0,2,-1,2.6,2.8,7.4),hull(0,2.8,5.6,.7,1,7)],
    pieces:[{at:vec(0,.2,.6),s:vec(2.7,2.9,12),mass:2.4,fuel:1,parts:[...body,fan]},{at:vec(0,2.3,0),s:vec(13,.3,1),mass:.4,parts:rotor},
      {at:vec(0,-LINE,0),s:vec(1.7,1.9,1.7),mass:.4,parts:[bucket]}]}
}

export class Firecopter extends Flyer{
  constructor(fire){
    super(fire)
    this.thick=THICK
    this.v=vec()
    this.swing=vec()          // of the bucket, metres to the side and along z
    this.sway=vec()
    this.spot={x:0,z:0}       // where it goes
    this.turned=this.next=this.lean=this.glance=this.want=0
  }
  start(x,z){
    const craft=build()
    this.load=0
    craft.p.set(x,Math.max(120,heightAt(x,z)+OVER),z)
    this.v.set(0,0,0)
    this.swing.set(0,0,0)
    this.sway.set(0,0,0)
    this.dip()
    this.angle=Math.atan2(this.spot.z-z,this.spot.x-x)
    this.enter(craft)
    this.pose(0)
  }
  go(phase,x,z){
    this.phase=phase
    this.spot.x=x
    this.spot.z=z
    this.glance=0
  }
  // To the nearest open water.
  dip(){
    const {x,z}=this.craft?.p??{x:0,z:-900},b=this.fire.plumes.list[0]?.p??{x,z}
    let best=PLACES[0],least=Infinity
    for(const a of PLACES){
      const d=Math.hypot(a[0]-x,a[1]-z)+Math.hypot(a[0]-b.x,a[1]-b.z)
      if(d<least&&!this.taken(a)){least=d;best=a}
    }
    this.go('dip',...best)
  }
  // Not where a flying boat is about to come down.
  taken([x,z]){return this.fire.watch.air.fleet.some(a=>a.phase==='scoop'&&a.lined&&Math.abs(a.course.z-z)<26&&Math.abs(x+430)<200)}
  onward(){
    const {air}=this.fire.watch,line=air.quiet>4?null:air.line()
    if(!line)return this.go('home',this.craft.p.x<0?-3000:3000,this.craft.p.z)
    if(this.load>.5)this.go('carry',line.x+line.dx*line.long*.5,line.z+line.dz*line.long*.5)
    else this.dip()
  }
  fly(dt){
    const {craft:{p},v,spot}=this,dx=spot.x-p.x,dz=spot.z-p.z,d=Math.hypot(dx,dz)
    const pace=this.phase==='carry'?Math.max(SLOW,Math.min(FAST,Math.sqrt(2*3.4*d))):Math.min(FAST,Math.sqrt(2*3.4*Math.max(0,d-1)))
    push.set(d>.5?dx/d*pace-v.x:-v.x,0,d>.5?dz/d*pace-v.z:-v.z)
    if(push.length()>PUSH*.5)push.setLength(PUSH*.5)
    v.addScaledVector(push,dt*2)
    p.x+=v.x*dt
    p.z+=v.z*dt
    this.speed=Math.hypot(v.x,v.z)
    this.level(dt,d)
    this.hang(dt)
    if(this.phase==='dip'&&d<5&&this.speed<3)this.fill(dt)
    else if(this.phase==='carry'&&(d<16||this.pouring))this.empty(dt)
    this.pose(dt)
  }
  level(dt,d){
    const {p}=this.craft
    // The ground ahead is looked at ten times a second.
    if(this.glance--<=0){
      this.glance=5
      this.want=this.wanted(d)
    }
    const rise=clamp((this.want-p.y)*.8,-9,11)
    this.climb+=(rise-this.climb)*Math.min(1,dt*1.6)
    p.y=Math.max(p.y+this.climb*dt,Math.max(heightAt(p.x,p.z),WATER)+6)
  }
  wanted(d){
    const {p}=this.craft
    if(this.phase==='dip'&&d<150)return Math.max(WATER+LINE+(this.load<1?1.1:5)+Math.max(0,d-7)*.42,this.crest(Math.min(d,60),15)+LINE+4-(heightAt(p.x,p.z)<WATER&&d<40?9:0))
    if(this.phase==='carry'&&d<120)return this.crest(30,15)+LOW+LINE*.5
    return this.crest(260,37)+OVER+LINE*.5
  }
  // The bucket is a pendulum below a point that speeds up and slows down.
  hang(dt){
    const {swing,sway}=this,pull=9.8/LINE
    sway.x+=(-swing.x*pull-push.x*2-this.v.x*.05-sway.x*.35)*dt
    sway.z+=(-swing.z*pull-push.z*2-this.v.z*.05-sway.z*.35)*dt
    swing.addScaledVector(sway,dt)
    if(swing.length()>LINE*.7)swing.setLength(LINE*.7)
  }
  bag(){const {x,z}=this.swing,{p}=this.craft;return bag.set(p.x+x,p.y-Math.sqrt(LINE*LINE-x*x-z*z),p.z+z)}
  fill(dt){
    this.touching=this.bag().y<WATER+1.6
    if(this.touching)this.load=Math.min(1,this.load+dt/FILL)
    if(this.load<1)return
    this.touching=false
    this.onward()
  }
  empty(dt){
    if(!this.pouring){
      this.pouring=true
      this.arena.emit('waterDrop',this.bag().clone(),30,UP,this.craft)
    }
    this.load=Math.max(0,this.load-dt/EMPTY)
    for(this.next-=dt;this.next<=0;this.next+=SLUG)this.gush(this.bag(),push.set(this.v.x*.8,-4,this.v.z*.8),2.6,4)
    if(this.load>0)return
    this.pouring=false
    this.onward()
  }
  pose(dt){
    const {craft,v,swing}=this,{q,blades,fan,bucket,line}=craft
    if(this.speed>3){
      let off=(Math.atan2(v.z,v.x)-this.angle)%TAU
      if(off>Math.PI)off-=TAU
      if(off<-Math.PI)off+=TAU
      this.rate=clamp(off*1.4,-.9,.9)
      this.angle+=this.rate*dt
    }else this.rate*=.96
    // Nose down to go faster, up to slow down.
    const ahead=push.x*Math.cos(this.angle)+push.z*Math.sin(this.angle)
    this.lean+=(-.05*this.speed/FAST*2-.045*ahead-this.lean)*Math.min(1,dt*2.4)
    q.setFromAxisAngle(UP,Math.atan2(-Math.cos(this.angle),-Math.sin(this.angle))).multiply(tilt.setFromAxisAngle(X,this.lean))
      .multiply(tilt.setFromAxisAngle(Z,-this.rate*this.speed*.016))
    this.turned=(this.turned+dt*(this.phase==='lost'?9:31))%TAU
    blades.forEach((a,n)=>{
      const turn=this.turned+n*TAU/4
      a.p.x=Math.sin(turn)*4.09
      a.p.z=Math.cos(turn)*4.09
      a.q.setFromAxisAngle(UP,turn).multiply(CONE)
    })
    fan.q.setFromAxisAngle(X,this.turned*2.3%TAU)
    // The line in the space of the helicopter.
    back.copy(q).invert()
    local.set(swing.x,-Math.sqrt(LINE*LINE-swing.x**2-swing.z**2),swing.z).applyQuaternion(back)
    bucket.p.copy(local)
    line.p.copy(local).multiplyScalar(.5)
    line.q.setFromUnitVectors(UP,local.normalize().negate())
    bucket.q.copy(line.q)
  }
}
