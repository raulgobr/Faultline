import {F,TAU,beam,bolt,box,face,model,rod,slab,turnedY,turnedZ,vertex,Mesh} from './cargo-kit.mjs'
import {blower,bottle,eye,fit,ladder,leaf,louvre,rail,spot} from './cargo-bits.mjs'

// The control tower of the large airport, 80 m high: a house with glass all around, a
// slender shaft of concrete with a lit slot, a chalice, the gallery for the machines,
// and the cab with its desks under a broad roof. OWN is the white concrete.
const {PI,sin,cos}=Math,SIDES=[1,-1]
const around=(m,n,make,from=0)=>{for(let i=0;i<n;i++)m.add(make(i).turned(1,(i+from)/n*TAU));return m}
// A round body from pairs of [height, radius] with sharp edges, or a smooth one.
const drum=(profile,n)=>turnedY(profile.flatMap(p=>[p,p]),n)
const smooth=(profile,n)=>turnedY(profile,n)
const hoop=(m,finish,r,y,t,n)=>{for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;m.put(finish,rod([sin(a)*r,y,cos(a)*r],[sin(b)*r,y,cos(b)*r],t,5,{caps:false}))}}

// ---- the house at its foot, 26 x 9 x 18 m, the door towards +Z ----
function base(fine){
  const m=model(),X=13,Z=9
  m.put(F.OWN,box(-X,X,0,.7,-Z,Z),box(-X-.25,X+.25,4.3,4.95,-Z-.25,Z+.25),box(-X-.25,X+.25,8.3,9,-Z-.25,Z+.25))
  m.put(F.WINDOW,box(-X+.3,X-.3,.7,4.3,-Z+.3,Z-.3,'y-y+'),box(-X+.3,X-.3,4.95,8.3,-Z+.3,Z-.3,'y-y+'))
  const step=fine?1.3:2.6
  for(const [y0,y1] of [[.7,4.3],[4.95,8.3]]){
    for(let x=-X+.65;x<X;x+=step)for(const s of SIDES)m.put(F.ALUMINIUM,box(x-.035,x+.035,y0,y1,s*(Z-.3)-.09,s*(Z-.3)+.09))
    for(let z=-Z+.65;z<Z;z+=step)for(const s of SIDES)m.put(F.ALUMINIUM,box(s*(X-.3)-.09,s*(X-.3)+.09,y0,y1,z-.035,z+.035))
  }
  // Blind panels at the corners and between some of the panes.
  for(const s of SIDES)for(const t of SIDES)m.put(F.TINT,box(s>0?X-1.6:-X+.2,s>0?X-.2:-X+1.6,.7,8.3,t>0?Z-1.6:-Z+.2,t>0?Z-.2:-Z+1.6))
  m.put(F.DARK_STEEL,slab(-3,3,3.1,3.32,Z,Z+2.6,.03)).put(F.WHITE,box(-2.9,2.9,3.06,3.1,Z+.05,Z+2.5))
  for(const s of SIDES)m.put(F.STEEL,rod([s*2.7,0,Z+2.3],[s*2.7,3.1,Z+2.3],.08,fine?16:8))
  m.put(F.ALUMINIUM,box(-1.7,1.7,.1,3.1,Z-.32,Z-.14)).put(F.WINDOW,box(-1.55,-.05,.2,2.9,Z-.15,Z-.12),box(.05,1.55,.2,2.9,Z-.15,Z-.12))
  // Machines on the roof.
  for(const s of SIDES)m.put(F.GALVANISED,slab(s*9-2,s*9+2,9,10.6,-5,-.5,.05)).put(F.DARK_STEEL,box(s*9-1.7,s*9+1.7,9.3,10.2,-5.02,-.48))
  if(!fine)return m
  for(let x=-X;x<=X;x+=1.3)for(const s of SIDES)m.put(F.GAP,box(x-.008,x+.008,4.3,4.95,s*(Z+.25)-.003,s*(Z+.25)+.003),box(x-.008,x+.008,8.3,9,s*(Z+.25)-.003,s*(Z+.25)+.003))
  for(const y of [2.4,6.6])m.put(F.ALUMINIUM,box(-X+.2,X-.2,y-.03,y+.03,-Z+.22,-Z+.3),box(-X+.2,X-.2,y-.03,y+.03,Z-.3,Z-.22),box(X-.3,X-.22,y-.03,y+.03,-Z+.2,Z-.2),box(-X+.22,-X+.3,y-.03,y+.03,-Z+.2,Z-.2))
  // Blinds at different heights behind the glass.
  for(let i=0;i<18;i++){const x=-X+1.95+i*1.3,h=.3+(i*7%5)*.35;if(x<X-1.6)m.put(F.CREAM,box(x-.6,x+.6,8.25-h,8.25,Z-.3,Z-.285),box(x-.6,x+.6,4.25-(i*3%4)*.4-.1,4.25,-Z+.285,-Z+.3))}
  for(const s of SIDES){
    for(const x of [-.95,.95])fit(m,[s*9+x,10.61,-2.7],[0,1,0],blower(.75))
    fit(m,[s*2.3,2.5,Z-.1],[0,0,1],spot());fit(m,[s*12.4,4.1,Z+.27],[0,0,1],eye());m.put(F.STEEL,rod([s*.16,1,Z-.06],[s*.16,2,Z-.06],.018,8))
    for(const t of SIDES)m.add(rail([s*.4,t*(Z+.1)],[s*12.9,t*(Z+.1)],9));m.add(rail([s*(X+.1),-Z],[s*(X+.1),Z],9))
    for(const x of [1.2,2.4])m.put(F.LAMP,turnedY([[3.045,0],[3.045,.09],[3.06,.09]],12).moved(s*x-s*.4,0,Z+1.3))
  }
  m.put(F.CARPET,box(-1.6,1.6,.1,.125,Z-.1,Z+2)).put(F.STEEL,box(-1.62,1.62,.09,.11,Z-.12,Z+2.05))
  m.put(F.WOOD,...[0,1,2].map(i=>box(-5.6,-3.6,.44,.48,Z+.62+i*.17,Z+.76+i*.17))).put(F.DARK_STEEL,...[-5.4,-3.8].map(x=>box(x-.04,x+.04,0,.44,Z+.64,Z+1.08))).put(F.GREY,slab(1.9,2.1,1.35,1.65,Z-.14,Z-.08,.01)).put(F.DARK_STEEL,turnedY([[0,.24],[.8,.26],[.86,.27],[.86,.2]],18).moved(3.4,0,Z+.8))
  return m
}

