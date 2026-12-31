import {part,ID,MAT as M,rot} from './common.js'
import {StyleSheet,hull,paintSlot,loadSlot,RUBBER,STEEL,DARK} from './automotive-parts.js'
import {cabShapes} from './automotive-cab.js'
import {canvasBoxes,truckShapes} from './army-truck.js'
import {FAR} from './far-shore.js'

// Heavy vehicles of the new shores as part lists, like the tanker: a lorry with
// a container for the harbour, and the squad truck for the roads of the fort.
const AMBER=0xff9d2e,LAMP=0xfff0c2,STOP=0xca2a19
const lengthwise=rot(Math.PI*.5),across=rot(0,Math.PI*.5)
const outline={outline:true}

function tools(){
  const sheet=new StyleSheet()
  return {sheet,
    add:(x,y,z,w,h,d,c,mat=0,q=ID,shape='box',flags)=>sheet.piece(part(x,y,z,w,h,d,c,mat,q,shape),flags),
    detail:(...args)=>sheet.detail(part(...args))}
}
function cabin(name,add,paint,mat,bright){
  const shapes=cabShapes()
  const piece=(which,color,material,flags)=>{
    const {p,s}=shapes[name+which].box
    add(...p,...s,color,material,ID,name+which,flags)
  }
  piece('Cab',paint,mat,outline)
  piece('Glass',0x15232c,M.GLASS,{...outline,thin:true,param:2})
  piece('Trim',0x14171b,M.PLAIN,{road:true,thin:true})
  piece('Bright',bright,M.METAL,{thin:true})
  return shapes[name+'Cab'].lamp
}
function headlight({add},{p,s,yaw},side){
  add(side*p[0],p[1],p[2],...s,LAMP,M.GLOW,rot(0,side*yaw),'trim',{road:true})
}

// Twenty feet of container on a flat bed. The box has a colour of its own.
const BED=1.24,LOAD={x:2.44,y:2.59,z:6.06,at:1.52}
export function lorryStyle(){
  const kit=tools(),{sheet,add,detail}=kit,half=4.7,lamp=cabin('truck',add,paintSlot,M.CAB,STEEL)
  const {box:{p,s:guard}}=cabShapes().guard
  add(0,.86,.24,1.2,.42,8.82,DARK,0,ID,'box',outline)
  add(0,BED-.08,1.42,2.42,.16,6.5,0x3b4044,M.METAL,ID,'box',outline)
  const load=add(0,BED+LOAD.y*.5,LOAD.at,LOAD.z,LOAD.y-.02,LOAD.x,loadSlot,M.FAR,across,'box',outline)
  load.param=FAR.BOX+.5
  add(0,1.0,half-.02,2.3,.3,.1,DARK,0,ID,'trim')
  for(const s of [-1,1]){
    for(const z of [-3.37,2.3,3.5]){
      sheet.wheel(s*1.02,.52,z,.51,.27,{rim:.6,face:'steel',steered:z<-2})
      if(z>-2)detail(s*1.02+p[0],.52+p[1],z+p[2],...guard,RUBBER,0,ID,'guard')
    }
    headlight(kit,lamp,s)
    sheet.lights.push(add(s*.86,1,half+.035,.36,.13,.05,STOP,M.GLOW,ID,'trim',{road:true}))
    // Bars that keep a cyclist from getting under the bed, a tank and a box.
    for(const y of [.62,.92])detail(s*1.17,y,.35,.05,.09,3,STEEL,M.METAL)
    detail(s*.88,.78,-.95,.5,1.2,.5,STEEL,M.METAL,lengthwise,'drum')
    detail(s*.9,.78,.62,.5,.5,1,DARK,M.METAL,ID,'trim')
    for(const z of [-1.6,1.4,4.4])detail(s*1.22,BED-.08,z,.02,.05,.12,AMBER,M.GLOW)
    detail(s*1.02,.72,4.28,.32,.56,.03,RUBBER)
    // Locks at the corners of the box.
    for(const z of [-1,1])detail(s*1.13,BED+.05,LOAD.at+z*2.9,.18,.12,.2,AMBER,0)
  }
  detail(0,.62,4.74,2.3,.16,.14,0xcfc8ba,M.METAL,ID,'trim')
  detail(0,.7,-4.68,2.36,.3,.25,STEEL,M.METAL,ID,'trim').loose=true
  detail(0,3.17,-2.9,1.86,.22,.86,paintSlot,M.CAB,rot(.16),'trim').loose=true
  const high=BED+LOAD.y
  return sheet.finish(high*.5,[LOAD.x,high,half*2],[
    hull(.88,0,2.3,.72,9.38,28),
    hull(2.09,-3.39,2.36,1.92,2.55,13,0,{cabinHull:true}),
    hull(BED+LOAD.y*.5,LOAD.at,LOAD.x,LOAD.y,LOAD.z,40),
    hull(.34,-3.37,2.3,.68,.85,4,0,{axle:true}),hull(.34,2.9,2.3,.68,1.89,6,0,{axle:true})
  ],{mass:11.8})
}

