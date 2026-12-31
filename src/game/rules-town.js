import {PITCH,seeded,vec} from './common.js'
import {streetCar} from './traffic.js'
import {underWay} from './crowd-motion.js'
import {join} from './newcomers.js'

// How many cars drive and how many people walk, as a share of the ordinary number
// in this city. The game stands still behind the console while a switch is turned,
// so everybody who has to go does so in the first step after it. Those who come
// appear a few at a time: a car costs the solver about a third of a millisecond.
const CARS=6,PEOPLE=16    // in one step
const LOOK=4,TRIES=7      // places to try for each of them, in this step and in all
const SWEEP=30            // steps between two looks at streets that are to stay empty, or crowded
const FEW=8               // so many too few do not count
const STOP=11.1           // metres from the middle of a junction to the line
const GAP=4,CLOSE=1       // metres between two bumpers: of somebody new, and in the queue that was there
const HALF=2.4            // metres from the middle of a car to its bumper
const BESIDE=9            // metres around the player where nothing appears
const LEVEL=.3            // metres that the road may differ from where the last car drove
const RESERVE=32          // places that the crowd keeps for crews, see crowd-sim.js
const down=vec(0,-1,0),spot=vec(),at=vec()

// Takes away or adds until as many are there as the share asks for. Whoever is on
// top of the ordinary number is marked as `extra`: in a world where most of them sleep,
// in traffic-around.js and crowd-sleep.js, only that tells who has to go again.
class Share{
  constructor(arena,most){
    Object.assign(this,{arena,most})
    this.share=1
    this.usual=0            // with a share of one
    this.owed=this.tries=this.clock=0
    this.lack=0             // of the ordinary ones, who come first
    this.places=[]          // where somebody was when the streets were emptied
    this.random=seeded(7741)
  }
  step(share){
    if(share!==this.share)this.change(share)
    if(this.owed>0){
      // Nobody is put into the water.
      if(!this.arena.flood?.active)this.fill()
    }else if(share!==1&&++this.clock%SWEEP===0)share?this.follow(share):this.empty()
  }
  change(share){
    if(this.share>1)this.shed()
    const there=this.present()
    // While some are still to come, those who are there are not all.
    if(this.share>=1&&this.owed<=0)this.usual=there.length
    this.lack=Math.max(0,this.usual-there.length)
    this.share=share
    this.owe(Math.round(this.usual*share)-there.length,false)
    if(!share){
      this.places=there.map(a=>this.placeOf(a)).filter(Boolean)
      this.empty()
    }else if(this.owed<0)this.thin(there,-this.owed)
    this.limit(share)
  }
  owe(owed,quiet){
    this.owed=owed
    this.tries=owed*TRIES
    this.quiet=quiet         // nobody is to see where they come from
  }
  follow(){}
  // Whether one more is on top of the ordinary number.
  beyond(){
    if(this.lack>0){
      this.lack--
      return false
    }
    return this.share>1
  }
  // Every so-manieth goes, so that all streets keep their share.
  thin(there,n){
    there.forEach((a,i)=>{if(i*n%there.length<n)this.leave(a)})
    this.owed=0
  }
  fill(){
    for(let i=0,came=0;i<LOOK*this.most&&came<this.most&&this.owed>0;i++){
      if(this.tries--<=0)this.owed=0
      else if(this.enter()){this.owed--;came++}
    }
    if(!this.owed)this.places=[]
  }
  any(list){return list[Math.floor(this.random()*list.length)]}
}

