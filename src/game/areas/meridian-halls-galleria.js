import {ID,MAT as M,part,rot,vec} from '../common.js'
import {ARCADE,vaultAt} from './meridian-halls-arcade.js'
import {piece} from './meridian-halls-models.js'
import {BRONZE,FLOOR,SANDSTONE,SIDES,ground,hull,lamp,member,slabHull,slopeHull} from './meridian-halls-tools.js'

// The Galleria: two floors of shops on either side of a covered street, nine bays long,
// under a vault of iron and glass. Each bay of the vault rests on the upper shops of both
// sides, these on the lower ones. Take away one shop, and what is above it comes down with
// its piece of the vault; the bays beside it stand.
export const GALLERIA={x:1120,z:-112,yaw:0}
const {bay:BAY,bays:N,nave:NAVE,walk:WALK,deep:DEEP,floor:UP,top:TOP,spring:SPRING}=ARCADE
const IRON=0x35594d,LONG=BAY*N/2
const SHOPS=['mhShopWear','mhShopCafe','mhShopBooks','mhShopGifts']
const PAINT=[0x7d2f3a,0x2f4d6a,0x3d6a52,0xa86a2c,0x54406f,0x20262b,0x8a4a2f,0x2a6a70]
const HALF=rot(0,Math.PI),ACROSS=3,FAR=5     // bays with a bridge
const turnOf=s=>s>0?ID:HALF
const fine=a=>Object.assign(a,{fine:true})

function shop(i,s,floor){
  const k=(i*3+(s>0?1:0)+floor*2)%SHOPS.length,y=floor*UP
  return fine(piece(SHOPS[k],PAINT[(i*5+floor*3+(s>0?2:0))%PAINT.length],{at:vec((i-(N-1)/2)*BAY,y,0),q:turnOf(s)}))
}
// Outer wall, floor, the walls between two shops and the panes beside the door.
function room(x,s,y0,y1,roof){
  const h=(px,y,z,w,high,d)=>hull(x+px,y,s*z,w,high,d),mid=(y0+y1)/2,high=y1-y0
  return [h(0,mid,DEEP-.25,BAY,high,.5),h(0,y1-(roof?.15:.13),(NAVE+DEEP)/2,BAY,.26,DEEP-NAVE),h(0,mid,DEEP-3.3,BAY-.8,high-.4,.2),
    h(-BAY/2,mid,(NAVE+DEEP)/2,.36,high,DEEP-NAVE-.6),h(-2.75,y0+1.7,NAVE+.05,2.9,3.4,.2),h(2.75,y0+1.7,NAVE+.05,2.9,3.4,.2),h(0,y0+3.9,NAVE,BAY,1.2,.3)]
}
// One lamp for each lower shop: with those of the walkway and the vault they are the dozen
// that a cell of the lamp field has room for (render/lamp-field.js).
function bay(i){
  const x=(i-(N-1)/2)*BAY,list=[]
  for(const s of SIDES){
    const q=turnOf(s),id=(s>0?'R':'L')+i
    list.push(member('low'+id,24,190,[piece('mhSideLow',SANDSTONE,{at:vec(x),q}),shop(i,s,0),fine(lamp(x,UP-.42,s*(NAVE+3.3),2.6,.05,.1))],[],{hulls:room(x,s,0,UP),brittle:true,burst:'dust',glass:10}))
    const parts=[piece('mhSideUp',SANDSTONE,{at:vec(x),q}),shop(i,s,1),fine(lamp(x,UP-.36,s*(NAVE-1),BAY-1.4,.05,.12))]
    list.push(member('up'+id,20,170,parts,['low'+id],{hulls:room(x,s,UP,TOP,true),brittle:true,burst:'dust',glass:10}))
    list.push(member('walk'+id,3.6,85,[fine(piece('mhWalk',IRON,{at:vec(x),q}))],['low'+id],{hulls:[hull(x,UP-.14,s*(WALK+NAVE)/2,BAY,.22,NAVE-WALK),...rail(x,s,i)],joint:.6}))
  }
  const side=(a,b)=>slabHull(vec(x-BAY/2,vaultAt(a),a),vec(x-BAY/2,vaultAt(b),b),vec(x+BAY/2,vaultAt(a),a),vec(x+BAY/2,vaultAt(b),b),.35)
  list.push(member('vault'+i,3.4,60,[piece('mhVault',IRON,{at:vec(x),mat:M.METAL}),lamp(x,vaultAt(0)-.7,0,.5,.1,2.4)],['upL'+i,'upR'+i],{needs:2,joint:.5,glass:60,
    hulls:[side(-NAVE,-4),side(-4,0),side(0,4),side(4,NAVE)]}))
  return list
}
// Along the edge of the walkway, open where a bridge arrives.
function rail(x,s,i){
  const y=UP+.5,z=s*(WALK+.03)
  if(i!==ACROSS&&i!==FAR)return [hull(x,y,z,BAY,1.05,.1)]
  return SIDES.map(e=>hull(x+e*(BAY/4+.85),y,z,BAY/2-1.7,1.05,.1))
}
// A bridge from walkway to walkway, and the moving stairs that hang on it.
function crossing(i,way){
  const x=(i-(N-1)/2)*BAY,foot=x+way*(1.7+9.4),q=way<0?ID:HALF,list=[]
  list.push(member('span'+i,4.2,100,[fine(piece('mhSpan',IRON,{at:vec(x)}))],['walkL'+i,'walkR'+i],{needs:2,joint:.4,hulls:[hull(x,UP-.2,0,3.4,.36,WALK*2),hull(x-way*1.7,UP+.5,0,.1,1,WALK*2),...SIDES.map(s=>hull(x+way*1.7,UP+.5,s*3,.1,1,2.6))]}))
  const flight=s=>slopeHull(vec(x+way*2.75,UP,s*.78),vec(foot-way*1.1,0,s*.78),1.05,.5)
  const sides=[-1.42,0,1.42].map(z=>slopeHull(vec(x+way*2.75,UP+.95,z),vec(foot-way*1.1,.95,z),.14,.9))
  list.push(member('mover'+i,5.5,110,[fine(piece('mhMover',0x33383b,{at:vec(foot),q}))],['span'+i],{joint:.3,hulls:[flight(-1),flight(1),...sides,hull(x+way*2.2,UP-.16,0,1.2,.3,2.9)]}))
  return list
}
function front(kit,s){
  const x=s*(LONG+.5),q=s>0?ID:HALF,box=(z,y,w,h)=>hull(x,y,z,1,h,w),wing=(DEEP-NAVE)/2
  const sign=kit.sign('GALLERIA',x+s*.4,5.4,0,7.6,1,0xffe2a6,rot(0,s*Math.PI/2))
  return member(s<0?'west':'east',34,230,[piece('mhFront',SANDSTONE,{at:vec(x),q}),sign,lamp(x,4.62,0,.5,.06,5.4)],[],{brittle:true,burst:'dust',glass:70,
    hulls:[...SIDES.map(e=>box(e*(NAVE+wing),5.4,DEEP-NAVE+.4,10.8)),...SIDES.map(e=>box(e*5.2,2.4,4,4.7)),box(0,11.6,NAVE*2,13.8)]})
}