// The same truck that brings a squad, with the canvas closed and nobody in it.
const OLIVE=0x626a4a,DEEP=0x474d38,CANVAS=0x77734f,LINING=0x3d3b2a,IRON=0x3f4340
const FLOOR=1.22,FRONT=-1.36,REAR=3.9,BAYS=4,LONG=REAR-FRONT,MIDDLE=(FRONT+REAR)*.5
export function armyStyle(){
  truckShapes()
  const kit=tools(),{sheet,add,detail}=kit,lamp=cabin('army',add,OLIVE,M.METAL,IRON)
  add(0,.88,.02,.99,.24,7.62,IRON,M.METAL,ID,'box',outline)
  add(0,FLOOR+.24,MIDDLE,2.48,.68,LONG,OLIVE,M.METAL,ID,'box',outline)
  const cloth=(name,z,color,flags)=>{
    const {p,s}=canvasBoxes[name]
    add(p[0],p[1],p[2]+z,...s,color,M.PLAIN,ID,name,flags)
  }
  for(let i=0;i<BAYS;i++)cloth('truckCanvas',FRONT+(i+.5)*LONG/BAYS,CANVAS,outline)
  cloth('truckEnd',FRONT+.05,LINING,{road:true})
  cloth('truckEnd',REAR-.07,CANVAS,outline)
  add(0,.79,-3.93,2.5,.3,.16,DEEP,M.METAL,ID,'trim').loose=true
  detail(0,2.655,-3.83,1.98,.03,.22,DEEP,M.METAL,rot(-.16))
  detail(-.32,1.66,-1.64,1.1,.3,1.1,RUBBER,M.TIRE,rot(-Math.PI*.5),'tyre')
  detail(-.32,1.66,-1.64,.7,.32,.7,DEEP,M.METAL,rot(-Math.PI*.5),'rim')
  for(const s of [-1,1]){
    for(const z of [-2.78,1.5,2.79])sheet.wheel(s*1.05,.56,z,.56,.33,{rim:.6,face:'steel',steered:z<-2})
    headlight(kit,lamp,s)
    sheet.lights.push(add(s*1,.98,REAR+.055,.16,.12,.04,0xe4271b,M.GLOW,ID,'trim',{road:true}))
    for(let i=0;i<=BAYS*2;i++)detail(s*1.255,FLOOR+.29,FRONT+.05+i*(LONG-.1)/(BAYS*2),.05,.56,.07,DEEP,M.METAL)
    detail(s*1.245,FLOOR+.585,MIDDLE,.075,.05,LONG,DEEP,M.METAL)
    detail(s*.98,.76,-.42,.5,1.3,.5,DEEP,M.METAL,lengthwise,'drum')
    detail(s*1.05,.66,3.62,.36,.62,.03,RUBBER)
  }
  return sheet.finish(1.5,[2.6,3,8],[
    hull(.92,0,2.2,.5,7.9,34),hull(1.86,-2.9,2.42,1.8,1.92,16,0,{cabinHull:true}),
    hull(1.52,1.1,2.5,.72,LONG,22),hull(2.42,1.1,2.44,1.1,LONG,5),
    hull(.42,-2.78,2.42,.82,1.12,9,0,{axle:true}),hull(.42,2.14,2.42,.82,2.41,14,0,{axle:true})
  ],{mass:8.6})
}
