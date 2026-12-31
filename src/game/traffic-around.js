import {EDGE} from './common.js'
import {end as DECK_END} from './harbor.js'
import {carOf} from './traffic.js'
import {join} from './newcomers.js'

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
const LINES=48,TRIES=5,CARS=6,LEAP=60,AT_ONCE=300,QUICK=4,RUSH=150
// Metres that a new car needs in front and behind.
const ROOM={ahead:12,behind:7}

const away=(p,eye)=>Math.hypot(p.x-eye.x,p.z-eye.z)
function inPicture(p,eye,dir){
  if(!dir)return false
  const dx=p.x-eye.x,dz=p.z-eye.z,along=dx*dir.x-eye.y*dir.y+dz*dir.z
  return along>0&&along*along>WIDE*WIDE*(dx*dx+eye.y*eye.y+dz*dz)
}

// Is the lane free there, and does nothing lie on it?
function hasRoom(arena,{axis,sign,street,x,z}){
  for(const {street:s,sign:to,p,s:size} of arena.cars){
    if(s!==street||to!==sign)continue
    const along=(axis?p.x-x:p.z-z)*sign,aside=axis?p.z-z:p.x-x
    if(Math.abs(aside)<2&&along<size.z*.5+ROOM.ahead&&along> -size.z*.5-ROOM.behind)return false
  }
  for(const {p,rx,rz} of arena.trafficGrid.streets[street])if(Math.abs(p.x-x)<rx+6&&Math.abs(p.z-z)<rz+6)return false
  return true
}
// Nobody appears on a deck that has lost anything.
function onWholeRoad(grid,{axis,street,x,z}){
  const at=axis?x:z,deck=Math.abs(at)>EDGE&&Math.abs(at)<DECK_END&&grid.decks[street]?.[Number(at>0)]
  return !deck||deck.roadOpen&&!deck.revision
}

const listOf=({kind,paint,serial,axis,sign,street,speed,p:{x,z}})=>({kind,paint,serial,axis,sign,street,speed,x,z})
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
  }
  step(arena,eye){
    const dir=arena.trafficGrid.player?.dir??null,{waiting}=this
    if(Math.abs(eye.x-this.x)+Math.abs(eye.z-this.z)>LEAP){
      this.rush=RUSH
      for(let i=waiting.length-1;i>=0;i--)if(away(waiting[i],eye)<AT_ONCE)this.enter(arena,i)
    }
    this.x=eye.x
    this.z=eye.z
    this.fetch(arena,eye,dir,this.rush>0?QUICK:1)
    if(this.rush>0)this.rush--
    this.dismiss(arena,eye,dir)
  }
  fetch(arena,eye,dir,most){
    const {waiting}=this
    let tries=TRIES
    for(let n=Math.min(LINES,waiting.length);n>0&&most>0&&tries>0&&waiting.length;n--){
      if(++this.line>=waiting.length)this.line=0
      const plan=waiting[this.line],d=away(plan,eye)
      if(d>=BEHIND&&(d>=AHEAD||!inPicture(plan,eye,dir)))continue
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
    join(arena,carOf(plan,grid))
    return true
  }
  dismiss(arena,eye,dir){
    const {cars}=arena
    for(let n=0;n<CARS&&cars.length;n++){
      if(++this.car>=cars.length)this.car=0
      const car=cars[this.car],d=away(car.p,eye)
      if(d<GONE||!idle(car)||d<EVER&&inPicture(car.p,eye,dir))continue
      this.waiting.push(listOf(car))
      arena.remove(car)
      arena.trafficGrid.count=-1
      return
    }
  }
}
