import {EDGE,PITCH} from './common.js'
import {end as DECK_END} from './harbor.js'
import {carOf} from './traffic.js'
import {styleOf} from './automotive-parts.js'
import {join} from './newcomers.js'
import {axleLost,laneCentre,roadBounds} from './road-course.js'

// On the shores around the island only those people drive who are near the
// player. Of everybody else there is a line in a list: what he drives, where and
// how fast. He comes to life far out, and goes back into the list when the player
// is far away. So a world full of traffic costs what the city alone did before, in
// every step and while it loads.
//
// Metres from the player at which somebody appears, behind him and in his
// picture, where a car is a few points wide, and at which one goes again.
const BEHIND=430,AHEAD=560,GONE=680,EVER=900
// The picture is this wide (a cosine), with room for a turn of the head.
const WIDE=.35
// Lines of the list and cars that are looked at in one step, and how many of the
// lines may find their place taken. A new car costs about
// half a millisecond, so they come one by one, and quicker after a leap over the
// map. Those close to its end are there at once.
const LINES=48,TRIES=5,CARS=6,LEAP=60,AT_ONCE=300,QUICK=4,RUSH=150,STEPS=60
// Whoever drives out there by himself comes back through the same street, so many
// seconds later at the least, as if he had turned round. Otherwise the streets around
// a player who stays in one place would run empty, and the lines would pile up in the
// list where these streets end. He stays for a while, until he is well inside again.
// When the player drives or flies away from him he only sleeps where he is.
const BACK=10,SPREAD=30,STAYS=20,ON_FOOT=4,SLOW=4
// Metres that a new car needs in front and behind, and from the middle of its lane to
// the side. A parked one only needs its own length. Beside a player who has been there
// for a while nobody appears at all.
const ROOM={ahead:12,behind:7},ASIDE=1.1,BESIDE=45
// Metres from the player at which somebody has left a fallen district for good, behind
// him and in his picture.
const LEFT=90,LEFT_SEEN=340

const FAR_OFF=24           // no car reaches as far as this

const away=(p,eye)=>Math.hypot(p.x-eye.x,p.z-eye.z)
function inPicture(p,eye,dir){
  if(!dir)return false
  const dx=p.x-eye.x,dz=p.z-eye.z,along=dx*dir.x-eye.y*dir.y+dz*dir.z
  return along>0&&along*along>WIDE*WIDE*(dx*dx+eye.y*eye.y+dz*dz)
}

// Is the lane free there, and does nothing lie on it? A car of another street, or one
// that the water has left across the lane, counts with whatever part of it is in there.
const bounds={rx:0,rz:0}
function hasRoom(arena,plan){
  const {kind,speed,axis,sign,street,x,z}=plan,size=styleOf(kind).s
  const own=speed?0:size.z*.5+.3,ahead=own||ROOM.ahead,behind=own||ROOM.behind,aside=Math.max(ASIDE,size.x*.5)
  if(plan.q&&axleLost(arena.craters,{kind,p:plan,q:plan.q,s:size}))return false
  for(const {p,q,s} of arena.cars){
    const dx=p.x-x,dz=p.z-z
    if(Math.abs(dx)>FAR_OFF||Math.abs(dz)>FAR_OFF)continue
    roadBounds(bounds,s,q)
    const along=(axis?dx:dz)*sign,half=axis?bounds.rx:bounds.rz
    if(Math.abs(axis?dz:dx)<aside+(axis?bounds.rz:bounds.rx)&&along<half+ahead&&along> -half-behind)return false
  }
  // A parked car in a yard can be off the street grid entirely.
  if(street>=0)for(const {p,rx,rz} of arena.trafficGrid.streets[street])if(Math.abs(p.x-x)<rx+6&&Math.abs(p.z-z)<rz+6)return false
  return true
}
// Nobody appears on a deck that has lost anything.
function onWholeRoad(grid,{axis,street,x,z}){
  const at=axis?x:z,deck=Math.abs(at)>EDGE&&Math.abs(at)<DECK_END&&grid.decks[street]?.[Number(at>0)]
  return !deck||deck.roadOpen&&!deck.revision
}

