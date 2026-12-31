// What a tank runs on: links, road wheels, idler, sprocket, and the skirts that
// hang in front of them. Everything is in metres, the road is y=0.
import {FINISH as F} from '../../src/game/finishes.js'
import {ACROSS,LINK,TEETH,ROAD_WHEEL,stretches} from '../../src/game/tank-belt.js'
import {boxes} from '../../src/game/tank-boxes.js'
import {Mesh,merge,TAU,SIDES,slab,prism,hexa,turned,bolt,bolts,boltRing,weld,tube,bent,dented,sheet,steps,worn,dice,painted} from './tank-solid.mjs'

const {sin,cos,PI}=Math
// What turns has no height of its own: one level of mud for the whole piece.
const mudded=(mesh,height)=>mesh.map(v=>{v[6]=height})
// Around the axle (y) to across the hull (x), the outer face to +x.
const axled=mesh=>mesh.turned(2,-PI/2)

// One link lies on the road with its pads down, its middle in the origin. Of the
// links on the road only the sides are seen, so they do without ground edges.
const PLAIN=0,LYING=1,RAISED=2
function link(level){
  if(level===PLAIN)return {pad:slab([-.27,-.05,-.076],[.27,.006,.076],{bevel:0,skip:[2]}),steel:slab([-.31,-.03,-.09],[.31,.034,.09],{bevel:0,skip:[3]})}
  const raised=level===RAISED
  const pad=merge(...SIDES.map(s=>hexa([[s<0?-.255:.037,-.05,-.069],[s<0?-.037:.255,-.05,-.069],[s<0?-.037:.255,-.05,.069],[s<0?-.255:.037,-.05,.069]],
    [[s<0?-.265:.027,-.006,-.079],[s<0?-.027:.265,-.006,-.079],[s<0?-.027:.265,-.006,.079],[s<0?-.265:.027,-.006,.079]],{bevel:0,skip:raised?[1]:[0,1]})))
  const steel=merge(slab([-.262,-.01,-.083],[.262,.034,.083],{bevel:0}),
    // The pin of the hinge, and the connectors that hold two links together.
    tube([[-.31,.008,LINK/2],[.31,.008,LINK/2]],.021,6,{wear:.6,caps:false}),
    ...SIDES.map(s=>merge(slab([s*.297-.025,-.036,LINK/2-.066],[s*.297+.025,.04,LINK/2+.066],{bevel:raised?.011:0,skip:[s>0?1:0]}))))
  // Inner faces that the road wheels polish.
  const track=merge(...SIDES.map(s=>slab([s*.17-.075,.033,-.079],[s*.17+.075,.037,.079],{bevel:0,skip:[0,1,3,4,5]})))
  const horn=hexa([[-.045,.03,-.066],[.045,.03,-.066],[.045,.03,.066],[-.045,.03,.066]],
    [[-.02,.118,-.034],[.02,.118,-.034],[.02,.118,.034],[-.02,.118,.034]],{bevel:0,skip:[0]})
  return {pad,steel:merge(steel,horn),track}
}
// The pieces of one belt that share an attitude, each around its own middle.
function run(level,places){
  const {pad,steel,track}=link(level),lay=mesh=>merge(...places.map(p=>p(mesh)))
  return [[F.RUBBER,lay(pad)],[F.DARK_STEEL,lay(steel)],...track?[[F.STEEL,lay(track)]]:[]].map(([f,m])=>[f,mudded(m,.55)])
}
const row=(n,pitch)=>Array.from({length:n},(_,i)=>mesh=>mesh.moved(0,0,(i-(n-1)/2)*pitch))
// Links around a wheel. The frame of the piece is that of its middle link, its
// origin lies on the axle.
const arc=(n,radius)=>Array.from({length:n},(_,i)=>{
  const t=(i-(n-1)/2)*LINK/radius
  return mesh=>mesh.moved(0,-radius,0).turned(0,-t)
})
export function* belts(){
  const seen=new Set()
  for(const s of stretches){
    if(seen.has(s.shape))continue
    seen.add(s.shape)
    const box=boxes['tankBelt'+s.shape]
    const places=s.radius?arc(s.links,s.radius):row(s.links,s.length/s.links)
    yield {name:'tankBelt'+s.shape,box,parts:s.shape==='Top'?[[F.DARK_STEEL,slab([-.31,-.03,-s.length/2],[.31,.05,s.length/2],{bevel:0})]]:run(PLAIN,places),shade:false}
    // Skirt and hull hide the upper run, so it stays plain.
    if(s.shape!=='Top')yield {name:'tankBelt'+s.shape+'+',box,parts:run(s.shape==='Low'?LYING:RAISED,places),shade:{reach:.12,strength:1}}
  }
}

