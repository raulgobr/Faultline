import {MAT as M,ID,part,rot,vec} from '../common.js'
import {ARCH,archAt} from './airport-mesh.js'
import {AMBER,BLACK,CHALK,FLOOR,GALV,SAFETY,SIDES,SILVER,STEEL,STONE,TEAL,WHITE,YELLOW,
  hull,lamp,member,piece,quarter,rod,trim,tyre} from './airport-parts.js'
import {rich} from './airport-rich.js'

// The passenger building: a glass hall under five vaults, between two wings of
// shops and waiting rooms. The hall is a structure. Each length of vault rests
// on two forked columns and falls when one of them is gone.
export const HALL={x:56,z:591.25,bays:5,wide:12.48,spring:7.9,rise:4,front:-10.2,back:15.5}
const {bays:N,wide:W,spring:SPRING,rise:RISE}=HALL
// Three lengths of 12.5 m cover the kerb in front, the hall and the back door.
const LENGTHS=[-12.5,0,12.5],LONG=12.5
const TIMBER=0xb98a55,CLEAR=0x9fc6cc,FRAME=0x2d373c
const valley=i=>(i-N/2)*W,middle=i=>(i-(N-1)/2)*W
export const crownOf=u=>SPRING+RISE*archAt(u)

// Tilted boxes that follow an arch: what one can stand on and shoot at.
export function archHulls(x,z,wide,spring,rise,long,edge=ARCH,thick=.5,n=5){
  const list=[]
  for(let i=0;i<n;i++){
    const [a,b]=[i/n-.5,(i+1)/n-.5],ya=rise*archAt(a,edge),yb=rise*archAt(b,edge),dx=(b-a)*wide
    list.push(hull(x+(a+b)*.5*wide,spring+(ya+yb)*.5+rise*edge*.5,z,Math.hypot(dx,yb-ya)+.1,thick,long,rot(0,0,Math.atan2(yb-ya,dx))))
  }
  return list
}
function vault(i,k){
  const x=middle(i),z=LENGTHS[k]
  return member('r'+i+k,13,170,[
    piece('hallRoof',WHITE,M.PLAIN,{x,y:SPRING,z,kx:W-.06,ky:RISE,kz:LONG-.04}),
    trim(piece('hallCeiling',TIMBER,M.WOOD,{x,y:SPRING-.07,z,kx:W-.5,ky:RISE,kz:LONG-.3})),
    // Two lines of light run along the ceiling.
    ...SIDES.map(s=>lamp(x+s*2.6,crownOf(.21)-.13,z,.22,.08,LONG-1.6,AMBER))
  ],['c'+i+k,'c'+(i+1)+k],{needs:2,joint:'weld',hulls:archHulls(x,z,W,SPRING,RISE,LONG-.05)})
}
function column(i,k){
  const x=valley(i),z=LENGTHS[k],fork=5.1
  return member('c'+i+k,2.6,120,rich('hallColumn',[
    part(x,.32,z,1.05,.64,1.05,STONE,M.CONCRETE,ID,'drum'),part(x,fork*.5,z,.46,fork,.46,WHITE,M.PLAIN,ID,'drum'),
    ...SIDES.map(s=>rod([x,fork-.1,z],[x,SPRING+.05,z+s*4.3],.3,WHITE,M.PLAIN)),
    // The gutter between two vaults is a beam, with the rain pipe beside the column.
    part(x,SPRING+.12,z,.62,.5,LONG-.04,FRAME,M.METAL),part(x+.31,SPRING*.5,z+.1,.12,SPRING,.12,GALV,M.METAL,ID,'rod')
  ],{x,z}),[],{hulls:[hull(x,SPRING*.5,z,.55,SPRING,.55),hull(x,SPRING+.1,z,.62,.5,LONG-.05)]})
}
// A wall of glass in one bay, up to the arch. `door` leaves a way through.
function glazing(id,i,z,door,out){
  const x=middle(i),half=W/2,gap=door?1.75:0,head=2.95,parts=[],hulls=[]
  const pane=(x0,x1,y0,y1)=>{
    parts.push(part(x+(x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,.05,CLEAR,M.GLASS))
    hulls.push(hull(x+(x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,.14))
  }
  if(door){
    pane(-half+.3,-gap,0,SPRING);pane(gap,half-.3,0,SPRING);pane(-gap,gap,head,SPRING)
    parts.push(part(x,head+.12,z,gap*2+.3,.26,.5,SAFETY,M.METAL))
    for(const s of SIDES)parts.push(part(x+s*(gap+.06),head*.5,z,.14,head,.42,SAFETY,M.METAL),
      trim(part(x+s*(gap+.95),1.32,z+out*.12,1.7,2.6,.05,CLEAR,M.GLASS)))
  }else pane(-half+.3,half-.3,0,SPRING)
  parts.push(piece('fieldLunette',CLEAR,M.GLASS,{x,y:SPRING+.02,z,kx:W-.6,ky:RISE*(1-ARCH),kz:.05}))
  hulls.push(hull(x,SPRING+1.2,z,W*.72,2.4,.14))
  for(let k=-2;k<=2;k++){
    const u=k*2.08,top=crownOf(u/W),foot=Math.abs(u)<gap?head:0
    parts.push(part(x+u,(top+foot)*.5,z,.09,top-foot,.24,FRAME,M.METAL))
  }
  for(const y of [.14,2.95,5.45,SPRING])for(const [a,b] of y<head&&door?[[-half+.3,-gap],[gap,half-.3]]:[[-half+.3,half-.3]])
    parts.push(part(x+(a+b)*.5,y,z,b-a,.1,.2,FRAME,M.METAL))
  return member(id+i,1.9,55,rich(door?'hallDoor':'hallFront',parts,{x,z,q:rot(0,out>0?Math.PI:0)}),[],{hulls,brittle:true})
}
// The upper floor along the back wall leads to the gates.
function gallery(i){
  const x=middle(i),z=12.6,y=3.72,deep=5.4
  return member('g'+i,5.5,130,rich('hallGallery',[part(x,y,z,W-.02,.34,deep,STONE,M.CONCRETE),trim(part(x,y+.19,z,W-.04,.05,deep-.1,0x8d5a36,M.WOOD)),
    part(x,y+.62,z-deep*.5+.08,W-.04,.92,.05,CLEAR,M.GLASS),part(x,y+1.1,z-deep*.5+.08,W-.02,.07,.09,SILVER,M.METAL),
    ...SIDES.flatMap(s=>[part(x+s*4.1,y*.5-.1,z-1.7,.34,y-.1,.34,WHITE,M.PLAIN,ID,'drum')]),
    lamp(x,y-.2,z-.6,5.6,.05,.2,AMBER)],{x,z}),[],
  {hulls:[hull(x,y,z,W-.02,.4,deep),hull(x,y+.66,z-deep*.5+.08,W-.02,.92,.12),...SIDES.map(s=>hull(x+s*4.1,y*.5-.1,z-1.7,.34,y-.1,.34))]})
}
// Letters that stand free on the edge of the roof.
// Coral stands out from any sky. It is just bright enough for the shader of the
// signs to take the letters for lit ones, so they shine after dark.
const CORAL=0xff7043
function name(kit){
  const y=12.7,z=-18.3,wide=22
  return member('title',1.1,60,rich('hallTitle',[trim(kit.sign('BREAKWATER FIELD',0,y+1.14,z-.13,wide-.9,2.12,CORAL,rot(0,Math.PI))),
    part(0,y,z,wide,.2,.24,FRAME,M.METAL),part(0,y+2.28,z,wide,.1,.12,FRAME,M.METAL),
    ...[-10.8,-6.24,0,6.24,10.8].flatMap(x=>{
      const foot=crownOf(((x/W+.5)%1+1)%1-.5)+.6
      return [part(x,(foot+y+2.3)*.5,z+.1,.14,y+2.3-foot,.14,FRAME,M.METAL),rod([x,y+1.6,z+.2],[x,foot+.1,z+1.9],.09,FRAME)]
    })],{keep:a=>a.shape==='rod'||a.s.x===.14}),['r10','r20','r30'],{needs:2,hulls:[hull(0,y+1.1,z,wide,2.5,.3)]})
}
function board(kit){
  const y=5.9,z=-1.5,line=(text,row,x,color=0xffc24a)=>trim(kit.sign(text,x,y+.85-row*.52,z-.17,text.length*.27,.34,color,rot(0,Math.PI)))
  return member('board',.7,50,rich('hallBoard',[part(0,y,z,9.6,2.6,.3,BLACK,M.PLAIN),part(0,y+1.36,z,9.8,.14,.4,FRAME,M.METAL),
    ...SIDES.map(s=>rod([s*3.2,y+1.3,z],[s*3.2,crownOf(.25)+.1,z],.08,STEEL)),
    line('DEPARTURES',0,2.6,CHALK),line('SEALARK',1,3,0x7fd6d0),line('GATE 1',1,-2.4),line('BREAKWATER AIR',2,2.1,0xf0a070),line('GATE 2',2,-2.4),
    line('SEALARK',3,3,0x7fd6d0),line('GATE 3',3,-2.4)]),['r21'],{hulls:[hull(0,y,z,9.6,2.7,.32)]})
}
export function hall(kit){
  const members=[]
  for(let k=0;k<3;k++)for(let i=0;i<=N;i++)members.push(column(i,k))
  for(let k=0;k<3;k++)for(let i=0;i<N;i++)members.push(vault(i,k))
  for(let i=0;i<N;i++)members.push(glazing('f',i,HALL.front,i%2===0,-1),glazing('b',i,HALL.back,i===2,1),gallery(i))
  members.push(name(kit),board(kit))
  return kit.structure({name:'Breakwater Field Terminal',category:'structure',x:HALL.x,y:FLOOR,z:HALL.z,yaw:0,members})
}

// ---- the two wings ----
// Ordinary buildings of two storeys. Their vaults are lower than those of the hall.
export function wings(kit){
  const half=HALL.bays*W/2+16.15
  return SIDES.map(s=>{
    const b=kit.tower(HALL.x+s*half,HALL.z+2.35,{nx:6,nz:5,levels:2,style:0,
      site:{kind:'office',name:s<0?'ARRIVALS':'DEPARTURES',color:TEAL,tint:0x86a9b0}})
    b.landmark=true
    // Only the coping stays: the plant in the middle would stick out of the vaults.
    b.crown=b.crown.filter(a=>Math.abs(a.p.x-b.x)>b.w*.47||Math.abs(a.p.z-b.z)>b.d*.47)
    const wide=b.w/3
    for(let i=0;i<3;i++){
      const x=b.x+(i-1)*wide
      // Tilted plates carry the weight and stop shots, the shell is what one sees.
      for(const h of archHulls(x,b.z,wide,b.top+.35,2.6,b.d+1.2,ARCH,.4,3))
        b.crown.push(part(h.p.x,h.p.y,h.p.z,h.s.x,h.s.y,h.s.z,WHITE,M.PLAIN,h.q))
      b.crown.push(trim(piece('fieldVault',WHITE,M.PLAIN,{x,y:b.top+.42,z:b.z,kx:wide-.04,ky:2.75,kz:b.d+3})))
      for(const e of SIDES)b.crown.push(trim(piece('fieldLunette',CLEAR,M.GLASS,{x,y:b.top+.3,z:b.z+e*(b.d*.5-.1),kx:wide-.4,ky:2.3,kz:.08})))
    }
    for(let i=0;i<=3;i++)b.crown.push(part(b.x+(i-1.5)*wide,b.top+.32,b.z,.5,.5,b.d+1.2,FRAME,M.METAL))
    return b
  })
}

// ---- a bridge from the building to the door of an aircraft ----
// `from` is the round house at the wall, `to` the place of the cab, both in
// world coordinates. The cab turns towards +X, where the hull is.
export function jetBridge(kit,n,from,to){
  const dx=to.x-from.x,dz=to.z-from.z,long=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),high=3.95,low=2.92
  const floor=t=>high+(low-high)*t/long,pitch=Math.atan2(high-low,long),q=rot(pitch)
  // Everything lies along +Z of its own frame: metres from the round house.
  const tunnel=(id,a,b,w,h,on,color)=>{
    const mid=(a+b)/2,y=floor(mid)+h*.5-.12,len=(b-a)/Math.cos(pitch)
    const along=(x,dy,wide,tall,l,c,mat=M.PLAIN)=>part(x,y+dy*Math.cos(pitch),mid+dy*Math.sin(pitch),wide,tall,l,c,mat,q)
    return member(id,3.6,110,rich(id==='a'?'bridgeInner':'bridgeOuter',[along(0,0,w,h,len,color),along(0,-h*.5,w+.16,.24,len,STEEL,M.METAL),along(0,h*.5+.03,w+.12,.12,len,GALV,M.METAL),
      ...SIDES.flatMap(s=>[trim(along(s*(w*.5+.012),.32,.03,.95,len-.9,0x0b1013,M.CAB)),trim(along(s*(w*.5+.014),-.72,.03,.3,len-.2,TEAL,M.CAB))]),
      ...[-.5,0,.5].map(t=>part(0,y-t*len*Math.sin(pitch),mid+t*len*Math.cos(pitch),w+.22,h+.2,.16,GALV,M.METAL,q))],{y,z:mid,q,color,keep:a=>a.color===TEAL}),on,{hulls:[hull(0,y,mid,w,h,len,q)]})
  }
  const legs=long*.68,under=floor(legs)-.2,spin=quarter-yaw,cab=long+.2,face=rot(0,spin)
  const near=(x,y,z)=>vec(x,0,z).applyQuaternion(face).add(vec(0,y,cab))
  const local=(x,y,z,w,h,d,c,mat=M.PLAIN,shape='box')=>{const p=near(x,y,z);return part(p.x,p.y,p.z,w,h,d,c,mat,face,shape)}
  const c=near(0,low+1.38,.2)
  const members=[
    member('post',6,160,rich('bridgePost',[part(0,high*.5,0,1.25,high,1.25,STONE,M.CONCRETE,ID,'drum'),part(0,high+1.35,0,3.7,2.95,3.7,WHITE,M.PLAIN,ID,'drum'),
      part(0,high-.2,0,3.9,.3,3.9,STEEL,M.METAL,ID,'drum'),part(0,high+2.9,0,3.95,.18,3.95,GALV,M.METAL,ID,'drum'),
      trim(part(0,high+1.6,0,3.76,.9,3.76,0x0b1013,M.CAB,ID,'drum'))]),[],
    {hulls:[hull(0,high*.5,0,1.2,high,1.2),hull(0,high+1.35,0,3.3,3,3.3)]}),
    tunnel('a',1.5,long*.56,2.5,2.6,['post'],WHITE),
    tunnel('b',long*.5,long-.8,2.85,2.85,['legs'],0xdfe4e4),
    member('legs',3,120,rich('bridgeLegs',[...SIDES.flatMap(s=>[part(s*1.7,under*.5+.4,legs,.32,under-.4,.4,SILVER,M.METAL),tyre(s*1.15,.52,legs,.52,.42)]),
      part(0,under+.05,legs,3.9,.34,.6,STEEL,M.METAL),part(0,.72,legs,3.7,.4,.7,YELLOW,M.METAL),part(0,1.5,legs+.1,.9,1,.6,YELLOW,M.METAL)]),[],
    {hulls:[hull(0,under*.5,legs,3.8,under,.7)]}),
    member('cab',1.9,90,rich('bridgeCab',[local(0,low+1.38,0,3.5,3,2.5,WHITE),local(0,low-.16,0,3.6,.3,2.7,STEEL,M.METAL),local(0,low+2.95,0,3.6,.16,2.7,GALV,M.METAL),
      ...[0,1,2].map(i=>local(0,low+1.4,1.35+i*.17,3.1-i*.06,2.9-i*.06,.12,i%2?0x25292b:BLACK)),
      trim(local(0,low+1.7,-1.27,2.6,1,.04,0x0b1013,M.CAB)),lamp(c.x,low+3.15,c.z,.22,.22,.22,0xffab2e,'ball')],{z:cab,q:face}),['b'],{hulls:[hull(c.x,c.y,c.z,3.4,3,3,face)]})
  ]
  // A short fixed passage leads north to the wall of the building.
  const north=rot(0,-yaw),away=vec(0,0,-from.wall*.5-.8).applyQuaternion(north)
  members.push(member('passage',1.6,80,rich('bridgePassage',[part(away.x,high+1.3,away.z,2.5,2.7,from.wall,WHITE,M.PLAIN,north),
    part(away.x,high-.1,away.z,2.7,.24,from.wall,STEEL,M.METAL,north),
    trim(part(away.x,high+1.65,away.z,2.54,.95,from.wall-.6,0x0b1013,M.CAB,north))],{x:away.x,y:high+1.3,z:away.z,q:north,long:from.wall/3}),['post'],
  {hulls:[hull(away.x,high+1.3,away.z,2.5,2.8,from.wall,north)]}))
  return kit.structure({name:'Jet bridge '+n,category:'structure',x:from.x,y:FLOOR,z:from.z,yaw,members})
}
