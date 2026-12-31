import {carTyre,lugTyre} from './wheels-tyres.mjs'
import {barrel,rim,rims} from './wheels-rims.mjs'
import {carBrakes} from './wheels-brakes.mjs'
import {heavies,truckBrakes,truckTyre} from './wheels-heavy.mjs'

// The boxes that src/game/automotive-wheels.js gives its parts, at the size at
// which the wheels are drawn here.
const R=.335,W=.215,RIM=.23
const box=(...s)=>({p:[0,0,0],s})
const shade={reach:.09,strength:1}

// The faces are drawn for the right side. The left one gets the mirror image.
function* sides(name,parts,box){
  yield {name:name+'R+',box,parts,shade}
  yield {name:name+'L+',box,parts:parts.map(([finish,mesh])=>[finish,mesh.mirrored()]),shade}
}

export default function*(){
  const tyre=carTyre()
  yield {name:'tyre+',box:box(2*R,W,2*R),parts:tyre,shade:{reach:.035,strength:1}}
  yield {name:'rim+',box:box(2*RIM+.012,W,2*RIM+.012),parts:carBrakes(),against:[barrel()],shade}
  for(const name of rims)yield* sides(name,rim(name),box(W,2*RIM,2*RIM))
  // Trucks, then the army: the size of the tyre and of the space inside the rim.
  yield {name:'tyreTruck+',box:box(1.02,.27,1.02),parts:truckTyre(),shade:{reach:.05,strength:1}}
  yield {name:'tyreLug+',box:box(1.12,.33,1.12),parts:lugTyre(),shade:{reach:.09,strength:1}}
  yield {name:'rimTruck+',box:box(.634,.27,.634),parts:truckBrakes(),shade}
  for(const [name,make] of Object.entries(heavies))
    yield* sides(name,make(),name==='army'?box(.33,.6785,.6785):box(.27,.618,.618))
}
