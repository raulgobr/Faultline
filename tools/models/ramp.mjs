import {DISTANT,PIECES,RAMP} from '../../src/game/ramp-boxes.js'
import * as small from './ramp-small.mjs'
import * as trucks from './ramp-trucks.mjs'
import * as heavy from './ramp-heavy.mjs'
import * as loose from './ramp-loose.mjs'

// Whatever drives on the apron: node tools/models/bake.mjs ramp. The boxes are those of
// src/game/ramp-boxes.js. Each model is baked twice: light, and as name+ with everything
// that one sees from a few metres.
const bodies={towtug:small.tug,bagcart:small.cart,dolly:small.dolly,beltloader:small.loader,airstairs:small.airstairs,gpu:small.unit,
  fueller:trucks.fueller,catering:trucks.catering,service:trucks.service,deicer:trucks.deicer,
  pushback:heavy.pushback,highloader:heavy.highloader,apronbus:heavy.bus,crashtender:heavy.tender}
export default function*(){
  const only=process.env.ONLY?.split(','),wanted=name=>!only||only.some(n=>name.startsWith(n))
  const twice=function*(name,box,make){
    if(!wanted(name))return
    yield {name,box,parts:make(false).parts,shade:false}
    yield {name:name+'+',box,parts:make(true).parts,shade:{reach:.5,strength:.7}}
  }
  for(const [kind,make] of Object.entries(bodies)){
    const {model,size:[w,h,l]}=RAMP[kind]
    yield* twice(model,{p:[0,h/2,0],s:[w,h,l]},make)
  }
  for(const [name,[p,s]] of Object.entries(PIECES))yield* twice(name,{p,s},loose[name])
  // Near the eye others take their place.
  for(const [name,[p,s]] of Object.entries(DISTANT))if(wanted(name)){
    yield {name,box:{p,s},parts:loose[name]().parts,shade:false}
    yield {name:name+'+',box:{p,s},parts:[]}
  }
}
