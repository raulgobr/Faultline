import {dense,pod,spline} from '../../src/game/automotive-mesh.js'
import {TANKER} from '../../src/game/tanker-shapes.js'
import {F,TAU,Mesh,beam,bead,bolt,box,face,hide,hose,model,patch,rect,rod,steps,surface,trace,turnedY,turnedZ} from './airport-kit.mjs'
import {wing} from './airport-wings.mjs'

// The flying boat that drops water on forest fires, an own design: a hull with a step
// like a speedboat, a wing bent like that of a gull, an engine at each knee, two
// fins. And the bucket for the helicopter: node tools/models/bake.mjs wildfire
const {PI,cos,sin,abs,sign,min,max}=Math,SIDES=[1,-1]
const STEP=1.2
// ---- hull ----
// [z, keel, chine, half width there, roof]
const LINE=[[-9.6,2.28,2.42,.06,2.62],[-9.2,1.5,1.95,.52,3.02],[-8.4,.86,1.5,.86,3.3],[-7.2,.42,1.12,1.12,3.52],[-6.5,.29,1,1.22,3.86],[-5.6,.18,.88,1.3,4.42],
  [-4.4,.09,.78,1.36,4.62],[-2,.02,.68,1.4,4.68],[STEP,0,.66,1.4,4.62],[4,.62,1.22,1.24,4.4],[6.6,1.5,2,.86,4.14],[8.6,2.36,2.68,.44,3.96],[9.9,3,3.14,.12,3.76]]
const flow=spline(LINE.map(a=>a[0]),LINE.map(a=>a.slice(1)))
// Behind the step the bottom lies a hand higher, or the water would hold it fast.
const at=z=>{const q=flow(max(-9.6,min(9.9,z)));return z>STEP?[q[0]+.2,q[1]+.12,q[2],q[3]]:q}
const topside=surface((a,z)=>{
  const [,c,w,t]=at(z),k=cos(a),s=sin(a)
  return [w*sign(k)*abs(k)**.42*(1-.16*s),c+(t-c)*abs(s)**.66,z]
},p=>[p[0],p[1]-2.3,0])
const bottom=side=>surface((u,z)=>{
  const [k,c,w]=at(z)
  return [side*w*u,k+(c-k)*(u*.8+.2*u**3),z]
},()=>[side*.4,-1,0])
const flank=s=>surface((a,z)=>topside.f(s>0?a:PI-a,z),p=>[p[0],p[1]-2.3,0])

