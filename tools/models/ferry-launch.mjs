import {Mesh,bar,sheet,steps,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {bench} from './ferry-deck.mjs'
import {lit,pane} from './ferry-saloon.mjs'
import {Build,F,TAU,bitts,can,cube,disc,door,letters,lifeRing,louvre,onWall,pipe,railing,rod,stairs,torus,turned} from './ferry-kit.mjs'

// The hull and the cabin of the sightseeing boat, see src/game/launch-model.js.
// Everything in the frame of the boat: bow at +X, water line at y 0.
//
// To the game the hull is a drum of twelve sides, and holes lie on its faces. The
// planking follows these faces a finger's breadth outside, its corners rounded.
export const DECK=1.435,both=[-1,1]
const {PI,abs,cos,max,min,exp,log,atan2}=Math,TIP=9.02,OUT=.025,SOFT=.03
export function beam(x,a=9,b=2.35){
  const at=k=>[a*cos(k*PI/6),b*Math.sin(k*PI/6)],lines=[0,1,2,3].map(k=>{
    const [p,q]=at(min(k,2)),[r,s]=at(min(k,2)+1),u=k===3?-abs(x):abs(x)
    return q+(p-u)*(s-q)/(p-r)
  }),low=min(...lines)
  return OUT+low-SOFT*log(lines.reduce((n,l)=>n+exp((low-l)/SOFT),0))
}
const WIDE=[9.1,2.45],rail=x=>beam(x,...WIDE)
const facing=(x,s,f=beam)=>unit(-(f(x+.02)-f(x-.02))/.04,0,s)
// Puts something built facing +Z on the planking.
const onPlanks=(x,y,s,lift=0,f=beam)=>{const n=facing(x,s,f);return m=>m.turned(1,atan2(n[0],n[2])).moved(x+n[0]*lift,y,s*f(x)+n[2]*lift)}
const span=(way,fine)=>{const us=fine?[...steps(0,4,9),...steps(4.25,5,4),...steps(5.5,7.3,5),...steps(7.5,8.2,7),...steps(8.4,TIP,4)]:[0,4.44,4.56,7.74,7.86,TIP];return way>0?us:us.map(x=>-x).reverse()}
// A sheet along both sides, from height a to b, standing out by la and lb.
function strake(b,finish,way,fine,[a,la],[c,lc],f=beam){
  for(const s of both)b.add(finish,sheet(span(way,fine),[0,1],(x,t)=>[x*(f===rail?WIDE[0]/9:1),a+(c-a)*t,s*(f(x*(f===rail?WIDE[0]/9:1))+la+(lc-la)*t)],{h:.004,flip:s<0,uv:(u,v,p)=>[p[0],p[1]]}))
}
const along=(way,y,lift,fine,s,f=rail,up=null)=>span(way,fine).map(x=>{const n=facing(x,s,f);return vertex([x+n[0]*lift,y,s*f(x)+n[2]*lift],up??n)})
const half=(r,deep)=>[[-r,0,-1,0],[-r*.8,deep*.6,-.7,.7],[0,deep,0,1],[r*.8,deep*.6,.7,.7],[r,0,1,0]]

function planking(b,way,fine){
  strake(b,F.RUSTY,way,fine,[-.62,0],[.12,0])
  strake(b,F.WHITE,way,fine,[.12,.004],[.2,.004])
  if(!fine)strake(b,F.OWN,way,fine,[.2,0],[1.2,0])
  else for(let i=0;i<5;i++)strake(b,F.OWN,way,fine,[.185+i*.2,.022],[.4+i*.2,.003])
  strake(b,F.CREAM,way,fine,[1.17,0],[1.47,0],rail)
  for(const s of both){
    b.add(F.WOOD,sweep(along(way,1.31,.0,fine,s),fine?half(.065,.085):half(.08,.09)))
    if(fine)b.add(F.WOOD,sweep(along(way,1.47,-.05,fine,s,rail,[0,1,0]),bar(.16,.035)))
  }
  // The deck, and the seams between its planks.
  const m=new Mesh(),xs=span(way,fine),z=x=>max(.01,rail(x)-.02),at=(x,s)=>vertex([x,DECK,s*z(x)],[0,1,0],x,s*z(x))
  xs.forEach((x,i)=>{if(i){const w=xs[i-1];m.quad(at(w,1),at(x,1),at(x,-1),at(w,-1))}})
  b.add(F.WOOD,m)
  if(fine)for(let i=-14;i<=14;i++){
    const p=i*.16
    let end=TIP
    while(end>0&&rail(end)<abs(p)+.05)end-=.05
    if(end>.1)b.add(F.GAP,cube(way*end/2,DECK+.001,p,end,.004,.012,'-y-x+x-z+z'))
  }
}
// A fender on its lanyard.
function fender(b,x,s){
  const z=s*(rail(x)+.15)
  b.add(F.WHITE,turned([[0,-.36],[.07,-.34],[.125,-.25],[.125,.25],[.07,.34],[.03,.42],[0,.42]],[x,.72,z],10))
  b.add(F.BLUE,...[-.29,.29].map(y=>turned([[.1,-.05],[.13,0],[.1,.05]],[x,.72+y,z],10)))
  b.add(F.ROPE,rod([x,1.12,z],[x,1.49,s*(rail(x)-.02)],.012,4))
}
function outlets(b,way,s){
  for(const x of [1.4,3.1,5.6]){
    const place=onPlanks(way*x,1.4,s,.004,rail)
    b.add(F.GAP,place(cube(0,.012,0,.24,.05,.008,'-z')))
    const m=new Mesh(),at=(p,q)=>vertex([p,q,.004],[0,0,1],p,q)
    for(const p of [-.08,-.01,.07])m.tri(at(p-.014,-.02),at(p+.014,-.02),at(p+.003,-.09-abs(p)))
    b.add(F.RUSTY,place(m))
  }
}
const written=(b,text,high,x,y,s,finish=F.WHITE)=>b.add(finish,onPlanks(x,y,s,.03)(letters(text,high,{lift:.004,weight:.2,fine:false})))

export function bow(fine){
  const b=new Build(fine),foot=x=>DECK+.1+.55*max(0,(x-4.6)/4.4)**1.4
  planking(b,1,fine)
  // A bulwark that rises to the stem.
  const us=fine?steps(4.6,TIP,16):[4.6,6.4,7.9,TIP]
  for(const s of both){
    b.add(F.CREAM,...[[.0,false],[-.07,true]].map(([lift,inside])=>sheet(us,[0,1],(x,t)=>[x+.16*t*(x/9)**6,DECK+(foot(x)-DECK)*t,s*max(.004,rail(x)+lift+.05*t)],{h:.004,flip:(s<0)!==inside})))
    b.add(F.WOOD,sweep(us.map(x=>vertex([x+.16*(x/9)**6,foot(x),s*max(.01,rail(x)+.02)],[0,1,0])),bar(.15,.05)))
    if(fine||s>0){written(b,s>0?'SIGHTSEEING':'HARBOR LINE',.36,2.35,.72,s);written(b,'BC 218',.24,5.85,.8,s)}
  }
  b.add(F.WOOD,rod([9.0,-.62,0],[9.24,foot(9)+.12,0],.075,fine?8:4,true))
  const line=s=>[4.45,5.6,6.7,7.7,8.55].map(x=>[x,DECK+.06,s*(rail(x)-.13)]),rails=[...line(1),[9.0,DECK+.3,0],...line(-1).reverse()]
  b.add(F.STEEL,railing(rails,{high:1.12,step:3,fine}))
  bench(b,5.3,DECK,0,fine)
  b.add(F.CREAM,cube(6.75,DECK+.13,0,.9,.26,.9,'-y')).add(F.WINDOW,cube(6.75,DECK+.28,0,.74,.04,.74,'-y'))
  if(!fine){b.add(F.BLACK,cube(7.75,DECK+.16,0,.3,.32,1.1,'-y'));return b}
  for(const s of both){
    for(const x of [.1,4.6,7.1])fender(b,x,s)
    outlets(b,1,s)
    b.take(bitts([7.55,DECK,s*.62],{size:.5}))
    b.add(F.BRASS,turned([[.06,0],[.06,.2],[.13,.24],[.1,.33],[0,.35]],[4.75,DECK,s*1.35],10))
  }
  b.add(F.ALUMINIUM,...[-.25,0,.25].map(z=>cube(6.75,DECK+.31,z,.8,.02,.03)))
  // Capstan, chain pipe and the anchor on its roller.
  b.add(F.DARK_STEEL,turned([[.2,0],[.2,.05],[.1,.1],[.09,.26],[.15,.33],[.15,.38],[0,.4]],[8.05,DECK,0],14),cube(8.55,DECK+.16,0,.8,.05,.18),rod([8.3,DECK+.22,0],[9.3,DECK+.42,0],.035,6,true))
  for(const s of both)b.add(F.DARK_STEEL,cube(9.24,DECK+.24,s*.13,.3,.34,.05),rod([9.24,DECK+.42,0],[9.3,DECK+.1,s*.22],.03,5))
  for(let i=0;i<3;i++)b.add(F.ROPE,torus([7.0,DECK+.04+i*.06,-.85],.24-i*.02,.034,'y',12,4))
  b.add(F.STEEL,rod([9.1,foot(9),0],[9.2,3.3,0],.018,5)).add(F.LAMP,can([9.2,3.34,0],.04,.09,8))
  return b
}

// The flag of the line, a swallowtail with a white wave under a blue sky.
function houseFlag(b,fine){
  const crest=s=>.6+.11*Math.sin(s*11),cloth=(s,v)=>{
    const u=s*(.68+.64*abs(v-.5))
    return [-9.24-u*.95,3.26-v*.62-u*u*.2,Math.sin(u*6+v*.7)*.07*(.3+u)]
  }
  for(const flip of [true,false])for(const [finish,at] of [[F.BLUE,(s,t)=>t*crest(s)],[F.WHITE,(s,t)=>crest(s)+t*(1-crest(s))]])
    b.add(finish,sheet(steps(0,1,fine?16:6),[0,.5,1],(s,t)=>cloth(s,at(s,t)),{flip}))
}
export function stern(fine){
  const b=new Build(fine)
  planking(b,-1,fine)
  b.add(F.WOOD,rod([-9.0,-.62,0],[-9.1,DECK+.16,0],.075,fine?8:4,true))
  const line=s=>[-6.35,-7.2,-7.95,-8.6].map(x=>[x,DECK+.03,s*(rail(x)-.12)])
  b.add(F.STEEL,railing([...line(1),[-8.95,DECK+.03,0],...line(-1).reverse()],{high:1.0,step:3,fine}))
  // Steep stairs to the sun deck, and the engine under its hatch.
  b.add(F.CREAM,stairs([-7.72,DECK,.95],[-6.6,3.44,.95],[0,0,1],{wide:.66,fine}))
  b.add(F.CREAM,cube(-7.3,DECK+.2,-.7,1.1,.4,1,'-y')).add(F.GREY,cube(-7.3,DECK+.42,-.7,1.18,.05,1.08))
  b.add(F.STEEL,rod([-8.8,DECK,0],[-9.25,3.3,0],.03,fine?7:3))
  houseFlag(b,fine)
  for(const s of both)if(fine||s>0)written(b,s>0?'HARBOR LINE':'SIGHTSEEING',.36,-2.35,.72,s)
  if(!fine)return b
  for(const s of both){
    for(const x of [-4.6,-6.4])fender(b,x,s)
    outlets(b,-1,s)
    b.take(bitts([-8.0,DECK,s*.62],{size:.5}))
    // Exhaust with what it leaves on the paint, and a brass filler beside it.
    const place=onPlanks(-7.2,.5,s,.02)
    b.add(F.STEEL,place(torus([0,0,.03],.1,.022,'z',14,5))).add(F.GAP,place(disc([0,0,.016],.1,'z',14))).add(F.BLACK,place(disc([-.05,-.03,.008],.2,'z',12)))
    b.take(louvre(.7,.24),onWall(s>0?'+z':'-z',-7.3,DECK+.21,-.7+s*.5))
    b.add(F.STEEL,cube(-7.3+s*.3,DECK+.46,-.7,.2,.03,.03))
  }
  b.take(lifeRing(),onWall('-x',-9.0,DECK+.6,0))
  for(let i=0;i<3;i++)b.add(F.ROPE,torus([-8.35,DECK+.04+i*.06,.0],.24-i*.02,.034,'y',12,4))
  b.add(F.RED,turned([[.07,0],[.07,.42],[.03,.48],[.02,.54]],[-6.42,DECK,-1.5],10))
  return b
}

// --- the cabin ----------------------------------------------------------------
// One half, the end towards the bow. The other one is the same turned about. The
// ends are drawn in, or their corners would hang over the narrow end of the hull.
const X0=-1,XB=3,X1=4.2,W=1.95,WB=1.55,LOW=1.35,HIGH=3.28,SILL=2.04,TALL=.82,FLOOR=DECK+.02,DEEP=.06
// A wall with openings. Rows of corners right beside the window frames keep the
// shade of a frame from running across the whole wall.
function walled(wide,tall,windows,sill,high){
  const m=new Mesh(),rim=.012,y0=sill+rim,y1=sill+high-rim,ys=[0,sill-.09,y0,y1,sill+high+.17,tall]
  const holes=windows.map(([p,w])=>[p-w/2+rim,p+w/2-rim]),xs=[-wide/2,...holes.flatMap(([a,c])=>[a-.1,a,c,c+.1]),wide/2]
  const face=(n,...at)=>m.quad(...at.map(p=>vertex(p,n,p[0]+p[2],p[1])))
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
    const [a,c,d,e]=[xs[i-1],xs[i],ys[j-1],ys[j]]
    if(j===3&&holes.some(h=>h[0]===a))continue
    face([0,0,1],[a,d,0],[c,d,0],[c,e,0],[a,e,0])
    face([0,0,-1],[c,d,-DEEP],[a,d,-DEEP],[a,e,-DEEP],[c,e,-DEEP])
  }
  for(const [a,c] of holes){
    face([1,0,0],[a,y0,0],[a,y0,-DEEP],[a,y1,-DEEP],[a,y1,0]);face([-1,0,0],[c,y0,-DEEP],[c,y0,0],[c,y1,0],[c,y1,-DEEP])
    face([0,1,0],[a,y0,0],[c,y0,0],[c,y0,-DEEP],[a,y0,-DEEP]);face([0,-1,0],[a,y1,-DEEP],[c,y1,-DEEP],[c,y1,0],[a,y1,0])
  }
  return m
}
// Floors and panels of a room in the glass of the far windows: dark by day, and at
// night they glow, so that the light stays on when the plain boat becomes this one.
export function glow(w,h){
  const m=new Mesh(),at=(p,q)=>vertex([p*w/2,q*h/2,0],[0,0,1],.5+p*.4,.58+q*.16)
  m.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1))
  return m
}
export function cabin(fine){
  const b=new Build(fine),y=SILL+TALL/2,tall=HIGH-LOW
  // `n` points out of the wall, windows are [place, width] from its middle.
  const wall=(n,x,z,wide,windows)=>{
    const to=m=>m.turned(1,atan2(n[0],n[2])).moved(x,LOW,z)
    b.add(F.TINT,to(fine?walled(wide,tall,windows,SILL-LOW,TALL):cube(0,tall/2,-.03,wide,tall,.06,'-y+y')))
    for(const [p,w] of windows){
      b.take(pane(w,TALL,{fine,r:.12,hood:fine}),m=>to(m.moved(p,y-LOW,0)))
      if(!fine)b.add(F.OWN,to(lit(w,TALL,y,1.35,3.25).moved(p,y-LOW,.006)))
      // Blinds and curtains catch the light at night, on both sides.
      else for(const way of [0,PI])b.add(F.OWN,...[[0,.29,w-.08,.2],[-w/2+.13,-.1,.17,.58],[w/2-.13,-.1,.17,.58]].map(([u,v,wide,high])=>to(glow(wide,high).turned(1,way).moved(p+u,y-LOW+v,way?-.075:-.07))))
    }
    b.add(F.WOOD,to(cube(0,SILL-LOW-.14,.018,wide,.08,.036,'-z-x+x')))
    if(fine)b.add(F.TINT,to(cube(0,.06,.012,wide,.12,.024,'-z-x+x'))).add(F.STEEL,to(rod([-wide/2+.1,tall-.26,.08],[wide/2-.1,tall-.26,.08],.016,5)))
  }
  const slant=Math.hypot(X1-XB,W-WB)
  for(const s of both){
    wall([0,0,s],(X0+XB)/2,s*W,XB-X0,[[-1.133,1.46],[.6,1.46]])
    wall(unit(W-WB,0,s*(X1-XB)),(XB+X1)/2,s*(W+WB)/2,slant,[[0,.96]])
  }
  wall([1,0,0],X1,0,WB*2,[[-1,.82],[1,.82]])
  b.take(door({fine,w:.78,h:1.72,color:F.WOOD,wheel:false}),onWall('+x',X1,LOW+.98,0))
  if(!fine)return b
  const long=XB-X0,mid=(X0+XB)/2
  b.add(F.CARPET,cube(mid,FLOOR,0,long,.02,.9,'-y-x+x-z+z')).add(F.CREAM,cube(mid,HIGH-.04,0,long,.02,W*2-.1,'+y-x+x-z+z'))
  for(const s of both){
    b.add(F.OWN,glow(long,W-.55).turned(0,-PI/2).moved(mid,FLOOR+.01,s*(W+.35)/2),glow(X1-XB-.1,1).turned(0,-PI/2).moved((X1+XB)/2,FLOOR+.01,s*.95))
    b.add(F.OWN,glow(long,.52).turned(1,s>0?PI:0).moved(mid,LOW+.37,s*(W-.09)))
    b.add(F.WOOD,cube(mid,LOW+.66,s*(W-.09),long,.06,.05,'-x+x'))
    b.add(F.LAMP,cube(mid,HIGH-.07,s*.95,long-.7,.03,.1,'+y')).add(F.BRASS,rod([X0,HIGH-.25,s*.42],[X1-.1,HIGH-.25,s*.42],.014,5))
    // A lamp on every post between the windows.
    for(const x of [X0+.06,mid,XB-.06])b.add(F.BRASS,rod([x,2.62,s*(W-.07)],[x,2.62,s*(W-.16)],.012,4)).add(F.LAMP,can([x,2.68,s*(W-.17)],.05,.11,8))
    for(const x of [-.55,.45,1.45,2.45,3.35])seats(b,x,s*1.12)
  }
  return b
}
// Two seats side by side that look to the bow.
function seats(b,x,z){
  for(const s of both){
    const side=z+s*.26
    b.add(F.BLUE,cube(x,FLOOR+.42,side,.46,.06,.48,'-y'),cube(x+.01,FLOOR+.465,side,.4,.04,.42,'-y'),cube(x-.24,FLOOR+.74,side,.07,.56,.48,'-y'),cube(x-.195,FLOOR+.7,side,.04,.42,.4,'-x'))
    b.add(F.WHITE,cube(x-.24,FLOOR+.98,side,.085,.16,.36,'-y'))
  }
  b.add(F.STEEL,rod([x-.27,FLOOR+1.1,z-.45],[x-.27,FLOOR+1.1,z+.45],.016,5),...both.map(s=>rod([x-.05,FLOOR,z+s*.3],[x-.05,FLOOR+.4,z+s*.3],.025,5)))
}
