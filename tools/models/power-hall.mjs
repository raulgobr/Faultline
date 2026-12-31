import {FINISH as F} from '../../src/game/finishes.js'
import {vertex} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {Work,angleL,channelU} from './power-work.mjs'
import {put,boltRow,danger,tub} from './power-yard.mjs'

// Bays of the halls, 5.2 m wide and one storey of 4 m high, for a few dozen metres.
// x runs to the right, y up from the middle, the crowns of the sheets lie at z=.18.
// The sheets have the pitch that render/materials/plant.js paints, so the bay keeps
// its look when it becomes a close-up, and its glass the light behind it.
const FACE=.18,DEEP=.034,PITCH=.26,WIDE=2.6,HIGH=2,O=[0,0,1]

// Trapezoid sheet between two lines. Its profile starts at x=0, like the painted one.
function sheets(w,x0,x1,y0,y1){
  const m=w.of(F.OWN),knots=[]
  for(let i=Math.floor(x0/PITCH)-1;i*PITCH<x1+PITCH;i++)for(const [t,z] of [[.015,0],[.34,0],[.52,-DEEP],[.84,-DEEP]])knots.push([(i+t)*PITCH,FACE+z])
  for(let i=1;i<knots.length;i++){
    let [a,za]=knots[i-1],[b,zb]=knots[i]
    if(b<=x0||a>=x1)continue
    const z=x=>za+(zb-za)*(x-a)/(b-a),l=Math.max(a,x0),r=Math.min(b,x1),n=za===zb?[0,0,1]:[zb<za?.44:-.44,0,.898]
    const v=(x,y)=>vertex([x,y,z(x)],n,x,y)
    m.quad(v(l,y0),v(r,y0),v(r,y1),v(l,y1))
  }
}
// Screws with a washer, in every trough, where the sheet lies on a rail.
function screws(w,x0,x1,rows){
  for(let i=Math.floor(x0/PITCH);i*PITCH<x1;i++){
    const x=(i+.68)*PITCH
    if(x<x0+.03||x>x1-.03)continue
    for(const y of rows){w.bolt(F.RUBBER,[x,y,FACE-DEEP],O,.0135,.003);w.bolt(F.GALVANISED,[x,y,FACE-DEEP+.003],O,.0085,.009)}
  }
}
const RAILS=[-1.86,-.62,.62,1.86]
// The lap of two storeys: a drip of folded steel.
function lap(w,x0,x1){
  for(const y of [-1.975])w.bar(F.OWN,[[-.01,-.035],[.055,-.05],[.058,-.044],[.004,-.026],[.004,.04],[-.01,.04]],[x1,y,FACE+.002],[x0,y,FACE+.002],{up:[0,1,0]})
}
export function sheetBay(){
  const w=new Work()
  sheets(w,-WIDE,WIDE,-HIGH,HIGH);screws(w,-WIDE,WIDE,RAILS);lap(w,-WIDE,WIDE)
  return w.parts()
}
// One storey of a tall strip of wired glass between two sheets. `open`: with a sash
// that stands ajar.
function glazing(w,open){
  const X=1.62,G=.075,bar=(x,y,a,h,z=.11,d=.075)=>w.box(F.GREY,[x,y,z],[a,h,d])
  // Its panes keep the material of the wall, which lights them at night.
  const m=w.of(F.OWN),v=(x,y)=>vertex([x,y,G],O,x,y)
  m.quad(v(-X,-HIGH),v(X,-HIGH),v(X,HIGH),v(-X,HIGH))
  // Jambs and their flashing over the edge of the sheets.
  for(const s of [-1,1]){
    w.box(F.GREY,[s*(X+.02),0,.13],[.1,4,.13]);w.box(F.OWN,[s*(X+.11),0,FACE+.012],[.13,4,.02]);w.box(F.OWN,[s*(X+.06),0,FACE-.02],[.03,4,.08])
    for(const y of RAILS)w.bolt(F.GALVANISED,[s*(X+.13),y,FACE+.022],O,.01)
  }
  // Glazing bars: a T with its foot outside, and a line of putty on both sides.
  for(const u of [-2,-1,0,1,2])if(Math.abs(u*.785)<X-.1){
    bar(u*.785,0,.024,4,.112,.07);bar(u*.785,0,.05,4,.082,.012)
    for(const s of [-1,1])w.box(F.CREAM,[u*.785+s*.022,0,.083],[.014,4,.012])
  }
  for(const y of [-1.5,-.5,.5,1.5]){
    bar(0,y,X*2,.024,.11,.064);bar(0,y,X*2,.05,.081,.012);w.box(F.CREAM,[0,y+.02,.082],[X*2,.012,.012])
    for(const u of [-2,-1,0,1,2])w.bolt(F.STEEL,[u*.785,y,.147],O,.009,.005)
  }
  for(const s of open?[-1]:[]){
    // A sash of four panes, hinged at its head, with a stay on each side.
    const y0=-.5,y1=.5,tilt=.34,c=Math.cos(tilt),n=Math.sin(tilt),at=(x,h)=>[x,y1-h*c,.13+h*n]
    const x0=s*.785-.785,x1=s*.785+.785,H=y1-y0
    w.box(F.GAP,[(x0+x1)/2,0,.08],[1.5,.94,.004])
    for(const x of [x0+.03,(x0+x1)/2,x1-.03])w.bar(F.GREY,[[-.024,-.02],[.024,-.02],[.024,.02],[-.024,.02]],at(x,0),at(x,H),{up:O,caps:true})
    for(const h of [0,H*.5,H])w.bar(F.GREY,[[-.022,-.018],[.022,-.018],[.022,.018],[-.022,.018]],at(x0,h),at(x1,h),{up:O,caps:true})
    w.face(F.WINDOW,[at(x0+.04,H-.03),at(x1-.04,H-.03),at(x1-.04,.03),at(x0+.04,.03)],[0,n,c])
    for(const x of [x0+.12,x1-.12]){w.tube(F.STEEL,[x,-.3,.1],at(x,H-.06),.009,{n:5});put(w,kit.hinge({kind:'door',h:.09,at:[x,y1,.15],out:O,roll:Math.PI/2}))}
  }
  // A crank and its rod work all sashes of the strip.
  w.tube(F.STEEL,[X-.09,-2,.165],[X-.09,2,.165],.011,{n:6});for(const y of [-1.2,.8])w.box(F.STEEL,[X-.07,y,.15],[.05,.05,.05])
}
export function glazedBay(open=false){
  const w=new Work()
  sheets(w,-WIDE,-1.7,-HIGH,HIGH);sheets(w,1.7,WIDE,-HIGH,HIGH);screws(w,-WIDE,-1.76,RAILS);screws(w,1.76,WIDE,RAILS)
  glazing(w,open);lap(w,-WIDE,-1.7);lap(w,1.7,WIDE)
  return w.parts()
}
// What hangs on some bays: a grille for the air, a pipe for the rain, a ladder,
// a tray of cables. They lie in front of the sheets.
export function grille(){
  const w=new Work()
  w.box(F.GAP,[0,.35,FACE-.02],[2.5,1.6,.02]);put(w,kit.louvre({w:2.5,h:1.6,blades:15,d:.07,frame:.07,finish:F.OWN,at:[0,.35,FACE-.01],out:O}))
  w.box(F.OWN,[0,1.2,FACE+.05],[2.66,.03,.16]);w.box(F.OWN,[0,-.5,FACE+.03],[2.6,.03,.11])
  boltRow(w,F.GALVANISED,[-1.21,1.1,FACE+.024],[1.21,1.1,FACE+.024],O,.3,.011);boltRow(w,F.GALVANISED,[-1.21,-.42,FACE+.024],[1.21,-.42,FACE+.024],O,.3,.011)
  return w.parts()
}
export function downpipe(){
  const w=new Work(),z=FACE+.13
  w.tube(F.GREY,[0,-2,z],[0,2,z],.075,{n:14})
  for(const y of [-1.3,.7]){
    w.turn(F.GREY,[[.076,-.05],[.09,-.045],[.09,.045],[.076,.05]],{at:[0,y+.55,z],n:14});w.turn(F.STEEL,[[.077,-.018],[.084,-.018],[.084,.018],[.077,.018]],{at:[0,y,z],n:14})
    for(const s of [-1,1]){w.box(F.STEEL,[s*.11,y,z],[.06,.036,.02]);w.bolt(F.STEEL,[s*.115,y,z+.01],O,.009)}
    w.box(F.STEEL,[0,y,FACE+.03],[.05,.04,.08])
  }
  return w.parts()
}
export function wallLadder(){
  const w=new Work(),z=FACE+.24
  for(const s of [-1,1]){w.box(F.YELLOW,[s*.23,0,z],[.016,4,.06]);for(const y of [-1.4,.1,1.6]){w.box(F.YELLOW,[s*.23,y,FACE+.12],[.014,.05,.26]);w.bolt(F.STEEL,[s*.23,y,FACE+.02],[s,0,0],.011)}}
  for(let y=-1.9;y<2;y+=.285)w.tube(F.GALVANISED,[-.23,y,z],[.23,y,z],.013,{n:7})
  for(const y of [-1.35,-.35,.65,1.65]){
    const p=k=>{const t=k/12*Math.PI;return [-Math.cos(t)*.36,y,z+Math.sin(t)*.66]}
    for(let k=0;k<12;k++)w.bar(F.YELLOW,[[-.004,-.025],[.004,-.025],[.004,.025],[-.004,.025]],p(k),p(k+1),{up:[0,1,0]})
    for(const s of [-1,1])w.box(F.YELLOW,[s*.3,y,z],[.13,.05,.008])
  }
  for(const k of [1.5,4,6,8,10.5]){const t=k/12*Math.PI;w.box(F.YELLOW,[-Math.cos(t)*.355,0,z+Math.sin(t)*.652],[.035,4,.006],{x:[Math.sin(t),0,Math.cos(t)],y:[0,1,0],z:[-Math.cos(t),0,Math.sin(t)]})}
  return w.parts()
}
export function trays(){
  const w=new Work()
  for(const [y,n] of [[-.35,6],[.05,4]]){
    put(w,kit.cableTray({l:5.2,w:.26,h:.06,cables:n,hangers:0,at:[0,y,FACE+.18],out:[0,1,0],up:[0,0,-1]}))
    for(const x of [-2.1,-.7,.7,2.1])w.bar(F.GALVANISED,channelU(.03,.05,.005),[x,y-.05,FACE-.03],[x,y-.05,FACE+.34],{caps:true})
  }
  w.pipe(F.GREY,[[-2.6,.62,FACE+.09],[2.6,.62,FACE+.09]],.045,{n:10});w.pipe(F.RED,[[-2.6,.84,FACE+.09],[2.6,.84,FACE+.09]],.036,{n:10})
  for(const x of [-1.7,0,1.7]){w.box(F.STEEL,[x,.73,FACE+.03],[.05,.4,.06]);w.box(F.STEEL,[x,.62,FACE+.14],[.05,.02,.02]);w.box(F.STEEL,[x,.84,FACE+.13],[.05,.02,.02])}
  return w.parts()
}
// --- at the street: y runs from the middle of the storey, so the ground is at -2 -----
function plinth(w,x0,x1,z=FACE+.14){
  const c=(x0+x1)/2,a=x1-x0
  w.box(F.CONCRETE,[c,-1.475,z-.12],[a,1.05,.24]);w.plate(F.CONCRETE,[[x0,-.95,z],[x1,-.95,z],[x1,-.9,z-.09],[x0,-.9,z-.09]],.01)
  w.box(F.OWN,[c,-.9,FACE+.035],[a,.02,.13]);w.box(F.OWN,[c,-.93,FACE+.1],[a,.06,.008]);w.box(F.GAP,[c,-1.99,z+.004],[a,.02,.01])
}
export function plinthBay(){
  const w=new Work()
  plinth(w,-WIDE,WIDE);for(const x of [-1.3,0,1.3])w.box(F.GAP,[x,-1.45,FACE+.141],[.012,1,.003])
  // A tap for the fire brigade, a vent, a bulkhead lamp with its conduit.
  w.box(F.RED,[-1.72,-1.1,FACE+.3],[.62,.78,.3]);w.box(F.GAP,[-1.72,-1.1,FACE+.451],[.55,.71,.004]);w.box(F.RED,[-1.72,-1.1,FACE+.457],[.525,.685,.012])
  w.box(F.WHITE,[-1.72,-.98,FACE+.464],[.24,.24,.004]);w.box(F.RED,[-1.72,-.98,FACE+.467],[.05,.18,.003]);w.box(F.RED,[-1.72,-.98,FACE+.467],[.18,.05,.003]);put(w,kit.latch({at:[-1.52,-1.24,FACE+.463],out:O,w:.035,h:.1}))
  w.pipe(F.RED,[[-1.72,-1.49,FACE+.28],[-1.72,-2,FACE+.28]],.05,{n:10})
  put(w,kit.louvre({w:.7,h:.42,at:[.2,-1.35,FACE+.142],out:O}));put(w,kit.wallLamp({kind:'bulkhead',size:1.5,at:[1.2,.35,FACE+.01],out:O}))
  w.pipe(F.GALVANISED,[[1.2,.52,FACE+.04],[1.2,2,FACE+.04]],.016,{n:6});w.pipe(F.GALVANISED,[[1.95,-2,FACE+.17],[1.95,-.86,FACE+.17],[1.95,-.7,FACE+.05],[1.95,2,FACE+.05]],.022,{n:7})
  w.box(F.GREY,[1.95,-.1,FACE+.09],[.3,.4,.14]);danger(w,[1.95,-.1,FACE+.165],.7);for(const y of [-.4,.6,1.4])w.box(F.STEEL,[1.95,y,FACE+.03],[.1,.03,.06])
  return w.parts()
}
// A roller door with all its slats, 4.1 m wide, in the colour of the part.
export function rollerBay(){
  const w=new Work(),X=2.02,y0=-1.93,y1=1.6,n=33,h=(y1-y0)/n,z=FACE+.07,m=w.of(F.TINT)
  for(let i=0;i<n;i++){
    const y=y0+i*h,line=[[0,-.012,-.9],[.12,.016,-.5],[.5,.024,0],[.86,.014,.6],[.93,-.014,.2],[1,-.014,0]]
    for(let k=1;k<line.length;k++){
      const [a,za,na]=line[k-1],[b,zb,nb]=line[k],v=(x,t,d,q)=>vertex([x,y+t*h,z+d],[0,q/Math.hypot(1,q),1/Math.hypot(1,q)],x,y)
      m.quad(v(-X,a,za,na),v(X,a,za,na),v(X,b,zb,nb),v(-X,b,zb,nb))
    }
  }
  w.box(F.DARK_STEEL,[0,-1.95,z+.01],[4.04,.09,.07]);w.box(F.RUBBER,[0,-1.992,z+.01],[4.04,.03,.05])
  for(const s of [-1,1]){
    w.bar(F.GALVANISED,channelU(.11,.15,.012),[s*(X+.1),-2,z+.01],[s*(X+.1),1.62,z+.01],{up:O});boltRow(w,F.STEEL,[s*(X+.13),-1.8,FACE+.1],[s*(X+.13),1.4,FACE+.1],O,.8,.013)
    // Steel to keep the lorries off, striped, on a base plate.
    tub(w,F.YELLOW,[s*(X+.26),-1.42,FACE+.34],[.17,1.16,.17],.05,3);for(const y of [-1.72,-1.4,-1.08])tub(w,F.BLACK,[s*(X+.26),y,FACE+.34],[.174,.13,.174],.05,3,false)
    w.box(F.DARK_STEEL,[s*(X+.26),-1.985,FACE+.34],[.34,.03,.34]);for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])w.bolt(F.STEEL,[s*(X+.26)+i*.12,-1.97,FACE+.34+j*.12],[0,1,0],.018,.02)
  }
  // The box that the door rolls into, its motor and the switch beside it.
  w.box(F.GREY,[0,1.79,FACE+.21],[4.46,.42,.44]);w.box(F.GREY,[0,1.575,FACE+.18],[4.3,.03,.3]);for(const x of [-2.235,2.235]){w.box(F.GREY,[x,1.79,FACE+.22],[.02,.47,.49]);for(const y of [1.64,1.94])for(const u of [.08,.36])w.bolt(F.STEEL,[x+Math.sign(x)*.01,y,FACE+u],[Math.sign(x),0,0],.012)}
  for(const x of [-1.1,0,1.1])w.box(F.GAP,[x,1.79,FACE+.431],[.006,.42,.002]);boltRow(w,F.STEEL,[-2.15,1.97,FACE+.43],[2.15,1.97,FACE+.43],O,.36,.008,.005)
  w.box(F.DARK_STEEL,[2.42,1.75,FACE+.17],[.22,.24,.3]);w.pipe(F.GALVANISED,[[2.42,1.63,FACE+.08],[2.42,-.4,FACE+.08]],.014,{n:6})
  w.box(F.YELLOW,[2.42,-.52,FACE+.07],[.13,.24,.1]);for(const [y,f] of [[-.45,F.GREEN],[-.52,F.BLACK],[-.59,F.RED]])w.turn(f,[[.02,0],[.02,.018],[0,.022]],{at:[2.42,y,FACE+.12],axis:O,n:10})
  for(const x of [-.4,.4])put(w,kit.grabHandle({w:.2,at:[x,-1.75,z+.03],out:O}));danger(w,[-1.45,.15,z+.03],.9)
  w.box(F.CONCRETE,[0,-1.995,FACE+.3],[4.7,.03,.7]);w.box(F.STEEL,[0,-1.985,FACE+.1],[4.2,.03,.12])
  return w.parts()
}
// Around a street door, which stays as it is: a steel frame, a canopy on brackets.
export function doorBay(){
  const w=new Work()
  for(const s of [-1,1]){
    plinth(w,s>0?1.95:-WIDE,s>0?WIDE:-1.95,FACE+.12);w.bar(F.GREY,channelU(.1,.2,.014),[s*1.75,-2,FACE+.12],[s*1.75,1.05,FACE+.12],{up:O})
    boltRow(w,F.STEEL,[s*1.8,-1.75,FACE+.225],[s*1.8,.9,FACE+.225],O,.53,.012)
    // Folded steel in both leaves, with closers, hinges, kicking plates, pull bars.
    w.box(F.GREY,[s*.82,-1.45,FACE+.185],[1.3,.8,.02]);w.box(F.ALUMINIUM,[s*.82,-1.84,FACE+.197],[1.38,.22,.008]);w.box(F.GREY,[s*.82,-.98,FACE+.19],[1.5,.08,.03]);w.box(F.GREY,[s*.82,.86,FACE+.19],[1.5,.1,.03])
    for(const y of [-1.6,-.5,.7])put(w,kit.hinge({kind:'door',h:.16,at:[s*1.6,y,FACE+.2],out:O}))
    w.box(F.STEEL,[s*.9,.94,FACE+.23],[.32,.07,.07]);w.bar(F.STEEL,[[-.012,-.006],[.012,-.006],[.012,.006],[-.012,.006]],[s*.8,.98,FACE+.25],[s*.45,1.06,FACE+.2],{up:[0,1,0]})
    w.tube(F.STEEL,[s*.16,-1.2,FACE+.3],[s*.16,-.35,FACE+.3],.017,{n:9,caps:'ab'});for(const y of [-1.1,-.45])w.tube(F.STEEL,[s*.16,y,FACE+.2],[s*.16,y,FACE+.3],.012,{n:7})
    for(const u of [-.4,-.13,.13,.4])w.bolt(F.STEEL,[s*.82+u*1.5,-1.84,FACE+.201],O,.007,.004)
    // Brackets of the canopy.
    w.bar(F.GREY,angleL(.07,.07,.008),[s*1.9,.62,FACE+.03],[s*1.9,1.16,FACE+1.25],{up:[s,0,0]});w.box(F.GREY,[s*1.9,.62,FACE+.02],[.16,.22,.02]);for(const y of [.55,.69])w.bolt(F.STEEL,[s*1.94,y,FACE+.03],O,.014)
  }
  w.box(F.GREY,[0,1.1,FACE+.12],[3.7,.14,.2]);w.box(F.GAP,[0,-1.985,FACE+.25],[3.3,.01,.5]);for(let x=-1.6;x<=1.6;x+=.08)w.box(F.GALVANISED,[x,-1.98,FACE+.25],[.008,.025,.5])
  w.box(F.GREY,[0,1.43,FACE+1.49],[4.3,.26,.03]);w.box(F.ROOFING,[0,1.415,FACE+.75],[4.16,.02,1.44]);w.pipe(F.GREY,[[2.05,1.3,FACE+1.42],[2.05,1.22,FACE+1.42],[2.05,1.0,FACE+.2],[2.05,-1.9,FACE+.2]],.035,{n:8,bend:.1})
  w.box(F.GREY,[2.18,-.55,FACE+.05],[.12,.2,.08]);w.box(F.SCREEN,[2.18,-.5,FACE+.092],[.07,.05,.004]);for(let i=0;i<9;i++)w.box(F.STEEL,[2.155+(i%3)*.025,-.57-.024*Math.floor(i/3),FACE+.092],[.016,.016,.006])
  w.box(F.GREEN,[0,.55,FACE+.215],[.34,.15,.012]);w.box(F.WHITE,[-.06,.55,FACE+.223],[.13,.03,.003]);w.plate(F.WHITE,[[.02,.51,FACE+.223],[.09,.55,FACE+.223],[.02,.59,FACE+.223]],.003);danger(w,[-2.2,.1,FACE+.02],.9)
  return w.parts()
}
