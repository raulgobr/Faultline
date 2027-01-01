import {vec} from './common.js'
import {pedestrianHead} from './crowd-model.js'
import {clearLine} from './smoke-sight.js'
import {cover} from './spawn-sight.js'
import {sightRange} from './visibility.js'

// Who has the player in sight: the units of the pursuit, somebody in the street before
// anybody has been called, and nobody while a stolen vehicle hides him.

// Metres from which each of them makes him out in the open by day.
export const VISION={fighter:420,helicopter:207,tank:159,apc:129,truck:140,patrol:76}
export const AIR={helicopter:true,fighter:true}
const SILENT=.35          // share of their sight that counts while the radio is dead
// Still on the way into the city, or on a landing craft.
export const coming=u=>u.route?.travel<u.route?.lead||!!u.aboard
const spare=vec(),sight=vec(),observer=vec()

// Metres from which one of them makes out the player where he is now.
export function rangeOf(response,kind,unit=null){
  const {arena,player,command}=response
  // Without their radio nobody passes on what he sees from far away, and aircraft that
  // search need the radar as well. Only the worse of the two counts: with both of them
  // a helicopter would find nobody from where it circles, not even in its own light.
  const heard=arena.meridian?.silent>0?SILENT:1,led=response.searching&&AIR[kind]?command.keen:1
  return Math.min(heard,led)*sightRange(arena,player.eye,VISION[kind],unit)
}
// Whether one of them sees the player at this moment.
export function sighted(response){
  const {arena,player}=response
  response.veiled=false
  const visible=(p,height,kind,unit)=>{
    observer.copy(p)
    observer.y+=height
    const d=sight.subVectors(player.eye,observer).length()
    // Firefighters and medics have no range at all.
    if(!(d<=response.rangeOf(kind,unit))){
      if(d<=VISION[kind])response.veiled=true
      return false
    }
    return d<.1||!cover(arena,observer,sight.multiplyScalar(1/d),d-.06,unit)
  }
  if(arena.boss?.alive){
    response.hadObservers=true
    if(arena.boss.watching)return true
  }
  for(const u of response.units){
    if(u.hp<=0||!VISION[u.kind]||u.failing||u.leaving||u.dislodged&&!u.stopped||!u.p)continue
    // Dismounted officers have individual sight lines below.
    if(u.kind==='patrol'&&u.crew?.length===2)continue
    // Jets are far away most of the time and do not count as a witness there,
    // and neither does anybody who is still on the way into the city.
    if((u.kind==='fighter'||coming(u))&&u.p.distanceTo(player.eye)>VISION[u.kind])continue
    response.hadObservers=true
    if(visible(u.p,u.kind==='helicopter'?-.65:(u.s?.y??2)*.5+.32,u.kind,u))return true
  }
  return armedSee(response,visible)
}
// A dismounted officer can see around a corner while the car cannot.
function armedSee(response,visible){
  const {arena,player,units}=response
  for(const a of arena.crowd?.armed||[]){
    if(a.soldier){
      // Soldiers look round all the time, see soldiers.js. Ask them.
      response.hadObservers=true
      if(a.soldier.sees&&!a.dead)return true
      const d=a.p.distanceTo(player.eye)
      if(d<VISION.truck&&d>response.rangeOf('truck'))response.veiled=true
      continue
    }
    if(a.dead||!(a.unit?.hp>0)||!units.includes(a.unit))continue
    response.hadObservers=true
    // Follow the same kneel and recovery as the model. A conscious
    // officer may still report a sighting, but cannot see over cover.
    if(a.injury&&a.face&&a.style?.size&&Number.isFinite(a.speed)&&Number.isFinite(a.phase)){
      if(visible(pedestrianHead(a,spare),0,a.role,null))return true
    }else if(visible(a.p,1.56*(a.style?.size||1),a.role,null))return true
  }
  return false
}

// --- before the first star ---------------------------------------------------------
// The police come in any case. While nobody has seen who it was they come later.
export const UNSEEN=20    // seconds
const AGAIN=.5,TURNS=3    // seconds between two looks, and looks until everybody was asked
const EYES=1.6
export class Witness{
  constructor(response){
    this.response=response
    this.seen=true          // somebody has seen him, or there is nobody who could
    this.next=this.turn=0
  }
  // The first report of a hunt. Where there are no people everything is as ever.
  ask(){
    this.seen=!this.response.arena.crowd?.nearby
    this.next=0
  }
  // Every step until the first star. Each look asks every third of the people around him.
  step(){
    const {response}=this,{arena}=response,{time}=arena
    if(this.seen||time<this.next)return
    this.next=time+AGAIN
    this.seen=this.look()
    if(!this.seen)return
    // From now on the call is as quick as ever, with time for the three beeps.
    response.starAt=Math.max(response.starAt,Math.min(response.advance,time+3))
    response.schedule()
  }
  look(){
    const {arena:{crowd},arena,player:{eye}}=this.response,reach=sightRange(arena,eye,VISION.patrol)
    let n=this.turn=(this.turn+1)%TURNS,seen=false
    crowd.nearby(eye,reach,({p})=>{
      if(!seen&&n++%TURNS===0&&p.distanceToSquared(eye)<=reach*reach)
        seen=clearLine(crowd.blocks,p.x,p.y+EYES,p.z,eye.x,eye.y,eye.z)
    })
    return seen
  }
}

// --- a stolen vehicle ----------------------------------------------------------------
// Bought: whoever gets into a vehicle while none of them looks is a stranger in it for a
// while. A shot, a crash or getting out ends that. sightRange() in visibility.js asks here.
const RAM=1,BESIDE=9      // size of a crash, and metres from the player to it
export class Disguise{
  constructor(response){
    this.response=response
    this.until=-Infinity
  }
  get on(){return this.response.arena.time<this.until}
  drop(){this.until=-Infinity}
  // `fires` tells that the event is a shot of the player.
  event(kind,p,size,fires){
    if(kind==='board')this.put()
    else if(this.on&&(fires||kind==='alight'||
      kind==='crumple'&&size>=RAM&&p.distanceToSquared(this.response.player.eye)<BESIDE*BESIDE))this.drop()
  }
  put(){
    const {response}=this,{arena,level,player}=response,seconds=arena.perks?.disguise??0
    // The crew of a stolen car belongs to nobody any more by now, but it was asked before.
    if(!seconds||level&&(response.watched||response.sighted()))return
    this.until=arena.time+seconds
    if(level)arena.emit('notice',player.eye.clone(),1,null,
      {text:'In disguise',sub:'Nobody knows you in here until you fire or ram',tone:'good'})
  }
}