// Both belts as plain bands around their wheels.
export function farBelts(){
  const points=stretches.flatMap(s=>s.radius?[-.5,0,.5].map(k=>{const t=s.turn+k*s.links*LINK/s.radius;return [s.z+s.radius*sin(t),s.y-s.radius*cos(t),sin(t),-cos(t)]}):[])
  const m=new Mesh(),wide=.31
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length]
    const v=([z,y,nz,ny],x,h)=>[x,y+ny*h,z+nz*h,0,ny,nz,0,0,0,0],side=([z,y,nz,ny],x,h)=>[x,y+ny*h,z+nz*h,1,0,0,0,0,0,0]
    m.quad(v(a,-wide,.05),v(b,-wide,.05),v(b,wide,.05),v(a,wide,.05))
    m.quad(side(a,wide,.05),side(b,wide,.05),side(b,wide,-.04),side(a,wide,-.04))
  })
  const right=m.moved(ACROSS,0,0)
  return {name:'tankBelts',box:boxes.tankBelts,parts:[[F.DARK_STEEL,merge(right,right.mirrored())]],shade:false}
}

// Rubber rim. Only the outer edge is seen well enough to be rounded.
function tyre(n,lo,hi){
  const r=ROAD_WHEEL,b=.016
  return turned([[r-.045,lo],[r,lo],[r,lo],[r,hi-b],[r,hi-b],[r-b,hi],[r-b,hi],[r-.045,hi]],n,.2)
}
const inward=mesh=>mesh.map(v=>{v[4]=-Math.abs(v[4])})
// Two dished discs with rubber rims. The horns of the links pass between them.
function roadWheel(close){
  const n=close?20:12
  if(!close)return {rubber:merge(tyre2(n,.1,.26),tyre2(n,-.26,-.1)),
    paint:turned([[.312,.26],[.2,.17],[.13,.17],[.13,.17],[.125,.235],[.125,.235],[0,.24]],n,.3)}
  const face=turned([[.317,.266],[.295,.266],[.295,.266],[.222,.168],[.222,.168],[.14,.162]],n,.4)
  const back=merge(inward(turned([[.316,.112],[.15,.128]],12,.2)),turned([[.12,-.12],[.316,-.114]],12,.2))
  const hub=merge(turned([[.142,.15],[.142,.2],[.142,.2],[.122,.216],[.112,.236],[.112,.236],[0,.243]],14,.5),turned([[.13,-.2],[.13,.13]],7,.2))
  const ribs=merge(...Array.from({length:7},(_,i)=>prism(0,[[.2,.165],[.298,.236],[.29,.262],[.19,.186]],-.009,.009,{bevel:0,skip:[0,1,3]}).turned(1,TAU*(i+.5)/7)))
  const nuts=boltRing([0,.163,0],[0,1,0],.183,7,.019,.02)
  return {rubber:merge(tyre(n,.1,.262),tyre2(14,-.262,-.1)),paint:merge(face,back,hub,ribs),steel:nuts,brass:bolt([0,.242,0],[0,1,0],.026,.014)}
}
const tyre2=(n,lo,hi)=>turned([[ROAD_WHEEL-.05,lo],[ROAD_WHEEL,lo],[ROAD_WHEEL,lo],[ROAD_WHEEL,hi],[ROAD_WHEEL,hi],[ROAD_WHEEL-.05,hi]],n,.2)
// A toothed ring: the teeth reach through the belt between two connectors.
function toothed(lo,hi,root,tip){
  const mesh=new Mesh(),points=[]
  for(let i=0;i<TEETH;i++)for(const [t,r] of [[-.5,root],[-.24,root],[-.13,tip],[.13,tip],[.24,root]])points.push([sin(TAU*(i+t)/TEETH)*r,cos(TAU*(i+t)/TEETH)*r])
  const hole=.2,count=points.length,v=(p,y,n,w)=>[p[0],y,p[1],...n,0,w,0,0]
  points.forEach((a,i)=>{
    const b=points[(i+1)%count],n=[b[1]-a[1],0,a[0]-b[0]],l=Math.hypot(...n)||1,out=n.map(x=>-x/l),k=p=>{const h=hole/Math.hypot(...p);return [p[0]*h,p[1]*h]}
    const way=out[0]*(a[0]+b[0])+out[2]*(a[1]+b[1])<0?out.map(x=>-x):out
    mesh.quad(v(a,lo,way,1),v(b,lo,way,1),v(b,hi,way,1),v(a,hi,way,1))
    for(const [y,s] of [[hi,1],[lo,-1]])mesh.quad(v(a,y,[0,s,0],.9),v(b,y,[0,s,0],.9),v(k(b),y,[0,s,0],.1),v(k(a),y,[0,s,0],.1))
  })
  return mesh
}
function sprocket(close){
  if(!close)return {steel:merge(tyre3(12,.236,.27,.35),tyre3(12,-.27,-.236,.35)),paint:turned([[.26,.2],[.26,.262],[.26,.262],[.16,.29],[.16,.29],[0,.29]],12,.3)}
  const rings=merge(toothed(.236,.27,.318,.372),toothed(-.27,-.236,.318,.372))
  const drum=merge(turned([[.215,-.24],[.215,.24]],20,.2),turned([[.275,.262],[.275,.284],[.275,.284],[.2,.29],[.2,.29],[.165,.262],[.165,.262],[.15,.262]],26,.6),
    turned([[.15,.255],[.15,.3],[.15,.3],[.13,.318],[.13,.318],[0,.324]],20,.5))
  return {steel:merge(rings,boltRing([0,.284,0],[0,1,0],.237,TEETH,.017,.018),boltRing([0,.314,0],[0,1,0],.11,6,.012,.01)),paint:drum}
}
function idler(close){
  const r=.324
  if(!close)return {steel:merge(tyre3(12,.1,.26,r),tyre3(12,-.26,-.1,r)),paint:turned([[.3,.25],[.2,.2],[.13,.2],[.13,.2],[.13,.26],[.13,.26],[0,.265]],12,.3)}
  const face=turned([[.3,.255],[.3,.262],[.3,.262],[.282,.262],[.282,.262],[.274,.2],[.15,.186]],26,.4)
  const holes=merge(...Array.from({length:6},(_,i)=>stood(TAU*i/6)))
  return {steel:merge(tyre3(26,.1,.262,r),tyre3(16,-.262,-.1,r),boltRing([0,.19,0],[0,1,0],.165,8,.014,.014)),
    paint:merge(face,turned([[.13,.18],[.13,.24],[.13,.24],[.11,.262],[.11,.262],[0,.268]],18,.5),turned([[.3,-.255],[.12,-.2]],12,.2).map(v=>{v[4]=-Math.abs(v[4])}),turned([[.13,-.2],[.13,.18]],12,.1)),
    gap:holes}
}
const tyre3=(n,lo,hi,r)=>turned([[r-.03,lo],[r,lo],[r,lo],[r,hi],[r,hi],[r-.03,hi]],n,.8)
// Round windows in the idler with a rolled lip.
function stood(t){
  const m=turned([[.034,.0035],[0,.0035]],12,0)
  return m.moved(0,.193,0).moved(sin(t)*.215,0,cos(t)*.215)
}
export function* wheels(){
  for(const [name,make,height] of [['tankWheel',roadWheel,.62],['tankIdler',idler,.66],['tankSprocket',sprocket,.66]])for(const close of [false,true]){
    const {rubber,paint,steel,brass,gap}=make(close)
    yield {name:name+(close?'+':''),box:boxes[name],parts:[[F.TYRE,rubber],[F.OWN,paint],[F.DARK_STEEL,steel],[F.BRASS,brass],[F.GAP,gap]]
      .filter(a=>a[1]).map(([f,m])=>[f,mudded(axled(m),height)]),shade:close?{reach:.14,strength:1}:{reach:.2,strength:.8}}
  }
}

