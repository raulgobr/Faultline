import {vec,quat,clamp,UP} from './common.js'
import {gravity} from './gravity.js'
import {CABIN,HANG,STATIONS,along,headingAt,spanOf,trackOf,supportsOf} from './cableway-line.js'

// One cabin for thirty people. As long as it hangs its place follows from one number,
// the metres along its track, and from the two angles of a pendulum. The solver only
// knows a box that moves along. A cabin that comes off is an ordinary heavy body.
//   dock   in a station, `at` names it           run    on the way to the station `goal`
//   slide  its haul rope is gone, the brake on the track rope has not caught it yet
//   stuck  it holds on by that brake             fall   it has come off
//   wreck  it lies somewhere
const TOP=11,OVER=4.6          // metres a second: on the way, and past a tower
const START=.95,BRAKE=.9,JAM=4.6
const NEAR_TOWER=13             // metres to both sides
const DWELL=11,DOORS=1.5        // seconds
export const CRAWL=2.4          // the emergency drive, metres a second
export const MASS=4.2,HEALTH=260
const LONG=HANG+CABIN.high*.5   // from the wheels to the middle of the cabin
const STIFF=gravity/(LONG+.9),SLACK=.3,GUIDED=3.2
const PUSH=.00021               // radians for a wind of one metre a second, squared
const MOST=.62                  // radians it swings at most
const FREE=.85                  // seconds until the brake on the rope grips

const box=(x,y,z,w,h,d,weight)=>({p:vec(x,y,z),s:vec(w,h,d),q:quat(),weight})
// Windows are open in it, so whoever rides can shoot out of them. `x` of the door is
// negative for a cabin of the eastern track, see cableway-models.js.
function hullsOf(side){
  const {wide:w,long:l,high:h}=CABIN,low=-h/2,door=-side*(w/2-.04),far=-door,list=[
    box(0,low+.06,0,w,.14,l,3),box(0,h/2-.05,0,w,.2,l,2),box(far,low+.55,0,.08,.95,l,1)]
  for(const e of [-1,1]){
    list.push(box(0,low+.55,e*(l/2-.04),w,.95,.08,1),box(door,low+.55,e*(l/4+.38),.08,.95,l/2-.76,.5))
    for(const x of [-1,1])list.push(box(x*(w/2-.09),0,e*(l/2-.09),.18,h-.2,.18,.2))
    list.push(box(door,0,e*.8,.09,h-.2,.1,.1))
  }
  list.push(box(side*.5,h/2+HANG*.5,0,.45,HANG-.4,.45,.6),box(0,h/2+HANG+.05,0,.5,.7,3,.6))
  return list
}
const euler=(yaw,pitch,roll,out)=>{
  const a=yaw*.5,b=pitch*.5,c=roll*.5,sy=Math.sin(a),cy=Math.cos(a),sx=Math.sin(b),cx=Math.cos(b),sz=Math.sin(c),cz=Math.cos(c)
  // The order of rot() in common.js: turned to its heading last.
  return out.set(sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz)
}
const arm=vec(0,-LONG,0),now=vec(),was=vec()

export class Cabin{
  constructor(line,side,at){
    this.line=line
    this.kind='falling'           // the tools ask for damage() and leave it where it is
    this.ride=true
    this.active=true
    this.side=side
    this.name=side>0?'Red cabin':'Yellow cabin'
    this.track=trackOf(side)
    this.towers=towerPlaces(this.track)
    this.s=vec(CABIN.wide,CABIN.high,CABIN.long)
    this.mass=MASS
    this.hulls=hullsOf(side)
    this.hp=HEALTH
    this.state='dock'
    this.at=at
    this.goal=at
    this.dir=at?-1:1
    this.way=this.track.stops[at]
    this.v=0
    this.push=0                   // its acceleration, for the swing
    this.wait=DWELL*.5
    this.since=at                 // when it came into its station
    this.doors=1
    this.roll=this.rolling=this.pitch=this.pitching=0
    this.hint=0
    this.pivot=vec()              // where its wheels are
    this.p=vec()
    this.q=quat()
    this.velocity=vec()
    this.yaw=headingAt(this.track,this.track.count>>1)
    this.aboard=6+side*2
    this.called=false
    this.burnt=0
    this.wreck=null
    this.pose(0)
    if(line.arena.physics?.scene)line.arena.physics.attach(this,true)
  }
  get hanging(){return this.state!=='fall'&&this.state!=='wreck'}
  get station(){return this.state==='dock'?STATIONS[this.at]:null}

