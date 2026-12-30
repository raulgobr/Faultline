import {vec} from './common.js'

export const UNIFORMED={engine:true,patrol:true,apc:true}
export const crewHeight=a=>(a.style?.size||1)*1.02-Math.min(.28,a.recover||0)
export function hostileCrew(a,response){
  return !a.dead&&(a.role==='patrol'||a.role==='apc')&&response?.level>0&&a.unit?.hp>0&&
    response.units.includes(a.unit)
}

const UNSET=1<<29
// Every field exists from the start, in one order. A record that grows fields
// as events happen turns into a hash table, and then each number written to it
// allocates. The scheduler reads only `due` of everyone, every tick.
export class Person{
  constructor(clock){
    // The tick of the next decision. Set it to 0 to act right away.
    this.due=0
    this.dead=false
    this.airborne=false
    this.injury=null
    this.indoor=null
    this.heardAt=0
    this.clock=clock
    this.since=clock.now
    this.role='civilian'
    this.occupation='civilian'
    this.id=0
    this.p=null
    this.v=vec()
    this.face=vec(0,0,1)
    this.speed=0
    this.phase=0
    this.pace=0
    this.lane=0
    this.panic=0
    this.recover=0
    this.wait=0
    this.stall=0
    this.cooldown=0
    // Route along the sidewalk graph.
    this.dest=null
    this.from=null
    this.exit=null
    this.exitAxis=null
    this.signalWait=false
    this.crossing=false
    this.detour=false
    this.heatSight=null
    this.onRubble=false
    // Alarm, and the relay to people nearby.
    this.threat=vec()
    this.indirect=false
    this.warnUntil=0
    this.transient=undefined
    // Tiles of the live grid.
    this.cells=[]
    this.lo=UNSET
    this.hi=UNSET
    this.scan=0
    // Appearance and the displayed pose.
    this.style=null
    this.motion=null
    this.gaze=null
    this.coverage=1
    this.figure=null
    this.reactionPose=null
    // Residents on an open floor, and evacuees in flight.
    this.resident=null
    this.evacuating=null
    this.landing=null
    this.cover=null
    this.plan=null
    this.path=null
    this.waypoint=0
    // Emergency crews.
    this.unit=null
    this.aiming=false
    this.aim=vec()
    this.nozzle=vec()
    this.station=null
    this.offset=0
    this.fire=null
    this.jet=null
    // A fall.
    this.fallPose=null
    this.impactBody=null
    this.fallDir=null
    this.deathAge=0
    this.deathGroundAge=0
    this.settled=false
  }
  // Seconds that have not been simulated yet, for the interpolated display.
  get pending(){return this.clock.now-this.since}
  set pending(seconds){this.since=this.clock.now-seconds}
}

// A driver keeps the record that followed them from the car. Give it the same
// set of fields as everyone else before they step onto the street.
export const adopt=(record,clock)=>
  Object.assign(Object.setPrototypeOf(record,Person.prototype),new Person(clock))
