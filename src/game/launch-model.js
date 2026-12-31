import {rot} from './common.js'
import {FAR} from './far-shore.js'
import {plainCraft} from './plain-craft.js'

// The sightseeing boat on the river: 18 m long, a cabin all of glass, a sun deck
// under an awning and a wheelhouse. Baked by tools/models/ferry-launch.mjs.
const WHITE=0xe4e0d4,BLUE=0x2c5f77,ABOUT=rot(0,Math.PI)
export function launchParts(){
  const {out,add,keel}=plainCraft()
  // What stops shots and takes the holes are two drums. The planking lies a
  // finger's breadth around them.
  keel(0,.35,0,18,1.8,4.7,BLUE,'drum');keel(0,1.3,0,18.2,.25,4.9,WHITE,'drum')
  for(const a of out)a.clad=.05
  // Whatever knows its box is lost or kept whole, also when the hull breaks.
  const piece=(shape,x,y,w,h,d,color,style)=>{
    const a=add(x,y,0,w,h,d,color,shape,style)
    a.box=a.s
    return a
  }
  for(const [shape,x] of [['launchBow',4.5],['launchStern',-4.5]])
    Object.assign(piece(shape,x,.35,9,1.8,4.7,BLUE),{hull:true,solid:false,thin:true})
  // The cabin has two halves of one shape.
  piece('launchCabin',1.6,2.3,5.2,1.9,3.9,WHITE,FAR.CABIN)
  piece('launchCabin',-3.6,2.3,5.2,1.9,3.9,WHITE,FAR.CABIN).q=ABOUT
  piece('launchDeckFore',1.8,3.35,5.6,.18,4.3,BLUE);piece('launchDeckAft',-3.8,3.35,5.6,.18,4.3,BLUE)
  piece('launchWheelhouse',2.2,4.2,2.6,1.6,2.5,WHITE,FAR.CABIN)
  piece('launchMast',2.2,6,.1,2.2,.1,WHITE)
  return out
}