  // ---- the way
  step(dt){
    const from=this.way
    if(this.state==='dock')this.stand(dt)
    else if(this.state==='run')this.drive(dt)
    else if(this.state==='slide')this.slip(dt)
    if(this.v||from!==this.way||Math.abs(this.rolling)+Math.abs(this.pitching)>1e-5||this.line.windy){
      this.swing(dt)
      was.copy(this.p)
      this.pose(dt)
      this.velocity.subVectors(this.p,was).divideScalar(dt)
      this.follow()
    }else this.velocity.set(0,0,0)
  }
  stand(dt){
    this.wait-=dt
    const leaving=this.wait<=0&&this.line.mayLeave(this),goal=leaving?0:1
    this.doors=clamp(this.doors+Math.sign(goal-this.doors)*dt/DOORS,0,1)
    if(!leaving||this.doors>0)return
    this.leave()
  }
  leave(){
    this.dir=this.at===0?1:this.at===2?-1:this.dir
    this.goal=this.at+this.dir
    this.state='run'
    this.called=false
    this.line.arena.emit('cableStart',this.p.clone(),1,null,this)
  }
  arrive(){
    this.way=this.track.stops[this.goal]
    this.v=0
    this.at=this.goal
    this.state='dock'
    this.wait=DWELL
    this.since=this.line.arena.time
    this.line.arrived(this)
  }
  drive(dt){
    const most=this.line.paceOf(this),left=Math.abs(this.track.stops[this.goal]-this.way)
    if(this.state!=='run')return
    let wanted=Math.min(TOP,most,Math.sqrt(2*BRAKE*left)+.12)
    for(let i=0;i<this.towers.length;i++){
      const d=Math.max(0,Math.abs(this.way-this.towers[i])-NEAR_TOWER)
      wanted=Math.min(wanted,Math.sqrt(OVER*OVER+2*BRAKE*d))
    }
    const before=this.v
    this.v=this.v<wanted?Math.min(wanted,this.v+START*dt):Math.max(wanted,this.v-(most?BRAKE*1.4:2.2)*dt)
    this.push=(this.v-before)/dt*this.dir
    if(most&&left<=Math.max(.05,this.v*dt))return this.arrive()
    this.way+=this.dir*this.v*dt
  }
  // Without its haul rope it runs back down the hill, until the jaws on the track rope
  // have closed.
  loose(free=FREE){
    if(this.state!=='run')return
    this.state='slide'
    this.v*=this.dir               // from here on the sign tells the direction
    this.free=free
    this.line.arena.emit('steelGroan',this.pivot.clone(),4,UP,this)
  }
  slip(dt){
    const {track}=this,i=clamp(this.hint,1,track.count-2)
    const rise=(track.y[i+1]-track.y[i-1])/Math.max(1e-6,track.s[i+1]-track.s[i-1])
    // They need the wrong direction to close.
    if(this.v*rise<=0)this.free-=dt
    if(this.free>0){
      this.push=-gravity*rise*.9
      this.v+=this.push*dt
    }else{
      const less=Math.min(Math.abs(this.v),JAM*dt)
      this.push=-Math.sign(this.v)*JAM
      this.v-=Math.sign(this.v)*less
      if(this.line.tick%5===0)this.line.arena.emit('spark',this.pivot.clone(),1.1,UP)
    }
    this.way=clamp(this.way+this.v*dt,0,track.length)
    if(this.free<=0&&Math.abs(this.v)<.02)this.hold()
  }
  hold(){
    this.v=this.push=0
    this.state='stuck'
    this.line.arena.emit('steelGroan',this.pivot.clone(),3,UP,this)
  }

