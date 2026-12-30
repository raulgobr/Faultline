import {part,ID,MAT as M,rot} from './common.js'
import {StyleSheet,hull,paintSlot,RUBBER,STEEL,DARK} from './automotive-parts.js'
import {cabShapes} from './automotive-cab.js'

const AMBER=0xff9d2e
const lengthwise=rot(Math.PI*.5)

// Everything that hangs on one side of the frame: wheels under their guards,
// the fuel tank between the axles, the guard rail and the lamps.
function chassisSide(s,{sheet,add,detail,half,shapes}){
  const {box:{p,s:size}}=shapes.guard,{lamp}=shapes.truckCab
  for(const z of [-3.37,-.91,2.68,3.8]){
    sheet.wheel(s*1.02,.52,z,.51,.27,{rim:.6,face:'steel',steered:z<-2})
    if(z>-2)detail(s*1.02+p[0],.52+p[1],z+p[2],...size,RUBBER,0,ID,'guard')
  }
  add(s*1.17,1.46,1.26,.09,.145,6.7,0xa5aaa0,M.METAL)
  for(const z of [-1.6,1.26,4.1])detail(s*1.22,1.46,z,.02,.05,.12,AMBER,M.GLOW)
  detail(s*.94,.76,.9,.54,1.62,.54,STEEL,M.METAL,lengthwise,'drum')
  detail(s*1.02,.88,4.42,.32,.62,.03,RUBBER)
  detail(s*1.01,1.25,1.42,.27,.25,5.84,0x899498,M.METAL)
  add(s*lamp.p[0],lamp.p[1],lamp.p[2],...lamp.s,0xfff0c2,M.GLOW,rot(0,s*lamp.yaw),'trim',{road:true})
  sheet.lights.push(add(s*.78,1.08,half-.005,.42,.12,.05,0xca2a19,M.GLOW,ID,'trim',{road:true}))
}

export function tankerStyle(){
  const sheet=new StyleSheet(),paint=paintSlot,half=4.7,shapes=cabShapes()
  const add=(x,y,z,w,h,d,c,mat=0,q=ID,shape='box',flags)=>sheet.piece(part(x,y,z,w,h,d,c,mat,q,shape),flags)
  const detail=(...args)=>sheet.detail(part(...args))
  const outline={outline:true}
  const cab=(piece,colour,mat,flags)=>{
    const {p,s}=shapes['truck'+piece].box
    add(...p,...s,colour,mat,ID,'truck'+piece,flags)
  }
  // One box holds all four, so the Canvas fallback draws only the first.
  cab('Cab',paint,M.CAB,outline)
  cab('Glass',0x15232c,M.GLASS,{...outline,thin:true,param:2})
  cab('Trim',0x14171b,M.PLAIN,{road:true,thin:true})
  cab('Bright',STEEL,M.METAL,{thin:true})
  add(0,.84,.24,1.5,.44,8.82,DARK,0,ID,'box',outline)
  add(0,1.06,4.63,2.24,.42,.1,DARK,0,ID,'trim')
  // The stripes end where the tank starts to round off.
  add(0,2.13,1.33,2.3,6.53,2.3,0xd1d3cb,M.METAL,lengthwise,'vessel',outline)
  add(0,2.13,1.33,2.346,5.6,2.346,0xd84421,M.CAB,lengthwise,'stripeWide',{road:true})
  add(0,2.13,1.33,2.346,5.6,2.346,0xe68c2b,M.CAB,lengthwise,'stripeThin')
  for(let i=0;i<5;i++)add(0,2.13,-1.42+i*1.375,2.33,.07,2.33,STEEL,M.METAL,lengthwise,'vessel')
  add(0,3.34,.4,.7,.14,.7,DARK,0,ID,'drum')
  add(.3,2.1,4.6,.66,.66,.06,0xeb4923,0,rot(0,0,.785))
  add(.3,2.2,4.635,.24,.24,.03,0xffcd46)
  for(const s of [-1,1])chassisSide(s,{sheet,add,detail,half,shapes})
  // One ladder climbs the back of the tank.
  for(const x of [-.86,-.5])detail(x,2.2,4.69,.05,1.5,.05,STEEL,M.METAL)
  for(let i=0;i<6;i++)detail(-.68,1.6+i*.25,4.69,.36,.035,.035,STEEL,M.METAL)
  detail(0,.7,4.74,2.38,.17,.2,0xcfc8ba,M.METAL,ID,'trim')
  detail(0,.7,4.845,2.3,.09,.02,0xe44c23,M.STRIPE)
  detail(0,.7,-4.68,2.36,.3,.25,STEEL,M.METAL,ID,'trim').loose=true
  detail(0,3.17,-2.9,1.86,.22,.86,paint,M.CAB,rot(.16),'trim').loose=true
  for(let i=-2;i<3;i++)detail(i*.36,3.085,-4.33,.13,.05,.07,AMBER,M.GLOW,ID,'trim')
  add(0,1.06,half,.5,.14,.05,0xefdfc8)
  return sheet.finish(1.57,[2.4,3.14,9.4],[
    hull(.9,0,1.135,.71,9.38,14.5,-.5675),hull(.9,0,1.135,.71,9.38,14.5,.5675),
    hull(2.09,-3.39,2.36,1.92,2.55,13,0,{cabinHull:true}),
    hull(2.18,1.33,2.27,2.11,6.51,48),
    hull(.34,-3.37,2.3,.68,.85,4,0,{axle:true}),hull(.34,3.21,2.3,.68,1.89,6,0,{axle:true})
  ],{truck:true})
}
