import {F,TAU,beam,box,face,hose,model,rod,slab,steps,turnedY,turnedZ} from './cargo-kit.mjs'

// Fittings of halls and hangars that come by the hundred: each of them has a few hundred
// triangles, a tenth of those in kit.mjs. They hang on a wall at z=0 and look to +Z.
const {PI,sin,cos}=Math,SIDES=[1,-1]
const ring=(...p)=>p.flatMap(q=>[q,q])
// Puts them where they belong: `out` along the ground, or straight up.
export function fit(m,at,out,...parts){
  for(const p of parts)m.add((out[1]>.9?p.turned(0,-PI/2):p.turned(1,Math.atan2(out[0],out[2]))).moved(...at))
  return m
}
export const reel=(r=.3)=>{
  const m=model()
  m.put(F.RED,turnedZ(ring([.05,0],[.05,r],[.075,r]),24),turnedZ(ring([.235,r],[.26,r],[.26,0]),24)).put(F.RUBBER,turnedZ([[.075,r*.8],[.1,r*.86],[.125,r*.8],[.15,r*.86],[.18,r*.8],[.205,r*.86],[.235,r*.8]],24)).put(F.STEEL,box(-.05,.05,-r*.3,r*.3,0,.06),turnedZ(ring([.26,.05],[.3,.05],[.3,0]),12))
  return m.put(F.RUBBER,hose([[r*.7,-.02,.2],[r*.9,-r*.8,.22],[r*.7,-r*1.7,.14],[r*.35,-r*1.5,.1]],.017,6)).put(F.BRASS,rod([r*.35,-r*1.5,.1],[r*.3,-r*1.2,.1],.02,8))
}
export const bottle=(h=.6)=>model().put(F.RED,turnedY([[0,0],[0,.085],[h*.78,.085],[h*.88,.04],[h*.9,.03]],16).moved(0,0,.1)).put(F.WHITE,turnedY([[h*.3,.0865],[h*.6,.0865]],16).moved(0,0,.1)).put(F.BLACK,box(-.05,.05,h*.9,h,.05,.17),hose([[.04,h*.92,.1],[.12,h*.8,.1],[.12,h*.3,.12],[.1,h*.2,.13]],.012,5)).put(F.STEEL,box(-.1,.1,h*.5,h*.54,0,.03))
export function panel(w=.6,h=.8){
  const m=model().put(F.GREY,slab(-w/2,w/2,-h/2,h/2,0,.16,.012)).put(F.SCREEN,box(-w*.3,w*.12,h*.14,h*.36,.16,.163)).put(F.BLACK,box(w*.24,w*.36,h*.1,h*.36,.16,.18))
  for(let i=0;i<8;i++)m.put([F.GREEN,F.RED,F.YELLOW,F.WHITE][i%4],box(-w*.36+(i%4)*w*.2,-w*.27+(i%4)*w*.2,-h*(.02+(i>3)*.16)-.05,-h*(.02+(i>3)*.16),.16,.172))
  return m.put(F.YELLOW,face([[-.08,-h*.42,.162],[.08,-h*.42,.162],[0,-h*.27,.162]],[0,0,1])).put(F.STEEL,...SIDES.map(s=>rod([s*w*.2,h/2,.08],[s*w*.2,h/2+.5,.08],.02,6)))
}
// A tray full of cables and a duct for the air, along a line from a to b.
export function tray(a,b,w=.4,n=5){
  const m=model(),along=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],long=Math.hypot(...along),d=along.map(v=>v/long),x=Math.abs(d[0])>.5?[0,0,1]:[1,0,0],p=(t,o,y)=>[0,1,2].map(k=>a[k]+d[k]*t+x[k]*o+(k===1?y:0))
  for(const s of SIDES)m.put(F.GALVANISED,beam(p(0,s*w/2,.04),p(long,s*w/2,.04),.02,.1,false))
  for(let t=.4;t<long;t+=.8)m.put(F.GALVANISED,beam(p(t,-w/2,0),p(t,w/2,0),.05,.02,false))
  for(let i=0;i<n;i++)m.put([F.BLACK,F.GREY,F.BLACK,F.RED,F.BLUE][i%5],rod(p(0,(i-(n-1)/2)*w/n,.035),p(long,(i-(n-1)/2)*w/n,.035),.018+.008*(i%3),5,{caps:false}))
  return m
}
export function duct(a,b,r,every=1.5){
  const m=model().put(F.ALUMINIUM,rod(a,b,r,20)),long=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),at=t=>[0,1,2].map(k=>a[k]+(b[k]-a[k])*t/long)
  for(let t=every;t<long;t+=every)m.put(F.GALVANISED,rod(at(t-.025),at(t+.025),r+.022,20))
  for(let t=every*2;t<long;t+=every*3){const p=at(t+every*.5);m.put(F.GALVANISED,box(p[0]-r*.5,p[0]+r*.5,p[1]-r-.12,p[1]-r*.86,p[2]-.18,p[2]+.18)).put(F.GAP,box(p[0]-r*.42,p[0]+r*.42,p[1]-r-.123,p[1]-r-.12,p[2]-.13,p[2]+.13))}
  return m
}
export function pipe(a,b,r,finish,joints=3){
  const m=model().put(finish,rod(a,b,r,12)),at=t=>[0,1,2].map(k=>a[k]+(b[k]-a[k])*t),d=[0,1,2].map(k=>(b[k]-a[k])/Math.hypot(...a.map((v,i)=>b[i]-v))*.05)
  for(let i=1;i<=joints;i++){const p=at(i/(joints+1));m.put(finish,rod(p.map((v,k)=>v-d[k]),p.map((v,k)=>v+d[k]),r*1.45,12))}
  return m
}
// A ladder up a wall from the ground, `h` high, with hoops around whoever climbs.
export function ladder(h,{cage=true,stand=.2}={}){
  const m=model()
  for(const s of SIDES)m.put(F.GALVANISED,box(s*.24-.012,s*.24+.012,.1,h,stand-.03,stand+.03),...steps(.6,h-.4,Math.max(1,Math.round(h/3))).map(y=>box(s*.24-.02,s*.24+.02,y-.02,y+.02,0,stand)))
  for(let y=.35;y<h;y+=.3)m.put(F.GALVANISED,rod([-.24,y,stand],[.24,y,stand],.014,5,{caps:false}))
  if(!cage)return m
  const bow=y=>steps(0,PI,6).map(a=>[cos(a)*.36,y,stand+.08+sin(a)*.62])
  for(let y=2.4;y<=h;y+=1.2){const p=bow(y);for(let i=1;i<p.length;i++)m.put(F.GALVANISED,beam(p[i-1],p[i],.05,.008,false))}
  for(const i of [1,3,5]){const p=bow(0)[i];m.put(F.GALVANISED,box(p[0]-.02,p[0]+.02,2.4,h,p[2]-.006,p[2]+.006))}
  return m
}
export function blower(r=.6){
  const m=model(),R=r*1.14
  m.put(F.GALVANISED,box(-R,R,-R,-r,0,.26),box(-R,R,r,R,0,.26),box(-R,-r,-r,r,0,.26),box(r,R,-r,r,0,.26)).put(F.GAP,box(-r,r,-r,r,.01,.02)).put(F.GALVANISED,turnedZ(ring([.03,r],[.26,r]).reverse(),24)).put(F.DARK_STEEL,turnedZ(ring([.06,.0],[.06,r*.2],[.18,r*.2],[.18,0]),12))
  for(let i=0;i<6;i++){const a=i/6*TAU,p=[[cos(a)*r*.18,sin(a)*r*.18,.08],[cos(a+.2)*r*.94,sin(a+.2)*r*.94,.07],[cos(a+.62)*r*.94,sin(a+.62)*r*.94,.17],[cos(a+.7)*r*.18,sin(a+.7)*r*.18,.15]];m.put(F.STEEL,face(p,[0,0,1]))}
  for(const k of [.35,.65,.95])for(let i=0;i<16;i++){const a=i/16*TAU,b=(i+1)/16*TAU;m.put(F.STEEL,beam([cos(a)*r*k,sin(a)*r*k,.25],[cos(b)*r*k,sin(b)*r*k,.25],.012,.012,false))}
  return m.put(F.STEEL,box(-r,r,-.012,.012,.24,.255),box(-.012,.012,-r,r,.24,.255))
}
export const louvre=(w,h,n=7)=>{
  const m=model().put(F.GALVANISED,box(-w/2,w/2,-h/2,-h/2+.05,0,.12),box(-w/2,w/2,h/2-.05,h/2,0,.12),box(-w/2,-w/2+.05,-h/2,h/2,0,.12),box(w/2-.05,w/2,-h/2,h/2,0,.12)).put(F.GAP,box(-w/2+.05,w/2-.05,-h/2+.05,h/2-.05,0,.01))
  for(let i=0;i<n;i++){const y=-h/2+.05+(i+.2)*(h-.1)/n,d=(h-.1)/n;m.put(F.GALVANISED,face([[-w/2+.04,y,.11],[w/2-.04,y,.11],[w/2-.04,y+d,.03],[-w/2+.04,y+d,.03]],[0,.6,.8]))}
  return m
}
// Lamps: a shade on a bent arm, and a flat one that looks down a little.
export const shade=(r=.24)=>model().put(F.DARK_STEEL,hose([[0,0,0],[0,.22,.06],[0,.32,.3],[0,.22,.52],[0,.1,.56]],.022,6),turnedZ(ring([0,.09],[.03,.09],[.03,0]),10)).put(F.TINT,turnedY([[-.1,r],[.02,r*.5],[.1,.05],[.12,0]],16).moved(0,0,.56)).put(F.LAMP,turnedY([[-.08,r*.7],[-.08,0]],12).moved(0,0,.56).map(v=>{v[4]=-1})).put(F.WHITE,turnedY([[.015,r*.46],[-.098,r*.97]],16).moved(0,0,.56))
export const spot=(w=.36,h=.26)=>model().put(F.DARK_STEEL,box(-.03,.03,-.03,.03,0,.14)).put(F.BLACK,slab(-w/2,w/2,-h/2,h/2,.1,.24,.012).turned(0,.5)).put(F.LAMP,box(-w/2+.02,w/2-.02,-h/2+.02,h/2-.02,.24,.244).turned(0,.5))
export const leaf=()=>{
  const m=model().put(F.DARK_STEEL,box(-.58,-.5,0,2.2,0,.12),box(.5,.58,0,2.2,0,.12),box(-.58,.58,2.12,2.2,0,.12)).put(F.GREY,slab(-.5,.5,.02,2.12,.02,.08,.008)).put(F.WINDOW,box(-.2,.2,1.35,1.8,.08,.084)).put(F.BLACK,box(-.22,.22,1.33,1.35,.08,.09),box(-.22,.22,1.8,1.82,.08,.09))
  return m.put(F.STEEL,rod([.4,1,.08],[.4,1,.15],.012,6),rod([.4,1,.15],[.26,1,.15],.012,6),box(-.45,.45,.08,.3,.08,.084)).put(F.GREEN,box(-.2,.2,2.26,2.44,0,.04)).put(F.LAMP,box(-.14,.14,2.32,2.38,.04,.042))
}
export const eye=()=>model().put(F.WHITE,box(-.03,.03,-.03,.03,0,.14),slab(-.05,.05,-.06,.04,.12,.38,.012)).put(F.GLOSS_BLACK,turnedZ(ring([.38,.034],[.39,.034],[.39,0]),12).moved(0,-.01,0))
export const flash=()=>model().put(F.GREY,turnedY(ring([0,.1],[.05,.1]),12)).put(F.AMBER_LENS,turnedY([[.05,.08],[.16,.08],[.22,.04],[.23,0]],14))
export function rail(a,b,y,{h=1.05,every=1.5,finish=F.GALVANISED}={}){
  const m=model(),long=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(long/every)),p=(t,k)=>[a[0]+(b[0]-a[0])*t,y+k,a[1]+(b[1]-a[1])*t]
  for(const k of [h,h*.55])m.put(finish,rod(p(0,k),p(1,k),.022,6))
  for(let i=0;i<=n;i++)m.put(finish,rod(p(i/n,0),p(i/n,h),.02,6,{caps:false}))
  return m
}
