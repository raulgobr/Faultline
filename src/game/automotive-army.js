import {part,ID,MAT as M,rot} from './common.js'
import {StyleSheet,hull} from './automotive-parts.js'
import {TRUCK,canvasBoxes,truckShapes} from './army-truck.js'
import {ARMY} from './fleet-apc.js'

// The truck of army-truck.js as one of the traffic: the canvas is closed at both
// ends and nobody sits in it. The models are the same, down to the last bolt.
const PAINT=0x626a4a,CANVAS=0x77734f,LINING=0x4a4733,HUB=0x474d38,DARK=0x24282a,RUBBER=0x15181e
const LAMP=0xfff0c2,STOP=0xe4271b,AMBER=0xffa426
const FRONT=-1.36,REAR=3.9,BAYS=4,LONG=REAR-FRONT,FORWARD=rot(Math.PI*.5)

export function armyStyle(){
  truckShapes()
  const sheet=new StyleSheet(),outline={outline:true}
  const model=(name,{p,s},color,paint,z=0,flags=outline)=>
    sheet.piece(part(p[0],p[1],p[2]+z,...s,color,M.METAL,ID,name,paint),flags)
  model('squadCab',TRUCK.cab,PAINT,ARMY.TRUCK)
  model('truckFrame',TRUCK.frame,HUB,ARMY.PLAIN)
  model('truckBed',TRUCK.bed,PAINT,ARMY.TRUCK)
  model('truckGate',TRUCK.gate,PAINT,ARMY.TRUCK)
  for(let i=0;i<BAYS;i++)model('truckCanvas',canvasBoxes.truckCanvas,CANVAS,ARMY.CLOTH,FRONT+(i+.5)*LONG/BAYS)
  model('truckEnd',canvasBoxes.truckEnd,LINING,ARMY.CLOTH,FRONT+.05,{road:true})
  model('truckEnd',canvasBoxes.truckEnd,CANVAS,ARMY.CLOTH,REAR-.07)
  const lean=rot(-Math.PI*.5),glow=(x,y,z,w,h,d,color,q,shape,flags)=>sheet.piece(part(x,y,z,w,h,d,color,M.GLOW,q,shape),flags)
  sheet.detail(part(-.32,1.66,-1.64,1.1,.3,1.1,RUBBER,M.TIRE,lean,'tyreLug'))
  sheet.detail(part(-.32,1.66,-1.64,.3,.68,.68,HUB,M.METAL,rot(0,-Math.PI*.5),'armyR'))
  for(const s of [-1,1]){
    for(const z of [-2.78,1.5,2.79])sheet.wheel(s*1.05,.56,z,.56,.33,{rim:.6,face:'steel',steered:z<-2})
    glow(s*.845,1.22,-3.915,.128,.03,.128,LAMP,FORWARD,'drum',{road:true})
    sheet.lights.push(glow(s*1.02,.98,REAR+.03,.12,.1,.03,STOP,ID,'box',{road:true}))
    sheet.detail(part(s*.89,.98,REAR+.03,.1,.1,.03,AMBER,M.GLOW))
    sheet.detail(part(s*1.03,1.43,-3.872,.078,.026,.078,AMBER,M.GLOW,FORWARD,'drum'))
  }
  return sheet.finish(1.5,[2.6,3,8],[
    hull(.92,0,2.2,.5,7.9,34),hull(1.86,-2.9,2.42,1.8,1.92,16,0,{cabinHull:true}),
    hull(1.52,1.1,2.5,.72,LONG,22),hull(2.42,1.1,2.44,1.1,LONG,5),
    hull(.42,-2.78,2.42,.82,1.12,9,0,{axle:true}),hull(.42,2.14,2.42,.82,2.41,14,0,{axle:true})
  ],{mass:8.6})
}
