import {ID,MAT as M,part,vec} from './common.js'
import {RAMP} from './ramp-boxes.js'
import {MACHINES,machineDrives,machineLooks} from './areas/pinewood-machines.js'

// The vehicles of the apron are road vehicles like any other: they can be dented,
// burnt, blown up, stolen and driven. Only their bodies come from the set `ramp`, in
// the boxes of ramp-boxes.js.
const STOP=0xca2a19,PAINTS={YELLOW:0xe8b52a,WHITE:0xe9ebe8,RED:0xc22a1a,ORANGE:0xe07a24,BLUE:0x2f6f9c}
export const LOOKS={
  towtug:{name:'Baggage tractor',paint:PAINTS.YELLOW,health:180},
  bagcart:{name:'Baggage cart',paint:PAINTS.YELLOW,towed:true},
  dolly:{name:'Container dolly',paint:PAINTS.ORANGE,towed:true},
  beltloader:{name:'Belt loader',paint:PAINTS.YELLOW,health:220},
  highloader:{name:'Container loader',paint:PAINTS.WHITE,health:520},
  fueller:{name:'Aircraft fueller',paint:PAINTS.WHITE,health:260},
  catering:{name:'Catering truck',paint:PAINTS.WHITE,health:300},
  service:{name:'Service truck',paint:PAINTS.BLUE,health:260},
  airstairs:{name:'Passenger stairs',paint:PAINTS.WHITE,health:200},
  pushback:{name:'Push-back tug',paint:PAINTS.ORANGE,health:700},
  gpu:{name:'Ground power unit',paint:0x2f6d70,towed:true},
  apronbus:{name:'Apron bus',paint:PAINTS.WHITE,health:420},
  deicer:{name:'De-icing truck',paint:PAINTS.WHITE,health:320},
  crashtender:{name:'Airfield fire tender',paint:PAINTS.RED,health:900},
  ...machineLooks
}
const BOXES={...RAMP,...MACHINES}
export const isRampKind=kind=>kind in BOXES

// The drive of each kind, on top of the figures for light and heavy vehicles of
// wheel-drive.js.
export const rampDrives=(light,heavy)=>{
  const slow={...light,top:9,launch:3.4,back:4,brake:7,gears:2,lever:.3,sag:.03}
  return {
    towtug:{...slow,top:11,launch:4},beltloader:slow,airstairs:{...slow,top:7},
    highloader:{...heavy,top:6,launch:1.8,back:3,gears:2,sag:.05,lever:.3},
    fueller:{...heavy,top:24,launch:2.4},catering:{...heavy,top:24,launch:2.8},deicer:{...heavy,top:22,launch:2.4},
    service:{...heavy,top:27,launch:3.4},
    // It pulls four hundred tonnes: slow, but nothing stops it.
    pushback:{...heavy,top:10,launch:3.6,back:7,brake:8,grip:1.2,gears:3,pulls:0,sag:.04,lever:.25},
    apronbus:{...heavy,top:16,launch:2.4,sag:.08},
    crashtender:{...heavy,top:36,launch:4.6,brake:7.4,grip:.98,pulls:0,sag:.13,lever:.4},
    ...machineDrives(light,heavy)
  }
}
export const rampNames=Object.fromEntries(Object.entries(LOOKS).map(([kind,{name}])=>[kind,name]))
export const rampHealth=Object.fromEntries(Object.entries(LOOKS).filter(([,l])=>l.health).map(([kind,{health}])=>[kind,health]))

// `styleOf` of automotive-parts.js asks for these. The sheet comes from there too, or
// the two modules would have to load each other first.
export function rampStyle(kind,sheet,hull){
  const {model,body,size:[w,h,l],wheels,mass,solid}=BOXES[kind]
  sheet.piece(body?.()??part(0,h*.5,0,w,h,l,-1,M.CAB,ID,model),{outline:true})
  for(const side of [-1,1]){
    for(const z of wheels.z)sheet.wheel(side*wheels.x,wheels.r,z,wheels.r,wheels.w,{rim:.58,face:'steel',steered:z<0})
    sheet.lights.push(sheet.piece(part(side*w*.36,wheels.r+.3,l*.5-.1,.12,.05,.02,STOP,M.GLOW,ID,'trim'),{road:true}))
  }
  return sheet.finish(h*.5,[w,h,l],solid.map(([y,z,a,b,c,weight,cabin])=>hull(y,z,a,b,c,weight,0,cabin&&{cabinHull:true})),{mass,heavy:mass>4})
}
// Where a point of the model, in metres over the ground, lies in the frame of the car.
export const onBody=(kind,x,y,z)=>vec(x,y-RAMP[kind].size[1]*.5,z)
