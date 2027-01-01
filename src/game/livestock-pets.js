import {vec,PITCH} from './common.js'
import {Animal,advance,settle} from './livestock-animal.js'
import {facing} from './livestock-rig.js'

// The pets of a district: dogs in gardens, dogs on a lead beside somebody who walks
// there, cats on walls and roofs. They find their places when somebody comes near for
// the first time, with rays, so whatever the district has built will do.
const {hypot,atan2,sin,cos,PI,min,max,abs}=Math
const WAKE=210,ROAD=9.5
// What a cat sits on if it can choose. Everything else are roofs.
const SEATS=new Set(['hedge','fence','picnic','bench','planter','stall','casks','caravan','firewood','logs','logseat','kennel','boards','tent','stump','mailbox'])
const CHOOSY=26          // tries on such a seat before a roof will do
const NOWHERE=1e5        // where those are that nobody can see or hear
const down=vec(0,-1,0),from=vec(),dir=vec()
export class Pets{
  constructor(system,home){
    const {luck}=system
    Object.assign(this,home)
    this.system=system
    this.dogs=home.dogs.map(kind=>this.make(kind,luck))
    this.walkers=Array.from({length:home.leads},(_,i)=>Object.assign(this.make(i%2?'terrier':'labrador',luck),{leads:true}))
    this.climbers=Array.from({length:home.cats},()=>this.make('cat',luck))
    this.members=[...this.dogs,...this.climbers,...this.walkers]
    this.place=this
    this.near=Infinity
    this.placed=0
    this.ticks=0
  }
  make(kind,luck){
    const a=new Animal(kind,{luck,x:NOWHERE,z:NOWHERE,yaw:luck.range(-PI,PI)})
    a.hidden=true
    a.job='idle'
    return a
  }
  distance({x,z}){return hypot(max(abs(x-this.x)-this.wide,0),max(abs(z-this.z)-this.deep,0))}
  // Tells whether somebody is near enough for them to be awake.
  step(dt,time,eye){
    this.near=this.distance(eye)
    if(this.near>WAKE)return false
    this.ticks++
    if(this.placed<this.members.length-this.walkers.length&&this.ticks%3===0)this.settleOne()
    else if(this.ticks%40===0)this.walkOut(eye)
    for(const a of this.members){
      if(a.hidden||a.loose||a.dead)continue
      const d=a.away(eye.x,eye.z)
      if(d>WAKE)continue
      a.tick++
      if(a.high!=null){this.sitHigh(a,dt,time,eye,d);continue}
      if(a.tick%8===0)this.think(a,time,8/60,d)
      if(d<70)advance(a,dt,time,this.system.ground)
      else if(a.tick%3===0)advance(a,dt*3,time,this.system.ground)
    }
    return true
  }
  // One pet at a time looks for its place.
  settleOne(){
    const a=this.members[this.placed],{luck}=this.system
    a.tries=(a.tries||0)+1
    const x=this.x+luck.range(-1,1)*this.wide,z=this.z+luck.range(-1,1)*this.deep
    const found=a.kind==='cat'?a.tries<CHOOSY?this.seat(a):this.perch(a,x,z):this.garden(a,x,z)
    if(!found&&a.tries<60)return
    this.placed++
    if(!found)return
    a.hidden=false
    a.q&&facing(a.q,a.yaw)
  }
  off(x,z){
    const u=abs(x-Math.round(x/PITCH)*PITCH),w=abs(z-Math.round(z/PITCH)*PITCH)
    return min(u,w)<ROAD
  }
  // The first thing below a point, from well above all roofs of a suburb.
  below(x,z){
    const {arena,ground}=this.system,h=ground(x,z)
    const hit=arena.physics.ray(from.set(x,h+26,z),down,30)
    return hit&&{y:hit.p.y,up:hit.p.y-h,flat:hit.normal.y,obj:hit.obj}
  }
  garden(a,x,z){
    if(this.off(x,z))return false
    const spot=this.below(x,z)
    if(!spot||spot.up>.45)return false
    for(let i=0;i<4;i++){
      from.set(x,spot.y+.4,z)
      dir.set(sin(i*PI/2),0,cos(i*PI/2))
      if(this.system.arena.physics.ray(from,dir,2.6))return false
    }
    a.p.set(x,spot.y,z)
    a.home={x,z}
    return true
  }
  seat(a){
    const {arena,luck}=this.system
    this.seats??=arena.objects.filter(o=>SEATS.has(o.kind)&&!o.active&&o.s&&this.distance(o.p)===0)
    if(!this.seats.length)return false
    const o=luck.pick(this.seats),t=luck.range(-.4,.4),long=o.s.x>o.s.z
    dir.set(long?t*o.s.x:0,0,long?0:t*o.s.z).applyQuaternion(o.q)
    return this.perch(a,o.p.x+dir.x,o.p.z+dir.z,.45)
  }
  perch(a,x,z,least=1.6){
    const spot=this.below(x,z)
    if(!spot||spot.up<least||spot.up>14||spot.flat<.62||spot.obj?.vehicle)return false
    a.p.set(x,spot.y,z)
    a.high=spot.y
    a.home={x,z}
    this.system.luck.roll()<.5?a.lie=a.stance.lie=1:a.sit=a.stance.sit=1
    return true
  }
  // Somebody who is out for a walk far enough away to come round the corner with a dog
  // gets one. The dog of somebody who has gone indoors unseen goes as well.
  walkOut(eye){
    for(const a of this.walkers){
      if(!a.hidden&&!a.owner&&!a.loose&&!a.dead&&a.away(eye.x,eye.z)>50){a.hidden=true;a.p.x=a.p.z=NOWHERE}
      if(a.hidden&&!a.dead&&this.adopt(a,eye)){a.hidden=false;return}
    }
  }
  adopt(a,eye){
    for(const o of this.system.arena.crowd?.people??[]){
      if(o.dead||o.indoor||o.role!=='civilian'||o.panic>0||o.hound||!o.p||abs(o.p.x-this.x)>this.wide+20||abs(o.p.z-this.z)>this.deep+20)continue
      if(hypot(o.p.x-eye.x,o.p.z-eye.z)<22)continue
      o.hound=a
      a.owner=o
      a.home={x:o.p.x,z:o.p.z}
      a.p.set(o.p.x+.8,this.system.ground(o.p.x,o.p.z),o.p.z+.5)
      return true
    }
    return false
  }
  sitHigh(a,dt,time,eye,d){
    if(a.fear>0)return this.leap(a)
    if(a.tick%90===0){
      const spot=this.below(a.p.x,a.p.z)
      if(!spot||spot.y<a.high-.5)return this.leap(a)
    }
    if(d>70&&a.tick%3)return
    if(a.tick%240===0&&this.system.luck.roll()<.4){a.lie=1-a.lie;a.sit=1-a.lie}
    a.look=d<18?a.bearing(eye.x,eye.z):sin(time*.23+a.id)*.7
    a.nod=sin(time*.31+a.id*2)>.8?-.75+.12*sin(time*8):0
    a.joy=0
    settle(a,dt,time)
  }
  // From the wall or the roof to the ground in one jump, and away.
  leap(a){
    const {system}=this,u=-sin(a.yaw),w=-cos(a.yaw)
    a.high=null
    a.lie=a.sit=0
    a.fear=max(a.fear,.8)
    a.sx=a.p.x-u*4
    a.sz=a.p.z-w*4
    a.p.x+=u*1.2
    a.p.z+=w*1.2
    a.drop=a.p.y-system.ground(a.p.x,a.p.z)
  }
  think(a,time,dt,d){
    const {system}=this,{visitor,luck}=system
    a.look=0
    if(a.fear>0){
      a.fear=max(0,a.fear-dt/8)
      a.sit=a.lie=a.down=a.joy=0
      a.heading=atan2(a.sx-a.p.x,a.sz-a.p.z)+luck.range(-.35,.35)
      a.want=a.nature.run*(.6+.4*min(1,a.fear))
      system.avoid(a)
      if(a.kind!=='cat'&&luck.roll()<.12)this.say(a)
      // A cat makes itself at home where it has stopped, a dog runs back.
      if(a.kind==='cat'&&a.fear===0){a.home.x=a.p.x;a.home.z=a.p.z}
      return
    }
    if(a.owner)return this.follow(a,time,luck)
    if(visitor.low&&d<11&&a.kind!=='cat')return this.greet(a,d,luck)
    if(time<a.until){
      if(a.want>0&&a.away(a.gx,a.gz)<.5)a.stop()
      return
    }
    const roll=luck.roll(),{x,z}=a.home
    a.joy=0
    a.sit=a.lie=a.down=0
    if(roll<.42||a.away(x,z)>7){
      const w=luck.range(0,2*PI),r=luck.range(0,4.5)
      a.go(x+sin(w)*r,z+cos(w)*r,a.nature.walk*(roll<.1?2.4:1))
      system.avoid(a)
      a.down=roll<.3?.7:0
    }else{
      a.stop()
      if(roll<.6)a.sit=1
      else if(roll<.8)a.lie=1
    }
    a.until=time+luck.range(3,11)
  }
  // A dog that knows nobody barks. It wags its tail as soon as one keeps quiet.
  greet(a,d,luck){
    const {visitor}=this.system,friend=visitor.still>2.5
    a.lie=a.down=0
    a.turnTo(visitor.x,visitor.z)
    a.look=a.bearing(visitor.x,visitor.z)*.5
    a.joy=friend?1:.2
    a.want=d>(friend?1.7:4)?a.nature.trot*(friend?.8:.5):0
    a.sit=friend&&d<2.2?1:0
    if(!friend&&luck.roll()<.2)this.say(a)
    this.system.avoid(a)
  }
  say(a){
    a.stance.chew=.9
    a.stance.nod=.25
    this.system.arena.emit('animalCall',a.p.clone(),1,null,a)
  }
  // On the lead: beside the knee, a little ahead, and it sits when they stop.
  follow(a,time){
    const {owner:o}=a,gone=!o.p||o.hound!==a||hypot(o.p.x-a.p.x,o.p.z-a.p.z)>24
    if(gone||o.dead||o.indoor){
      // It stays with whoever has held it.
      a.want=0
      a.sit=1
      if(gone||o.indoor){a.owner=null;a.home={x:a.p.x,z:a.p.z};if(o.hound===a)o.hound=null}
      return
    }
    const speed=hypot(o.v.x,o.v.z),u=speed>.2?o.v.x/speed:o.face.x,w=speed>.2?o.v.z/speed:o.face.z
    const x=o.p.x+w*.62+u*.55,z=o.p.z-u*.62+w*.55,d=a.away(x,z)
    if(speed<.25&&d<.7){
      a.stop()
      a.idle=(a.idle||0)+1
      a.sit=a.idle>12?1:0
      a.look=sin(time*.6+a.id)*.8
      return
    }
    a.idle=a.sit=0
    a.gx=x
    a.gz=z
    a.heading=d>.35?atan2(a.p.x-x,a.p.z-z):atan2(-u,-w)
    a.want=min(a.nature.run,speed+(d>.35?d*1.4:0))
    a.joy=speed>.4?.35:0
    a.down=sin(time*.35+a.id*2)>.86?.6:0
  }
}
