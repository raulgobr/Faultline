// The turret of the tank: a welded core with modules of armour in front of it,
// sights, hatches and racks. In the frame of the whole tank, metres, the gun
// points to -z. The turret turns around [0, -.213].
import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,TAU,SIDES,cross,slab,cube,prism,hexa,solid,facing,through,disc,turned,bolt,bolts,boltRing,weld,tube,bent,stand,steps} from './tank-solid.mjs'
import {Pile} from './tank-pile.mjs'
import {periscope} from './tank-hull.mjs'
import {bin,jerrycan,crate,roll,net} from './tank-tools.mjs'
import {machineGun} from './tank-gun.mjs'

const {sin,cos,PI}=Math
const FLOOR=1.605,ROOF=2.385
const sided=(s,m)=>s<0?m.mirrored():m
const plan=[[-.5,-1.62],[.5,-1.62],[1.2,-1.2],[1.24,.98],[1.0,1.3],[-1.0,1.3],[-1.24,.98],[-1.2,-1.2]]

// An arrow of armour beside the gun: its edge is at the height of the barrel.
const TIP=[[.5,1.98,-2.1],[1.47,1.98,-1.6]],TOPS=[.5,2.4,-1.26],LOWS=[.5,1.63,-1.74],mid=[1,1.98,-1.3]
const upper=through(TIP[0],TIP[1],TOPS,mid),lower=through(TIP[0],TIP[1],LOWS,mid)
function arrow(close){
  const planes=[facing([-1,0,0],[.5,0,0]),facing([1,.16,-.1],[1.47,1.98,-1.3]),upper,lower,facing([0,1,0],[0,2.4,0]),facing([0,-1,0],[0,1.63,0]),facing([0,0,1],[0,0,-1.0])]
  return solid(planes,{bevel:close?.016:0,rim:close?.05:0,skip:[6]})
}
// A place on the upper face of the arrow.
const face=(x,z,h=0)=>{const {n,d}=upper,y=(d-n[0]*x-n[2]*z)/n[1];return [x+n[0]*h,y+n[1]*h,z+n[2]*h]}
// Boxes of armour on the flank, thinner at the top.
const FLANK=[[-.985,-.325],[-.305,.355],[.375,.975]]
const flankAt=(y,out=0)=>1.5-(y-1.66)*.147+out
function module(z0,z1,close){
  return hexa([[1.2,1.66,z0],[1.5,1.66,z0],[1.5,1.66,z1],[1.2,1.66,z1]],[[1.2,2.34,z0],[1.4,2.34,z0],[1.4,2.34,z1],[1.2,2.34,z1]],{bevel:close?.015:0,rim:close?.045:0,skip:[5]})
}
const flankNormal=[1,.147,0]
function flank(out){
  FLANK.forEach(([z0,z1],i)=>{
    const at=(y,z,h=0)=>[flankAt(y,h),y,z],n=flankNormal
    out.add(F.DARK_STEEL,...[[1.73,z0+.07],[1.73,z1-.07],[2.27,z0+.07],[2.27,z1-.07]].map(([y,z])=>bolt(at(y,z),n,.024,.016)))
    // Rails between the modules, and an eye to lift each of them by.
    out.add(F.GAP,slab([1.19,1.68,z1+.001],[1.395,2.32,z1+.019],{bevel:0,skip:[1]}))
    for(const z of [z0+.16,z1-.16])out.add(F.OWN,tube(bent([[1.31,2.335,z-.04],[1.31,2.392,z-.04],[1.31,2.392,z+.04],[1.31,2.335,z+.04]],.03,2),.0105,5,{caps:false,wear:.9}))
    if(i===2)out.add(F.OWN,prism(0,[[z0+.12,1.8],[z1-.12,1.8],[z1-.12,2.16],[z0+.12,2.16]],1.39,1.5,{bevel:0}).map(v=>{if(v[0]>1.45)v[0]=flankAt(v[1],.014)}))
  })
}
// Eight throwers on a bracket, each under a rubber cap.
function smoke(out){
  const way=[.62,.5,-.6],l=Math.hypot(...way),n=way.map(x=>x/l)
  out.add(F.OWN,hexa([[1.46,1.93,-.96],[1.53,1.93,-.96],[1.53,1.93,-.36],[1.46,1.93,-.36]],[[1.4,2.17,-.96],[1.47,2.17,-.96],[1.47,2.17,-.36],[1.4,2.17,-.36]],{bevel:.008}))
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    const p=[1.52-j*.03,1.985+j*.125,-.86+i*.145+j*.02]
    out.add(F.OWN,stand(merge(turned([[.036,-.03],[.05,-.01],[.05,.13]],8,.7),turned([[.056,.045],[.056,.066]],8,.9)),p,n))
    out.add(F.RUBBER,stand(turned([[.047,.128],[.047,.147],[.047,.147],[0,.156]],8,.2),p,n))
  }
  out.add(F.RUBBER,tube(bent([[1.47,1.95,-.34],[1.46,1.9,-.28],[1.44,1.72,-.3],[1.42,1.64,-.34]],.05,3),.011,5))
}
// A flat sign, wound so that it shows to the side of its normal.
function flat(m,corners){
  const [a,b,c]=corners,n=cross(b.slice(0,3).map((v,i)=>v-a[i]),c.slice(0,3).map((v,i)=>v-a[i]))
  m.quad(...n[0]*a[3]+n[1]*a[4]+n[2]*a[5]<0?[...corners].reverse():corners)
}
// Numbers of two bars and a chevron. All signs of this army are invented.
const strokes={2:[[0,4,2,4],[2,4,2,2],[0,2,2,2],[0,2,0,0],[0,0,2,0]],7:[[0,4,2,4],[2,4,1,0]],4:[[0,4,0,2],[0,2,2,2],[2,4,2,0]]}
function letters(text,at,unit,thick){
  const m=new Mesh()
  ;[...text].forEach((c,i)=>{
    for(const [a,b,e,f] of strokes[c]){
      const p=[i*3+a,b],q=[i*3+e,f],l=Math.hypot(q[0]-p[0],q[1]-p[1]),u=[(q[0]-p[0])/l,(q[1]-p[1])/l],v=[-u[1],u[0]],k=.27
      // Stencilled: a bar stops short where the bridge of the stencil was.
      const ends=[[p,k*.7],[q,-k*.7]].map(([r,e])=>[r[0]+u[0]*-e*.9,r[1]+u[1]*-e*.9])
      const ring=[[ends[0],-1],[ends[1],-1],[ends[1],1],[ends[0],1]].map(([r,s])=>at((r[0]+v[0]*k*s)*unit,(r[1]+v[1]*k*s)*unit,thick))
      flat(m,ring.map(({p,n})=>[...p,...n,p[1],.4,0,0]))
    }
  })
  return m
}
function signs(out,s){
  // Seen from the left the numbers run the other way, so they are not mirrored.
  const n=[s*flankNormal[0],flankNormal[1],0].map(x=>x/Math.hypot(1,.147))
  const on=(z,flip)=>(a,b,h)=>{const y=1.86+b;return {p:[s*flankAt(y,h),y,z-s*a*flip],n}}
  out.add(F.CREAM,letters('27',on(s>0?.21:-.16,1),.062,.003))
  const chevron=(z,y,w)=>{
    const m=new Mesh()
    for(const k of SIDES)flat(m,[[0,0],[k*w,w*.55],[k*w,w*.85],[0,w*.3]].map(([a,b])=>{const q=on(z,1)(a,y-1.86+b,.0165);return [...q.p,...q.n,q.p[1],.4,0,0]}))
    return m
  }
  out.add(F.CREAM,chevron(.675,1.86,.12),chevron(.675,1.98,.12))
}
function cupola(out){
  const c=[.643,ROOF,-.085]
  const ring=new Pile()
  ring.add(F.OWN,turned([[.4,-.01],[.4,.035],[.4,.035],[.385,.045],[.36,.05],[.35,.1],[.35,.1],[.29,.118]],28,.5))
  for(let i=0;i<8;i++){const a=TAU*(i+.5)/8;ring.join(periscope(.18,.092,.1),m=>m.moved(0,.035,-.335).turned(1,a))}
  ring.add(F.DARK_STEEL,boltRing([0,.04,0],[0,1,0],.392,16,.0105,.008))
  // The lid with its seal, hinge, lock and grip.
  ring.add(F.RUBBER,turned([[.282,.11],[.282,.122],[.282,.122],[.26,.122]],26,.1))
  ring.add(F.OWN,turned([[.272,.12],[.272,.142],[.272,.142],[.262,.15],[.18,.166],[0,.172]],28,.6),hexa([[-.13,.11,.2],[.13,.11,.2],[.13,.11,.36],[-.13,.11,.36]],[[-.1,.165,.22],[.1,.165,.22],[.12,.15,.35],[-.12,.15,.35]],{bevel:.01}))
  ring.add(F.STEEL,tube([[-.15,.135,.335],[.15,.135,.335]],.02,8,{wear:.9}),tube(bent([[-.07,.16,-.1],[-.07,.21,-.1],[.07,.21,-.1],[.07,.16,-.1]],.025,3),.009,6,{caps:false,wear:.95}))
  ring.add(F.DARK_STEEL,turned([[.04,.166],[.04,.185],[.04,.185],[0,.19]],10,.6),bolt([-.12,.158,.1],[0,1,0],.012,.01),bolt([.12,.158,.1],[0,1,0],.012,.01))
  out.join(ring,m=>m.moved(...c))
}
function loader(out){
  const c=[-.643,ROOF,.17],lid=new Pile(),shape=(k,h=0)=>[[-.29,-.2],[-.2,-.29],[.2,-.29],[.29,-.2],[.29,.2],[.2,.29],[-.2,.29],[-.29,.2]].map(([a,b])=>[a*k,b*k+h])
  lid.add(F.OWN,prism(1,shape(1.13),-.01,.04,{bevel:.008}),prism(1,shape(.98),.05,.082,{bevel:.012,rim:.03}))
  lid.add(F.RUBBER,prism(1,shape(1.02),.03,.052,{bevel:0,skip:[8]}))
  lid.add(F.STEEL,tube([[-.18,.075,.315],[.18,.075,.315]],.021,8,{wear:.9}),tube(bent([[-.08,.08,-.13],[-.08,.13,-.13],[.08,.13,-.13],[.08,.08,-.13]],.025,3),.009,6,{caps:false,wear:.95}))
  lid.add(F.OWN,...[-.12,.12].map(x=>slab([x-.035,.04,.18],[x+.035,.1,.33],{bevel:.01})))
  lid.add(F.DARK_STEEL,...shape(1.055).map(([x,z])=>bolt([x,.04,z],[0,1,0],.0125,.01)))
  lid.join(periscope(.2,.1,.11),m=>m.moved(0,.0,-.42))
  out.join(lid,m=>m.moved(...c))
}
// The glass of this sight is a part of its own: it glows before the gun fires.
export const SIGHT=[-.541,2.722,-.945]
function sight(out){
  const [x,y]=SIGHT,z=-.74
  out.add(F.OWN,disc(.225,.05,24,.008).moved(x,ROOF,z),turned([[.17,.04],[.17,.13],[.17,.13],[.19,.14],[.19,.14],[.19,.19]],20,.5).moved(x,ROOF,z))
  out.add(F.DARK_STEEL,boltRing([x,ROOF+.05,z],[0,1,0],.2,12,.0115,.009))
  out.add(F.OWN,solid([facing([1,0,0],[x+.2,0,0]),facing([-1,0,0],[x-.2,0,0]),facing([0,1,-.12],[0,2.885,-.8]),facing([0,-1,0],[0,2.56,0]),facing([0,0,-1],[0,0,-.915]),facing([0,.18,1],[0,2.6,-.535]),facing([1,.7,0],[x+.2,2.83,0]),facing([-1,.7,0],[x-.2,2.83,0])],{bevel:.012,rim:.03}))
  // The frame of the window, a visor above it and doors swung to the sides.
  const w=.158,h=.102
  for(const s of SIDES)out.add(F.OWN,slab([x+s*(w+.014)-.014,y-h-.028,-.972],[x+s*(w+.014)+.014,y+h+.028,-.91],{bevel:.005}))
  out.add(F.OWN,slab([x-w,y-h-.028,-.972],[x+w,y-h,-.91],{bevel:.005}),hexa([[x-w-.03,y+h,-.91],[x+w+.03,y+h,-.91],[x+w+.03,y+h,-1.03],[x-w-.03,y+h,-1.03]],[[x-w-.03,y+h+.03,-.91],[x+w+.03,y+h+.03,-.91],[x+w+.03,y+h+.014,-1.03],[x-w-.03,y+h+.014,-1.03]],{bevel:.004}))
  for(const s of SIDES)out.add(F.OWN,hexa([[x+s*.2,y-h-.02,-.95],[x+s*.215,y-h-.02,-.95],[x+s*.3,y-h-.02,-1.07],[x+s*.285,y-h-.02,-1.07]],[[x+s*.2,y+h+.02,-.95],[x+s*.215,y+h+.02,-.95],[x+s*.3,y+h+.02,-1.07],[x+s*.285,y+h+.02,-1.07]],{bevel:.004}),tube([[x+s*.203,y-h,-.957],[x+s*.203,y+h,-.957]],.011,6,{wear:.9}))
  out.add(F.DARK_STEEL,...[[-.17,2.58],[.17,2.58],[-.17,2.84],[.17,2.84]].map(([a,b])=>bolt([x+a,b,-.915],[0,0,-1],.0105,.009)),
    ...[-.1,.1].flatMap(b=>[2.62,2.76].map(a=>bolt([x-.2,a,z+b],[-1,0,0],.012,.01))),...[-.1,.1].flatMap(b=>[2.62,2.76].map(a=>bolt([x+.2,a,z+b],[1,0,0],.012,.01))))
  out.add(F.RUBBER,tube(bent([[x+.05,2.62,-.55],[x+.05,2.6,-.46],[x+.05,ROOF+.03,-.44],[x+.12,ROOF+.01,-.38]],.05,3),.014,6))
}
// The gunner looks through the open doors of this box.
function gunner(out){
  const x0=.27,x1=.69,y0=ROOF-.01,y1=2.605,z0=-1.17,z1=-.72,x=(x0+x1)/2
  out.add(F.OWN,prism(0,[[z0,y0],[z1,y0],[z1,y1-.05],[z1-.07,y1],[z0,y1]],x0,x1,{bevel:.012,rim:.03,skip:[0]}))
  out.add(F.GAP,slab([x0+.035,y0+.03,z0-.002],[x1-.035,y1-.03,z0+.004],{bevel:0}))
  out.add(F.WINDOW,slab([x0+.05,y0+.045,z0-.004],[x+.04,y1-.045,z0+.002],{bevel:0}),slab([x+.075,y0+.07,z0-.004],[x1-.05,y1-.07,z0+.002],{bevel:0}))
  out.add(F.OWN,...[[x0+.03,x1-.03,y0+.02,y0+.036],[x0+.03,x1-.03,y1-.036,y1-.02],[x0+.022,x0+.04,y0+.02,y1-.02],[x1-.04,x1-.022,y0+.02,y1-.02],[x+.048,x+.066,y0+.02,y1-.02]].map(([a,b,c,d])=>slab([a,c,z0-.014],[b,d,z0+.002],{bevel:.003})))
  for(const s of SIDES){
    const h=s<0?x0:x1
    out.add(F.OWN,hexa([[h,y0+.02,z0-.004],[h+s*.016,y0+.02,z0-.004],[h+s*.09,y0+.02,z0-.18],[h+s*.074,y0+.02,z0-.18]],[[h,y1-.015,z0-.004],[h+s*.016,y1-.015,z0-.004],[h+s*.09,y1-.015,z0-.18],[h+s*.074,y1-.015,z0-.18]],{bevel:.005}),
      ...[y0+.05,y1-.06].map(y=>tube([[h+s*.006,y-.025,z0-.008],[h+s*.006,y+.025,z0-.008]],.011,6,{wear:.9})))
  }
  out.add(F.DARK_STEEL,...[[x0+.05,z1-.1],[x1-.05,z1-.1],[x0+.05,z0+.06],[x1-.05,z0+.06],[x,z1-.1],[x,z0+.06]].map(([a,b])=>bolt([a,y1,b],[0,1,0],.0145,.01)))
}
function antenna(out,x,z){
  out.add(F.OWN,disc(.055,.03,12).moved(x,ROOF-.01,z))
  out.add(F.RUBBER,...[0,1,2,3].map(i=>turned([[.024,i*.026+.02],[.033,i*.026+.033],[.024,i*.026+.046]],9,.2).moved(x,ROOF,z)))
  out.add(F.BLACK,tube(steps(0,1,8).map(t=>[x*(1+.05*t*t),ROOF+.12+t*1.13,z+.09*t*t]),.008,5,{shape:i=>1.5-i*.13}))
}
function roofGear(out){
  cupola(out);loader(out);sight(out);gunner(out)
  antenna(out,-1.02,.86);antenna(out,1.02,.86)
  // Wind sensor on a mast that folds, and the cooler of the electronics.
  out.add(F.OWN,disc(.05,.03,12).moved(.12,ROOF-.004,1.12),tube([[.12,ROOF,1.12],[.12,ROOF+.36,1.12]],.0145,7,{wear:.4}),turned([[.03,.36],[.036,.375],[.036,.41],[.036,.41],[.02,.43],[0,.432]],10,.6).moved(.12,ROOF,1.12))
  out.add(F.DARK_STEEL,...[0,1,2,3].map(i=>tube([[.12+.03*sin(i*PI/2),ROOF+.4,1.12+.03*cos(i*PI/2)],[.12+.03*sin(i*PI/2),ROOF+.47,1.12+.03*cos(i*PI/2)]],.004,4)),disc(.036,.012,10,.004).moved(.12,ROOF+.468,1.12))
  const c=[-.3,ROOF+.1,.86]
  out.add(F.OWN,cube(c,[.5,.22,.36],{bevel:.014,rim:.03}),...[0,1,2,3,4,5].map(i=>slab([c[0]-.2,c[1]-.07+i*.025,c[2]+.18],[c[0]+.2,c[1]-.06+i*.025,c[2]+.192],{bevel:0,skip:[5]})))
  out.add(F.GAP,slab([c[0]-.21,c[1]-.085,c[2]+.179],[c[0]+.21,c[1]+.085,c[2]+.182],{bevel:0}),disc(.1,.004,16,0).moved(c[0]+.1,c[1]+.11,c[2]))
  out.add(F.OWN,...[.045,.1].map(r=>tube(Array.from({length:14},(_,i)=>[c[0]+.1+r*sin(TAU*i/14),c[1]+.118,c[2]+r*cos(TAU*i/14)]),.0045,4,{closed:true,wear:.7})))
  out.add(F.DARK_STEEL,...[[-.22,-.15],[.22,-.15],[-.22,.15],[.22,.15]].map(([a,b])=>bolt([c[0]+a,c[1]+.11,c[2]+b],[0,1,0],.012,.01)))
  // Seams and bolts of the roof plate, grips for climbing.
  for(let i=0;i<plan.length;i++){
    const a=plan[i],b=plan[(i+1)%plan.length],k=.955
    if(i!==4)out.add(F.OWN,weld([a[0]*k,ROOF+.001,a[1]*k+.0],[b[0]*k,ROOF+.001,b[1]*k],[0,1,0],.0095,.07))
  }
  out.add(F.DARK_STEEL,bolts([-.1,ROOF,-1.45],[-.1,ROOF,.55],7,[0,1,0],.016,.011),bolts([.13,ROOF,-1.45],[.13,ROOF,.55],7,[0,1,0],.016,.011))
  for(const s of SIDES)out.add(F.OWN,tube(bent([[s*1.1,ROOF-.01,-.62],[s*1.1,ROOF+.055,-.62],[s*1.1,ROOF+.055,-.25],[s*1.1,ROOF-.01,-.25]],.04,3),.0125,7,{caps:false,wear:.95}))
}
// The rack behind the turret and what the crew has thrown into it.
const RACK={x:.99,y:1.76,z0:1.3,z1:1.98,top:2.2}
function rack(out){
  const {x,y,z0,z1,top}=RACK,r=.0145,bar=(...p)=>tube(p.length>2?bent(p,.07,4):p,r,7,{wear:.95})
  out.add(F.OWN,bar([-x,top,z0-.05],[-x,top,z1],[x,top,z1],[x,top,z0-.05]),bar([-x,y,z0-.05],[-x,y,z1],[x,y,z1],[x,y,z0-.05]),bar([-x,(y+top)/2,z0],[-x,(y+top)/2,z1],[x,(y+top)/2,z1],[x,(y+top)/2,z0]))
  for(let i=0;i<7;i++){const a=-x+.02+(2*x-.04)*i/6;out.add(F.OWN,tube([[a,y,z1],[a,top,z1]],.012,6,{wear:.9}))}
  for(const s of SIDES)for(const z of [z0+.2,z0+.45])out.add(F.OWN,tube([[s*x,y,z],[s*x,top,z]],.012,6,{wear:.9}))
  for(let i=0;i<9;i++){const a=-x+.1+(2*x-.2)*i/8;out.add(F.OWN,slab([a-.018,y-.004,z0],[a+.018,y+.004,z1],{bevel:0}))}
  for(const s of SIDES)out.add(F.OWN,hexa([[s*.8-.02,1.64,z0-.01],[s*.8+.02,1.64,z0-.01],[s*.8+.02,1.7,z0+.04],[s*.8-.02,1.7,z0+.04]],[[s*.8-.02,y,z0-.01],[s*.8+.02,y,z0-.01],[s*.8+.02,y,z0+.4],[s*.8-.02,y,z0+.4]],{bevel:0}))
  const floor=y+.012
  ;[-.865,-.68].forEach((a,i)=>out.join(jerrycan(i?F.OLIVE:F.SAND),m=>m.turned(1,.04*(i*2-1)).moved(a,floor,1.62)))
  out.join(crate(.6,.25,.34),m=>m.turned(1,.05).moved(-.245,floor,1.57))
  out.join(crate(.36,.2,.3,F.OLIVE),m=>m.turned(1,-.09).moved(.27,floor,1.57))
  out.join(net(.5,.34,.48),m=>m.moved(.71,floor+.18,1.62))
  out.join(roll(1.1,.12,3),m=>m.turned(1,.03).moved(.03,floor+.37,1.58))
  out.join(roll(.84,.09,7,F.OLIVE),m=>m.turned(1,-.02).moved(0,floor+.09,1.86))
}
export function turret(close,odd){
  const out=new Pile()
  if(odd){
    // One module came from another tank.
    out.add(F.OWN,sided(-1,module(...FLANK[0],close)),module(...FLANK[2],close))
    return out
  }
  out.add(F.OWN,prism(1,plan,FLOOR,ROOF,{bevel:close?.014:0}))
  for(const s of SIDES){
    out.add(F.OWN,sided(s,arrow(close)))
    FLANK.forEach(([a,b],i)=>{if(!(i===0&&s<0||i===2&&s>0))out.add(F.OWN,sided(s,module(a,b,close)))})
    if(!close)out.add(F.OWN,sided(s,slab([1.0,1.74,1.02],[1.44,2.26,1.68],{bevel:0})))
  }
  if(!close)return out
  const right=new Pile()
  flank(right);smoke(right)
  right.join(bin(.66,.52,.42),m=>m.turned(1,PI/2).moved(1.235,1.74,1.35))
  // The arrow: welds along its edge, bolts that hold it, an eye.
  right.add(F.OWN,weld(TIP[0],TIP[1],[-.2,0,-1],.012,.05),weld(face(.51,-1.27),face(1.42,-1.27),[0,1,-.3],.01,.05))
  right.add(F.DARK_STEEL,...[[.62,-1.42],[.62,-1.86],[.95,-1.42],[.95,-1.7],[1.3,-1.38],[1.3,-1.56]].map(([x,z])=>bolt(face(x,z),upper.n,.022,.017,{ring:true})),
    bolts([.6,2.4,-1.07],[1.32,2.4,-1.07],5,[0,1,0],.017,.013,{ring:true}))
  right.add(F.OWN,tube(bent([face(1.12,-1.36,-.01),face(1.12,-1.36,.06),face(1.12,-1.48,.06),face(1.12,-1.48,-.01)],.035,3),.013,7,{caps:false,wear:.9}))
  for(const s of SIDES){
    out.join(right,m=>sided(s,m))
    signs(out,s)
  }
  rack(out)
  return out
}
// The invented sign of the unit on both arrows: a fault through a ring.
export function badge(out){
  for(const s of SIDES){
    const c=[.79,-1.6],r=.105,m=new Mesh(),n=[s*upper.n[0],upper.n[1],upper.n[2]]
    const at=(a,b)=>{const p=face(c[0]+a,c[1]+b*.9,.0025);return [s*p[0],p[1],p[2],...n,p[1],.4,0,0]}
    for(let i=0;i<20;i++){const a=TAU*i/20,b=TAU*(i+1)/20;flat(m,[at(sin(a)*r,cos(a)*r),at(sin(b)*r,cos(b)*r),at(sin(b)*r*.8,cos(b)*r*.8),at(sin(a)*r*.8,cos(a)*r*.8)])}
    const z=[[-.03,-.085],[.012,-.02],[-.02,.0],[.03,.085]],w=.013
    for(let i=0;i<3;i++)flat(m,[at(z[i][0]-w,z[i][1]),at(z[i][0]+w,z[i][1]),at(z[i+1][0]+w,z[i+1][1]),at(z[i+1][0]-w,z[i+1][1])])
    out.add(F.CREAM,m)
  }
  return out
}
export function roof(close){
  const out=new Pile()
  if(close){
    roofGear(out)
    machineGun(out)
    return badge(out)
  }
  const [x]=SIGHT
  out.add(F.OWN,turned([[.38,0],[.35,.1],[.35,.1],[.27,.12],[.27,.15],[0,.17]],14,.4).moved(.643,ROOF,-.085),cube([-.643,ROOF+.04,.17],[.6,.08,.6],{bevel:0,skip:[3]}),
    slab([x-.2,ROOF,-.915],[x+.2,2.885,-.53],{bevel:0,skip:[3]}),slab([.27,ROOF,-1.17],[.69,2.605,-.72],{bevel:0,skip:[3]}),cube([-.3,ROOF+.1,.86],[.5,.22,.36],{bevel:0,skip:[3]}))
  out.add(F.DARK_STEEL,cube([.691,2.77,-.27],[.12,.14,.5],{bevel:0}),tube([[.691,2.785,-.5],[.691,2.785,-1.28]],.022,5,{caps:false}),...SIDES.map(s=>tube([[s*1.02,ROOF,.86],[s*1.07,ROOF+1.25,.95]],.01,3,{caps:false})))
  out.add(F.OLIVE,cube([.56,2.74,-.3],[.12,.16,.22],{bevel:0}))
  return out
}
// What lies in the rack, seen from farther away.
export function stowage(close){
  const out=new Pile()
  if(close)return out
  const {x,y,z0,z1,top}=RACK
  out.add(F.OWN,slab([-x,y-.01,z0],[x,y+.01,z1],{bevel:0}),slab([-x,top-.015,z1-.012],[x,top+.015,z1+.012],{bevel:0}),slab([-x,y+.2,z1-.01],[x,y+.23,z1+.01],{bevel:0}),
    ...SIDES.map(s=>slab([s*x-.012,top-.015,z0],[s*x+.012,top+.015,z1],{bevel:0})),...[-1,-.5,0,.5,1].map(k=>slab([k*x-.012,y,z1-.01],[k*x+.012,top,z1+.01],{bevel:0})))
  out.add(F.SAND,slab([-.945,y,1.45],[-.785,y+.42,1.79],{bevel:0}))
  out.add(F.OLIVE,slab([-.76,y,1.45],[-.6,y+.42,1.79],{bevel:0}),slab([.09,y,1.42],[.45,y+.2,1.72],{bevel:0}),slab([.47,y+.02,1.4],[.95,y+.34,1.84],{bevel:0}))
  out.add(F.WOOD,slab([-.545,y,1.4],[.055,y+.26,1.74],{bevel:0}))
  out.add(F.CANVAS,tube([[-.52,y+.38,1.56],[.58,y+.38,1.6]],.115,8))
  return out
}
