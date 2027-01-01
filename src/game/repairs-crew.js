import {seeded,vec} from './common.js'
import {ATTITUDES as A} from './crowd-attitude.js'
import {MOOD,begin,interrupt} from './crowd-mood.js'
import {pavement} from './crowd-routing.js'
import {homeward} from './dispatch.js'
import {CUT} from './districts.js'

// One repair van: the drive to the cut, the two workers who get out there and mend the
// line, and the way home. The response drives it like an ambulance (`u.care`, see
// response.js), and the crowd asks steer() where the two walk. Whoever hits the van or
// shoots close by chases them away, and the line stays cut.
const WORK=20             // seconds of work until the line is back
const ALONE=9             // seconds until the work begins although nobody could get out
const BOARD=14            // seconds to walk back to the doors, then they get in from anywhere
const DOOR=.6             // seconds between the two
const PACE=1.7,ARRIVED=.36,LATE=9
const WALK=8,NEARLY=52    // seconds without getting on, and metres from the cut, to stop right here
const HELD_UP=34,LONGEST=260 // seconds on the way until they give up
const BUMP=6              // more damage than this and they are gone
const CREW=2,ROOM=6       // places that the crowd keeps for others
const FADE=3.2            // how fast somebody gets in at a door
const DOORS=[-.95,.35]    // metres along the van
const sq=(x,z)=>x*x+z*z
const rng=seeded(61463),way=vec(),spot=vec()

// `state` is 'driving', 'working' or 'leaving'. `result` is how it went, once that is
// known: 'mended', 'stopped' by the player, or 'lost' because there is no way or no need.
export class Job{
  constructor(arena,u,district,line,at){
    Object.assign(this,{arena,u,district,line,at:at.clone(),state:'driving',result:'',workers:[],places:[],alarm:null,
      over:false,done:false,left:WORK,hp:u.hp,next:0,boardBy:0,mark:u.p.clone()})
    this.began=this.called=arena.time
    u.care=this
  }
  get p(){return this.u.p}
  // What a pilot would ask before taking it, see pilot-car.js.
  get empty(){return this.workers.length>0}

  step(dt,t){
    const {u,arena}=this
    if(!(u.hp>0)||!arena.response.units.includes(u))this.gone()
    else if(this.alarm||this.struck())this.flee(this.alarm??u.p)
    else this[this.state](dt,t)
  }
  // The van has more than a scratch, or one of the two is hurt.
  struck(){
    const {u,workers}=this
    if(u.hp<this.hp-BUMP||u.dislodged)return true
    for(const a of workers)if(a.dead||a.injury||a.unit!==u)return true
    return false
  }
  // Something loud has happened at p. On the road nobody minds.
  scare(p,reach){
    if(this.alarm||!this.workers.length)return
    const r=reach*reach,{x,z}=this.u.p
    if(sq(p.x-x,p.z-z)<r||this.workers.some(a=>sq(p.x-a.p.x,p.z-a.p.z)<r))this.alarm=p.clone()
  }
  finish(result){
    this.result||=result
    this.state='leaving'
  }

  // ---- On the way

  driving(dt,t){
    const {u,mark,line,district}=this
    if(line.state!==CUT||district.down)return this.finish('lost')
    if(u.stopped)return this.park(t)
    if(sq(u.p.x-mark.x,u.p.z-mark.z)>1){
      mark.copy(u.p)
      this.began=t
    }else if(t>this.began+HELD_UP||t>this.called+LONGEST)this.finish('lost')
    else if(t>this.began+WALK&&sq(u.p.x-this.at.x,u.p.z-this.at.z)<NEARLY*NEARLY&&u.route&&!u.aboard){
      // A queue or a wreck in the last street: they walk the rest.
      u.stopped=true
      u.reversing=false
      u.speed=0
      u.v.set(0,0,0)
    }
  }
  park(t){
    const {u}=this
    // From now on it stays where it is, even if the street ahead clears.
    if(u.route)u.route.staged=0
    u.crew=this.workers
    this.hp=u.hp
    this.began=this.next=t
    this.state='working'
    this.arena.emit('repairStart',u.p.clone(),1,null,this)
  }

  // ---- At the cut

