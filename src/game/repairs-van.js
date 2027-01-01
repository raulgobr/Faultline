import {ID,MAT as M,TAU,rot} from './common.js'
import {coach} from './automotive-coach.js'
import {inscriptions} from './labels.js'

// The repair van of Breakwater Works: the delivery van of the city in orange, with a
// ladder on its roof and two beacons. It is put together from shapes that the city has
// anyway, so nothing is compiled for it. What it is about is in repairs-crew.js.
const ORANGE=0xe8841a,CREAM=0xf3eee0,TRIM=0x14171b,DARK=0x23282c,ALLOY=0xb9bec0
const HEAD=0xfff3d9,STOP=0xca2a19,AMBER=0xffa426
const SIDES=[-1,1]
export const WORKS_SIZE=[2.04,2.62,5.34],WORKS_MASS=2.6
// The flank leans in above the belt: metres from the middle at two heights.
const LEAN=Math.atan2(.967-.876,.8),flank=y=>.967-(y-1.2)*Math.tan(LEAN)+.022
const solid={Shell:true,Cage:true,Glass:true}

// The model for buildUnit(). `wheel` is the one all units share.
export function worksVan(m,wheel){
  const {u,box,hull,muzzle}=m,{boxes,lamp,spec}=coach('van')
  // It goes where it was sent, wherever the player is, see transit.js.
  u.errand=true
  const mesh=(piece,color,mat,flags,level='')=>{
    const {p,s}=boxes[piece]
    return Object.assign(box(...p,...s,color,mat,ID,'van'+piece+level),{thin:!solid[piece]},flags)
  }
  for(const [y,z,w,h,d,weight,x=0] of spec.physics.hulls)hull(x,y,z,w,h,d,weight)
  box(0,.33,0,1.24,.26,spec.length-1,TRIM)
  for(const [piece,color] of [['Shell',ORANGE],['Cage',ORANGE],['Black',TRIM],['Lens',0x7a1015]]){
    mesh(piece,color,M.CAB,{near:true})
    mesh(piece,color,M.CAB,{far:true},'Far')
  }
  mesh('Glass',0x15232c,M.GLASS,{param:2})
  mesh('Seals',TRIM,M.PLAIN,{near:true})
  for(const [piece,color] of [['Bonnet',ORANGE],['Nose',DARK],['Tail',DARK],['Bright',0xc9ccce]])mesh(piece,color,M.CAB,{near:true})
  for(const side of SIDES){
    for(const [piece,color] of [['Head',HEAD],['Stop',STOP]]){
      const {p,s,yaw}=lamp[piece]
      box(side*p[0],p[1],p[2],...s,color,M.GLOW,rot(0,side*yaw),'van'+piece+(side>0?'R':'L'))
    }
    for(const h of spec.hubs)wheel(m,side,spec.track,h.z,h.r,spec.tyre,0xa8abad,{face:'steel',rim:.62})
  }
  livery(box)
  roof(m)
  muzzle(0,2.5,-1.4)
}
// Its name on a cream field on both sides, and a cream stripe from arch to arch.
function livery(box){
  const name=inscriptions.indexOf('BREAKWATER WORKS')
  for(const side of SIDES){
    const q=rot(-LEAN,side*TAU/4)
    box(side*flank(1.62),1.62,1,2.5,.42,.012,CREAM,M.PLAIN,q)
    if(name>=0)Object.assign(box(side*(flank(1.62)+.012),1.62,1,2.3,.24,.012,DARK,M.SIGN,q),{param:name,thin:true})
    box(side*.984,.93,-.04,.012,.11,2.3,CREAM,M.PLAIN)
  }
}
// The rack with the ladder, and a beacon on either side that flash in turn.
function roof({box,flash}){
  for(const z of [-.35,1.9])box(0,2.37,z,1.5,.05,.06,DARK,M.METAL)
  for(const x of [.12,.56])box(x,2.43,.75,.05,.07,3.5,ALLOY,M.METAL)
  for(let i=0;i<9;i++)box(.34,2.43,-.75+i*.375,.42,.03,.04,ALLOY,M.METAL).near=true
  box(-.42,2.45,.9,.46,.2,1.5,DARK)
  box(0,2.36,-.82,1.16,.09,.22,DARK)
  for(const side of SIDES)flash(side*.44,2.47,-.82,.21,.17,.21,AMBER,side>0?0:1,ID,'drum')
  flash(0,2.03,2.6,.5,.06,.04,AMBER,2,ID,'ledModule')
}