// ---- Skirts ------------------------------------------------------------------
export const OUTER=1.8
const TOP=1.478,from=-3.36,step=.953,GAP=.016
const place=i=>[from+i*step,from+(i+1)*step-GAP]
// Thick modules in front, where shots are expected.
function heavy(i,close,rand){
  const [a,b]=place(i),low=.735,outline=i?[[a,low],[b,low],[b,TOP],[a,TOP]]:[[a,1.02],[a+.17,low],[b,low],[b,TOP],[a,TOP]]
  const paint=prism(0,outline,OUTER-.09,OUTER,{bevel:close?.014:0,rim:close?.035:0,skip:close?[]:[outline.length]})
  if(!close)return {paint}
  const steel=new Mesh(),extra=new Mesh(),n=[1,0,0]
  const z0=i?a+.07:a+.22
  steel.add(bolts([OUTER,low+.07,z0],[OUTER,low+.07,b-.07],3,n,.024,.017),bolts([OUTER,TOP-.07,a+.07],[OUTER,TOP-.07,b-.07],3,n,.024,.017))
  steel.add(bolt([OUTER,(low+TOP)/2,b-.07],n,.024,.017),bolt([OUTER,(low+TOP)/2+.06,a+.07],n,.024,.017))
  // A cover plate in the middle, welded all round, and an eye to lift it by.
  const y0=low+.17,y1=TOP-.16,u=a+(i?.17:.3),w=b-.17
  extra.add(prism(0,[[u,y0+.05],[u+.05,y0],[w,y0],[w,y1-.05],[w-.05,y1],[u,y1]],OUTER-.01,OUTER+.012,{bevel:.005,rim:0,skip:[6]}))
  for(const [p,q] of [[[u+.05,y0],[w,y0]],[[w,y0],[w,y1-.05]],[[w-.05,y1],[u,y1]],[[u,y1],[u,y0+.05]]])extra.add(weld([OUTER+.001,p[1],p[0]],[OUTER+.001,q[1],q[0]],[1,0,0],.008,.085))
  for(const z of [a+.24,b-.24])extra.add(tube(bent([[OUTER-.045,TOP-.01,z-.035],[OUTER-.045,TOP+.045,z-.035],[OUTER-.045,TOP+.045,z+.035],[OUTER-.045,TOP-.01,z+.035]],.03,3),.0095,6,{caps:false,wear:.8}))
  return {paint:merge(paint,extra),steel}
}
// Pressed sheet with a rubber apron, on hinges.
function light(i,close,rand,low=.77){
  const [a,b]=place(i),last=i===6,z1=last?b-.02:b,x=OUTER-.014
  const outline=last?[[a,low],[b-.36,low],[z1,low+.3],[z1,TOP],[a,TOP]]:[[a,low],[b,low],[b,TOP],[a,TOP]]
  const apron=last?[[a,.63],[b-.4,.63],[b-.34,low+.03],[a,low+.03]]:[[a+.004,.63],[b-.004,.63],[b-.004,low+.03],[a+.004,low+.03]]
  if(!close)return {paint:prism(0,outline,x-.02,x,{bevel:0}),rubber:prism(0,apron,x-.018,x-.006,{bevel:0})}
  const n=[1,0,0],marks=[]
  for(let k=0;k<4;k++)marks.push([x,rand(low+.1,TOP-.12),rand(a+.12,b-.12),rand(.05,.15),rand(.008,.024)])
  // The dented face needs corners to bend at.
  const right=y=>last?Math.min(z1,b-.36+Math.max(0,y-low)*.34/.3):b
  const face=sheet(steps(0,1,11),steps(0,1,8),(u,v)=>{
    const y=low+(TOP-low)*v
    return [x,y,a+(right(y)-a)*u]
  })
  const front=dented(worn(face.v[0][3]>0?face:face.reversed(),.05),marks)
  const rimmed=prism(0,outline,x-.022,x-.0005,{bevel:.004,skip:[outline.length+1]})
  const paint=merge(front,rimmed)
  // Two pressed ribs, the frame at the top edge, hinges.
  const zEnd=last?b-.4:b-.09
  for(const y of [low+.2,low+.43])paint.add(tube([[x-.002,y,a+.09],[x-.002,y,zEnd+(last?(y-low)*1.0:0)]],.017,6,{wear:.6}))
  paint.add(slab([x-.002,TOP-.07,a+.004],[x+.007,TOP-.004,z1-.004],{bevel:.003,skip:[1]}))
  const steel=new Mesh(),hinge=new Mesh()
  for(const z of [a+.2,b-.2]){
    for(const s of [-1,0,1])hinge.add(tube([[x+.006,TOP+.008,z+s*.05-.022],[x+.006,TOP+.008,z+s*.05+.022]],.018,7,{wear:.8}))
    hinge.add(slab([x+.004,TOP-.125,z-.07],[x+.013,TOP,z+.07],{bevel:.003}))
    steel.add(bolts([x+.013,TOP-.09,z-.045],[x+.013,TOP-.09,z+.045],2,n,.015,.01))
  }
  steel.add(bolts([x,low+.045,a+.06],[x,low+.045,last?b-.42:b-.06],last?4:6,n,.012,.009))
  const strip=slab([x-.001,low+.022,a+.012],[x+.004,low+.068,last?b-.36:b-.012],{bevel:.0015})
  // The apron hangs in soft waves and its lower edge is frayed.
  const phase=rand(0,6),end2=last?b-.4:b-.004
  const wave=(z,y)=>x-.008+.012*sin(z*9+phase)*(low-y)/.15,edge=z=>.628+.012*sin(z*31+phase)+.018*Math.max(0,sin(z*7.3+phase*2))
  const cloth=lift=>sheet(steps(a+.004,end2,12),steps(0,1,2),(z,v)=>{const y=edge(z)+(low+.03-edge(z))*v;return [wave(z,y)+lift,y,z]})
  const out=m=>m.v[0][3]>0?m:m.reversed(),rubber=merge(out(cloth(0)),out(cloth(-.012)).reversed())
  return {paint:merge(paint,hinge,strip),steel,rubber}
}
// The rail along the hull that they hang from.
function rail(close){
  const out={paint:slab([OUTER-.1,1.474,from+.02],[OUTER-.02,1.496,from+7*step-.03],{bevel:close?.004:0})}
  if(close)out.steel=bolts([OUTER-.055,1.496,from+.12],[OUTER-.055,1.496,from+7*step-.13],20,[0,1,0],.012,.01)
  return out
}
// The step for the crew: a bar that hangs from the skirt on two straps.
function step1(z){
  const x=OUTER+.018
  return merge(tube(bent([[OUTER-.01,.83,z-.15],[x+.03,.83,z-.15],[x+.05,.6,z-.15],[x+.05,.6,z+.15],[x+.03,.83,z+.15],[OUTER-.01,.83,z+.15]],.035,3),.013,8,{wear:.9}))
}
const add=(all,more)=>{for(const [k,m] of Object.entries(more))(all[k]??=new Mesh()).add(m);return all}
const mirrored=all=>Object.fromEntries(Object.entries(all).map(([k,m])=>[k,m.mirrored()]))
export const ODD=[[2,5],[4]]   // panels that came from another tank: right, left
function skirts(close,odd){
  const all={}
  SIDES.forEach((side,s)=>{
    const rand=dice(41+s*17),mine=add({},odd?{}:rail(close))
    for(let i=0;i<7;i++){
      const one=(i<3?heavy:light)(i,close,rand)
      if(ODD[s].includes(i)===odd)add(mine,one)
    }
    if(close&&!odd)add(mine,{steel2:merge(step1(-1.98))})
    add(all,side<0?mirrored(mine):mine)
  })
  return all
}
export function* skirtShapes(against){
  for(const [name,odd] of [['tankSkirts',false],['tankSkirtsOdd',true]])for(const close of [false,true]){
    const {paint,steel,steel2,rubber}=skirts(close,odd)
    yield {name:name+(close?'+':''),box:boxes[name],
      parts:[[F.OWN,paint],[F.DARK_STEEL,steel],[F.STEEL,steel2],[F.RUBBER,rubber]].filter(a=>a[1]).map(([f,m])=>[f,painted(m)]),against:close?against:[],
      shade:close?{reach:.3,strength:.9}:false}
  }
}