// ---- 6.5 m of the shaft, r 3.6 m, a slot with the stairs towards +Z ----
const RADIUS=3.6,LONG=6.5
function shaft(fine){
  const m=model(),n=fine?48:28,r=RADIUS
  const rows=[]
  for(let i=0;i<4;i++){const a=i*LONG/4,b=a+LONG/4;rows.push([a,r-.02],[a+.03,r],[b-.03,r],[b,r-.02])}
  m.put(F.OWN,drum(fine?rows:[[0,r],[LONG,r]],n))
  // Two fins that run from the ground to the chalice, and the glass between them.
  for(const s of SIDES)m.put(F.OWN,slab(s>0?r-.3:-r-.6,s>0?r+.6:-r+.3,0,LONG,-.8,.8,fine?.05:.01))
  m.put(F.WINDOW,box(-1.05,1.05,0,LONG,r-.25,r+.12,'y-y+z-'))
  m.put(F.ALUMINIUM,box(-1.2,-1.05,0,LONG,r-.4,r+.22,'y-y+'),box(1.05,1.2,0,LONG,r-.4,r+.22,'y-y+'),box(-1.05,1.05,3.1,3.35,r+.05,r+.2))
  m.put(F.LAMP,box(-.9,.9,3.0,3.06,r+.12,r+.17))
  if(!fine)return m
  for(let i=0;i<=8;i++)m.put(F.ALUMINIUM,box(-1.05,1.05,i*LONG/8-.02,i*LONG/8+.02,r+.1,r+.19))
  m.put(F.ALUMINIUM,box(-.025,.025,0,LONG,r+.1,r+.18))
  // Holes of the formwork, and the strap that leads lightning to the ground.
  for(let i=0;i<20;i++)for(let j=0;j<4;j++){
    const a=(i+.5)/20*TAU
    if(Math.abs(sin(a))>.93||cos(a)>.88)continue
    m.put(F.GAP,turnedY([[0,.034],[.004,.034],[.004,0]],8).turned(0,PI/2).moved(0,(j+.5)*LONG/4,r-.002).turned(1,a))
  }
  for(const s of SIDES){
    m.put(F.COPPER,box(s*(r+.6)-.004,s*(r+.6)+.004,0,LONG,.3,.34),...[1,3,5].map(y=>box(s*(r+.6)-.02,s*(r+.6)+.02,y-.03,y+.03,.27,.37)))
    for(let i=1;i<4;i++)m.put(F.GAP,box(s>0?r:-r-.605,s>0?r+.605:-r,i*LONG/4-.012,i*LONG/4+.012,-.805,.805))
  }
  // Flights of the stairs behind the glass.
  for(let k=0;k<2;k++)for(let i=0;i<9;i++)m.put(F.GALVANISED,box(k?.0:-.95,k?.95:0,k*3.25+i*.36,k*3.25+i*.36+.05,r-.24,r+.02))
  return m
}

