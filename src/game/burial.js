import {onLand} from './world.js'
import {driverImpact} from './drivers.js'

// A car that something holds down in the road for this long is flat.
const flat=.5
const pressed=.15
export function flattenCars(arena,dt){
  for(const car of arena.active){
    if(!car.vehicle||car.p.y>.5||car===arena.held||car.submerged||car.hp>0||!onLand(car.p.x,car.p.z))continue
    car.pressed=car.p.y<arena.streetHeight(car.p)-pressed?(car.pressed??0)+dt:0
    if(car.pressed>flat)swallow(arena,car)
  }
}

export function swallow(arena,o){
  if(o.vehicle&&!o.wrecked){
    o.cabinDamage=1
    driverImpact(arena,o,true)
    o.wrecked=true
    arena.score.destroy(o)
    arena.award(o.p,o.kind==='tanker'?3000:750,'vehicle')
  }
  arena.remove(o)
}
