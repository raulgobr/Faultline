import {F,SIDES,TAU,facing,k,model,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {between} from './meridian-halls-lines.mjs'

// The museum and what it shows, see meridian-halls-museum.js.
// ---- a wall of concrete cast against boards, 10 m wide and 13 high, face to +z ----
function wall(){
  const m=model(),w=5,h=13
  m.slab(F.CONCRETE,-w,w,0,h,-.5,0,.03)
  for(let i=0;i<20;i++){const x=-w+(i+.5)*.5,d=.05+.07*((i*7)%4)/3;m.crate(F.CONCRETE,x-.235,x+.235,.5,h-.5,0,d,'z-')}
  for(const y of [3.2,6.5,9.8])for(const x of [-3.75,-1.25,1.25,3.75])m.put(F.GAP,k.turn([[.06,.13],[.05,.132],[0,.132]],10).moved(x,y,0))
  m.crate(F.DARK_STEEL,-w,w,h-.14,h+.04,-.56,.16,'');m.crate(F.LAMP,-w+.1,w-.1,.3,.36,.1,.14)
  return m
}
// ---- a strip of the roof, 8 m wide, 32 m along z: coffers and a row of skylights ----
function strip(){
  const m=model(),w=4,l=16,y=13
  m.slab(F.CONCRETE,-w,1.6,y,y+.5,-l,l,.03);m.slab(F.CONCRETE,3.5,w,y,y+.5,-l,l,.03);m.put(F.SLATE,facing(sheet([-w+.1,1.5],[-l+.1,l-.1],(x,z)=>[x,y+.52,z]),[0,1,0]))
  for(const x of [-w+.25,1.35])m.slab(F.CONCRETE,x-.25,x+.25,y-1.3,y,-l,l,.02)
  for(let i=0;i<=8;i++){const z=-l+.3+i*(2*l-.6)/8;m.slab(F.CONCRETE,-w,w,y-1,y+.02,z-.2,z+.2,.02);if(i<8)m.crate(F.LAMP,-2.3,.4,y-.22,y-.17,z+1.8,z+1.95)}
  // The glass stands like a saw over the gap and looks north.
  for(const e of SIDES)m.put(F.CLEAR,facing(sheet([0,1],[-l+.2,l-.2],(t,z)=>[1.6+1.9*t,y+.5+1.5*(1-t)+e*.012,z]),[.6*e,e,0]))
  m.put(F.ALUMINIUM,facing(sheet([0,1],[-l+.2,l-.2],(t,z)=>[1.6,y+.5+1.5*t,z]),[-1,0,0]))
  for(let i=0;i<=16;i++){const z=-l+.2+i*(2*l-.4)/16;m.put(F.ALUMINIUM,rod([1.6,y+2,z],[3.5,y+.5,z],.035,4))}
  return m
}
// ---- a gallery: a tube of bronze, 16 m wide, 5.6 high, 8 m along z; white inside ----
function tube(){
  const m=model(),w=8,h=5.6,l=4
  m.slab(F.OWN,-w,w,-.3,0,-l,l,.02);m.slab(F.OWN,-w,w,h-.35,h,-l,l,.02)
  for(const s of SIDES){
    m.slab(F.OWN,s*w-.16,s*w+.16,-.3,h,-l,l,.02)
    // Seams of the sheets, every one a little different in width.
    for(let i=0,z=-l;z<l-.3;i++){z+=.52+.3*((i*5)%3)/2;m.crate(F.OWN,s*(w+.2)-.05,s*(w+.2)+.05,-.3,h,z-.02,z+.02)}
  }
  m.put(F.CREAM,facing(sheet([-w+.18,w-.18],[-l,l],(x,z)=>[x,.02,z]),[0,1,0]));for(let x=-w+.5;x<w;x+=.5)m.put(F.GAP,facing(sheet([x-.008,x+.008],[-l,l],(a,z)=>[a,.024,z]),[0,1,0]));
  for(const x of [-4.6,4.6]){m.crate(F.BLACK,x-.03,x+.03,h-.5,h-.44,-l,l);for(const z of [-2.6,0,2.6]){m.put(F.BLACK,rod([x,h-.5,z],[x+Math.sign(x)*.16,h-.74,z],.06,8));m.crate(F.LAMP,x+Math.sign(x)*.12,x+Math.sign(x)*.22,h-.8,h-.76,z-.05,z+.05)}}
  // A bench in the middle to look at the pictures.
  m.slab(F.LEATHER,-.5,.5,.38,.48,-1.1,1.1,.03);for(const z of [-.8,.8])m.crate(F.DARK_STEEL,-.4,.4,0,.38,z-.03,z+.03)
  return m
}
// Walls and ceiling inside, in the clean paint of the part. Finishes with a name carry
// the streaks of the weather.
function lining(){
  const m=model(),w=7.82,h=5.23,l=4
  for(const s of SIDES)m.put(F.OWN,facing(sheet([-l,l],[.02,h],(z,y)=>[s*w,y,z]),[-s,0,0]))
  m.put(F.OWN,facing(sheet([-w,w],[-l,l],(x,z)=>[x,h,z]),[0,-1,0]))
  return m
}
function tubeEnd(){
  // The glazed end with a balcony's view, face to +z.
  const m=model(),w=7.8,h=5.2
  for(const e of SIDES)m.put(F.CLEAR,facing(sheet([-w,w],[0,h],(x,y)=>[x,y,e*.012]),[0,0,e]))
  for(const x of [-w,-w/2,0,w/2,w])m.crate(F.DARK_STEEL,x-.05,x+.05,0,h,-.1,.1)
  for(const y of [.04,1.05,h])m.crate(F.DARK_STEEL,-w,w,y-.04,y+.04,-.08,.08)
  return m
}

// ---- the whale, in the order in which its bones hang: nose to +z ----
const bone=F.CREAM
function skull(){
  const m=model()
  // A long flat snout that widens to the brain case, seen best from below.
  m.put(bone,facing(sheet(steps(0,1,10),steps(0,TAU,14),(t,a)=>{const e=Math.max(0,1-t),w=1.25*e**.55+.16,h=.62*e**.8+.1;return [Math.cos(a)*w,.35*Math.sin(t*2.6)+Math.sin(a)*h*.6-.5*t,t*4.4]}),v=>[v[0],v[1],0]))
  m.put(bone,k.pod([0,.1,-.35],[2.3,1.2,1.3],.85,16,8));for(const s of SIDES)m.put(bone,k.pod([s*1.12,-.05,.1],[.7,.62,.9],.9,10,6),k.pod([s*.5,.55,.3],[.3,.3,1],1,8,5)).put(F.GAP,k.pod([s*1.2,.02,.52],[.34,.3,.3],1,8,5))
  return m
}
function jaw(){
  const m=model()
  for(const s of SIDES)m.put(bone,k.tubeMesh(steps(0,1,10).map(t=>[s*(1.5*Math.sin(Math.PI*(.5+t*.5))**.6*(1-t*.1)+.05),-.9-.25*Math.sin(t*Math.PI),.1+t*4.7]),t=>.17-.07*t,{n:8}),k.pod([s*1.5,-.72,.1],[.36,.6,.6],1,8,5))
  return m
}
// Five vertebrae with the ribs that belong to them, 3 m of the back.
function ribs(){
  const m=model()
  for(let i=0;i<5;i++){
    const z=-1.2+i*.6
    m.put(bone,k.turn([[.27,-.2],[.24,-.12],[.24,.12],[.27,.2],[0,.2]],12).moved(0,0,z),k.turn([[.27,-.2],[0,-.2]],12).reversed().moved(0,0,z))
    m.put(bone,slab(-.05,.05,.2,.78,z-.16,z+.1,.02));for(const s of SIDES)m.put(bone,slab(Math.min(s*.2,s*.9),Math.max(s*.2,s*.9),-.02,.07,z-.11,z+.11,.02))
    for(const s of SIDES)m.put(bone,k.tubeMesh(steps(0,1,9).map(t=>{const a=.35+t*2.35;return [s*(Math.sin(a)*1.42+.12),.95*Math.cos(a)-.95*t*.9-.15,z-.42*t*t]}),t=>.075-.035*t,{n:6}))
  }
  return m
}
function tail(){
  const m=model()
  for(let i=0;i<6;i++){const z=1.25-i*.52,f=1-i*.085;m.put(bone,k.turn([[.24*f,-.2],[.2*f,-.1],[.2*f,.1],[.24*f,.2],[0,.2]],10).moved(0,0,z),k.turn([[.24*f,-.2],[0,-.2]],10).reversed().moved(0,0,z),slab(-.04,.04,.16*f,.6*f,z-.15,z+.06,.015));for(const s of SIDES)m.put(bone,slab(Math.min(s*.16*f,s*.6*f),Math.max(s*.16*f,s*.6*f),-.03,.04,z-.09,z+.09,.015));m.put(bone,slab(-.03,.03,-.5*f,-.18*f,z-.05,z+.12,.01))}
  return m
}
// A hand with long fingers inside the flipper. It hangs from its shoulder at the origin to +x.
function fin(){
  const m=model()
  m.put(bone,k.pod([.05,0,0],[.5,.16,.8],.9,10,6),k.tubeMesh([[.2,0,0],[.75,-.16,-.05]],t=>.13-.02*t,{n:8}));for(const z of [-.12,.1])m.put(bone,k.tubeMesh([[.8,-.18,z*.7-.05],[1.45,-.42,z-.12]],.075,{n:7}))
  // Every finger is a row of small bones with thick ends.
  for(let i=0;i<4;i++){
    const a=-.34+i*.2,n=i===0||i===3?4:5,at=j=>{const r=1.52+j*.29;return [r*Math.cos(a)-.05,-.44-.13*j,-.14-r*Math.sin(a)*.62]}
    for(let j=0;j<n;j++){const [p,q]=[at(j),at(j+1)];m.put(bone,k.tubeMesh(steps(0,.88,4).map(u=>p.map((x,c)=>x+(q[c]-x)*u)),t=>(.064-.03*Math.sin(Math.PI*t))*(1-j*.1),{n:6}))}
  }
  return m
}

// ---- an old aeroplane with two wings, nose to +z, hung at the origin ----
function plane(){
  const m=model(),ring=(z,w,h,y=0)=>steps(0,TAU,16).slice(0,-1).map(a=>[Math.cos(a)*w/2,y+Math.sin(a)*h/2,z])
  const body=[[2,.96,1.02,0],[1.3,1.06,1.12,0],[.2,1,1.15,0],[-1.2,.84,.98,.04],[-2.8,.5,.62,.1],[-4.2,.2,.3,.16]]
  m.put(F.OWN,facing(sheet(steps(0,5,5),steps(0,TAU,16),(i,a)=>{const [z,w,h,y]=between(body,i);return [Math.cos(a)*w/2,y+Math.sin(a)*h/2,z]}),v=>[v[0],v[1],0]))
  // Engine: nine cylinders behind a ring, and a wooden propeller.
  m.put(F.ALUMINIUM,k.turn([[.56,1.85],[.6,2.05],[.6,2.42],[.5,2.5],[.44,2.4]],26));m.put(F.DARK_STEEL,k.turn([[.44,2.05],[0,2.05]],18),k.turn([[.16,2.1],[.14,2.52],[0,2.56]],12))
  for(let i=0;i<9;i++){const a=i/9*TAU;m.put(F.STEEL,k.tubeMesh([[Math.cos(a)*.15,Math.sin(a)*.15,2.26],[Math.cos(a)*.47,Math.sin(a)*.47,2.26]],.075,{n:7}))}
  for(const s of SIDES)m.put(F.WOOD,facing(sheet(steps(.06,1.36,7),steps(-1,1,2),(r,v)=>{const w=.11*Math.sin(Math.PI*Math.min(1,r/1.5+.08))+.02,t=.9-.5*r;return [s*r*.34+Math.cos(t)*v*w*.94,s*r*.94-Math.cos(t)*v*w*.34,2.62+Math.sin(t)*v*w]}),[0,0,1]),facing(sheet(steps(.06,1.36,7),steps(-1,1,2),(r,v)=>{const w=.11*Math.sin(Math.PI*Math.min(1,r/1.5+.08))+.02,t=.9-.5*r;return [s*r*.34+Math.cos(t)*v*w*.94,s*r*.94-Math.cos(t)*v*w*.34,2.59+Math.sin(t)*v*w]}),[0,0,-1]))
  // Wings covered with cloth over ribs, struts and wires between them.
  const wing=(y,z,l,c,f)=>{for(const s of SIDES)for(const e of SIDES)m.put(f,facing(sheet(steps(0,1,8),steps(0,1,7),(u,v)=>{const x=s*l*u,ch=c*(u>.9?1-(u-.9)*3:1),th=.07*Math.sin(Math.PI*Math.sqrt(v))*(e>0?1.15:.3);return [x,y+.035*Math.abs(x)*.6+e*th,z+ch*(.5-v)]}),[0,e,0]))}
  wing(1.15,.95,5,1.5,F.CANVAS);wing(-.5,.45,4.5,1.4,F.CANVAS)
  for(const s of SIDES){
    for(const [x,x2] of [[3.3,3.1],[.42,.4]])for(const z of [0,.8])m.put(F.WOOD,rod([s*x,1.15+.07*(x>1?1:0),z+.52],[s*x2,x>1?-.42:.35,z+.02],.03,6))
    for(const [a,b] of [[[.45,-.5,.5],[3.25,1.2,.9]],[[.4,1.15,.9],[3.1,-.42,.4]]])m.put(F.STEEL,rod([s*a[0],a[1],a[2]],[s*b[0],b[1],b[2]],.006,3,false))
    // Wheels, tail planes and roundels without any nation: a sun.
    m.put(F.RUBBER,k.turn([[.34,-.05],[.37,0],[.34,.05],[.27,.05],[.27,-.05]],22).turned(1,Math.PI/2).moved(s*.85,-1.25,.95));m.put(F.OWN,k.turn([[.28,.03],[0,.05]],16).turned(1,s*Math.PI/2).moved(s*.85,-1.25,.95))
    m.put(F.WOOD,rod([s*.35,-.5,1.3],[s*.8,-1.25,.95],.03,6),rod([s*.35,-.5,.5],[s*.8,-1.25,.95],.03,6))
    for(const e of SIDES)m.put(F.CANVAS,facing(sheet(steps(0,1,4),steps(0,1,4),(u,v)=>[s*1.5*u,.24+e*.03*Math.sin(Math.PI*v),-3.55-(.9-.35*u)*v+.1*u]),[0,e,0]))
    m.put(F.ORANGE,k.turn([[.42,0],[0,.006]],20).turned(0,-Math.PI/2).moved(s*3.9,1.36,.95))
  }
  m.put(F.STEEL,rod([-.85,-1.25,.95],[.85,-1.25,.95],.022,6))
  for(const e of SIDES)m.put(F.OWN,facing(sheet(steps(0,1,4),steps(0,1,4),(u,v)=>[e*.03*Math.sin(Math.PI*v),.25+1.05*u,-3.75-(.95-.4*u)*v+.05*u]),[e,0,0]))
  m.put(F.LEATHER,k.tubeMesh(steps(0,TAU,16).slice(0,-1).map(a=>[Math.cos(a)*.34,.57,-.55+Math.sin(a)*.44]),.05,{n:6,closed:true}));m.put(F.BLACK,facing(sheet([-.28,.28],[-.9,-.2],(x,z)=>[x,.5,z]),[0,1,0]));m.put(F.CLEAR,facing(sheet([-.26,0,.26],[0,1],(x,v)=>[x,.58+.3*v,.0-Math.abs(x)*.5-.1*v]),[0,0,1]),facing(sheet([-.26,0,.26],[0,1],(x,v)=>[x,.58+.3*v,-.01-Math.abs(x)*.5-.1*v]),[0,0,-1]))
  return m
}

// ---- pictures, 2.4 m wide, face to +z: invented, every one ----
const COLORS=[F.ORANGE,F.BLUE,F.CREAM,F.TERRACOTTA,F.GREEN,F.YELLOW,F.RED,F.SLATE,F.SAND,F.WHITE]
function picture(n){
  const m=model(),w=n===2?1.5:2.4,h=n===2?2.1:1.6,put=(f,pts,z)=>m.put(f,k.plate(pts,{z0:0,z1:z})),box=(x0,x1,y0,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  m.put(n%2?F.BRASS:F.BLACK,k.border(k.rect(w+.16,h+.16),k.rect(w,h),{z0:-.03,z1:.05,bevel:.01}))
  if(n===0){
    // Low sun over a bay with long waves.
    put(F.TERRACOTTA,box(-w/2,w/2,-h/2,h/2),.006);put(F.ORANGE,box(-w/2,w/2,.1,h/2-.3),.008);put(F.CREAM,k.circle(.34,26,.42,.2),.012)
    for(let i=0;i<6;i++){const y=-.02-i*.13;put(i%2?F.BLUE:F.SLATE,[...steps(-w/2,w/2,18).map(x=>[x,y+.035*Math.sin(x*5+i*1.7)]),[w/2,-h/2],[-w/2,-h/2]],.014+i*.002)}
  }else if(n===1){
    // A town of leaning blocks.
    put(F.SAND,box(-w/2,w/2,-h/2,h/2),.006)
    for(let i=0;i<17;i++){const x=-w/2+.06+(i*.137*7)%(w-.45),y=-h/2+.05+(i*.23)%.7,a=.2+.1*((i*3)%4),b=.3+.16*((i*5)%4),l=.1*((i%3)-1);put(COLORS[(i*3+1)%COLORS.length],[[x,y],[x+a,y],[x+a+l,Math.min(h/2-.05,y+b)],[x+l,Math.min(h/2-.05,y+b)]].map(([u,v])=>[Math.max(-w/2+.02,Math.min(w/2-.02,u)),v]),.008+i*.0015)}
  }else if(n===2){
    // A lady made of arcs.
    put(F.GREEN,box(-w/2,w/2,-h/2,h/2),.006);put(F.SLATE,k.oval(1.25,1.3,.9,24,0,-.75).map(([x,y])=>[x,Math.max(-h/2+.01,y)]),.01);put(F.CREAM,k.oval(.2,.5,1,16,.02,-.1),.014);put(F.RED,k.oval(.82,.86,1,24,-.02,.46),.012);put(F.CREAM,k.oval(.52,.66,1,24,.03,.36),.018)
    put(F.BLACK,k.oval(.1,.05,1,12,-.08,.42),.022);put(F.BLACK,k.oval(.1,.05,1,12,.16,.42),.022);put(F.RED,k.oval(.15,.05,1,12,.05,.18),.022);put(F.YELLOW,k.circle(.05,12,.34,.18),.02);put(F.YELLOW,k.circle(.24,20,-.45,-.72),.016)
  }else{
    // Rings that grow out of each other.
    put(F.WHITE,box(-w/2,w/2,-h/2,h/2),.006)
    for(const [i,[x,y,r]] of [[-.5,.1,.62],[.35,-.2,.48],[.78,.38,.3],[-.95,-.5,.22]].entries())for(let j=0;j<5;j++){const q=r*(1-j*.19);put(COLORS[(i*3+j*2)%COLORS.length],k.circle(q,24,x,y).map(([a,b])=>[Math.max(-w/2+.01,Math.min(w/2-.01,a)),Math.max(-h/2+.01,Math.min(h/2-.01,b))]),.008+i*.006+j*.001)}
  }
  return m
}

// ---- a glass case with finds: a shell of stone, a jug, a mask of bronze ----
function glassCase(){
  const m=model(),w=.95,d=.5
  m.slab(F.BLACK,-w+.06,w-.06,0,.08,-d+.06,d-.06,.01);m.slab(F.WOOD,-w,w,.08,.92,-d,d,.015);m.slab(F.SAND,-w+.03,w-.03,.92,.95,-d+.03,d-.03,.005)
  for(const s of SIDES){m.slab(F.CLEAR,-w+.02,w-.02,.95,1.95,s*(d-.03)-.006,s*(d-.03)+.006,0);m.slab(F.CLEAR,s*(w-.03)-.006,s*(w-.03)+.006,.95,1.95,-d+.04,d-.04,0);for(const e of SIDES)m.crate(F.BRASS,s*w-.02,s*w+.02,.92,1.97,e*d-.02,e*d+.02)}
  for(const s of SIDES){m.crate(F.BRASS,-w,w,1.95,1.98,s*d-.02,s*d+.02);m.crate(F.BRASS,s*w-.02,s*w+.02,1.95,1.98,-d,d)}
  m.slab(F.CLEAR,-w+.02,w-.02,1.955,1.97,-d+.02,d-.02,0);m.crate(F.LAMP,-w+.06,w-.06,1.925,1.945,-.02,.02)
  // The shell winds in on itself.
  m.put(F.STONE,k.tubeMesh(steps(0,1,40).map(t=>{const a=t*TAU*2.6,r=.3*Math.exp(-1.15*t*1.9);return [-.5+Math.cos(a)*r,1.27+Math.sin(a)*r,0]}),t=>.085*Math.exp(-2*t),{n:8}));m.slab(F.BLACK,-.68,-.32,.95,.99,-.12,.12,.01)
  m.put(F.TERRACOTTA,k.spin([[.1,.95],[.19,1.08],[.2,1.2],[.1,1.38],[.085,1.46],[.12,1.5],[.1,1.5],[.07,1.44]],18).moved(.06,0,.02),k.tubeMesh([[.15,1.46,.02],[.32,1.42,.02],[.3,1.22,.02],[.24,1.16,.02]],.018,{n:6}))
  m.put(F.PATINA,k.pod([.6,1.3,0],[.34,.46,.2],.85,14,10));for(const s of SIDES)m.put(F.GAP,k.pod([.6+s*.075,1.35,.09],[.09,.035,.03],1,8,5));m.put(F.BRASS,k.tubeMesh([[.47,1.47,.06],[.6,1.5,.11],[.73,1.47,.06]],.016,{n:6}),k.pod([.6,1.28,.105],[.035,.12,.05],1,8,5),k.pod([.6,1.18,.09],[.12,.025,.03],1,8,5));m.crate(F.BLACK,.57,.63,.95,1.1,-.03,.03)
  return m
}

// ---- sculptures on their bases ----
const base=m=>m.slab(F.STONE,-1,1,0,.5,-1,1,.03)
function rings(){const m=base(model());for(const [r,y,t,a] of [[1,1.55,.16,0],[.78,2.5,.13,1.1],[.55,3.3,.1,2.1]])m.put(F.OWN,k.tubeMesh(steps(0,TAU,32).slice(0,-1).map(u=>{const x=Math.cos(u)*r,z=Math.sin(u)*r*.35;return [x*Math.cos(a)-z*Math.sin(a),y+Math.sin(u)*r,x*Math.sin(a)+z*Math.cos(a)]}),t,{n:10,closed:true}));return m}
function cairn(){const m=base(model());[[1.7,.7],[1.35,.6],[1.5,.5],[.95,.62],[1.1,.42],[.6,.5]].reduce((y,[w,h],i)=>{m.put(i%2?F.SLATE:F.STONE,k.pod([.07*Math.sin(i*2),y+h/2,.06*Math.cos(i*3)],[w,h*1.06,w*.84],.75,16,8));return y+h*.94},.5);return m}
function folded(){const m=base(model()),z=[[0],[.5],[-.1],[.55],[.1]];for(const s of SIDES)m.put(F.OWN,facing(sheet([0,1,2,3,4],[0,1],(i,v)=>{return [(-1+i*.5)*(1-.3*v),.5+v*(2.2+.9*Math.sin(i*1.3)),between(z,i)[0]*(1-.5*v)-.2+s*.025]}),[0,0,s]));return m}
function walker(){
  const m=base(model()),b=F.OWN,y=.5
  // Somebody who leans into the wind, with a long coat.
  m.put(b,k.tubeMesh([[0,y+1.5,-.05],[.05,y+.8,.35],[.1,y,.55]],t=>.15-.05*t,{n:8}),k.tubeMesh([[0,y+1.5,-.05],[-.05,y+.85,-.2],[-.1,y+.1,-.75]],t=>.15-.05*t,{n:8}),k.pod([0,y+1.95,.1],[.56,.95,.4],.9,12,8),k.pod([0,y+2.68,.3],[.27,.36,.32],1,12,8))
  m.put(b,k.tubeMesh([[.28,y+2.25,.12],[.42,y+1.8,.3],[.3,y+1.5,.6]],.07,{n:7}),k.tubeMesh([[-.28,y+2.25,.12],[-.5,y+1.9,-.1],[-.55,y+1.5,-.3]],.07,{n:7}))
  for(const e of SIDES)m.put(b,facing(sheet(steps(-.34,.34,4),steps(0,1,5),(x,v)=>[x*(1+v*1.1),y+2.1-1.5*v+.16*Math.sin(v*5+x*6)*v,-.12-1.15*v*v+e*.02]),[0,0,-e]))
  return m
}
export const museum=[['mhWall',wall],['mhStrip',strip],['mhTube',tube],['mhLining',lining],['mhTubeEnd',tubeEnd,{shade:false}],['mhSkull',skull],['mhJaw',jaw],['mhRibs',ribs],['mhTail',tail],['mhFin',fin],['mhPlane',plane],
  ...[0,1,2,3].map(n=>['mhArt'+n,()=>picture(n),{shade:false}]),['mhCase',glassCase],['mhRings',rings],['mhCairn',cairn],['mhFolded',folded],['mhWalker',walker]]