export const listOf=({kind,paint,serial,axis,sign,street,speed,extra,p:{x,z}})=>({kind,paint,serial,axis,sign,street,speed,extra,x,z})
function returning(line,eye,time){
  const back={...line,back:time+BACK+line.serial%SPREAD},{axis}=line,along=axis?'x':'z'
  // Not into the crossing traffic of a junction.
  back[along]=(Math.floor(line[along]/PITCH)+.5)*PITCH
  if((axis?line.x-eye.x:line.z-eye.z)*line.sign<=0)return back
  back.sign=-line.sign
  back[axis?'z':'x']=laneCentre(back)
  return back
}
// Whoever drives along in peace may go. Of those at a kerb only the ones that
// came from the list, the others belong to the city.
function idle(car){
  if(!car.body||car.active||car.abandoned||car.damage||car.dents||car.tyres||car.quay||car.fuse!=null)return false
  return car.speed?!car.turn&&!car.nerve&&!car.span&&!car.deck&&!car.sway&&!car.lean&&car.errand<0:car.listed
}

export class Surroundings{
  constructor(waiting=[]){
    this.waiting=waiting
    this.line=this.car=this.rush=0
    this.x=this.z=Infinity
    this.pace=0            // of the player, in metres per second
  }
  // After a switch of the sandbox everybody comes at once, like after a leap.
  hasten(){this.rush=RUSH}
  step(arena,eye){
    const dir=arena.trafficGrid.player?.dir??null,{waiting}=this,moved=Math.abs(eye.x-this.x)+Math.abs(eye.z-this.z)
    this.pace+=(Math.min(moved,LEAP)*STEPS-this.pace)*.03
    if(moved>LEAP&&!arena.flood?.active){
      this.hasten()
      // Drivers returning after the flood have a start time. They always
      // go through the visibility checks below, even during a map jump.
      for(let i=waiting.length-1;i>=0;i--)if(waiting[i].from==null&&away(waiting[i],eye)<AT_ONCE)this.enter(arena,i)
    }
    this.x=eye.x
    this.z=eye.z
    // Nobody drives into a flooded city.
    if(!arena.flood?.active)this.fetch(arena,eye,dir,this.rush>0?QUICK:1)
    if(this.rush>0)this.rush--
    this.dismiss(arena,eye,dir)
  }
  fetch(arena,eye,dir,most){
    const {waiting}=this
    let tries=TRIES
    for(let n=Math.min(LINES,waiting.length);n>0&&most>0&&tries>0&&waiting.length;n--){
      if(++this.line>=waiting.length)this.line=0
      const plan=waiting[this.line],d=away(plan,eye),seen=inPicture(plan,eye,dir)
      if(plan.from>arena.time||d>=(seen?AHEAD:BEHIND)&&!(plan.back<=arena.time&&d<EVER+GONE-AHEAD))continue
      // Whoever found his place taken before does not appear in front of the player.
      if((!this.rush||plan.from!=null)&&(d<BESIDE||seen&&d<AT_ONCE))continue
      if(this.enter(arena,this.line))most--
      else tries--
    }
  }
  enter(arena,i){
    const {waiting}=this,plan=waiting[i],{trafficGrid:grid}=arena
    // A switch of the sandbox thins the traffic, see rules-town.js.
    if(plan.speed&&plan.serial%16>=16*(arena.rules?.traffic??1))return false
    if(!onWholeRoad(grid,plan)||!hasRoom(arena,plan))return false
    waiting[i]=waiting[waiting.length-1]
    waiting.pop()
    const car=Object.assign(carOf(plan,grid),{extra:plan.extra,stays:plan.back?arena.time+STAYS:0})
    // Many come back at the same place. Slowly, or a lorry would not stop in time
    // behind somebody who waits at the light.
    if(plan.back)car.velocity=Math.min(car.velocity,SLOW)
    join(arena,car)
    return true
  }
  dismiss(arena,eye,dir){
    const {cars}=arena
    for(let n=0;n<CARS&&cars.length;n++){
      if(++this.car>=cars.length)this.car=0
      const car=cars[this.car],d=away(car.p,eye),{leaving}=car
      if(d<(leaving?LEFT:GONE)||car.stays>arena.time||!idle(car)||d<(leaving?LEFT_SEEN:EVER)&&inPicture(car.p,eye,dir))continue
      const line=listOf(car)
      if(!leaving)this.waiting.push(car.speed&&this.pace<=Math.max(ON_FOOT,car.velocity)?returning(line,eye,arena.time):line)
      arena.remove(car)
      arena.trafficGrid.count=-1
      return
    }
  }
}
