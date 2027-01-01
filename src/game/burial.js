import {writeOff} from './car-wreck.js'
import {UP} from './common.js'
import {onLand} from './world.js'
import {inCountry} from './terrain-contact.js'
import {halfExtent} from './physics.js'
import {driverImpact} from './drivers.js'

// A pile grows tread by tread through whatever already lies there. The solver
// pushes two solids apart for as long as they overlap, which kept a street
// full of debris awake. So every new tread settles the matter at once: what it
// covers becomes part of the pile, and what still sticks out is wedged. That
// stays where it is, drawn and solid, but no longer moves or costs anything.
const mostWedged=90
const touch=.03
const LONG=7
const passing=3.5
const under=(o,{p,s})=>Math.abs(o.p.x-p.x)<s.x*.5-.2&&Math.abs(o.p.z-p.z)<s.z*.5-.2

export function engulf(arena,ruin,step){
  const top=step.p.y+step.s.y*.5,wedged=arena.wedged??=new Set()
  for(const o of wedged)if(under(o,step)&&sinks(o,top))take(arena,ruin,o)
  for(const o of arena.active){
    if(!o.body||o===arena.held||o.thrown>0||o.military||o.kind==='bridge'||!under(o,step))continue
    const depth=top-o.p.y+halfExtent(o.s,o.q,UP)
    if(depth<touch)continue
    if(sinks(o,top))take(arena,ruin,o)
    else if(o.vehicle)raise(o,depth)
    else if(!(o.speedBefore>passing))wedge(arena,ruin,o)
  }
  if(!ruin.heap||!arena.cars)return
  for(const car of arena.cars.filter(car=>!car.active&&under(car,step)&&car.p.y<top))take(arena,ruin,car)
}

// Rubble and cars go under once they are half covered. Anything taller stands
// or lies in the pile until little more than its tip shows.
// A long beam is never gone altogether.
const sinks=(o,top)=>!(o.kind==='structure'&&Math.max(o.s.x,o.s.y,o.s.z)>LONG)&&o.p.y+(o.rubble||o.vehicle?0:halfExtent(o.s,o.q,UP)*.7)<top

// The masonry of a piece counts for the pile that it is stuck in.
function load(ruin,o){
  if(o.masonry)ruin.volume+=o.masonry.volume
  o.masonry=null
}

function take(arena,ruin,o){
  load(ruin,o)
  swallow(arena,o)
}

// A car rides up on the pile, like on a jack.
function raise(car,by){
  car.p.y+=by
  car.body.setTranslation(car.p,false)
}

function wedge(arena,ruin,o){
  const {wedged,physics,viewer}=arena
  load(ruin,o)
  physics.remove(o)
  physics.mount(o)
  o.active=false
  o.resting=true
  o.beforeV=null
  o.pile=ruin
  arena.active.delete(o)
  arena.rubble.delete(o)
  wedged.add(o)
  if(wedged.size<=mostWedged)return
  let last=o,far=-1
  for(const w of wedged){
    const distance=viewer?w.p.distanceToSquared(viewer):0
    if(distance>far){far=distance;last=w}
  }
  arena.remove(last)
}

// The pile has sunk into a crater and takes along what is stuck in it.
export function sinkWedged(arena,ruin,shift){
  for(const o of arena.wedged??[])if(o.pile===ruin){
    o.p.y+=shift
    arena.physics.remove(o)
    arena.physics.mount(o)
  }
}

// A car that something holds down in the road for this long is flat.
const flat=.5
const pressed=.15
export function flattenCars(arena,dt){
  for(const car of arena.active){
    if(!car.vehicle||car.p.y>.5&&!inCountry(car.p.x,car.p.z)||car===arena.held||car.submerged||car.hp>0||!onLand(car.p.x,car.p.z))continue
    car.pressed=car.p.y<arena.streetHeight(car.p)-pressed?(car.pressed??0)+dt:0
    if(car.pressed>flat)swallow(arena,car)
  }
}

// Whatever ends up under all this is gone for good, and so is the driver.
export function swallow(arena,o){
  if(o.vehicle&&!o.wrecked){
    o.cabinDamage=1
    driverImpact(arena,o,true)
    o.wrecked=true
    writeOff(arena,o)
  }
  arena.remove(o)
}
