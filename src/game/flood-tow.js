import {PITCH,clamp} from './common.js'
import {laneCentre} from './road-course.js'
import {inView} from './spawn-sight.js'
import {listOf} from './traffic-around.js'

// After a flood the cars stand where the water has left them, many of them across a
// lane. While the mud dries they are towed, and whoever drove or parked in these
// streets before comes back in a car. Both happen little by little and where nobody
// looks. Wrecks stay where they are, like all that has been destroyed.
const CLOSE=45            // metres from the player within which every car stays
const JUNCTION=18         // metres from the middle of a junction in which nobody sets off
const FIRST=12            // seconds until the first one is back
const CLEAR=.45           // of the time, then every car has had its turn to be towed
const SHUFFLE=.618        // so that neighbours do not come back one after the other

// Where somebody has to come back to, as a line of the list in traffic-around.js.
function homeOf(car){
  const line=listOf(car)
  // At a kerb or a petrol pump, exactly as before.
  if(!car.speed)return {...line,listed:car.listed,y:car.p.y,q:car.q.clone(),refuel:car.refuel}
  // Until the turn ends the lane is still the incoming one. The arc can
  // cross the last junction of that street, with only water beyond it.
  const along=car.axis?'x':'z',at=car.turn?.travel?car.sign*car.turn.enter:line[along]
  const block=Math.floor(at/PITCH)*PITCH
  return {...line,[car.axis?'z':'x']:laneCentre(car),[along]:block+clamp(at-block,JUNCTION,PITCH-JUNCTION)}
}

export class Towing{
  constructor(arena){
    this.arena=arena
    this.homes=new Map()
    this.lost=[]
    this.pace=this.due=0     // cars in a second, and those whose turn it is
  }
  // The water is about to take this car. Harbour roads and decks fill up by
  // themselves, see newcomers.js.
  keep(car){
    if(car.active||car.abandoned||car.quay||car.span||car.deck||car.ramp||car.street==null||this.homes.has(car))return
    this.homes.set(car,homeOf(car))
  }
  // The water has gone. Within `seconds` everybody is back.
  begin(lost,seconds){
    const {arena,homes}=this,{around,inflow}=arena.trafficGrid??{},dense=arena.rules?.traffic>1
    this.lost=[...new Set([...this.lost,...lost])]
    this.pace=this.lost.length/(seconds*CLEAR)
    let i=0
    if(around)for(const home of homes.values()){
      // The switch of the sandbox may have been turned back meanwhile.
      if(home.extra&&!dense)continue
      const from=arena.time+FIRST+(i++*SHUFFLE)%1*(seconds-FIRST)
      around.waiting.push({...home,from,serial:inflow?inflow.serial++:home.serial})
    }
    homes.clear()
  }
  step(dt){
    const {arena,lost}=this
    if(!lost.length)return
    for(this.due+=this.pace*dt;this.due>=1&&lost.length;this.due--){
      const car=lost.pop()
      if(!car.body||car.wrecked||car.driven||!arena.cars.includes(car))continue
      if(this.unseen(car))arena.remove(car)
      else lost.unshift(car)
    }
  }
  unseen(car){
    const {arena}=this,{p}=car,{viewer}=arena
    if(car===arena.held||car===arena.trafficGrid?.player?.anchor?.obj||car.fuse!=null)return false
    if(viewer&&(p.x-viewer.x)**2+(p.z-viewer.z)**2<CLOSE*CLOSE)return false
    return !inView(arena,p,p.y+.6,car)
  }
  dispose(){
    this.homes.clear()
    this.lost.length=0
  }
}