  // ---- the pendulum
  swing(dt){
    const {line}=this,{wind}=line,sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    // Rails guide the floor of a cabin in a station.
    const guided=Math.min(...this.track.stops.map(a=>Math.abs(a-this.way)))<9
    const across=guided?0:wind.x*cos-wind.z*sin,lean=across*Math.abs(across)*PUSH
    const damp=guided?GUIDED:SLACK
    this.rolling+=((lean-this.roll)*STIFF-this.rolling*damp)*dt
    this.pitching+=((-this.push/gravity*(guided?.3:1)-this.pitch)*STIFF-this.pitching*damp)*dt
    this.roll=clamp(this.roll+this.rolling*dt,-MOST,MOST)
    this.pitch=clamp(this.pitch+this.pitching*dt,-MOST,MOST)
    if(this.state!=='run'&&this.state!=='slide')this.push=0
  }
  // A blow in the direction `dir`, in radians a second.
  kick(dir,rate){
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    this.rolling=clamp(this.rolling+(dir.x*cos-dir.z*sin)*rate,-1.1,1.1)
    this.pitching=clamp(this.pitching-(dir.x*sin+dir.z*cos)*rate,-1.1,1.1)
  }
  pose(dt){
    this.hint=along(this.track,this.way,this.pivot,this.hint)
    const goal=headingAt(this.track,this.hint)
    this.yaw+=(goal-this.yaw)*(dt?Math.min(1,dt*1.6*(1+this.v)):1)
    euler(this.yaw,this.pitch,this.roll,this.q)
    this.p.copy(arm).applyQuaternion(this.q).add(this.pivot)
  }
  follow(){
    if(!this.body)return
    this.body.setNextKinematicTranslation(this.p)
    this.body.setNextKinematicRotation(this.q)
  }
  // Slope of the rope where it hangs, for the wheels.
  slope(){
    const {track}=this,i=clamp(this.hint,1,track.count-3)
    return Math.atan2(track.y[i+2]-track.give[i+2]-track.y[i-1]+track.give[i-1],
      Math.hypot(track.x[i+2]-track.x[i-1],track.z[i+2]-track.z[i-1]))
  }
  span(){return spanOf(this.track,this.hint)}

  // ---- harm
  // Every tool that finds the cabin ends up here.
  damage(p,radius=2,dir=null,round=false){
    if(!this.hanging)return
    this.line.arena.emit('spark',p.clone(),1.2,UP)
    if(dir)this.kick(dir,round?.03:.12)
    // Its wheels and the rope that they run on are one target.
    if(p.y>this.pivot.y-.9&&this.line.ropes.strike(p,radius*.5+.8,round?16:42,dir))return
    this.hurt(round?15:55,p)
  }
  blast(p,radius){
    if(!this.hanging)return
    now.subVectors(this.p,p)
    const d=Math.max(0,now.length()-1.6)
    if(d>radius+3)return
    const share=Math.max(0,1-d/(radius+3))
    this.kick(now.normalize(),.95*share)
    this.hurt(150*share**1.4*radius/9.65,p)
  }
  hurt(amount,p){
    this.hp-=amount
    if(amount>30)this.line.arena.emit('crumple',p.clone(),clamp(amount*.04,1,5),UP,this)
    if(this.hp<=0)this.line.drop(this,'hanger')
  }
}
// Metres along the track at which its towers stand.
function towerPlaces(track){
  return [2,5].map(i=>{
    const a=supportsOf()[i]
    let best=0,least=Infinity
    for(let k=0;k<track.count;k++){
      const d=Math.hypot(track.x[k]-a.x,track.z[k]-a.z)
      if(d<least){least=d;best=k}
    }
    return track.s[best]
  })
}