function hull(fine){
  const m=model(),fore=[...steps(-9.6,-8.4,fine?7:3),...steps(-8,-5.4,fine?10:4),...steps(-4.8,STEP,fine?8:3)],aft=steps(STEP,9.9,fine?14:6)
  const round=fine?[0,.012,.04,.1,.2,.36,.6,.9,1.25,PI/2,PI-1.25,PI-.9,PI-.6,PI-.36,PI-.2,PI-.1,PI-.04,PI-.012,PI]:[0,.04,.25,.7,PI/2,PI-.7,PI-.25,PI-.04,PI]
  for(const zs of [fore,aft]){
    m.put(F.OWN,hide(topside,round,zs))
    for(const s of SIDES)m.put(F.WHITE,hide(bottom(s),fine?[0,.25,.5,.75,1]:[0,.5,1],zs))
  }
  // The step across the bottom, and the spray rail along the chine.
  const a=at(STEP),b=at(STEP+1e-6)
  for(const s of SIDES){
    m.put(F.GREY,face([[0,a[0],STEP],[s*a[2],a[1],STEP],[s*b[2],b[1],STEP],[0,b[0],STEP]],[0,0,1]))
    m.put(F.BLACK,bead(flank(s),steps(-8.6,8.6,fine?34:12).map(z=>[.03,z]),.05,.07,{closed:false}))
  }
  windows(m,fine)
  if(fine)details(m)
  // The saddle that carries the wing.
  m.put(F.OWN,pod([0,4.72,-.35],[2,1.1,5.4],.62,fine?22:10,fine?8:5))
  return m
}
function windows(m,fine){
  const dark=fine?F.GLOSS_BLACK:F.GLOSS_BLACK
  // The screen in front and beside the pilots, as panes with posts between them.
  const panes=[[1.02,1.5],[.62,.98],[.3,.58]]
  for(const s of SIDES){
    const S=flank(s)
    for(const [i,[lo,hi]] of panes.entries()){
      const z0=-6.72+i*.16,z1=-5.98+i*.34
      const p=[[lo,z0+.05],[hi,z0-(i?.02:0)],[hi,z1],[lo,z1]]
      m.put(dark,patch(S,fine?dense(p,.09):p,.012))
      if(fine)m.put(F.OWN,bead(S,p,.05,.03,{lift:.004}))
    }
    // Two bubbles for the lookouts and small round windows.
    m.put(dark,pod([s*1.24,3.06,3.4],[.34,.62,.9],.92,fine?14:8,fine?8:4))
    for(const z of [-4.1,-2.9,2,5])m.put(dark,patch(S,Array.from({length:fine?14:8},(_,i)=>[.27+.055*sin(TAU*i/(fine?14:8)),z+.2*cos(TAU*i/(fine?14:8))]),.012))
  }
}
function details(m){
  for(const s of SIDES){
    const S=flank(s),B=bottom(s)
    // Door with frame, hinges and handle; seams and rivets.
    m.put(F.GAP,trace(S,dense(rect(.24,-3.5,.34,.78,.08),.1),.014,{lift:.004})).put(F.STEEL,bead(S,[[.22,-3.28],[.22,-3.16]],.035,.03,{closed:false}))
    for(const z of [-7.9,-5.1,-2.2,STEP+.05,4.2,6.7])m.put(F.GAP,trace(S,steps(.05,1.5,12).map(a=>[a,z]),.012,{closed:false,lift:.003}))
    for(const a of [.13,.42])m.put(F.GAP,trace(S,steps(-7.6,8,30).map(z=>[a,z]),.009,{closed:false,lift:.003}))
    for(let z=-7.6;z<8;z+=.34)m.put(F.STEEL,bolt(S.at(.085,z,0),S.normal(.085,z),.014,.006))
    // One of the two doors that let the water go, and the scoop behind it.
    m.put(F.GAP,trace(B,rect(.36,-.55,.5,2.9,.05),.03,{lift:.006}),trace(B,rect(.36,-2.5,.24,.5,.04),.02,{lift:.006}))
    m.put(F.STEEL,...[-1.7,-.9,-.1,.6].map(z=>bead(B,[[.08,z],[.2,z]],.08,.04,{closed:false})),beam(B.at(.3,.95,0),B.at(.3,1.12,.16),.2,.03))
    // Filler caps, a step, a cleat at the bow.
    m.put(F.STEEL,hose([S.at(.06,-8.6,0),S.at(.09,-8.55,.12),S.at(.09,-8.3,.12),S.at(.06,-8.25,0)],.022,6))
    m.put(F.RED_LENS,pod([s*.3,4.78,3.4],[.16,.2,.26],.9,10,6))
  }
  m.put(F.STEEL,rod([0,2.55,-9.55],[0,2.55,-10.3],.03,8),rod([.5,4.5,-4.6],[.5,5,-4.5],.02,6))
  m.put(F.BLACK,rod([0,4.9,2.6],[0,5.5,3.1],.014,5),beam([0,4.5,5.2],[0,4.95,5.5],.03,.34))
  // A mooring line lies ready on the bow.
  m.put(F.ROPE,hose(steps(0,TAU*2.6,34).map(a=>[.34*cos(a)*(1-a*.022),3.36+.012*a,-7.9+.3*sin(a)*(1-a*.022)]),.022,5))
}
// Broad slanted bands around the tail and behind the cabin, a line along the chine.
function band(fine){
  const m=model()
  for(const s of SIDES){
    const S=flank(s),slant=(a,b,k)=>surface((u,v)=>S.f(.03+u*1.55,a+(b-a)*v+k*u),p=>[p[0],p[1]-2.3,0])
    for(const [a,b] of [[5.2,7.1],[7.6,8.1]])m.put(F.OWN,hide(slant(a,b,-1.5),steps(0,1,fine?12:6),steps(0,1,fine?4:2),.008))
    m.put(F.OWN,hide(surface((u,z)=>S.f(.05+u*.075,z),p=>[p[0],0,0]),[0,1],steps(-9.1,5,fine?30:10),.008))
    m.put(F.OWN,hide(surface((u,v)=>S.f(.5+u,-8.9+v*1.5),p=>[p[0],p[1]-2.3,0]),steps(0,1.07,fine?8:4),steps(0,1,fine?5:2),.007))
  }
  return m
}
// ---- wings ----
// [along the span, front edge, chord, height, thickness]
const GULL=[[.3,-2.3,3.7,4.62,.26],[4.4,-2.15,3.5,5.3,.25],[9.4,-1.75,2.8,5.12,.19],[14.3,-1.3,1.95,4.86,.11]]
function gull(fine){
  const m=wing(GULL,{fine,flap:.74,slat:.07,cuts:[.9,4.6,9.2,13.6],moving:[2,5.6,8,10.4,12.6],n:10}).as(F.ALUMINIUM,F.OWN)
  m.put(F.RED,pod([13.75,4.88,-.32],[1.3,.32,2.16],.94,fine?18:8,fine?7:4))
  m.put(F.CLEAR,pod([14.36,4.88,-1],[.14,.12,.3],.9,8,5))
  return m
}
function engine(fine){
  const n=fine?30:12,m=model()
  m.put(F.OWN,turnedZ([[-3.02,.5],[-3.06,.58],[-2.96,.7],[-2.5,.78],[-1.4,.8],[0,.76],[1.4,.58],[2.6,.3],[3.1,.05]],n))
  m.put(F.BLACK,turnedZ([[-2.5,.26],[-2.96,.4],[-3.02,.5]],n)).put(F.DARK_STEEL,turnedZ([[-2.6,0],[-2.6,.3]],n))
  if(!fine)return m
  for(const z of [-2.2,-.9,.5])m.put(F.GAP,turnedZ([[z-.012,.812],[z+.012,.812]],n).map(v=>{const k=z>0?.89:1;v[0]*=k;v[1]*=k}))
  for(let i=0;i<14;i++){const a=TAU*i/14;m.put(F.STEEL,bolt([cos(a)*.79,sin(a)*.79,-2.3],[cos(a),sin(a),0],.018,.008))}
  for(const s of SIDES){
    m.put(F.RUSTY,hose([[s*.62,-.3,-1.2],[s*.86,-.38,-1],[s*.94,-.42,-.5],[s*.95,-.42,-.2]],.13,12))
    m.put(F.GAP,...[0,1,2,3,4].map(i=>box(s*.77-.03,s*.77+.03,.1,.36,-1.9+i*.12,-1.86+i*.12)))
  }
  m.put(F.BLACK,pod([0,-.72,-2.3],[.5,.34,1.1],.8,14,6))
  return m
}
function floats(fine){
  const m=model(),n=fine?22:10
  const skin=surface((a,z)=>{const t=(z+2)/4,w=.52*sin(PI*min(1,t*.86+.09))**.6,k=cos(a),s=sin(a);return [w*k,-1.45+(s>0?.42:.5*(1-.5*max(0,t-.55)))*s*sin(PI*min(1,t*.86+.09))**.5,z]},p=>[p[0],p[1]+1.45,0])
  m.put(F.OWN,hide(skin,steps(0,PI,n/2),steps(-2,2,fine?14:6))).put(F.WHITE,hide(skin,steps(PI,TAU,n/2),steps(-2,2,fine?14:6)))
  for(const [a,b] of [[-.7,-.45],[.65,.35]])m.put(F.OWN,beam([0,-1.1,a],[0,1.95,b],.12,.42))
  if(fine)m.put(F.STEEL,rod([0,-.95,-.6],[0,1.5,.35],.022,6),rod([0,-.95,.6],[0,1.5,-.35],.022,6)).put(F.BLACK,bead(skin,steps(-1.8,1.8,16).map(z=>[PI-.02,z]),.05,.04,{closed:false}))
  return m
}
function tail(fine){
  const m=model()
  const plane=wing([[0,7.75,2.1,4.42,.12],[4,8.05,1.75,4.82,.1]],{fine,flap:.62,slat:.06,cuts:[.2,3.7],n:5}).as(F.ALUMINIUM,F.OWN)
  const fin=wing([[-.75,8.1,1.6,0,.075],[.15,7.6,2.35,0,.1],[1.9,8.35,1.45,0,.075]],{upright:true,fine,flap:.6,slat:.06,cuts:[-.6,1.6],n:5}).as(F.ALUMINIUM,F.OWN).moved(0,4.9,0)
  m.add(plane,plane.mirrored(),fin.moved(4,0,0),fin.moved(-4,0,0))
  for(const s of SIDES){
    m.put(F.OWN,pod([s*4,4.84,8.8],[.3,.3,2.3],.9,fine?12:6,fine?6:4))
    if(fine)m.put(F.RED_LENS,pod([s*4,6.86,9.1],[.1,.14,.2],.9,8,5))
  }
  m.put(F.OWN,pod([0,4.1,8.7],[.9,1.1,2.9],.8,fine?14:8,fine?8:4))
  return m
}
function propeller(fine){
  const m=model()
  for(let i=0;i<4;i++){
    const blade=model()
    for(const k of [1,-1]){
      const S=surface((r,c)=>{const t=(r-.3)/1.8,w=.2*(1-.4*t)*sin(min(PI/2,.6+t*3)),a=1.1-.8*t;return [c*w*cos(a),r,c*w*sin(a)+k*.03*(1-c*c)*(1.3-t)]},()=>[0,0,k])
      blade.put(F.BLACK,hide(S,steps(.25,1.86,fine?8:2),fine?[-1,-.4,.3,1]:[-1,1])).put(F.YELLOW,hide(S,steps(1.86,2.08,1),fine?[-1,-.4,.3,1]:[-1,1]))
    }
    m.add(blade.turned(2,TAU*i/4))
  }
  return m.put(F.OWN,turnedZ([[-.62,0],[-.58,.1],[-.44,.22],[-.2,.33],[.1,.38],[.3,.38]],fine?26:10))
}
// A bag of cloth with hoops, its lines and the valve below.
function bucket(){
  const m=model(),n=26,skin=[[-1.05,.1],[-1,.34],[-.7,.66],[-.2,.85],[.4,.92],[.96,.92]]
  m.put(F.OWN,turnedY(skin,n)).put(F.BLACK,turnedY(skin.map(([y,r])=>[y+.02,r-.02]).reverse(),n))
  for(const [y,r] of [[-.2,.87],[.4,.94],[.96,.94]])m.put(F.STEEL,hose(steps(0,TAU,n).map(a=>[r*cos(a),y,r*sin(a)]),.025,6))
  for(let i=0;i<8;i++){const a=TAU*i/8;m.put(F.CANVAS,beam([.93*cos(a),.95,.93*sin(a)],[.68*cos(a),-.7,.68*sin(a)],.07,.02)).put(F.ROPE,rod([.92*cos(a),.96,.92*sin(a)],[.03*cos(a),3.4,.03*sin(a)],.014,4))}
  return m.put(F.STEEL,turnedY([[-1.22,0],[-1.2,.16],[-1.05,.18]],16))
}
const boxOf=name=>{const [p,s]=TANKER[name];return {p,s}}
export default function*(){
  const only=process.env.ONLY?.split(','),list=[]
  for(const fine of [false,true]){
    const plus=fine?'+':'',right=gull(fine)
    list.push(['tankerHull'+plus,hull(fine),{reach:1}],['tankerBand'+plus,band(fine),false],['tankerWingR'+plus,right,false],['tankerWingL'+plus,right.mirrored(),false],
      ['tankerEngine'+plus,engine(fine),{reach:.6}],['tankerFloat'+plus,floats(fine),false],['tankerTail'+plus,tail(fine),false],['tankerProp'+plus,propeller(fine),false])
  }
  list.push(['tankerBucket',bucket(),{reach:.5}])
  for(const [name,m,shade] of list)if(!only||only.some(n=>name.startsWith(n)))yield {name,box:boxOf(name.replace('+','')),parts:m.list,shade}
}
