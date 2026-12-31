// The columns of the two lowest storeys, with their caps and feet. Each is in
// the box of the plain part that it replaces, see place() in district.js.
import {FINISH as F} from '../../src/game/finishes.js'
import {merge} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'

const slabs=list=>merge(...list.map(([w,d,low,high,bevel=.012])=>kit.box(w,high-low,d,[0,(low+high)/2,0],bevel)))
// Panels with a moulded frame on the three sides that can be seen.
function shaft(){
  const body=kit.box(.66,3.96,.82,[0,-.02,0],.03),parts=[body]       // ends inside its cap
  const frame=(half,low,high,out)=>[
    kit.border([[-half,low],[half,low],[half,high],[-half,high]],[[-half+.035,low+.035],[half-.035,low+.035],[half-.035,high-.035],[-half+.035,high-.035]],{z0:out-.01,z1:out+.022,bevel:.01}),
    kit.border([[-half+.055,low+.055],[half-.055,low+.055],[half-.055,high-.055],[-half+.055,high-.055]],[[-half+.07,low+.07],[half-.07,low+.07],[half-.07,high-.07],[-half+.07,high-.07]],{z0:out-.01,z1:out+.01,bevel:.004})]
  for(const [low,high] of [[-1.52,-.42],[-.3,1.6]]){
    parts.push(...frame(.25,low,high,.41))
    for(const s of [-1,1])parts.push(...frame(.32,low,high,.33).map(m=>m.turned(1,s*Math.PI/2)))
  }
  return [[F.OWN,merge(...parts)]]
}
const cap=()=>[[F.OWN,slabs([[.69,.85,-.12,-.07],[.72,.88,-.075,-.045,.014],[.76,.92,-.05,-.005,.02],[.81,.97,-.01,.045,.022],[.84,1,.04,.12,.01]])]]
const foot=()=>[[F.OWN,slabs([[.8,.96,-.16,.03,.016],[.77,.93,.025,.075,.02],[.725,.885,.07,.115,.02],[.7,.86,.11,.16,.018]])]]
export function* columns(){
  yield {name:'pierShaft',box:{p:[0,0,0],s:[.68,4,.84]},parts:shaft(),shade:{reach:.2}}
  yield {name:'pierCap',box:{p:[0,0,0],s:[.84,.24,1]},parts:cap(),shade:{reach:.15}}
  yield {name:'pierFoot',box:{p:[0,0,0],s:[.8,.32,.96]},parts:foot(),shade:{reach:.15}}
}