export function galleria(kit){
  const members=[]
  for(let i=0;i<N;i++)members.push(...bay(i))
  members.push(...crossing(ACROSS,-1),...crossing(FAR,1),front(kit,-1),front(kit,1))
  const {x,z}=GALLERIA
  ground(kit,x,z,46,Array.from({length:N},(_,i)=>piece('mhMosaic',0xffffff,{at:vec(x+(i-(N-1)/2)*BAY,FLOOR,z)})))
  kit.box(x,FLOOR-.01,z,LONG*2+1,.03,DEEP*2-.6,0xb8ab95,M.CONCRETE)
  kit.structure({name:'Galleria Fountain',category:'structure',halls:true,x,z,y:FLOOR,yaw:0,members:[member('fountain',9,150,[piece('mhFountain',BRONZE,{mat:M.METAL}),part(0,.5,0,5.3,.06,5.3,0x7fb4bd,M.GLASS,ID,'barrel'),
    part(0,2,0,3.05,.05,3.05,0x9cc8cf,M.GLASS,ID,'drum'),part(0,3.02,0,1.7,.04,1.7,0x9cc8cf,M.GLASS,ID,'drum')],[],{burst:'water',hulls:[hull(0,.3,0,6,.62,6),hull(0,1.2,0,.7,2,.7),hull(0,3,0,1.8,2,1.8)]})]})
  // Palms stand in two rows, benches between them.
  for(const s of SIDES)for(const px of [-36,-28,-7.4,7.4,28,36]){
    const o=kit.prop('plant',x+px,z+s*2.6,vec(1.2,3.4,1.2),[piece('mhPalm',0x8a7355)],rot(0,px+s),null,FLOOR)
    o.mass=.3
    o.hulls=[part(0,-1.34,0,1.1,.72,1.1),part(0,0,0,.24,3,.24)]
    if(Math.abs(px)<30&&Math.abs(px)>9)continue
    kit.prop('bench',x+px+3.1*Math.sign(px)*(Math.abs(px)>30?-1:.95),z+s*2.6,vec(1.9,.98,.62),[seat()],rot(0,s>0?Math.PI:0),null,FLOOR).mass=.07
  }
  return kit.structure({name:'Galleria',category:'structure',halls:true,role:'galleria',...GALLERIA,y:FLOOR,members})
}
const seat=()=>part(0,.49,0,1.9,.98,.62,0x7a5236,M.WOOD,ID,'oldBench')
