// What people put on roofs: skylights, chimneys, solar panels, terraces, a
// crane for the window cleaners, posters, paths of tiles, and the house over
// the stairs. All measured from the roof below their middle.
import {F,TAU,pair,crate,aim,extrude,face,lathe,vertex,Mesh} from './roofs-kit.mjs'
import {ladder} from './roofs-tank.mjs'

function skylight(k,fine){
  const W=3.1,D=1.9,y=.34,h=.52
  k.put(F.ROOFING,extrude([[-W/2-.22,0],[W/2+.22,0],[W/2+.05,.13],[-W/2-.05,.13]],-D/2-.1,D/2+.1))
  k.box(F.GALVANISED,0,.2,0,W+.04,.32,D+.04,.01,'b')
  k.box(F.ALUMINIUM,0,y+.02,0,W+.1,.06,D+.1,.012)
  const m=new Mesh(),slope=Math.hypot(h,D/2)
  for(const s of [-1,1]){
    const n=[0,D/2/slope,s*h/slope]
    m.quad(...[[-W/2,y+.05,s*D/2],[W/2,y+.05,s*D/2],[W/2,y+h,0],[-W/2,y+h,0]].map((p,i)=>vertex(p,n,i%2,i>1)))
    for(let i=0;i<=5;i++){const x=-W/2+W*i/5;k.beam(F.ALUMINIUM,[x,y+.055,s*D/2],[x,y+h+.01,0],.05,.045)}
    k.beam(F.ALUMINIUM,[-W/2,y+.055+h*.48,s*D*.255],[W/2,y+.055+h*.48,s*D*.255],.03,.03)
    k.put(F.ALUMINIUM,extrude([[-D/2,y],[D/2,y],[0,y+h]],s*(W/2-.02)-.012,s*(W/2-.02)+.012,0))
  }
  k.put(F.WINDOW,m)
  k.box(F.ALUMINIUM,0,y+h+.025,0,W+.06,.05,.16,.012)
  // One light stands ajar on its stay.
  if(fine){k.beam(F.STEEL,[.3,y+.3,D*.3],[.3,y+.42,D*.42],.015,.015);for(const x of [-1.24,-.62,0,.62,1.24])k.box(F.GLOSS_BLACK,x,y+.075,D/2-.04,.12,.03,.05,.008)}
  k.bolts(F.STEEL,Array.from({length:8},(_,i)=>[-1.4+i*.4,.2,D/2+.02]),[0,0,1],.012)
}
function chimney(k,fine){
  const W=1.55,D=.72,H=1.75
  k.put(F.GALVANISED,extrude([[-W/2-.14,0],[W/2+.14,0],[W/2+.01,.16],[W/2+.01,.24],[-W/2-.01,.24],[-W/2-.01,.16]],-D/2-.03,D/2+.03))
  k.crate(F.OWN,0,H/2,0,W,H,D,'tb')
  // Courses that step out below the crown, and one brick in the band turned.
  for(const [y,t,e] of [[H-.36,.075,.04],[H-.28,.075,.08],[H-.2,.075,.12],[H-.12,.09,.08]])k.box(F.OWN,0,y,0,W+e,t,D+e,.006)
  if(fine)for(let i=0;i<13;i++)for(const s of [-1,1])k.box(F.OWN,-W/2+.06+i*.12,H-.47,s*(D/2+.012),.06,.1,.03,.005)
  k.put(F.CONCRETE,extrude([[-W/2-.05,H-.07],[W/2+.05,H-.07],[W/2-.05,H+.05],[-W/2+.05,H+.05]],-D/2-.03,D/2+.03))
  for(const [x,kind] of [[-.5,0],[0,1],[.5,0]]){
    k.lathe(F.TERRACOTTA,x,H+.03,0,[[.17,0],[.165,.06],[.13,.1],[.12,.52],[.15,.54],[.155,.6],[.115,.62],[.1,.6],[.1,.42]],18)
    k.lathe(F.GAP,x,H+.45,0,[[.1,0],[0,0]],12)
    if(!kind)continue
    for(let i=0;i<4;i++)k.beam(F.GALVANISED,[x+Math.cos(i*TAU/4)*.11,H+.6,Math.sin(i*TAU/4)*.11],[x+Math.cos(i*TAU/4)*.13,H+.82,Math.sin(i*TAU/4)*.13],.025,.006)
    k.lathe(F.GALVANISED,x,H+.82,0,[[.22,0],[.2,.03],[0,.13]],16)
  }
  // An aerial strapped to the side.
  k.rod(F.GALVANISED,[W/2+.05,.5,.1],[W/2+.05,3.2,.1],.02,8)
  for(const y of [.7,1.25])k.crate(F.GALVANISED,0,y,0,W+.08,.03,D+.03)
  k.rod(F.ALUMINIUM,[W/2+.05,3.1,-.5],[W/2+.05,3.1,.75],.01,6)
  for(let i=0;i<8;i++)k.rod(F.ALUMINIUM,[W/2+.05-.36+i*.025,3.1,-.46+i*.165],[W/2+.05+.36-i*.025,3.1,-.46+i*.165],.006,4)
}
function solar(k,fine){
  const n=6,w=1.02,l=1.68,tilt=.35,c=Math.cos(tilt),s=Math.sin(tilt)
  const at=(x,u,t=0)=>[x,.24+(u+l/2)*s+t*c,-u*c+t*s]
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*(w+.03),up=[0,c,s],m=new Mesh(),b=new Mesh()
    m.quad(...[[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([a,u],j)=>vertex(at(x+a,u,.018),up,j%2,j>1)))
    b.quad(...[[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]].map(([a,u])=>vertex(at(x+a,u,-.018),up.map(v=>-v))))
    k.put(F.BLUE,new Mesh());k.put(F.GLOSS_BLACK,m);k.put(F.WHITE,b)
    for(const e of [-1,1]){k.beam(F.ALUMINIUM,at(x-w/2,e*(l/2-.012),.002),at(x+w/2,e*(l/2-.012),.002),.045,.03);k.beam(F.ALUMINIUM,at(x+e*(w/2-.012),-l/2,.002),at(x+e*(w/2-.012),l/2,.002),.03,.045)}
    const a=fine?6:3,d=fine?10:5
    for(let j=1;j<a;j++)k.beam(F.GREY,at(x-w/2+w*j/a,-l/2+.03,.02),at(x-w/2+w*j/a,l/2-.03,.02),fine?.005:.008,.002)
    for(let j=1;j<d;j++)k.beam(F.GREY,at(x-w/2+.03,-l/2+l*j/d,.02),at(x+w/2-.03,-l/2+l*j/d,.02),.002,fine?.005:.008)
    if(fine)k.box(F.BLACK,x,at(0,.5,-.04)[1],at(0,.5,-.04)[2],.16,.04,.12,.01)
  }
  for(let i=0;i<=3;i++){
    const x=-2.7+i*1.8
    k.beam(F.GALVANISED,at(x,-l/2,-.05),at(x,l/2,-.05),.045,.045);k.beam(F.GALVANISED,[x,.1,at(0,l/2)[2]+.06],at(x,l/2-.1,-.05),.045,.045)
    k.crate(F.GALVANISED,x,.085,0,.05,.03,1.75)
    for(const z of [-.75,.75])k.box(F.CONCRETE,x,.045,z,.42,.09,.3,.01)
  }
  k.tube(F.GALVANISED,[[-2.9,.06,-.95],[3.1,.06,-.95],[3.4,.06,-.95],[3.4,.06,-.2]],.022,{n:6,bend:.12})
}
function pot(k,x,y,z,r,fine){
  k.lathe(F.TERRACOTTA,x,y,z,[[r*.62,0],[r*.92,r*1.5],[r,r*1.5],[r,r*1.75],[r*.86,r*1.75],[r*.84,r*1.6]],14)
  k.put(F.SOIL,face(Array.from({length:10},(_,i)=>[x+Math.cos(-TAU*i/10)*r*.85,y+r*1.6,z+Math.sin(-TAU*i/10)*r*.85]),[0,1,0]))
  shrub(k,x,y+r*2.5,z,r*1.5,r*1.4,r*1.5,fine,3)
}
// Leaves as short bent cards around a mound. Seen from both sides.
function shrub(k,x,y,z,rx,ry,rz,fine,seed=1){
  const n=Math.round((fine?150:46)*Math.min(3,Math.max(.6,(rx+rz)*1.4)))
  for(let i=0;i<n;i++){
    const t=(i+.5)/n,a=i*2.39996+seed,h=1-1.5*t,flat=Math.sqrt(Math.max(0,1-h*h)),j=.72+.3*Math.abs(Math.sin(i*12.7+seed))
    const p=[x+Math.cos(a)*flat*rx*j,y+h*ry*j,z+Math.sin(a)*flat*rz*j],out=[Math.cos(a)*flat+.2*Math.sin(i),h+.35,Math.sin(a)*flat+.2*Math.cos(i*3)]
    const l=Math.hypot(...out),d=out.map(v=>v/l),w=fine?.045:.075,len=fine?.1:.15,side=[-Math.sin(a+i),.2*Math.cos(i),Math.cos(a+i)]
    const tip=p.map((v,q)=>v+d[q]*len),mid=p.map((v,q)=>v+d[q]*len*.5),up=[d[0]*.5,.8,d[2]*.5]
    for(const f of [1,-1])k.put(F.LEAF,face([p,mid.map((v,q)=>v+side[q]*w),tip,mid.map((v,q)=>v-side[q]*w)],up.map(v=>v*f)))
  }
}
function terrace(k,fine){
  const W=6.2,D=4.4,n=fine?30:15
  k.box(F.WOOD,0,.05,0,W,.08,D,.005,'b')
  for(let i=0;i<n;i++)k.crate(F.WOOD,0,.1+.003*(i%3),-D/2+D*(i+.5)/n,W,.03,D/n*.88,'b')
  // Boxes with shrubs on two sides.
  for(const [x,z,w,d] of [[-W/2+.3,-.4,.55,3.2],[-.6,-D/2+.3,3.9,.55],[W/2-.3,D/2-1,.55,1.6]]){
    for(let j=0;j<3;j++)k.box(F.WOOD,x,.2+j*.15,z,w,.14,d,.012)
    k.crate(F.SOIL,x,.565,z,w-.08,.02,d-.08,'b')
    const m=Math.max(2,Math.round(Math.max(w,d)/.75)),along=w>d
    for(let j=0;j<m;j++){const t=((j+.5)/m-.5)*(Math.max(w,d)-.2);shrub(k,x+(along?t:0),.78+.07*(j%2),z+(along?0:t),.36,.34+.08*(j%3),.32,fine,j*1.7+x)}
  }
  // Pergola: four posts, two beams, slats, and a string of bulbs.
  const P=[[-1.9,-1.4],[1.3,-1.4],[1.3,1.1],[-1.9,1.1]]
  for(const [x,z] of P)k.box(F.WOOD,x,1.35,z,.12,2.5,.12,.01)
  for(const z of [-1.4,1.1])k.box(F.WOOD,-.3,2.66,z,3.9,.18,.07,.008)
  for(let i=0;i<(fine?11:7);i++)k.box(F.WOOD,-2+3.4*i/(fine?10:6),2.8,-.15,.05,.12,3.1,.006)
  for(const z of [-1.4,1.1]){
    const line=Array.from({length:13},(_,i)=>{const t=i/12;return [-1.9+3.2*t,2.5-.9*t*(1-t)*.8,z+(t-.5)*(z<0?.5:-.5)]})
    k.tube(F.BLACK,line,.006,{n:4})
    for(let i=1;i<12;i++)k.put(F.LAMP,lathe([[0,-.05],[.028,-.03],[.03,0],[.012,.03]],fine?8:5).moved(line[i][0],line[i][1]-.04,line[i][2]))
  }
  // A table with four chairs, and a lounger in the sun.
  k.box(F.WOOD,-.3,.86,-.2,1.5,.04,.85,.01)
  for(const x of [-.9,.3])for(const z of [-.5,.1])k.rod(F.DARK_STEEL,[x,.12,z],[x,.84,z],.02,6)
  for(const [x,z,s] of [[-.65,-.85,-1],[.05,-.85,-1],[-.65,.45,1],[.05,.45,1]]){
    k.box(F.WHITE,x,.56,z,.42,.035,.42,.012);k.box(F.WHITE,x,.85,z+s*.2,.42,.3,.03,.012)
    for(const a of [-.18,.18]){k.rod(F.DARK_STEEL,[x+a,.12,z-s*.18],[x+a,.55,z-s*.18],.012,5);k.rod(F.DARK_STEEL,[x+a,.12,z+s*.2],[x+a,1,z+s*.2],.012,5)}
  }
  for(let i=0;i<9;i++)k.box(F.WOOD,2.1,.42,-1.3+i*.13,.62,.025,.1,.005)
  k.box(F.CANVAS,2.1,.47,-.75,.58,.07,1.1,.03)
  k.put(F.CANVAS,crate([0,0,0],[.58,.07,.75]).turned(0,.75).moved(2.1,.7,-1.6))
  for(const x of [1.84,2.36])k.beam(F.WOOD,[x,.12,-1.2],[x,.42,-1.2],.05,.05),k.beam(F.WOOD,[x,.12,-.2],[x,.42,-.2],.05,.05)
  for(const [x,z,r] of [[1.75,1.75,.24],[2.3,1.1,.17],[-2.3,1.8,.21]])pot(k,x,.12,z,r,fine)
}
// A carriage on rails with an arm over the edge and a cradle on four ropes.
// The street is towards +z, the edge of the roof 2.4 m from the middle.
function crane(k,fine){
  for(const z of [-.7,.7]){k.beam(F.STEEL,[-3.6,.2,z],[3.6,.2,z],.1,.12);for(let i=0;i<5;i++)k.box(F.CONCRETE,-3.2+i*1.6,.07,z,.3,.14,.45,.015)}
  for(const x of [-.75,.75])for(const z of [-.7,.7])k.put(F.DARK_STEEL,aim(lathe([[0,-.05],[.16,-.05],[.16,.05],[0,.05]],fine?18:10),[x,.4,z-.01],[x,.4,z+.01]))
  k.box(F.YELLOW,0,.62,0,2.1,.3,1.7,.03)
  k.box(F.GREY,-.55,1.15,-.3,.8,.76,.9,.03)
  k.slats(F.GREY,-.85,-.25,.95,1.4,.165,{pitch:.07,deep:.04})
  k.lathe(F.DARK_STEEL,.35,.77,0,[[.42,0],[.42,.14],[.3,.16],[.3,.3]],24)
  k.box(F.YELLOW,.35,1.5,0,.5,1.1,.5,.03)
  k.beam(F.YELLOW,[.35,2.0,-1.5],[.35,2.45,3.6],.26,.34)
  k.box(F.CONCRETE,.35,1.95,-1.6,.7,.62,.5,.03)
  k.rod(F.CHROME,[.35,1.1,.3],[.35,2.05,1.25],.05,10);k.rod(F.DARK_STEEL,[.35,1.1,.3],[.35,1.6,.8],.08,12)
  k.beam(F.YELLOW,[-1.05,2.45,3.6],[1.75,2.45,3.6],.16,.18)
  // The cradle hangs just below the edge of the roof.
  const y=-1.6
  for(const x of [-.95,1.65]){
    k.put(F.DARK_STEEL,aim(lathe([[0,-.04],[.12,-.04],[.12,.04],[0,.04]],fine?16:8),[x,2.3,3.59],[x,2.3,3.61]))
    for(const z of [3.5,3.7])k.rod(F.STEEL,[x,2.3,z],[x,y+1.05,z],.007,4)
    k.box(F.GREY,x,y+.72,3.6,.3,.42,.34,.02)
  }
  k.crate(F.ALUMINIUM,.35,y,3.6,3,.06,.72)
  for(const z of [3.26,3.94]){for(const [h,t] of [[1.05,.05],[.55,.035]])k.box(F.ALUMINIUM,.35,y+h,z,3,t,.05,.01);k.crate(F.YELLOW,.35,y+.13,z,3,.2,.02);for(let i=0;i<=5;i++)k.crate(F.ALUMINIUM,-1.15+i*.6,y+.53,z,.04,1.05,.04)}
  for(const x of [-1.15,1.85])k.box(F.ALUMINIUM,x,y+1.05,3.6,.05,.05,.7,.01)
  if(fine){for(const x of [-.6,1.1])k.put(F.RUBBER,aim(lathe([[0,-.07],[.12,-.07],[.12,.07],[0,.07]],14),[x,y+.3,3.1],[x+.02,y+.3,3.1]));k.lathe(F.BLUE,.7,y+.04,3.65,[[.13,0],[.15,.28],[.14,.28],[.12,.03]],14)}
}
// Paving slabs on pads, for whoever services the machines, and a drain.
function path(k,fine){
  for(let i=0;i<8;i++)for(const s of [-1,1]){
    const t=Math.sin(i*5.3+s)*.004
    k.box(F.CONCRETE,s*.305,.045+t,-2.275+i*.65,.59,.045,.62,.008,'b')
    if(fine)for(const a of [-.2,.2])k.crate(F.RUBBER,s*.305+a,.012,-2.275+i*.65-.27,.12,.024,.08,'b')
  }
}
function drain(k,fine){
  k.lathe(F.ROOFING,0,0,0,[[.62,.004],[.3,-.0],[.24,.012],[.2,.012]],20)
  k.lathe(F.DARK_STEEL,0,0,0,[[.2,.012],[.2,.03],[.16,.034],[.13,.03]],20)
  k.crate(F.GAP,0,.006,0,.3,.004,.3,'b')
  const n=fine?12:6
  for(let i=0;i<n;i++){const a=TAU*i/n,c=Math.cos(a),s=Math.sin(a);k.tube(F.DARK_STEEL,[[c*.13,.03,s*.13],[c*.12,.11,s*.12],[0,.16,0]],.008,{n:4,bend:fine?.05:0,steps:2})}
  k.crate(F.SOIL,.2,.006,.25,.5,.004,.3,'b')
}
// The poster stands on two trusses and is lit from a gangway in front of it.
function hoarding(k,fine){
  const W=9.6,y0=2.6,H=4.4,z=.35
  k.box(F.DARK_STEEL,0,y0+H/2,z-.09,W,H,.08,.01)
  for(const s of [-1,1]){k.box(F.TINT,s*(W/2-.04),y0+H/2,z,.14,H+.14,.16,.02);k.box(F.TINT,0,y0+H/2+s*H/2,z,W+.14,.14,.16,.02)}
  k.crate(F.TINT,0,y0+H/2,z-.03,W-.2,H-.1,.03)
  for(const x of [-3.9,-1.3,1.3,3.9]){
    k.beam(F.GALVANISED,[x,0,z-.2],[x,y0+H,z-.2],.12,.12);k.beam(F.GALVANISED,[x,0,z-2.3],[x,y0+H*.72,z-.26],.1,.1)
    for(const t of [.25,.5,.75]){const a=[x,(y0+H*.72)*t,z-.2],b=[x,(y0+H*.72)*t,z-2.3+2.04*t];k.beam(F.GALVANISED,a,b,.06,.06);k.beam(F.GALVANISED,a,[x,(y0+H*.72)*(t-.25),z-2.3+2.04*(t-.25)],.05,.05)}
    for(const q of [z-.2,z-2.3])k.box(F.CONCRETE,x,.08,q,.5,.16,.5,.02)
  }
  for(const y of [1,y0+.5,y0+H*.5,y0+H-.4])k.beam(F.GALVANISED,[-W/2+.2,y,z-.28],[W/2-.2,y,z-.28],.07,.07)
  for(let i=0;i<3;i++){const x=-3.9+i*2.6;k.rod(F.GALVANISED,[x,.2,z-.25],[x+2.6,y0+.4,z-.25],.018,5);k.rod(F.GALVANISED,[x+2.6,.2,z-.25],[x,y0+.4,z-.25],.018,5)}
  // Gangway, rail, lamps on their arms.
  k.crate(F.GALVANISED,0,y0-.25,z+.55,W,.05,.75)
  for(let i=0;i<=6;i++){const x=-W/2+.1+(W-.2)*i/6;k.crate(F.GALVANISED,x,y0+.25,z+.92,.04,1,.04);k.beam(F.GALVANISED,[x,y0-.28,z],[x,y0-.28,z+.95],.05,.06)}
  for(const h of [.72,.3])k.crate(F.GALVANISED,0,y0+h,z+.92,W,.035,.035)
  for(let i=0;i<5;i++){
    const x=-3.84+i*1.92
    k.tube(F.DARK_STEEL,[[x,y0-.25,z+.85],[x,y0-.1,z+1.75],[x,y0+.05,z+1.9]],.025,{n:6,bend:.12})
    k.put(F.DARK_STEEL,crate([0,0,0],[.44,.12,.26]).turned(0,.9).moved(x,y0+.12,z+1.86))
    k.put(F.LAMP,crate([0,0,0],[.36,.02,.2]).turned(0,.9).moved(x,y0+.17,z+1.81))
  }
  ladder(k,W/2-.5,z-.5,.1,y0+.6,{f:F.GALVANISED})
}
// The lid of the stair house with everything on it, and what hangs over the
// door at its left end. The box is the slab, 5.64 x .16 x 3.28 m.
function stairTop(k,fine){
  const L=5.64,D=3.28
  k.box(F.GALVANISED,0,0,0,L,.16,D,.015)
  k.crate(F.ROOFING,0,.085,0,L-.1,.02,D-.1,'b')
  for(let i=1;i<9;i++)k.crate(F.ROOFING,-L/2+L*i/9,.1,0,.025,.03,D-.12,'b')
  // Gutter and downpipe at the back.
  k.put(F.GALVANISED,extrude([[-D/2,.0],[-D/2-.14,.0],[-D/2-.14,-.1],[-D/2,-.1]],-L/2,L/2,0))
  k.rod(F.GALVANISED,[L/2-.3,-.08,-D/2-.07],[L/2-.3,-2.5,-D/2-.07],.045,10)
  for(const y of [-.7,-1.8])k.crate(F.STEEL,L/2-.3,y,-D/2-.05,.16,.03,.12)
  // Lamp with its cage, and a small roof of sheet metal over the way out.
  k.put(F.TINT,extrude([[-L/2,-.06],[-L/2-.85,-.2],[-L/2-.85,-.23],[-L/2,-.1]],-1.45,1.45))
  k.box(F.DARK_STEEL,-L/2+.13,-.6,.02,.12,.24,.17,.02);k.box(F.LAMP,-L/2+.06,-.6,.02,.05,.17,.11,.02)
  // Louvre in the long wall, a ladder up to the lid, a vent and an aerial.
  const t=new (k.constructor)(fine)
  t.slats(F.TINT,-.45,.45,-1.15,-.55,0,{pitch:.09,deep:.06});t.box(F.TINT,0,-.5,.0,1,.06,.06,.008);t.box(F.TINT,0,-1.2,.0,1,.06,.06,.008)
  for(const s of [-1,1])t.box(F.TINT,s*.48,-.85,.0,.06,.7,.06,.008)
  for(const [f,m] of t.bins)k.put(f,m.moved(.3,0,D/2-.02))
  const u=new (k.constructor)(fine)
  ladder(u,0,0,-2.55,.9,{f:F.GALVANISED})
  for(const y of [-1.9,-.6])for(const s of [-1,1])u.crate(F.GALVANISED,s*.21,y,-.08,.03,.03,.16)
  for(const [f,m] of u.bins)k.put(f,m.moved(-1.6,0,D/2+.08))
  k.lathe(F.ALUMINIUM,1.4,.1,-.3,[[.2,0],[.2,.24],[.3,.26],[.34,.32],[.3,.42],[.12,.5],[0,.51]],20)
  k.lathe(F.GALVANISED,.3,.1,.6,[[.06,0],[.06,.4],[.13,.41],[0,.5]],12)
  k.box(F.GREY,-1.9,.24,-.8,.6,.3,.4,.02)
  k.rod(F.GALVANISED,[2.3,.1,1.2],[2.3,2.3,1.2],.022,8)
  for(let i=0;i<5;i++)k.rod(F.ALUMINIUM,[2.3-.3,1.5+i*.17,1.2],[2.3+.3,1.5+i*.17,1.2],.006,4)
}
// The leaf is a wall part 1.14 x 2.19 x .06 m, the way out towards +z.
function roofDoor(k,fine){
  k.box(F.TINT,0,0,0,1.12,2.17,.05,.01)
  for(const [y,h] of [[.62,.62],[-.42,1.0]])for(const s of [-1,1]){
    k.crate(F.TINT,0,y+s*h/2,.032,.86,.03,.02);k.crate(F.TINT,s*.43,y,.032,.03,h,.02)
  }
  k.crate(F.CLEAR,0,.62,.028,.3,.4,.006);k.crate(F.GAP,0,.62,.026,.3,.4,.002,'k')
  k.box(F.STEEL,0,-.95,.034,1.06,.22,.008,.002)
  k.box(F.STEEL,.45,-.02,.036,.07,.24,.014,.004)
  k.tube(F.STEEL,[[.45,.03,.03],[.45,.03,.1],[.3,.03,.1]],.012,{n:8,bend:.025})
  for(const y of [-.8,.05,.85])k.box(F.STEEL,-.55,y,.04,.05,.13,.03,.008)
  k.box(F.YELLOW,-.02,.2,.03,.24,.13,.004,0)
  if(fine){k.crate(F.BLACK,-.02,.215,.033,.17,.014,.002);k.crate(F.BLACK,-.02,.185,.033,.12,.012,.002);k.box(F.GREY,-.3,1.0,.06,.3,.06,.06,.01);k.beam(F.STEEL,[-.18,1.02,.09],[.12,1.05,.05],.02,.01)}
}
export function* top(){
  const at=(y,...s)=>[[0,y,0],s]
  yield* pair('skylight',...at(.45,3.2,.9,2),skylight,{reach:.35})
  yield* pair('chimney',...at(.875,1.55,1.75,.72),chimney,{reach:.35})
  yield* pair('solarRow',...at(.45,6.3,.8,1.7),solar,{reach:.4})
  yield* pair('roofDeck',...at(1.4,6.2,2.8,4.4),terrace,{reach:.5})
  yield* pair('windowCrane',...at(1.2,2.2,2.4,3.4),crane,{reach:.5})
  yield* pair('roofPath',...at(.035,1.2,.07,5.2),path,{reach:.15})
  yield* pair('roofDrain',...at(.08,1,.16,1),drain,{reach:.15})
  yield* pair('hoarding',...at(3.5,9.8,7,2.6),hoarding,{reach:.5})
  yield* pair('stairTop',[0,0,0],[5.64,.16,3.28],stairTop,{reach:.35})
  yield* pair('roofDoor',[0,0,0],[1.14,2.19,.06],roofDoor,{reach:.12})
}
