import {FINISH as F} from '../../src/game/finishes.js'
import {coach} from '../../src/game/automotive-coach.js'
import {Mesh} from '../../src/game/automotive-mesh.js'
import {ambulanceShapes} from '../../src/game/ambulance.js'
import {Bag,tight} from './face-kit.mjs'
import {headlamp} from './face-head.mjs'
import {taillamp} from './face-tail.mjs'
import {front} from './face-front.mjs'
import {rear} from './face-rear.mjs'
import {top} from './face-top.mjs'

// Close-ups of everything that gives the lofted cars a face: lamps, grilles,
// plates, wipers, exhausts and badges. Bodywork around them is in cars.mjs.

// The ambulance wears the cab of the van on a longer chassis, cut off behind
// the front doors. The numbers are those of ambulance.js.
const K=[1.02,1.05,1.06],SHIFT=-.491,BULKHEAD=-1.085
function ambulance(){
  const {body}=coach('van'),bag=new Bag(),cab=new Bag()
  bag.add(headlamp(body,'van').bag.both())
  for(const {whole,half} of [front(body,'van',{plate:false}),top(body,'van',{mast:false})])bag.add(whole).add(half.both())
  for(const [finish,mesh] of bag.parts){
    const moved=mesh.map(v=>{for(let k=0;k<3;k++){v[k]=v[k]*K[k]+(k===2?SHIFT:0);v[k+3]/=K[k]}}),ahead=new Mesh()
    for(let i=0;i<moved.v.length;i+=3){
      const tri=moved.v.slice(i,i+3)
      if(tri.every(v=>v[2]<BULKHEAD))ahead.v.push(...tri)
    }
    cab.put(finish,ahead)
  }
  return {name:'ambulanceCabBright+',box:ambulanceShapes().ambulanceCabBright.box,parts:cab.parts,shade:{reach:.12}}
}

// From the frame of the car into that of a lamp, which faces outwards.
const intoLamp=({p,yaw},mesh)=>mesh.moved(-p[0],-p[1],-p[2]).turned(1,-yaw)

function* models(name){
  const {body,boxes,lamp}=coach(name),bright=new Bag(),lenses=new Bag()
  const head=headlamp(body,name),tail=taillamp(body,name)
  bright.add(head.bag.both())
  for(const made of [front,rear,top]){
    const {whole,half}=made(body,name)
    bright.add(whole).add(half.both())
  }
  lenses.add(tail.bag.both())
  yield {name:name+'Bright+',box:boxes.Bright,parts:bright.parts,shade:{reach:.12}}
  yield {name:name+'Lens+',box:boxes.Lens,parts:lenses.parts,shade:{reach:.12}}
  for(const [piece,glow] of [['Head',head.glow],['Stop',tail.glow]]){
    const {s}=lamp[piece],box={p:[0,0,0],s},right=intoLamp(lamp[piece],tight(glow))
    yield {name:name+piece+'R+',box,parts:[[F.OWN,right]],shade:false}
    yield {name:name+piece+'L+',box,parts:[[F.OWN,right.mirrored()]],shade:false}
  }
}
export default function*(only){
  for(const name of only?[only]:['saloon','suv','hatch','van'])yield* models(name)
  if(!only)yield ambulance()
}
