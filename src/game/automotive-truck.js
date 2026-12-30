import {part,ID,MAT as M,rot} from './common.js'
import {StyleSheet,hull,paintSlot,RUBBER,STEEL,DARK} from './automotive-parts.js'
import {cabShapes} from './automotive-cab.js'

const lengthwise=rot(Math.PI*.5)
export function tankerStyle(){
  const sheet=new StyleSheet(),paint=paintSlot,half=4.7
  const add=(x,y,z,w,h,d,c,mat=0,q=ID,shape='box',flags)=>sheet.piece(part(x,y,z,w,h,d,c,mat,q,shape),flags)
  const detail=(...args)=>sheet.detail(part(...args))
  const outline={outline:true}
  add(0,.84,0,2.1,.49,9.3,DARK,0,ID,'box',outline)
  const cab=(piece,colour,mat,flags)=>{
    const {p,s}=cabShapes()['truck'+piece].box
    add(...p,...s,colour,mat,ID,'truck'+piece,flags)
  }
  // One box holds all four, so the Canvas fallback draws only the first.
  cab('Cab',paint,M.CAB,outline)
  cab('Glass',0x15232c,M.GLASS,{...outline,thin:true})
  cab('Trim',0x14171b,M.PLAIN,{road:true,thin:true})
  cab('Bright',STEEL,M.METAL,{thin:true})
  add(0,2.13,1.33,2.3,6.53,2.3,0xd1d3cb,M.METAL,lengthwise,'vessel',outline)
  add(0,2.13,1.33,2.346,6.5,2.346,0xd84421,M.CAB,lengthwise,'stripeWide',{road:true})
  add(0,2.13,1.33,2.346,6.5,2.346,0xe68c2b,M.CAB,lengthwise,'stripeThin')
  for(let i=0;i<5;i++)add(0,2.13,-1.7+i*1.51,2.33,.07,2.33,STEEL,M.METAL,lengthwise,'vessel')
  for(const s of [-1,1]){
    add(s*1.17,1.46,0,.09,.145,9.2,0xa5aaa0,M.METAL)
    for(const z of [-3.37,-.91,2.68,3.8])sheet.wheel(s*1.04,.52,z,.51,.27,{rim:.6,face:'steel',steered:z<-2})
    detail(s*1.11,1.26,3.1,.44,.17,2.46,RUBBER)
    detail(s*1.11,.94,4.24,.41,.8,.09,DARK)
    detail(s*1.01,1.25,1.42,.27,.25,5.84,0x899498,M.METAL)
    detail(s*.87,2.36,4.68,.072,1.69,.062,STEEL,M.METAL)
    detail(s*.73,2.36,4.68,.052,1.69,.062,STEEL,M.METAL)
    for(let i=0;i<7;i++)detail(s*.8,1.5+i*.25,4.687,.21,.045,.041,STEEL,M.METAL)
  }
  detail(0,.72,4.73,2.41,.2,.22,0xcfc8ba,M.METAL)
  detail(0,.71,4.85,2.36,.1,.036,0xe44c23,M.STRIPE)
  detail(0,.75,-4.66,2.44,.24,.25,STEEL,M.METAL).loose=true
  detail(0,3.17,-2.9,1.86,.22,.86,paint,M.CAB,rot(.16),'trim').loose=true
  add(0,2.1,4.61,.71,.71,.08,0xeb4923,0,rot(0,0,.785))
  add(0,2.23,4.66,.25,.25,.04,0xffcd46)
  add(0,3.34,.4,.7,.14,.7,DARK,0,ID,'drum')
  for(const s of [-1,1]){
    add(s*.885,.9,-4.625,.33,.1,.05,0xfff0c2,M.GLOW,rot(0,-s*.22),'trim',{road:true})
    sheet.lights.push(add(s*.69,1.18,half+.04,.381,.109,.05,0xca2a19,M.GLOW,ID,'box',{road:true}))
  }
  add(0,1.07,half,.52,.15,.09,0xefdfc8)
  return sheet.finish(1.57,[2.4,3.14,9.4],[
    hull(.9,0,1.135,.71,9.38,14.5,-.5675),hull(.9,0,1.135,.71,9.38,14.5,.5675),
    hull(2.09,-3.39,2.36,1.92,2.55,13,0,{cabinHull:true}),
    hull(2.18,1.33,2.27,2.11,6.51,48),
    hull(.34,-3.37,2.3,.68,.85,4,0,{axle:true}),hull(.34,3.21,2.3,.68,1.89,6,0,{axle:true})
  ],{truck:true})
}