  working(dt,t){
    const {workers,line,district}=this
    if(line.state!==CUT||district.down)return this.finish('lost')
    if(workers.length<CREW&&t>=this.next){
      this.next=t+DOOR
      this.stepOut(workers.length)
    }
    if(workers.length?workers.some(a=>a.act):t>this.began+ALONE)this.left-=dt
    if(this.left>0)return
    this.arena.districts.mend(district.id,line.id)
    this.finish('mended')
  }
  stepOut(i){
    const {u,arena,workers,places}=this,{crowd}=arena
    if(!crowd||crowd.people.length>=crowd.maxPeople-ROOM)return
    const door=this.door(i)
    if(!door)return
    const a=crowd.add(door.clone(),'civilian',null,rng,null,'works')
    // They know the noise of a street: only scare() tells them to run.
    Object.assign(a,{role:'ramp',unit:u,covered:Infinity,tow:0})
    places.push({door,work:this.place(i,door),late:0})
    workers.push(a)
  }
  // Beside the van, first on the side of the cut.
  door(i){
    const {u,at}=this,right=way.set(1,0,0).applyQuaternion(u.q).dot(spot.subVectors(at,u.p))<0?-1:1
    for(const side of [right,-right])for(const along of [DOORS[i],DOORS[1-i]]){
      const p=vec(side*(u.s.x*.5+.81),0,along).applyQuaternion(u.q).add(u.p)
      if(this.fits(p))return p
    }
    return null
  }
  // Right at the cut if that is a few steps away, otherwise in front of it.
  place(i,door){
    const {u,at}=this,far=Math.hypot(at.x-door.x,at.z-door.z)
    way.set(at.x-door.x,0,at.z-door.z)
    if(far<.5)way.set(door.x-u.p.x,0,door.z-u.p.z)
    way.normalize()
    for(const reach of [Math.min(far-1.1,12),4.5,2.4])for(const side of i?[.8,-.8]:[-.8,.8]){
      const p=vec(door.x+way.x*reach-way.z*side,0,door.z+way.z*reach+way.x*side)
      if(reach>1&&this.fits(p))return p
    }
    return door
  }
  fits(p){
    const {crowd,craters}=this.arena
    p.y=pavement(p.x,p.z,craters)
    return !crowd.exitBlocked(p,.52,this.u)
  }
  // From the crowd, on every step, for each of the two: to the cut, to work, and back.
  steer(a,dt,wish){
    const i=this.workers.indexOf(a),place=this.places[i]
    wish.set(0,0,0)
    if(!place)return
    const going=this.state==='leaving',goal=going?place.door:place.work
    if(a.act){
      if(!going)return
      interrupt(a)
      place.late=0
    }
    const x=goal.x-a.p.x,z=goal.z-a.p.z,d=Math.hypot(x,z)
    if(d<ARRIVED||(place.late+=a.speed<.25?dt:0)>LATE){
      if(!going)this.begin(a,i)
      return
    }
    a.goal=goal
    wish.set(x,0,z).setLength(Math.min(going?PACE*1.4:PACE,.35+1.6*d))
    this.arena.crowd.avoid(a,wish,false)
    wish.clampLength(0,2.6)
  }
  // One kneels at the line, the other one stands beside with the plan.
  begin(a,i){
    const {at}=this,near=sq(at.x-a.p.x,at.z-a.p.z)<15*15
    spot.copy(near?at:way.subVectors(a.p,this.u.p).setLength(2).add(a.p)).setY(a.p.y+.5)
    a.goal=null
    a.hands=i?A.READ:A.REACH
    begin(a,i?MOOD.WORKING:MOOD.TREATING,1,spot)
  }

  // ---- And home

  leaving(dt,t){
    const {u,arena,workers,places}=this
    if(!workers.length){
      // The response takes it home from here on, and the next van may set out. Without a
      // way out of the city it stays here as an empty one, see standDown().
      u.leaving||=homeward(arena,u)
      this.over=this.done=true
      return
    }
    this.boardBy||=t+BOARD
    for(let i=workers.length-1;i>=0;i--){
      const a=workers[i],{door}=places[i]
      if(sq(a.p.x-door.x,a.p.z-door.z)>.3&&t<this.boardBy)continue
      a.coverage=Math.max(0,a.coverage-dt*FADE)
      if(a.coverage)continue
      a.goal=null
      workers.splice(i,1)
      places.splice(i,1)
      const k=arena.crowd.people.indexOf(a)
      if(k>=0)arena.crowd.remove(k)
    }
  }
  // On the road they turn back. At the cut they run, and nobody comes for the van.
  flee(p){
    const {u,arena,workers}=this
    if(!workers.length&&!u.dislodged){
      this.alarm=null
      this.hp=u.hp
      if(this.state!=='leaving')this.finish('stopped')
      return
    }
    const {response}=arena,i=response.units.indexOf(u)
    this.scatter(p)
    response.standDown(u,arena.time)
    response.units.splice(i,1)
    this.end()
  }
  scatter(p){
    const {crowd}=this.arena
    for(const a of this.workers){
      a.covered=0
      a.goal=null
      if(!a.dead&&a.role==='ramp')crowd.retreat(a,p)
    }
    this.workers=[]
  }
  // Blown up, taken, or out of the city.
  gone(){
    this.scatter(this.u.p)
    this.end()
  }
  end(){
    this.result||=this.u.leaving?'lost':'stopped'
    this.done=this.over=true
  }
}
