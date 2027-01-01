// The animals in and on the water, see src/game/sealife-models.js. Every shape
// comes twice: plain for the distance, with a + for up to 24 metres.
import {SHAPES} from '../../src/game/sealife-models.js'
import {dolphin,fish,seal,whale} from './sealife-swimmers.mjs'
import {duck,duckFly,duckling,heron,heronFly,swan,swanFly} from './sealife-fowl.mjs'

const makers={dolphin,whale,seal,fish,duck,duckFly,duckling,swan,swanFly,heron,heronFly}
export default function*(){
  const sizes=new Map(Object.values(SHAPES).map(a=>[a.name,a.size]))
  for(const [name,make] of Object.entries(makers))for(const near of [false,true]){
    const {x,y,z}=sizes.get(name)
    // The box is fixed, so that the vertex stage knows the metres.
    yield {name:near?name+'+':name,box:{p:[0,0,0],s:[x,y,z]},parts:make(near),shade:{reach:Math.min(.6,x*.25),strength:.8}}
  }
}
