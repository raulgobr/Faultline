import {vec} from './common.js'
import {MOOD} from './crowd-mood.js'

export const UNIFORMED={engine:true,patrol:true,apc:true,truck:true,ambulance:true}
// Roles that carry a gun and use it.
export const ARMED={patrol:true,apc:true,truck:true}
export const crewHeight=a=>(a.style?.size||1)*(1.02-.36*(a.crouch||0)*(1-(a.prone||0))-.78*(a.prone||0))-Math.min(.28,a.recover||0)
// Soldiers fight on after their truck has gone.
export function hostileCrew(a,response){
  return !a.dead&&ARMED[a.role]&&response?.level>0&&(!!a.soldier||a.unit?.hp>0&&
    response.units.includes(a.unit))
}

export const UNSET=1<<29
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
    // How fast they turn, what is left of the turn, what the legs push with and
    // how far the steps to a standstill still go, see crowd-motion.js. Whoever
    // is in the way of something fast jumps.
    this.dodge=false
    this.spin=0
    this.turn=0
    this.push=0
    this.halt=0
    this.pace=0
    this.lane=0
    this.panic=0
    this.recover=0
    this.wait=0
    this.stall=this.heldX=this.heldZ=this.squeeze=0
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
    // What they are doing, for the drawing code, and the reasons behind it.
    // `trait` is a fixed number from 0 to 1 that stands for their character.
    this.mood=MOOD.CALM
    this.act=0
    this.look=vec()
    this.nod=0
    this.trait=0
    this.shaken=0
    // Frightened by smoke in sight, the plumes they have turned back from, one
    // bit each, and when they may turn round again.
    this.sight=false
    this.fled=0
    this.turned=0
    // 1 while they leave a zone of crowd-exodus.js.
    this.flight=0
    this.tripAt=0
    this.down=0
    // When they last started at a bang, from where and how much, and when they
    // went down.
    this.jolt=this.joltX=this.joltZ=0
    this.fell=0
    this.partner=null
    // Somebody they talk to, and somebody they walk along with arm in arm, on
    // their left (1) or right (-1).
    this.friend=null
    this.escort=null
    // Out in the country, where only the closest ones are awake, see crowd-trails.js.
    this.wild=false
    // Who they are out with. The two take the same way at every corner.
    this.mate=null
    this.grip=1
    // Where paramedics are going, and the stretcher that somebody lies on, or
    // true while they wait for it.
    this.goal=null
    this.carried=null
    // The resident of an open storey that this was until somebody hit them.
    this.tenant=null
    // 1 while they push a stretcher, -1 while they pull one.
    this.tow=0
    this.limp=0
    this.limpSide=1
    this.limpUntil=0
    this.dusted=0
    // The path of a falling building that they are in.
    this.strip=null
    // A place to pause at, and the closed area they came to see.
    this.spot=null
    this.spotAct=0
    this.spotFor=0
    this.spotLook=null
    this.show=null
    this.bored=0
    // The place in a line or the seat that they have taken, see crowd-spots.js, how
    // far they have sat down, from 0 to 1, and whether their hands lie in their lap.
    this.stay=null
    this.seated=0
    this.lap=0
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
    this.think=0
    this.patience=0
    this.searched=0
    // Soldiers: orders and post (see soldiers.js), and from 0 to 1 how far they
    // are down on one knee or on the belly. Leaning goes from -1 to 1.
    this.soldier=null
    this.crouch=0
    this.prone=0
    this.lean=0
    // A fall.
    this.fallPose=null
    // Joints on their way down or on the ground, and blood on the clothes.
    this.ragdoll=null
    this.wounds=null
    this.fallDir=null
    this.deathAge=0
    this.deathGroundAge=0
    this.settled=false
  }
  // Seconds that have not been simulated yet, for the interpolated display.
  get pending(){return this.clock.now-this.since}
  set pending(seconds){this.since=this.clock.now-seconds}
}

// The engine compiles the crowd's code for the kind of number that each field
// holds. The first fraction in a field that has only held whole numbers throws
// all of that code away, in the middle of a collapse and several times in a
// row. So show it somebody with fractions before the real people arrive. The
// engine forgets the lesson once nobody of that kind is left: keep the sample.
const WHOLE=new Set(['flight','due','id','mood','act','spotAct','limpSide','lo','hi','scan','waypoint'])
export const sample=new Person({now:0})
for(const key of Object.keys(sample))
  if(typeof sample[key]==='number'&&!WHOLE.has(key))sample[key]=.5
sample.transient=.5

// A driver keeps the record that followed them from the car. Give it the same
// set of fields as everyone else before they step onto the street.
export const adopt=(record,clock)=>
  Object.assign(Object.setPrototypeOf(record,Person.prototype),new Person(clock))