// ---- the chalice between shaft and gallery ----
function neck(fine){
  const m=model(),n=fine?56:32,curve=[]
  for(let i=0;i<=10;i++){const t=i/10;curve.push([t*7,RADIUS+5.3*t**2.3])}
  m.put(F.OWN,smooth(curve,n),drum([[7,8.9],[7.2,9.15],[8,9.15],[8,8.3]],n))
  around(m,16,()=>{
    const p=model(),f=[]
    for(let i=0;i<=10;i++){const t=i/10;f.push([t*7,RADIUS+5.3*t**2.3])}
    for(let i=1;i<f.length;i++){
      const [y0,r0]=f[i-1],[y1,r1]=f[i],d=.34
      for(const s of SIDES)p.put(F.STONE,face(s>0?[[.11,y0,r0],[.11,y0,r0+d],[.11,y1,r1+d],[.11,y1,r1]]:[[-.11,y0,r0+d],[-.11,y0,r0],[-.11,y1,r1],[-.11,y1,r1+d]]))
      p.put(F.STONE,face([[-.11,y0,r0+d],[.11,y0,r0+d],[.11,y1,r1+d],[-.11,y1,r1+d]]))
    }
    return p
  })
  m.put(F.LAMP,drum([[7.42,9.16],[7.42,9.2],[7.52,9.2],[7.52,9.16]],n)).put(F.DARK_STEEL,drum([[7.9,9.15],[7.9,9.4],[8,9.4],[8,9.1]],n))
  if(!fine)return m
  around(m,16,()=>fit(model(),[0,6.75,8.85],[0,0,1],spot(.4,.3)),.5)
  return m
}

// ---- the storey of the machines with a gallery around it ----
function gallery(fine){
  const m=model(),n=fine?56:32,r=8.4,R=10.2
  m.put(F.OWN,drum([[0,r],[.7,r],[.7,r-.12]],n),drum([[3.5,r-.12],[3.5,r],[4.2,r],[4.2,7]],n)).put(F.DARK_STEEL,drum([[.7,r-.14],[3.5,r-.14]],n))
  around(m,24,()=>{
    const p=model()
    p.put(F.OWN,box(-.14,.14,.6,3.6,r-.2,r+.02))
    for(let i=0;i<(fine?14:5);i++){const y=.75+i*2.75/(fine?14:5),h=fine?.12:.34;p.put(F.GALVANISED,face([[-.96,y,r-.02],[.96,y,r-.02],[.96,y+h,r-.13],[-.96,y+h,r-.13]],[0,.55,.83]))}
    return p
  },.5)
  // Grating on brackets, and the rail.
  m.put(F.GALVANISED,drum([[-.02,r-.1],[-.02,R],[.06,R],[.06,r-.1]],n)).put(F.DARK_STEEL,drum([[-.2,R-.08],[-.2,R+.02],[.1,R+.02],[.1,R-.08]],n))
  around(m,24,()=>model().put(F.GALVANISED,rod([0,.06,R-.05],[0,1.15,R-.05],.035,fine?8:4),beam([0,-.1,r-.3],[0,-.1,R-.1],.08,.16)))
  for(const y of fine?[1.15,.8,.45]:[1.15,.6])hoop(m,F.GALVANISED,R-.05,y,y>1?.035:.02,n)
  m.put(F.OWN,drum([[4.2,7.9],[4.2,8.5],[4.6,8.5],[4.6,7.9]],n))
  if(!fine)return m
  for(const a of [.5,2.1,3.9,5.2]){
    const p=model()
    fit(p,[0,1.2,R],[0,0,1],eye());fit(p,[.6,3.8,r+.1],[0,0,1],spot());fit(p,[2.4,.08,r-.02],[0,0,1],leaf());fit(p,[1.3,.3,r+.02],[0,0,1],bottle(.6))
    m.add(p.turned(1,a))
  }
  return m
}

