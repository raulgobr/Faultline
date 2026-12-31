import {part,ID,MAT as M} from './common.js'
import {StyleSheet,paintSlot,plateSlot,reverse,STEEL,DARK} from './automotive-parts.js'
import {cabShapes} from './automotive-cab.js'
import {TRUCK_BOXES} from './truck-boxes.js'

// What the tanker and the lorries have in common: the cab with its bumper and
// roof shield, the frame, lamps, number plates and wheels. The larger pieces
// are baked, see tools/models/trucks.mjs, and one of them holds what used to
// be dozens of boxes: guards, tanks, flaps, rails and the whole tail.
const AMBER=0xff9d2e,LAMP=0xfff0c2,STOP=0xca2a19,PLATE=0xf0c478,INK=0x1d2631
export const outline={outline:true}

export function truckKit(){
  const sheet=new StyleSheet()
  return {sheet,
    add:(x,y,z,w,h,d,c,mat=0,q=ID,shape='box',flags)=>sheet.piece(part(x,y,z,w,h,d,c,mat,q,shape),flags),
    detail:(...args)=>sheet.detail(part(...args)),
    // A baked piece stands where its box says.
    baked:(name,c,mat,flags,{p,s}=TRUCK_BOXES[name])=>sheet.piece(part(...p,...s,c,mat,ID,name),flags)}
}

// Plates hang on the bumper in front, and leave with it.
function plate({detail},y,z,dir,on){
  const base=detail(0,y,z,.33,.155,.014,PLATE,0,ID,'trim')
  const text=detail(0,y-.004,z+dir*.0085,.29,.074,.006,INK,M.SIGN,dir>0?ID:reverse,'box',plateSlot)
  if(on)base.on=text.on=on
}

export function tractor(kit,kind,axles){
  const {sheet,add,baked}=kit,cab=cabShapes()
  const shell=(name,color,mat,flags)=>baked('truck'+name,color,mat,flags,cab['truck'+name].box)
  // One box holds all four, so the Canvas fallback draws only the first.
  shell('Cab',paintSlot,M.CAB,outline)
  shell('Glass',0x15232c,M.GLASS,{...outline,thin:true,param:2,cabin:true,glazed:true})
  shell('Trim',0x14171b,M.PLAIN,{road:true,thin:true})
  shell('Bright',STEEL,M.METAL,{thin:true})
  // As a plain box the frame would hide the wheels in the Canvas fallback.
  baked(kind+'Frame',DARK,M.METAL,{...outline,thin:true})
  const bumper=baked('truckBumper',paintSlot,M.CAB,{loose:true})
  baked('truckSpoiler',paintSlot,M.CAB,{loose:true})
  baked(kind+'Markers',AMBER,M.GLOW,{thin:true},TRUCK_BOXES.truckMarkers)
  plate(kit,.77,-4.762,-1,bumper)
  plate(kit,1.1,4.694,1)
  const {p:[x,y,z],s}=TRUCK_BOXES.truckHead
  for(const side of [-1,1]){
    baked('truckHead'+(side>0?'R':'L'),LAMP,M.GLOW,{road:true},{p:[side*x,y,z],s})
    sheet.lights.push(add(side*.83,1.09,4.71,.2,.08,.035,STOP,M.GLOW,ID,'trim',{road:true}))
    for(const at of axles)sheet.wheel(side*1.02,.52,at,.51,.27,{rim:.6,face:'steel',steered:at<-2})
  }
}
