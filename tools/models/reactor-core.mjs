import {FINISH as F} from '../../src/game/finishes.js'
import {Work,add,angleL,beamH,flat,polar,span,TAU} from './power-work.mjs'
import {boltRow,cupboard,dial,put} from './power-yard.mjs'
import * as kit from './kit.mjs'

// The inside of a reactor building: the head of the vessel, a steam generator, the
// crane, and a pump. Every builder draws the machine once for the whole building
// and, with `close`, once for a few metres.
const railing=(w,points,close,high=1.05)=>{
  points.forEach((b,i)=>{
    if(i){
      const a=points[i-1]
      for(const y of close?[high,high*.52]:[high])w.tube(F.YELLOW,add(a,[0,y,0]),add(b,[0,y,0]),.024,{n:close?6:4})
      if(close)w.bar(F.YELLOW,flat(.012,.12),add(a,[0,.08,0]),add(b,[0,.08,0]))
    }
    w.tube(F.YELLOW,b,add(b,[0,high,0]),.026,{n:close?6:4})
  })
}
const grid=close=>{
  const list=[],step=.62
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)if(x*x+z*z<11&&(close||(x+z)%2===0||x*x+z*z<3))list.push([x*step,z*step,x,z])
  return list
}
// The head of the vessel with its studs, the drives of the control rods, the shroud
// that cools them, and the tripod that lifts it all.
export function head(close){
  const w=new Work(),n=close?40:20
  w.turn(F.STEEL,[[2.35,-.8],[2.95,-.8],[2.95,-.12],[2.9,-.04],[2.95,.02],[2.95,.52],[2.4,.6]],{n})
  w.turn(F.STEEL,[[2.42,.58],[2.36,1.0],[2.12,1.5],[1.7,1.98],[1.1,2.3],[.4,2.44],[0,2.46]],{n,smooth:true})
  const studs=close?48:16
  for(let i=0;i<studs;i++){
    const p=polar(i/studs*TAU,2.7,.5)
    w.tube(F.DARK_STEEL,p,add(p,[0,.46,0]),.062,{n:close?8:5,caps:'b'})
    if(close){w.bolt(F.GALVANISED,p,[0,1,0],.105,.13);w.bolt(F.GALVANISED,add(p,[0,.13,0]),[0,1,0],.1,.1)}
  }
  // The shroud: a drum with windows, and air ducts that leave it.
  w.turn(F.TINT,[[2.02,2.05],[2.08,2.05],[2.08,2.5],[2.02,2.5]],{n})
  w.turn(F.TINT,[[2.02,3.2],[2.08,3.2],[2.08,4.1],[2.02,4.1],[2.02,3.2]],{n})
  for(let i=0;i<8;i++){const t=i/8*TAU;w.bar(F.TINT,flat(.34,.05),polar(t,2.05,2.45),polar(t,2.05,3.25),{up:polar(t,1)})}
  if(close)for(let i=0;i<32;i++){const t=(i+.5)/32*TAU;w.bolt(F.GALVANISED,polar(t,2.08,3.3),polar(t,1),.028);w.bolt(F.GALVANISED,polar(t,2.08,4),polar(t,1),.028)}
  for(const t of [.5,.5+TAU/3,.5+TAU*2/3])w.pipe(F.ALUMINIUM,[polar(t,1.98,3.65),polar(t,2.75,3.65),polar(t,2.75,5.2),polar(t,1.8,5.8)],.24,{n:close?12:7})
  for(const [x,z,i,j] of grid(close)){
    const base=2.44-Math.hypot(x,z)**2*.2,odd=(i+j)%2
    w.tube(F.STEEL,[x,base,z],[x,3.4,z],.085,{n:close?9:5})
    w.tube(odd?F.DARK_STEEL:F.GALVANISED,[x,3.4,z],[x,4.85,z],.125,{n:close?10:5})
    w.tube(F.STEEL,[x,4.85,z],[x,6.2,z],.07,{n:close?8:4,caps:close?'':'b'})
    if(close){
      for(const y of [3.4,3.8,4.2,4.6,4.85])w.turn(F.STEEL,[[.125,-.02],[.152,-.02],[.152,.02],[.125,.02]],{at:[x,y,z],n:10})
      w.turn(F.YELLOW,[[.07,0],[.1,0],[.1,.18],[0,.2]],{at:[x,6.2,z],n:8})
      w.pipe(F.RUBBER,[[x,6.3,z],[x,6.6,z],[x*1.3+.1,6.75,z*1.3],[2.2*Math.sign(x||1),6.9,z*1.3]],.02,{n:4,steps:2})
    }
  }
  // The plate that keeps the drives apart in an earthquake, and a walkway around.
  w.turn(F.TINT,[[.0,5.32],[2.2,5.32],[2.2,5.5],[0,5.5]],{n})
  const ring=span(0,TAU,close?20:10).map(t=>polar(t,2.12,5.5))
  railing(w,ring,close,.95)
  for(let i=0;i<3;i++){
    const t=i/3*TAU+.2
    w.tube(F.YELLOW,polar(t,2.35,.9),polar(t,2.25,5.4),.075,{n:close?9:5})
    w.tube(F.YELLOW,polar(t,2.25,5.4),polar(t,.32,7.1),.08,{n:close?9:5})
    if(close)w.tube(F.CHROME,polar(t,2.38,.75),polar(t,2.3,2.2),.05,{n:8})
  }
  w.turn(F.YELLOW,[[0,6.95],[.36,6.95],[.44,7.1],[.36,7.3],[0,7.3]],{n:close?16:8})
  w.skin(F.DARK_STEEL,span(0,TAU,close?16:8).map(t=>span(0,TAU,6).slice(0,6).map(b=>{const c=[Math.sin(t),Math.cos(t),0],m=[c[0]*Math.cos(b),c[1]*Math.cos(b),Math.sin(b)];return [[c[0]*.17+m[0]*.045,7.42+c[1]*.17+m[1]*.045,m[2]*.045],m]})))
  return w.parts()
}
// A steam generator in its jacket of polished sheet: slim below, wide above.
export function steam(close){
  const w=new Work(),n=close?36:18
  w.turn(F.CONCRETE,[[0,0],[2.5,0],[2.5,1.2],[2.38,1.3],[0,1.3]],{n:close?24:12})
  w.turn(F.TINT,[[1.62,1.3],[1.72,1.3],[1.72,1.42],[1.5,1.5],[1.5,2.5],[1.72,2.62],[1.72,2.72]],{n})
  if(close)w.bolts(F.DARK_STEEL,[0,1.42,0],[0,1,0],1.64,24,.05)
  const shell=[[1.72,2.72],[1.86,3.1],[1.86,14.4],[2.4,16.7],[2.4,22.1]]
  w.turn(F.ALUMINIUM,shell,{n})
  w.turn(F.ALUMINIUM,[[2.4,22.1],[2.3,22.8],[1.98,23.5],[1.4,24.05],[.62,24.35]],{n,smooth:true})
  w.turn(F.STEEL,[[.62,24.3],[.62,24.8],[.86,24.8],[.86,25.1],[.6,25.1],[.6,25.2]],{n:close?20:10})
  // Bands over the seams of the sheets, and their clips.
  const seams=[[1.86,4.3],[1.86,6.2],[1.86,8.1],[1.86,10],[1.86,11.9],[1.86,13.8],[2.4,17.2],[2.4,18.9],[2.4,20.6],[2.4,22]]
  for(const [r,y] of close?seams:seams.filter((_,i)=>i%2))w.turn(F.STEEL,[[r,y-.06],[r+.03,y-.05],[r+.03,y+.05],[r,y+.06]],{n})
  if(close)for(const [r,y] of seams)for(let i=0;i<6;i++){
    const t=(i+(y%3))/6*TAU,p=polar(t,r+.045,y),o=polar(t,1)
    w.bar(F.CHROME,flat(.05,.16),add(p,o,-.02),add(p,o,.03),{up:[0,1,0],caps:true})
  }
  if(close)for(let k=0;k<seams.length-1;k++){
    const [r,y]=seams[k],[r1,y1]=seams[k+1]
    if(r===r1)for(let i=0;i<4;i++){const t=(i+k*.5)/4*TAU;w.bar(F.STEEL,flat(.06,.02),polar(t,r+.008,y),polar(t,r+.008,y1),{up:polar(t,1)})}
  }
  // Manways and hand holes with their bolts.
  const hatch=(t,r,y,q)=>{
    const o=polar(t,1),p=polar(t,r-.04,y)
    w.turn(F.TINT,[[q,0],[q,.22],[q*1.35,.22],[q*1.35,.34],[0,.36]],{at:p,axis:o,n:close?18:9})
    if(close){w.bolts(F.DARK_STEEL,add(p,o,.34),o,q*1.16,12,.045);w.tube(F.YELLOW,add(p,add(o.map(v=>v*.5),[0,q*.6,0])),add(p,add(o.map(v=>v*.5),[0,-q*.6,0])),.025,{n:6})}
  }
  hatch(.4,2.4,18,.42);hatch(.4+Math.PI,2.4,18,.42);hatch(1.2,1.86,3.9,.32);hatch(1.2+Math.PI,1.86,3.9,.32);hatch(2.3,2.4,21.2,.24)
  // Water comes in at the shoulder through a ring main.
  w.pipe(F.TINT,[polar(2.9,2.3,16.9),polar(2.9,2.58,16.9),polar(2.9,2.58,13)],.22,{n:close?12:7})
  for(const [t,y0,y1] of [[.95,5,21],[1.05,8,19],[3.9,4,20]]){
    const at=y=>polar(t,(y>16.6?2.5:y<14.4?1.96:1.96+(y-14.4)/2.2*.54),y)
    w.pipe(F.CHROME,[polar(t,1.8,y0),at(y0+.1),at(14.4),at(16.7),at(y1),polar(t,2.3,y1+.1)],close?.03:.045,{n:close?6:4,steps:1})
    if(close)for(const y of [y0+1,y0+4,y1-1]){const p=at(y),o=polar(t,1);w.box(F.TINT,add(p,o,.02),[.16,.24,.16]);dial(w,add(p,o,.1),o,.07)}
  }
  // Arms that hold it against the wall when the ground shakes.
  for(let i=0;i<4;i++){
    const t=i*TAU/4+.78,o=polar(t,1)
    w.bar(F.TINT,beamH(.36,.4),polar(t,2.36,17.9),polar(t,2.6,17.9),{caps:true})
    if(close)w.tube(F.CHROME,polar(t+.16,2.36,17.9),polar(t+.16,2.6,17.9),.09,{n:10,caps:'b'})
    w.box(F.DARK_STEEL,add(polar(t,2.42,17.9),o,.04),[.5,.6,.5])
  }
  return w.parts()
}
// Half a girder of the crane, 17.85 m of box with a walk on its +z side.
export function girder(close){
  const w=new Work(),L=17.85,h=L/2
  w.box(F.TINT,[0,0,0],[L,2.1,.72],{skip:close?'':'-x+x'})
  for(const y of [-1.1,1.1])w.box(F.TINT,[0,y,0],[L,.1,.98])
  w.box(F.STEEL,[0,1.22,0],[L,.14,.12])
  for(let x=-h+1.1;x<h;x+=close?1.1:2.2){
    for(const s of [-1,1])w.box(F.TINT,[x,0,s*.4],[.05,2.08,.1])
    if(close)for(const s of [-1,1])w.bolt(F.GALVANISED,[x+.2,1.16,s*.4],[0,1,0],.035)
  }
  // The walk: grating, its brackets and the rail.
  w.box(F.GALVANISED,[0,.98,.78],[L,.05,.62])
  if(close)for(let x=-h+.1;x<h;x+=.2)w.box(F.DARK_STEEL,[x,1.012,.78],[.018,.02,.6],{skip:'-y'})
  for(let x=-h+1.1;x<h;x+=2.2)w.bar(F.TINT,angleL(.08),[x,.3,.38],[x,.95,1.06])
  railing(w,span(-h,h,close?12:6).map(x=>[x,1.0,1.04]),close)
  // Cables in loops on a rail, lamps and buffers.
  w.box(F.DARK_STEEL,[0,-.55,-.5],[L,.07,.07])
  for(let i=0;i<(close?14:7);i++){
    const step=L/(close?14:7),x=-h+step*(i+.5)
    w.pipe(F.RUBBER,[[x-step*.45,-.6,-.52],[x-step*.3,-1.02,-.52],[x+step*.3,-1.02,-.52],[x+step*.45,-.6,-.52]],.03,{n:close?6:4,steps:2})
  }
  for(const x of [-5.9,0,5.9]){
    w.turn(F.DARK_STEEL,[[.1,0],[.36,-.05],[.42,-.22],[.4,-.22]],{at:[x,-1.14,0],n:close?18:9})
    w.turn(F.LAMP,[[.38,-.2],[0,-.2]],{at:[x,-1.14,0],n:close?18:9})
  }
  if(close)for(const x of [-h+.4,h-.4])w.box(F.YELLOW,[x,0,.375],[.6,.5,.012]),w.box(F.BLACK,[x-.1,0,.383],[.12,.5,.008]),w.box(F.BLACK,[x+.16,0,.383],[.12,.5,.008])
  return w.parts()
}
// The trolley on it: drum, ropes, gears, brake and a cabinet, on four wheels.
export function trolley(close){
  const w=new Work(),n=close?20:10
  for(const s of [-1,1]){
    w.bar(F.TINT,beamH(.34,.5),[-2.2,.42,s*2.1],[2.2,.42,s*2.1],{caps:true})
    w.bar(F.TINT,beamH(.3,.42),[s*2.1,.42,-2.7],[s*2.1,.42,2.7],{caps:true})
    for(const x of [-1.8,1.8]){w.turn(F.DARK_STEEL,[[0,-.12],[.3,-.12],[.3,.06],[.36,.06],[.36,.12],[0,.12]],{at:[x,.12,s*2.1],axis:[0,0,s],n});if(close)w.bolts(F.GALVANISED,[x,.12,s*2.22],[0,0,s],.16,6,.03)}
  }
  w.box(F.GALVANISED,[0,.68,0],[4.4,.05,4.2])
  w.turn(F.STEEL,[[0,-1.55],[.82,-1.55],[.82,-1.45],[.66,-1.45],[.66,1.45],[.82,1.45],[.82,1.55],[0,1.55]],{at:[-.4,1.55,0],axis:[0,0,1],n})
  for(let i=0;i<(close?26:9);i++){const z=-1.35+2.7*i/(close?25:8);w.turn(F.DARK_STEEL,[[.66,-.035],[.72,0],[.66,.035]],{at:[-.4,1.55,z],axis:[0,0,1],n})}
  for(const s of [-1,1]){w.box(F.TINT,[-.4,1.2,s*1.75],[1.1,1.1,.22]);w.turn(F.STEEL,[[.3,0],[.3,.12],[0,.12]],{at:[-.4,1.55,s*1.86],axis:[0,0,s],n})}
  w.box(F.TINT,[1.15,1.35,1.2],[1,1.3,1.3]);w.turn(F.BLUE,[[0,-.6],[.42,-.6],[.42,.6],[.2,.68],[0,.68]],{at:[1.15,1.35,-.4],axis:[0,0,-1],n})
  if(close){
    for(let i=0;i<14;i++){const t=i/14*TAU;w.bar(F.BLUE,flat(.02,.07),[1.15+Math.cos(t)*.45,1.35+Math.sin(t)*.45,.1],[1.15+Math.cos(t)*.45,1.35+Math.sin(t)*.45,-.9])}
    boltRow(w,F.GALVANISED,[.75,2,.62],[1.55,2,.62],[0,1,0],.2,.035)
    dial(w,[1.66,1.6,1.2],[1,0,0],.12)
  }
  cupboard(w,F.GREY,[1.5,1.5,-1.75],[1.1,1.5,.6],close,{glass:false})
  railing(w,[[-2.2,.7,-2.75],[2.2,.7,-2.75]],close);railing(w,[[-2.2,.7,2.75],[2.2,.7,2.75]],close)
  for(const x of [-.72,-.08])w.tube(F.DARK_STEEL,[x,.9,-.4],[x,-.2,-.4],.025,{n:5})
  return w.parts()
}
// A pump as high as a house: volute, seal housing, a motor with cooling fins and its lid.
export function pump(close){
  const w=new Work(),n=close?30:14
  w.turn(F.TINT,[[0,0],[1.5,0],[1.5,.14],[1.2,.2],[1.32,.46],[1.32,.9],[1.06,1.16],[.62,1.24],[.62,1.5]],{n})
  w.turn(F.STEEL,[[.62,1.36],[1.02,1.36],[1.02,1.5],[.62,1.5]],{n})
  if(close)w.bolts(F.DARK_STEEL,[0,1.5,0],[0,1,0],.86,16,.05)
  // An open lantern around the shaft.
  for(let i=0;i<6;i++){const t=i/6*TAU;w.bar(F.TINT,flat(.2,.06),polar(t,.7,1.5),polar(t,.7,2),{up:polar(t,1)})}
  w.tube(F.CHROME,[0,1.4,0],[0,2.1,0],.13,{n:close?14:7})
  w.turn(F.TINT,[[.6,1.98],[1.16,1.98],[1.16,2.12],[.98,2.18],[.98,3.7],[1.12,3.76],[1.12,3.92],[.86,4.12],[.5,4.2],[.5,4.52],[0,4.56]],{n})
  const fins=close?44:14
  for(let i=0;i<fins;i++){const t=i/fins*TAU;w.bar(F.TINT,flat(.022,.13),polar(t,1.04,2.24),polar(t,1.04,3.66),{up:polar(t,1)})}
  w.box(F.TINT,[1.18,3,0],[.5,.72,.62]);w.box(F.TINT,[0,3.1,1.1],[.5,.4,.34])
  w.pipe(F.RUBBER,[[1.3,2.66,.12],[1.3,2,.12],[1.42,.5,.12],[1.42,.02,.12]],.05,{n:close?8:4})
  w.pipe(F.COPPER,[[-.3,1.75,-.9],[-1.1,1.75,-.9],[-1.1,3.4,-.8],[-.6,3.9,-.6]],.045,{n:close?8:4})
  if(close){
    w.bolts(F.DARK_STEEL,[0,2.12,0],[0,1,0],1.07,20,.04);w.bolts(F.DARK_STEEL,[0,3.92,0],[0,1,0],1.02,20,.035)
    for(let i=0;i<4;i++){const t=i*TAU/4+.4;w.skin(F.GALVANISED,span(0,Math.PI,8).map(a=>span(0,TAU,6).slice(0,6).map(b=>{const o=polar(t,1),c=[o[0]*Math.cos(a),Math.sin(a),o[2]*Math.cos(a)],s=[-o[2],0,o[0]],m=[0,1,2].map(k=>c[k]*Math.cos(b)+s[k]*Math.sin(b));return [add(add(polar(t,.7,4.14),c,.13),m,.025),m]})))}
    dial(w,[.12,3.15,1.29],[0,0,1],.09);dial(w,[-.12,3.15,1.29],[0,0,1],.09)
    w.box(F.YELLOW,[1.44,3.08,0],[.012,.3,.4]);w.box(F.BLACK,[1.45,3.08,0],[.008,.06,.3])
    put(w,kit.hinge({kind:'door',h:.12,at:[1.43,3.25,.29],out:[1,0,0]}))
    for(let i=0;i<8;i++){const t=(i+.5)/8*TAU;w.bolt(F.DARK_STEEL,polar(t,1.38,.14),[0,1,0],.07,.1)}
  }
  return w.parts()
}