// ---- the cab: desks in a ring, chairs, a ceiling. The glass is atcPanes ----
const LOW=7.6,HIGH=9.1,FOOT=1.02,HEAD=4.95,N=12
const corner=(i,r,y)=>[sin((i+.5)/N*TAU)*r,y,cos((i+.5)/N*TAU)*r]
function panes(){
  const mesh=new Mesh()
  for(let i=0;i<N;i++){
    const p=[corner(i-1,LOW,FOOT),corner(i,LOW,FOOT),corner(i,HIGH,HEAD),corner(i-1,HIGH,HEAD)],a=i/N*TAU,t=Math.atan((HIGH-LOW)/(HEAD-FOOT))
    const out=[sin(a)*cos(t),-sin(t),cos(a)*cos(t)]
    mesh.quad(...p.map((c,k)=>vertex(c,out,k%2,k>>1)))
    mesh.quad(...p.map((c,k)=>vertex(c,out.map(x=>-x),k%2,k>>1)).reverse())
  }
  return model().put(F.CLEAR,mesh)
}
function desk(fine){
  const d=model(),z=5.4
  d.put(F.BLUE,slab(-1.7,1.7,0,.72,z+.2,z+1,.03)).put(F.WOOD,slab(-1.75,1.75,.72,.78,z-.35,z+1.1,.012))
  for(const x of [-1.15,0,1.15]){
    d.put(F.BLACK,slab(x-.5,x+.5,.98,1.6,z+.62,z+.68,.012).turned(0,0)).put(F.SCREEN,box(x-.47,x+.47,1.01,1.57,z+.614,z+.62))
    if(fine)d.put(F.DARK_STEEL,rod([x,.78,z+.72],[x,1.2,z+.72],.022,8),box(x-.16,x+.16,.78,.8,z+.6,z+.84)).put(F.BLACK,slab(x-.24,x+.24,.78,.8,z+.05,z+.22,.006))
  }
  if(fine)for(let i=0;i<22;i++)d.put([F.RED,F.GREY,F.GREEN,F.AMBER_LENS,F.GREY][i*7%5],box(-1.6+i*.15,-1.6+i*.15+.09,.78,.8,z+.36,z+.46))
  // A chair, and the strip of paper on which every flight has a line.
  d.put(F.BLACK,slab(-.27,.27,.44,.54,z-1.15,z-.62,.04),slab(-.25,.25,.6,1.25,z-1.24,z-1.14,.04)).put(F.CHROME,rod([0,.06,z-.88],[0,.44,z-.88],.035,8)).put(F.PLASTIC,turnedY([[.03,.3],[.07,.28],[.1,.04]],12).moved(0,0,z-.88))
  if(fine){for(const s of SIDES)d.put(F.BLACK,slab(s*.3-.03,s*.3+.03,.68,.72,z-1.1,z-.72,.012));for(let i=0;i<6;i++)d.put(i%2?F.CREAM:F.YELLOW,box(1.28,1.62,.785,.79,z-.24+i*.07,z-.18+i*.07))}
  return d
}
function cab(fine){
  const m=model(),n=fine?48:28
  m.put(F.OWN,drum([[0,7.4],[0,7.75],[.9,7.75],[.98,7.7],[.98,7.3]],n)).put(F.CARPET,drum([[.02,7.4],[.02,0]],n))
  for(let i=0;i<N;i++){
    m.put(F.DARK_STEEL,rod(corner(i,LOW+.03,FOOT-.02),corner(i,HIGH+.03,HEAD+.02),.09,fine?10:6),rod(corner(i,LOW+.03,FOOT),corner(i+1,LOW+.03,FOOT),.08,fine?8:5),rod(corner(i,HIGH+.03,HEAD),corner(i+1,HIGH+.03,HEAD),.09,fine?8:5))
    if(!fine)continue
    for(const t of [1/3,2/3]){const mid=(r,y)=>corner(i,r,y).map((c,k)=>c+(corner(i+1,r,y)[k]-c)*t);m.put(F.RUBBER,rod(mid(LOW+.02,FOOT),mid(HIGH+.02,HEAD),.02,5))}
  }
  // The ceiling hides its lamps, a column carries it and the lift.
  m.put(F.WHITE,drum([[5,0],[5,9.3]],n)).put(F.OWN,drum([[5,9.3],[5.1,9.5],[5.6,9.5]],n)).put(F.GREY,drum([[0,1.5],[4.8,1.5]],fine?28:14))
  m.put(F.LAMP,drum([[4.99,4.4],[4.98,4.4],[4.98,4.1],[4.99,4.1]],n))
  around(m,8,()=>desk(fine),.5)
  if(!fine)return m
  m.put(F.STEEL,box(-.62,.62,.1,2.3,1.42,1.53)).put(F.GAP,box(-.006,.006,.1,2.3,1.53,1.535))
  around(m,N,()=>{const p=model();p.put(F.BLACK,rod([.4,FOOT+.14,LOW*.966+.1],[-.5,FOOT+1.1,LOW*.966+.5],.014,5),beam([-.9,FOOT+.5,LOW*.966+.25],[-.1,FOOT+1.7,LOW*.966+.75],.02,.05,false));p.put(F.DARK_STEEL,rod([-1.9,HEAD-.16,8.55],[1.9,HEAD-.16,8.55],.07,8));return p})
  m.put(F.BLACK,rod([0,3.1,1.5],[0,3.1,1.56],.24,20)).put(F.WHITE,rod([0,3.1,1.56],[0,3.1,1.564],.215,20)).put(F.BLACK,box(-.01,.01,3.1,3.27,1.564,1.57),box(0,.12,3.09,3.11,1.564,1.57));fit(m,[1.1,.3,1.08],[.7,0,.7],bottle(.6))
  // Plants, binders and mugs: somebody works here.
  around(m,4,i=>{const p=model();p.put([F.RED,F.BLUE,F.WHITE,F.GREEN][i],turnedY([[.78,0],[.78,.045],[.88,.045],[.88,.036],[.8,.036]],12).moved(1.45,0,5.4)).put(F.WHITE,...[0,1,2,3].map(k=>box(-1.6+k*.09,-1.53+k*.09,.78,1.1,6.05,6.35)));return p},.25)
  return m
}

