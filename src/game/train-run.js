import {LEGS,LENGTH,SPANS,STATIONS,ahead,along,heading,onLoop,spanAt,RAIL} from './viaduct-route.js'
import {SPACING,LONG,BOGIE,MIDDLE} from './train-model.js'

// How the trains drive. A `rake` is a row of coupled cars that is still on the
// rails: {cars,s,v,...} with `s` at the middle of its first car. A healthy
// train is one rake. When a car leaves the rails the rake falls in two.
// Metres a second, and metres a second squared.
export const TOP=14.5,BEND=8.3
const START=1.3,SERVICE=1.1,EMERGENCY=3
// Seconds at a platform, and to open or close the doors.
const DWELL=11,DOORS=1.3
// Room that a train keeps behind the one before it.
const CLEARANCE=34
const CARS=4
// From the middle of the first car to the middle of the train.
const LEAD=(CARS-1)*SPACING/2
const HORN=48             // metres before a corner

// The highest speed at every metre of the line. It falls in time before each
// corner, and rises again once the last car has left it.
const limits=new Float32Array(Math.ceil(LENGTH)).fill(TOP)
{
  const n=limits.length,tail=2*LEAD+LONG/2
  for(const leg of LEGS)if(leg.arc)
    for(let d=-4;d<leg.length+tail;d++)limits[Math.floor(onLoop(leg.from+d))]=BEND
  for(let i=2*n;i>0;i--)limits[(i-1)%n]=Math.min(limits[(i-1)%n],Math.sqrt(limits[i%n]**2+2*SERVICE))
}
export const limitAt=s=>limits[Math.floor(onLoop(s))]
// Where the first car stands when the train is at the platform.
export const haltAt=station=>onLoop(STATIONS[station].s+LEAD)
export function nextStation(s){
  let best=0
  for(let i=1;i<STATIONS.length;i++)if(ahead(s,haltAt(i))<ahead(s,haltAt(best)))best=i
  return best
}
const corners=LEGS.filter(leg=>leg.arc).map(leg=>onLoop(leg.from-HORN))

export function makeRake(cars,s,v,whole){
  return {cars,s,v,whole,next:nextStation(s),wait:0,doors:0,brake:0,horned:-1}
}
const tailOf=rake=>rake.s-(rake.cars.length-1)*SPACING-LONG/2

// Metres of sound track before the first wheels, up to `reach`.
export function trackAhead(line,rake,reach){
  if(!line.broken)return Infinity
  const front=rake.s+BOGIE
  let d=0,span=spanAt(front)
  if(line.gone[span.i])return 0
  d=span.length-ahead(span.from,front)
  while(d<reach){
    span=SPANS[span.next]
    if(line.gone[span.i])return d
    d+=span.length
  }
  return Infinity
}
// Another rake on the same line that has to be left some room.
function roomAhead(line,rake){
  let room=Infinity
  for(let i=0;i<line.rakes.length;i++){
    const other=line.rakes[i]
    if(other!==rake)room=Math.min(room,ahead(rake.s+LONG/2,tailOf(other)))
  }
  return room
}
// The speed that the driver wants at this moment.
function wanted(line,rake,room){
  if(!rake.whole||line.held||rake.wait>0)return 0
  const stop=ahead(rake.s,haltAt(rake.next))
  return Math.min(limitAt(rake.s),Math.sqrt(2*.95*stop),Math.sqrt(2*SERVICE*Math.max(0,room-CLEARANCE)))
}

function atPlatform(line,rake,dt){
  rake.wait-=dt
  const open=rake.wait>DOORS&&rake.wait<DWELL-.6||line.held
  rake.doors=Math.max(0,Math.min(1,rake.doors+(open?dt:-dt)/DOORS))
  if(rake.wait<=0&&rake.doors<=0)rake.wait=0
  else rake.wait=Math.max(rake.wait,.01)
}
function sound(line,rake,brake){
  if(brake>rake.brake)line.arena.emit('trainBrake',rake.cars[0].p.clone(),brake,null,rake)
  rake.brake=brake
  const way=rake.v*.3+1
  for(let i=0;i<corners.length;i++)if(rake.horned!==i&&rake.v>4&&ahead(corners[i],rake.s)<way){
    rake.horned=i
    line.arena.emit('trainHorn',rake.cars[0].p.clone(),1,null,rake)
  }
}

export function drive(line,rake,dt){
  const parked=rake.wait>0
  if(parked)atPlatform(line,rake,dt)
  if(rake.v===0&&(parked||!rake.whole||line.held))return false
  // Nothing brakes harder than wheels on rails, so a gap can be too close.
  const clear=trackAhead(line,rake,110),room=roomAhead(line,rake)
  const danger=!rake.whole||clear<110||room<rake.v*rake.v/(2*SERVICE)
  const goal=wanted(line,rake,room)
  let brake=0
  if(rake.v>goal){
    const rate=danger&&goal<rake.v-.5?EMERGENCY:SERVICE*1.3
    rake.v=Math.max(goal,rake.v-rate*dt)
    brake=rate===EMERGENCY?2:rake.v<7&&goal<rake.v+.3&&ahead(rake.s,haltAt(rake.next))<26?1:0
  }else rake.v=Math.min(goal,rake.v+START*dt)
  sound(line,rake,brake)
  const stop=ahead(rake.s,haltAt(rake.next))
  if(rake.whole&&!line.held&&stop<.12){
    // The last hand's breadth. Doors open once the wheels stand still.
    move(rake,stop)
    rake.v=0
    rake.wait=DWELL
    rake.next=(rake.next+1)%STATIONS.length
    rake.brake=0
    return true
  }
  if(rake.whole&&!line.held&&stop<3)rake.v=Math.max(rake.v,.35)
  move(rake,rake.v*dt)
  return rake.v>0
}
function move(rake,d){
  rake.s=onLoop(rake.s+d)
}

const front={},rear={}
const LEAN=.0005
// Puts a car on the rails with both bogies on the line. `out` gets the pose.
export function seat(s,roll,p,q){
  along(s+BOGIE,front)
  along(s-BOGIE,rear)
  p.set((front.x+rear.x)*.5,RAIL+MIDDLE,(front.z+rear.z)*.5)
  const half=heading(front.x-rear.x,front.z-rear.z)*.5,sy=Math.sin(half),cy=Math.cos(half),sz=Math.sin(roll*.5),cz=Math.cos(roll*.5)
  q.set(sy*sz,sy*cz,cy*sz,cy*cz)
  return front.curve+rear.curve
}
// On a corner the body leans outward, on the straight it rocks a little.
export function sway(car,s,v,dt,curve){
  const goal=-LEAN*.5*curve*v*v+Math.sin(s*.33+car.index*1.7)*.0035*Math.min(1,v/9)
  car.roll+=(goal-car.roll)*Math.min(1,dt*2.4)
}
