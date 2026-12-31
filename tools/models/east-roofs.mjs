// What stands on and under the roofs of the old quarter.
import {F,TAU,arc,ball,bar,box,build,circle,crisp,iron,mix,mould,pipe,plate,rect,rod,turned,two} from './east-core.mjs'

const HALF=4.15,RISE=3.818,LEAN=Math.atan2(RISE,HALF),LONG=Math.hypot(RISE,HALF)
// A place on the slope at side s: u metres up from the eaves, v off the roof.
const slope=(s,u,v)=>[s*(HALF-u*Math.cos(LEAN)+v*Math.sin(LEAN)),.2+u*Math.sin(LEAN)+v*Math.cos(LEAN)]
// A window with its case, a sill on two stones and a hood.
export function casement(b,x,y,w,h,z=0,leaves=0){
  b.add(F.WINDOW,box(x,y,z+.012,w,h,.004,{skip:'btulr'}))
  b.add(F.CREAM,mould(rect(x,y,w,h),[[.11,z],[.11,z+.05],[.03,z+.07],[0,z+.05],[0,z+.012]].reverse(),{closed:true}))
  b.add(F.WHITE,box(x,y,z+.03,.04,h,.035,{skip:'btu'}),box(x,y+h*.14,z+.03,w,.04,.035,{skip:'blr'}))
  for(const e of two)b.add(F.WHITE,box(x+e*w*.25,y+h*.14,z+.024,.018,h*.7,.022,{skip:'btu'}),box(x+e*(w/2-.02),y,z+.026,.04,h,.03,{skip:'btu'}))
  for(const t of [-.18,-.34,.32])b.add(F.WHITE,box(x,y+h*t,z+.024,w,.018,.022,{skip:'blr'}))
  b.add(F.STONE,box(x,y-h/2-.09,z+.08,w+.36,.07,.17,{bevel:.01}),box(x,y+h/2+.17,z+.06,w+.34,.06,.14,{bevel:.012}))
  for(const e of two)b.add(F.STONE,box(x+e*(w/2+.02),y-h/2-.18,z+.04,.09,.12,.09,{bevel:.01}))
  if(leaves)for(const e of two){
    b.add(leaves,box(x+e*(w/2+.1+w*.27),y,z+.035,w*.5,h+.08,.04,{bevel:.005}))
    for(let k=-1;k<2;k++)b.add(F.GAP,box(x+e*(w/2+.1+w*.27)+k*w*.13,y,z+.0555,.008,h*.96,.001,{skip:'btulr'}))
    for(const t of [-.32,.32])b.add(leaves,box(x+e*(w/2+.1+w*.27),y+h*t,z+.062,w*.44,.09,.018,{skip:'b'}))
  }
}
// The gable of a small house: the wall, boards along the roof with a scalloped
// edge, the window of the loft, and beams or iron anchors. OWN is the wall.
export const smallGable=(timber,fine)=>build(b=>{
  const board=timber?F.WOOD:F.CREAM
  b.add(F.OWN,plate([[-HALF,0],[HALF,0],[HALF,.08],[0,RISE+.08],[-HALF,.08]],-.3,0))
  for(const s of two){
    if(!fine){
      b.add(board,plate([slope(s,-.25,-.31),slope(s,LONG+.1,-.31),slope(s,LONG,.09),slope(s,-.25,.09)],.05,.17))
      continue
    }
    const low=[],n=15
    for(let i=0;i<=n*4;i++)low.push(slope(s,mix(-.25,LONG+.12,i/(n*4)),-.25-.075*Math.abs(Math.sin(i/4*Math.PI))))
    b.add(board,plate([...low,slope(s,LONG+.02,.09),slope(s,-.25,.09)],.08,.14))
    b.add(board,plate([slope(s,-.27,.0),slope(s,LONG+.03,.0),slope(s,LONG+.02,.1),slope(s,-.27,.1)],.14,.18))
    for(let i=0;i<n;i++){const [x,y]=slope(s,mix(-.25,LONG+.12,(i+.5)/n),-.18);b.add(F.GAP,plate(circle(x,y,.032,8),.1405,.1415,{rim:false}))}
    // The ends of the purlins under the roof.
    for(const u of [.1,LONG*.5,LONG*.93]){const [x,y]=slope(s,u,-.2);b.add(F.WOOD,box(x,y,.03,.13,.17,.16,{bevel:.012}))}
  }
  const y=RISE*.36
  if(!fine){
    b.add(F.CREAM,box(0,y,.02,1.2,1.4,.06,{skip:'b'}));b.add(F.WINDOW,box(0,y,.052,.92,1.12,.01,{skip:'b'}))
    if(timber)b.add(F.WOOD,box(0,.3,.02,HALF*1.9,.24,.06,{skip:'b'}),box(0,RISE*.62,.02,3,.2,.06,{skip:'b'}))
    return
  }
  casement(b,0,y,.92,1.12,0,timber?F.GREEN:F.BLUE)
  // The knob on the point of the roof.
  b.add(board,box(0,RISE+.12,.11,.17,.62,.11,{bevel:.012}),turned([[.05,0],[.085,.05],[.05,.1],[.03,.13],[.07,.2],[.055,.27],[0,.33]],10).moved(0,RISE+.42,.11),ball(0,RISE-.25,.11,.07,8,6))
  if(timber){
    const wood=(a,c,w=.19)=>b.add(F.WOOD,bar([...a,.025],[...c,.025],w,.05,{up:[0,0,1]}))
    wood([-HALF+.1,.13],[HALF-.1,.13],.22);wood([-HALF*.5,RISE*.49],[HALF*.5,RISE*.49],.18);wood([-1.0,RISE*.74],[1.0,RISE*.74],.15)
    for(const s of two){
      wood([s*.95,.22],[s*.95,RISE*.47]);wood([s*2.1,.22],[s*2.1,RISE*.47]);wood([s*1.05,.28],[s*2.0,RISE*.44],.14);wood([s*2.2,.28],[s*3.0,RISE*.26],.14)
      wood([s*.45,RISE*.5],[s*.45,RISE*.73],.13);wood([s*.5,RISE*.52],[s*1.15,RISE*.62],.12)
      for(const q of [[s*.95,.13],[s*2.1,.13],[s*.95,RISE*.49],[s*2.1,RISE*.47]])for(const e of two)b.add(F.WOOD,rod([q[0]+e*.045,q[1]+e*.03,.05],[q[0]+e*.045,q[1]+e*.03,.066],.014,6,true))
    }
  }else{
    // Anchors in the shape of an S hold the beams of the loft to the wall.
    for(const s of two)b.add(F.BLACK,iron([...arc(s*1.75,.86,.1,Math.PI*.1,Math.PI*1.5,7),...arc(s*1.75,.66,.1,Math.PI*.5,-Math.PI*.9,8)],.026,0,.022),ball(s*1.75,.76,.025,.035,8,5))
    b.add(F.STONE,mould(circle(0,RISE*.76,.22,14),[[.07,0],[.07,.04],[0,.05],[0,0]].reverse(),{closed:true}))
    b.add(F.BLACK,plate(circle(0,RISE*.76,.22,14),0,.006,{rim:false}))
    for(let k=-1;k<2;k++)b.add(F.WOOD,box(0,RISE*.76+k*.1,.02,.4-Math.abs(k)*.06,.02,.05))
    b.add(F.STONE,box(0,.1,.03,HALF*1.94,.1,.06,{bevel:.012}))
  }
})
// The window under the roof of a tall gable, with the beam that pulled up sacks.
export const atticWindow=(beam,fine)=>build(b=>{
  if(!fine){
    b.add(F.CREAM,box(0,0,.02,1.5,2,.05,{skip:'b'}));b.add(F.WINDOW,box(0,0,.05,1.14,1.64,.02,{skip:'b'}));b.add(F.CREAM,box(0,0,.066,.08,1.64,.02,{skip:'b'}))
    if(beam)b.add(F.WOOD,box(0,1.35,.55,.16,.2,1.4))
    return
  }
  casement(b,0,0,1.14,1.64,0,beam?F.WOOD:0)
  // Iron anchors to the left and right.
  for(const s of two)b.add(F.BLACK,iron([...arc(s*1.95,-.72,.11,Math.PI*.1,Math.PI*1.5,7),...arc(s*1.95,-.94,.11,Math.PI*.5,-Math.PI*.9,8)],.028,0,.024),ball(s*1.95,-.83,.028,.038,8,5))
  if(!beam)return
  b.add(F.WOOD,box(0,1.35,.55,.16,.2,1.4,{bevel:.014}),bar([0,.98,.03],[0,1.27,.62],.09,.1))
  b.add(F.DARK_STEEL,box(0,1.35,1.22,.18,.22,.04,{bevel:.005}),rod([0,1.25,1.1],[0,1.12,1.1],.014,6))
  b.add(F.DARK_STEEL,turned(crisp([[.02,-.03],[.1,-.03],[.07,0],[.1,.03],[.02,.03]]),12).moved(0,1.02,1.1))
  b.add(F.ROPE,pipe([[.07,1.02,1.1],[.075,.4,1.1],[.07,-.5,1.1]],.012,5))
  b.add(F.DARK_STEEL,pipe([[.07,-.5,1.1],[.07,-.6,1.1],[.02,-.66,1.1],[.0,-.6,1.1]],.014,5))
})
// One step of a gable with the stone on top. OWN is the wall, its box the part.
export const gableStep=fine=>build(b=>{
  b.add(F.OWN,box(0,0,0,1,1,1,{skip:'d'}))
  if(!fine)b.add(F.STONE,box(0,.5,0,1.016,.09,1.42,{}))
  else b.add(F.STONE,box(0,.47,0,1.012,.045,1.3,{bevel:.01}),box(0,.52,0,1.022,.07,1.5,{bevel:.012}))
})
// Bands of brick, a slab and two pots on a stack .82 by 1.3 m; y=0 is its top.
export const stackTop=(pots,fine)=>build(b=>{
  const at=pots>1?[-.33,.33]:[0]
  if(!fine){
    b.add(F.CONCRETE,box(0,.06,0,.98,.14,1.46))
    for(const z of at)b.add(F.TERRACOTTA,turned([[.135,.12],[.135,.6],[0,.6]],8).moved(0,0,z))
    return
  }
  for(const [y,o] of [[-.62,.03],[-.17,.03],[-.1,.06],[-.03,.09]])b.add(F.OWN,box(0,y,0,.82+o*2,.068,1.3+o*2,{bevel:.006}))
  b.add(F.CONCRETE,box(0,.045,0,1.06,.08,1.54,{bevel:.014}),box(0,.1,0,.86,.05,1.32,{bevel:.02}))
  for(const z of at){
    b.add(F.TERRACOTTA,turned(crisp([[.17,.11],[.17,.17],[.14,.19],[.12,.52],[.15,.54],[.155,.6],[.125,.62],[.11,.62]]),14).moved(0,0,z))
    b.add(F.BLACK,turned([[.112,.62],[.1,.4],[0,.39]],10).moved(0,0,z))
  }
  // A cowl on the first of them and the cage against birds on the second.
  const z=at.at(-1)
  for(let k=0;k<4;k++){const a=k*TAU/4+.4;b.add(F.DARK_STEEL,rod([Math.sin(a)*.12,.6,z+Math.cos(a)*.12],[Math.sin(a)*.12,.78,z+Math.cos(a)*.12],.008,4))}
  b.add(F.DARK_STEEL,turned([[.17,.77],[.165,.79],[.06,.86],[0,.88]],12).moved(0,0,z))
})
// The dormer of an attic. Its box is the body, the front looks along +z.
export const dormer=fine=>build(b=>{
  b.add(F.OWN,box(0,0,0,1.62,1.7,2.1,{skip:'dbt'}))
  if(!fine){
    b.add(F.CREAM,box(0,.1,1.06,1.24,1.2,.03,{skip:'b'}));b.add(F.WINDOW,box(0,.1,1.08,1.02,.98,.01,{skip:'b'}))
    return
  }
  casement(b,0,.08,.98,1.02,1.05)
  for(const s of two)b.add(F.CREAM,box(s*.74,.02,1.08,.12,1.62,.06,{bevel:.008}),box(s*.74,.78,1.1,.16,.08,.1,{bevel:.01}))
  b.add(F.GALVANISED,box(0,-.72,1.16,1.8,.02,.26))
  for(const s of two)for(let k=0;k<5;k++)b.add(F.GALVANISED,box(s*.818,-.7+k*.17,.85-k*.36,.012,.17,.44,{bevel:.002}))
})
// Sheet over a shallow arch, with rolls across and a board in front.
export const dormerRoof=fine=>build(b=>{
  const n=fine?10:4,pts=[]
  for(let i=0;i<=n;i++){const t=i/n*2-1;pts.push([t*.98,.42*(1-t*t)-.02])}
  b.add(F.OWN,plate([...pts,...pts.slice().reverse().map(([x,y])=>[x,y-.09])],-1.25,1.25,{back:true}))
  b.add(F.CREAM,plate([...pts.map(([x,y])=>[x*.86,y-.09]),[-.84,-.1],[.84,-.1]],.95,1.0))
  if(!fine)return
  for(let k=0;k<6;k++)b.add(F.OWN,pipe(pts.map(([x,y])=>[x,y+.012,-1.2+k*.485]),.02,5))
  b.add(F.CREAM,plate([...pts.map(([x,y])=>[x*1.0,y-.02]),...pts.slice().reverse().map(([x,y])=>[x*.94,y-.13])],1.25,1.29))
  b.add(F.CREAM,plate(circle(0,.12,.1,12),1.0,1.03))
})
// Half round tiles along the ridge, each with a collar over the next.
export const ridgeTiles=fine=>build(b=>{
  const L=10.4
  if(!fine){b.add(F.OWN,plate([[-.17,-.08],[.17,-.08],[.1,.07],[-.1,.07]],-L/2,L/2,{back:true}));return}
  const n=26,p=L/n,shell=r=>[...arc(0,-.09,r,0,Math.PI,7),...arc(0,-.09,r-.025,Math.PI,0,7)]
  for(let i=0;i<n;i++){
    const z=-L/2+i*p
    b.add(F.OWN,plate(shell(.17),z,z+p*.86,{back:true}),plate(shell(.192),z+p*.8,z+p,{back:true}))
  }
})
// Board, mouldings and gutter along the eaves of a pair of houses.
export const eavesBoard=fine=>build(b=>{
  const L=16.8
  b.add(F.OWN,box(0,0,0,L,.24,.42,{skip:'t'}))
  if(!fine)return
  b.add(F.OWN,mould([[L/2,-.12],[-L/2,-.12]],[[-.09,.16],[-.05,.21],[0,.23],[.05,.235],[.05,.2]].map(([o,z])=>[o,z]),{caps:true}))
  for(let i=0;i<28;i++)b.add(F.WOOD,box((i-13.5)*.6,-.19,.05,.1,.12,.4,{bevel:.01}))
  const half=[...arc(.3,.06,.075,Math.PI,TAU,7),...arc(.3,.06,.066,TAU,Math.PI,7)]
  b.put(build(c=>c.add(F.GALVANISED,plate(half,-L/2,L/2,{back:true}))),{yaw:-Math.PI/2})
  for(let i=0;i<14;i++)b.put(build(c=>c.add(F.DARK_STEEL,iron([[.2,.0],...arc(.3,.06,.083,Math.PI,TAU,6),[.385,.09]],.01,-.012,.012))),{x:(i-6.5)*1.2,yaw:-Math.PI/2})
})