// ---- the roof and what turns and listens on it ----
function roof(fine){
  const m=model(),n=fine?56:32
  m.put(F.OWN,drum([[0,9.4],[.05,10.3],[.3,10.5],[.75,10.5],[.95,10.3],[.95,9.9],[.85,9.9],[.85,0]],n)).put(F.DARK_STEEL,drum([[.4,10.51],[.62,10.51]],n))
  m.put(F.GALVANISED,drum([[.85,3.4],[2.1,3.4],[2.25,3.2],[2.25,0]],fine?36:20),slab(4.4,7.2,.85,2.2,-1.6,1.6,.04),slab(-7.2,-5,.85,1.9,-1.2,1.2,.04))
  around(m,fine?24:12,()=>model().put(F.GALVANISED,rod([0,.85,10],[0,1.95,10],.03,6)));for(const y of [1.95,1.4])hoop(m,F.GALVANISED,10,y,.025,fine?48:24)
  if(!fine)return m
  for(const z of [-.7,.7])fit(m,[5.8,2.21,z],[0,1,0],blower(.55))
  fit(m,[5.8,1.5,1.61],[0,0,1],louvre(2,.8));fit(m,[-6.1,1.4,1.21],[0,0,1],louvre(1.6,.7))
  for(let i=0;i<6;i++){const a=i/6*TAU+.4,h=2.2+.6*(i%3),[x,z]=[sin(a)*9.2,cos(a)*9.2];m.put(F.GALVANISED,rod([x,.9,z],[x,.95+h*.4,z],.035,6)).put(F.WHITE,rod([x,.95+h*.4,z],[x,.95+h,z],.022,6)).put(F.DARK_STEEL,...[0,1,2].map(k=>rod([x,.95+h*.4,z],[x+sin(k*2.1)*.4,.95+h*.3,z+cos(k*2.1)*.4],.01,4)))}
  // Three dishes look at the city.
  for(const [a,r] of [[.9,.8],[2.7,.6],[5,.7]]){const p=model();p.put(F.STEEL,rod([0,.85,7.6],[0,2.1,7.6],.05,8)).put(F.WHITE,turnedZ([[0,0],[.05,r*.5],[.2,r]],20).moved(0,2.1,7.75),turnedZ([[.19,r],[.04,r*.5],[-.02,0]],20).moved(0,2.1,7.75)).put(F.DARK_STEEL,rod([0,2.1,7.75],[0,2.1,8.35],.02,6),turnedZ([[.55,0],[.55,.07],[.68,.07],[.68,0]],10).moved(0,2.1,7.7));m.add(p.turned(1,a))}
  return m
}
function radar(fine){
  const m=model()
  m.put(F.STEEL,turnedY([[0,.9],[.1,.9],[.14,.62],[1.4,.5],[1.5,.72],[1.9,.72],[1.9,0]],fine?24:12)).put(F.ORANGE,slab(-3.8,3.8,2.3,3.1,-.25,.35,fine?.09:.02)).put(F.WHITE,slab(-3.6,3.6,2.42,2.98,.34,.42,.02),slab(-1.6,1.6,3.25,3.7,-.12,.2,.05))
  m.put(F.DARK_STEEL,box(-.5,.5,1.9,2.35,-.35,.3),box(-1.2,-1.05,3.05,3.3,-.08,.12),box(1.05,1.2,3.05,3.3,-.08,.12))
  if(!fine)return m
  for(let i=0;i<12;i++){const x=-3.4+i*.62;m.put(F.GAP,box(x-.01,x+.01,2.44,2.96,.42,.424)).put(F.DARK_STEEL,beam([x,2.35,-.25],[x,3.05,-.62],.04,.04,false),beam([x,3.05,-.25],[x,2.4,-.62],.04,.04,false))}
  m.put(F.DARK_STEEL,rod([-3.6,2.7,-.62],[3.6,2.7,-.62],.05,8));for(let i=0;i<10;i++){const a=i/10*TAU;m.put(F.STEEL,bolt([sin(a)*.8,.1,cos(a)*.8],[0,1,0],.04,.04))}
  return m
}
function mast(fine){
  const m=model(),w=t=>.7-.42*t,H=9.2,leg=(i,t)=>[sin(i/3*TAU)*w(t),H*t,cos(i/3*TAU)*w(t)],n=9
  for(let i=0;i<3;i++){
    m.put(F.WHITE,rod(leg(i,0),leg(i,1),.05,fine?8:4))
    for(let j=0;j<n;j++){m.put(j%2?F.WHITE:F.RED,rod(leg(i,j/n),leg(i+1,(j+1)/n),.026,4,{caps:false}));if(fine)m.put(j%2?F.WHITE:F.RED,rod(leg(i,j/n),leg(i+1,j/n),.026,4,{caps:false}))}
  }
  for(const y of [4.6,6,7.4])for(const s of SIDES)m.put(F.STEEL,rod([0,y,0],[s*1.45,y,0],.03,5),rod([s*1.45,y-.6,0],[s*1.45,y+.6,0],.025,5))
  m.put(F.STEEL,rod([0,H,0],[0,10,0],.03,6)).put(F.RED_LENS,turnedY([[H,.16],[H+.3,.16],[H+.36,0]],10).moved(.3,0,0))
  if(fine)fit(m,[0,0,-.3],[0,0,-1],ladder(8.6,{cage:false,stand:.08}))
  return m
}

export function* tower(){
  for(const fine of [true,false]){
    const plus=fine?'+':'',shade={reach:1.2,strength:.7}
    yield {name:'atcBase'+plus,model:base(fine),shade:fine?shade:false}
    yield {name:'atcShaft'+plus,model:shaft(fine),shade:fine?{reach:.6,strength:.6}:false}
    yield {name:'atcNeck'+plus,model:neck(fine),shade}
    yield {name:'atcGallery'+plus,model:gallery(fine),shade}
    yield {name:'atcCab'+plus,model:cab(fine),shade}
    yield {name:'atcRoof'+plus,model:roof(fine),shade:fine?shade:false}
    yield {name:'atcRadar'+plus,model:radar(fine),shade:false}
    yield {name:'atcMast'+plus,model:mast(fine),shade:false}
  }
  yield {name:'atcPanes',model:panes(),shade:false}
}