export class Streets extends Share{
  constructor(arena,player){
    super(arena,CARS)
    this.player=player
  }
  drives(car){return !!car.speed&&!car.active&&!car.abandoned&&!!car.body&&car!==this.player?.craft?.obj}
  // Those on the roads around the harbour come and go through the tunnels, see newcomers.js.
  present(){return this.arena.cars?.filter(car=>this.drives(car)&&!car.quay)??[]}
  empty(){
    const {cars}=this.arena
    if(cars)for(let i=cars.length-1;i>=0;i--)if(this.drives(cars[i]))this.arena.remove(cars[i])
  }
  leave(car){this.arena.remove(car)}
  shed(){
    const {cars,trafficGrid}=this.arena,waiting=trafficGrid?.around?.waiting
    if(cars)for(let i=cars.length-1;i>=0;i--)if(cars[i].extra&&this.drives(cars[i]))this.arena.remove(cars[i])
    if(waiting)for(let i=waiting.length-1;i>=0;i--)if(waiting[i].extra)waiting.splice(i,1)
  }
  change(share){
    super.change(share)
    this.arena.trafficGrid?.around?.hasten()
  }
  limit(share){
    const flow=this.arena.trafficGrid?.inflow
    if(!flow)return
    // A dense city may hold more wrecks before the oldest one goes.
    flow.most+=Math.round(this.usual*Math.max(0,share-1))-(this.room??0)
    this.room=Math.round(this.usual*Math.max(0,share-1))
  }
  // Not in a turn and not on a bridge, where the lanes swing out.
  placeOf({axis,sign,street,bridge,speed,p,q,s,turn,span,ramp,deck}){
    return turn?.committed||span||ramp||deck?null:{axis,sign,street,bridge,speed,x:p.x,z:p.z,floor:p.y-s.y*.5,q:q.clone()}
  }
  // First where somebody drove before, then somewhere in a block that has drivers.
  enter(){
    if(this.places.length){
      const place=this.places.pop()
      return this.put(place,(place.axis?place.x:place.z)*place.sign,CLOSE)
    }
    const {cars}=this.arena
    for(let i=0;i<8;i++){
      const car=this.any(cars)
      if(!car||!this.drives(car)||car.quay||car.sway)continue
      const place=this.placeOf(car),from=STOP+HALF
      if(place)return this.put(place,Math.floor((car.axis?car.p.x:car.p.z)*car.sign/PITCH)*PITCH+from+this.random()*(PITCH-2*from),GAP)
    }
    return false
  }
  put(place,along,gap){
    const {arena}=this,{axis,sign,street,floor}=place,x=axis?along*sign:place.x,z=axis?place.z:along*sign
    if(Math.abs(along-Math.round(along/PITCH)*PITCH)<STOP+HALF||this.taken(street,sign,along,HALF+gap)||!this.clear(x,z,axis,floor))return false
    const flow=arena.trafficGrid?.inflow,serial=flow?flow.serial++:arena.cars.length+2000
    const car=streetCar(serial,place.speed,this.random)
    car.p.set(x,floor+car.s.y*.5,z)
    Object.assign(car,{axis,sign,street,bridge:place.bridge,q:place.q.clone(),along,velocity:Math.min(place.speed,4),
      extra:this.beyond()})
    join(arena,car)
    return true
  }
  taken(street,sign,along,reach){
    for(const car of this.arena.cars){
      if(car.street!==street||car.sign!==sign||car.quay||!car.body)continue
      if(Math.abs((car.axis?car.p.x:car.p.z)*sign-along)<reach+car.s.z*.5)return true
    }
    return false
  }
  // Nothing lies on the road, nobody stands on it, and the road is still there.
  clear(x,z,axis,floor){
    const {arena,player}=this
    if(player?.eye&&Math.hypot(player.eye.x-x,player.eye.z-z)<BESIDE)return false
    for(let i=-1;i<2;i++){
      const off=i*HALF*.85
      spot.set(x+(axis?off:0),floor+2.6,z+(axis?0:off))
      const hit=arena.physics.ray(spot,down,3.4,null,true)
      if(!hit||Math.abs(hit.p.y-floor)>LEVEL||hit.obj?.vehicle)return false
      at.copy(spot).setY(floor)
      if(arena.crowd?.occupied(at,.9))return false
    }
    return true
  }
}

const strolls=a=>a.role==='civilian'&&a.occupation==='civilian'&&!a.dead&&!a.injury&&!a.airborne&&!a.landing&&!a.indoor
export class Folk extends Share{
  constructor(arena){super(arena,PEOPLE)}
  step(share){if(this.arena.crowd)super.step(share)}
  // The extra people go where the player goes, but he does not see them appear.
  follow(share){
    const there=this.present(),extra=there.filter(a=>a.extra).length,owed=Math.round((there.length-extra)*(share-1))-extra
    if(this.arena.crowd.districts.length&&owed>=FEW)this.owe(owed,true)
  }
  // Whoever ran out of a building is not one of those who walk here every day.
  present(){return this.arena.crowd.people.filter(a=>strolls(a)&&!a.transient)}
  empty(){
    const {crowd}=this.arena
    for(let i=crowd.people.length-1;i>=0;i--)if(strolls(crowd.people[i]))crowd.remove(i)
  }
  leave(a){
    const {crowd}=this.arena,i=crowd.people.indexOf(a)
    if(i>=0)crowd.remove(i)
  }
  shed(){
    const {crowd}=this.arena
    for(let i=crowd.people.length-1;i>=0;i--)if(crowd.people[i].extra&&strolls(crowd.people[i]))crowd.remove(i)
  }
  owe(owed,quiet){
    super.owe(owed,quiet)
    // Only the pavements around the player: most people of the whole world sleep.
    const {crowd,viewer}=this.arena,{nodes,sleep}=crowd,eye=viewer??crowd.eye
    this.nodes=crowd.districts.length?nodes.filter(n=>n.p.distanceToSquared(eye)<sleep.reach**2):nodes
  }
  // In an empty city nobody comes out of the buildings or cars either, and nobody
  // stands at the windows.
  limit(share){
    const {crowd}=this.arena,room=Math.round(this.usual*Math.max(0,share-1))
    crowd.maxPeople+=room-(this.room??0)
    this.room=room
    crowd.evacuationLimit=share?crowd.maxPeople-RESERVE:-Infinity
    crowd.occupants.vacant=!share
  }
  placeOf({p,from,dest}){return from&&dest?{p:p.clone(),from,dest}:null}
  enter(){
    const {crowd,viewer}=this.arena,known=this.places.pop()
    let place=known
    if(!place){
      const from=this.any(this.nodes),dest=from?.links[Math.floor(this.random()*Math.min(2,from.links.length))]
      if(!dest)return false
      place={p:from.p.clone().lerp(dest.p,.06+this.random()*.88),from,dest}
    }
    const {p,from,dest}=place
    if(this.quiet&&!crowd.sleep.unseen(p,p.distanceToSquared(viewer??crowd.eye))||crowd.exitBlocked(p,1))return false
    const a=crowd.add(p,'civilian')
    a.extra=this.beyond()
    a.from=from
    a.dest=dest
    a.face.subVectors(dest.p,p).setY(0).normalize()
    underWay(a)
    return true
  }
}
