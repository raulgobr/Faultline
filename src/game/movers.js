import {ID} from './common.js'
import {Batch,bodyModel} from './batches.js'

const REFRESH=48,GLANCE=4
let serial=0
// Detail levels of a car without its fine trim, and what casts its shadow.
export const PANELS=0,ROAD=1,OUTLINE=2,HULLS=3
const origin={x:0,y:0,z:0}
// From the road level on, a part may have a simpler shape of its own.
const simple=a=>a.low||(a.shape==='trim'?'box':a.shape)

// An object that can move, with its geometry packed once in the space of
// the body. A frame then only turns and shifts the packed numbers.
export class Mover{
  constructor(body){
    this.body=body
    this.parts=this.batch=null
    this.levels=[null,null,null,null]
    this.packed=[0,0,0,0]
    this.version=this.due=this.look=0
    this.phase=serial++%REFRESH
    this.braking=this.flash=this.damage=this.wrecked=this.detailed=this.panels=undefined
  }
  // Broken pieces never change shape. A new parts array is a new shape.
  model(){
    const {parts}=this.body
    if(this.parts!==parts){this.parts=parts;this.batch=bodyModel(parts)}
    return this.batch
  }
  // A visible change (brakes, hazard lights, a dent) packs a car again. Steering
  // and anything else that it may animate is picked up within REFRESH
  // frames, or within a few when the car is turning.
  inspect(frame){
    const car=this.body
    this.look=frame+GLANCE
    if(frame<this.due&&this.braking===car.braking&&this.flash===car.flash&&this.damage===car.damage&&this.wrecked===car.wrecked&&
      this.detailed===car.detailed&&this.panels===car.bodyParts.length)return
    this.braking=car.braking
    this.flash=car.flash
    this.damage=car.damage
    this.wrecked=car.wrecked
    this.detailed=car.detailed
    this.panels=car.bodyParts.length
    this.version++
    // Spread the cars, so they never all come due in the same frame.
    this.due=frame+(car.turn?6:REFRESH-(frame+this.phase)%(REFRESH>>1))
  }
  car(level,frame){
    // Distant cars are looked at in every fourth frame.
    if(level===PANELS||level===HULLS||frame>=this.look)this.inspect(frame)
    const batch=this.levels[level]??=new Batch(4)
    if(this.packed[level]!==this.version){
      const car=this.body
      this.packed[level]=this.version
      batch.reset()
      if(level===PANELS)batch.parts(car.bodyParts,origin)
      else if(level!==HULLS)for(const a of level===ROAD?car.roadParts:car.outline)
        batch.add(simple(a),a.p,a.s,a.q,a.color,a.mat,a.param,a.cabin??1)
      else if(car.caster)batch.parts([car.caster],origin)
      else for(const a of car.hulls)batch.add('box',a.p,a.s,a.q||ID)
    }
    return batch
  }
}
