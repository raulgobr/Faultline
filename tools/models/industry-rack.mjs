import {FINISH as F} from '../../src/game/finishes.js'
import {Work,beamH,angleL,flat,span,mid,add} from './industry-work.mjs'

// Pipe racks, and the small things that repeat all over the works: a gate valve,
// railings, caged ladders, stairs. `close` adds what is only seen from a few metres.
const LEVEL=6.1               // the middle of the beam that carries the lower pipes

// One foot of a rack up to the lower pipes: columns of H section on their plinths.
export function bent(close){
  const w=new Work(),post=beamH(.34,.4,.03,.02)
  for(const s of [-1,1]){
    const z=s*3.2
    w.plinth(F.CONCRETE,[0,0,z],[.9,.56,.9],.06)
    w.box(F.CONCRETE,[0,.58,z],[.66,.05,.7],{skip:'-y'})
    w.box(F.OWN,[0,.625,z],[.6,.045,.64],{skip:'-y'})
    w.bar(F.OWN,post,[0,.64,z],[0,6.6,z])
    w.box(F.OWN,[0,6.605,z],[.44,.035,.5])
    // The knee brace is a pair of angles between two gussets.
    const low=[0,4.35,s*2.98],high=[0,5.86,s*1.55]
    w.bar(F.OWN,angleL(.1,.1,.012),low,high,{up:[1,0,0]})
    if(!close)continue
    w.bar(F.OWN,angleL(.1,.1,.012),low,high,{up:[-1,0,0]})
    w.plate(F.OWN,[[0,4.1,s*3.01],[0,4.72,s*3.01],[0,4.72,s*2.78],[0,4.42,s*2.62]],.016)
    w.plate(F.OWN,[[0,5.87,s*1.28],[0,5.87,s*1.86],[0,5.62,s*1.94],[0,5.56,s*1.66]],.016)
    for(const t of [.08,.16,.86,.93])w.bolt(F.STEEL,add(mid(low,high,t),[.014,0,0]),[1,0,0],.022)
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      w.tube(F.STEEL,[i*.24,.64,z+j*.26],[i*.24,.75,z+j*.26],.018,{n:6})
      w.bolt(F.STEEL,[i*.24,.65,z+j*.26],[0,1,0],.036,.04)
      w.plate(F.OWN,[[i*.02,.65,z+j*.09],[i*.24,.65,z+j*.09],[i*.02,.95,z+j*.09]],.014)
    }
    // Stiffeners behind the beam, and its end plate.
    for(const y of [LEVEL-.24,LEVEL+.24])w.box(F.OWN,[0,y,z],[.32,.016,.34])
    w.box(F.OWN,[0,LEVEL,s*2.985],[.32,.62,.03])
    for(const i of [-1,1])for(const y of [-.27,-.1,.1,.27])w.bolt(F.STEEL,[i*.11,LEVEL+y,s*2.97],[0,0,-s],.02)
  }
  w.bar(F.OWN,beamH(.3,.5,.03,.02),[0,LEVEL,-2.98],[0,LEVEL,2.98])
  // A conduit runs up one column to a box and to the lamp under the beam.
  w.pipe(F.GALVANISED,[[.2,.1,3.02],[.2,2.1,3.02]],.022,{n:6})
  w.pipe(F.GALVANISED,[[.2,2.4,3.02],[.2,5.6,3.02],[.2,5.62,2.2],[.05,5.68,2.2]],.022,{n:6,bend:.12})
  w.box(F.GREY,[.24,2.25,3.02],[.14,.38,.3])
  w.turn(F.GREY,[[.06,.2],[.09,.1],[.27,0],[.25,0],[.07,.08]],{at:[0,5.63,2.2],n:close?16:8})
  w.box(F.WHITE,[-.02,1.75,3.408],[.26,.2,.01],{skip:'-z'})
  if(close){
    w.box(F.STEEL,[.315,2.25,3.02],[.01,.32,.24],{skip:'-x'})
    for(const [y,z] of [[2.12,2.92],[2.38,2.92],[2.12,3.12],[2.38,3.12]])w.bolt(F.STEEL,[.32,y,z],[1,0,0],.012,.008)
    for(const y of [.8,1.6,3.1,4.1,5.1])w.box(F.STEEL,[.19,y,3.02],[.03,.03,.1])
    for(const z of [-2.3,-1.35,-.6,.25,1.1,1.75,2.45])w.box(F.OWN,[0,LEVEL,z],[.28,.44,.014],{skip:'-y+y'})
    // The earthing strap, bright where it was clamped.
    w.box(F.COPPER,[-.17,.42,-3.66],[.04,.6,.006]);w.bolt(F.BRASS,[-.17,.68,-3.665],[0,0,-1],.018)
    for(const x of [-.1,.1])w.bolt(F.STEEL,[x-.02,1.82,3.412],[0,0,1],.01,.006)
  }
  return w.parts()
}
// What a rack with two levels has above that. Its foot is the splice.
export function head(close){
  const w=new Work(),post=beamH(.34,.4,.03,.02)
  for(const s of [-1,1]){
    const z=s*3.2
    w.bar(F.OWN,post,[0,0,z],[0,2.78,z])
    w.box(F.OWN,[0,2.79,z],[.44,.03,.5])
    if(!close)continue
    for(const t of [-1,1]){
      w.box(F.OWN,[0,.05,z+t*.212],[.3,.62,.022])
      for(const x of [-.1,.1])for(const y of [-.17,-.05,.15,.27])w.bolt(F.STEEL,[x,y,z+t*.223],[0,0,t],.02)
    }
    w.box(F.OWN,[0,2.5,s*2.985],[.32,.6,.03])
    for(const i of [-1,1])for(const y of [-.24,-.08,.08,.24])w.bolt(F.STEEL,[i*.11,2.5+y,s*2.97],[0,0,-s],.02)
  }
  w.bar(F.OWN,beamH(.3,.5,.03,.02),[0,2.5,-2.98],[0,2.5,2.98])
  if(close)for(const z of [-2.3,-1.2,0,1.2,2.3])w.box(F.OWN,[0,2.5,z],[.28,.44,.014],{skip:'-y+y'})
  return w.parts()
}

// Insulation in sheets: each second one reaches under its neighbours, and a band
// with a buckle holds every lap.
export function clad(w,close,a,b,r,{sheets=6,n=close?18:10,finish=F.ALUMINIUM,band=F.STEEL}={}){
  const at=t=>mid(a,b,t),k=close?sheets:1
  for(let i=0;i<k;i++)w.tube(finish,at(i/k),at((i+1)/k),r+(i%2?.007:0),{n})
  const long=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),half=(close?.017:.03)/long
  for(let i=1;i<sheets;i+=close?1:2)w.tube(band,at(i/sheets-half),at(i/sheets+half),r+.013,{n})
}
// Ten metres of the lower bundle, with the girders that tie the bents together. The
// upper faces of the beams lie at -.05.
const shoe=(w,x,z,r)=>{
  w.box(F.OWN,[x,-.035,z],[.34,.02,.2],{skip:'-y'})
  w.box(F.OWN,[x,-.035+r*.12+.02,z],[.34,r*.24+.04,.016],{skip:'-y+y'})
}
export function bundle(close){
  const w=new Work(),n=close?14:9,x0=-5,x1=5,line=(z,r,f)=>w.tube(f,[x0,r-.04,z],[x1,r-.04,z],r,{n})
  for(const s of [-1,1])w.bar(F.OWN,beamH(.24,.34,.022,.014),[x0,-.32,s*3.2],[x1,-.32,s*3.2])
  clad(w,close,[x0,.33,-2.3],[x1,.33,-2.3],.33)
  clad(w,close,[x0,.25,2.45],[x1,.25,2.45],.25,{sheets:7})
  line(-1.35,.21,F.GALVANISED);line(-.6,.21,F.RUSTY);line(.25,.3,F.WHITE);line(1.1,.17,F.GREEN);line(1.75,.17,F.GALVANISED)
  w.flanges(F.GREY,[1.4,.17,-1.35],[1,0,0],.21,{n,bolts:close?F.STEEL:null})
  w.flanges(F.GREY,[-2.6,.26,.25],[1,0,0],.3,{n,bolts:close?F.STEEL:null,studs:10})
  w.flanges(F.GREY,[2.7,.13,1.1],[1,0,0],.17,{n,bolts:close?F.STEEL:null,studs:6})
  // A branch leaves downwards and ends in a blind flange.
  w.pipe(F.GALVANISED,[[-1.2,.13,1.75],[-1.2,-.75,1.75]],.085,{n:close?10:6})
  w.turn(F.GREY,[[.085,.05],[.15,.05],[.15,0],[0,0]],{at:[-1.2,-.8,1.75],n:close?12:6})
  if(!close)return w.parts()
  for(const [z,r] of [[-2.3,.33],[2.45,.25],[.25,.3]])shoe(w,x0+.02,z,r)
  for(const x of [-3.3,.1,3.4])w.turn(F.DARK_STEEL,[[.21,-.02],[.219,0],[.21,.02]],{at:[x,.17,-.6],axis:[1,0,0],n,smooth:true})
  w.bolts(F.STEEL,[-1.2,-.8,1.75],[0,-1,0],.118,6,.013)
  // Steam tracing: two thin lines that follow the pipes, clipped to them.
  for(const [z,y] of [[-1.02,.05],[.68,.03]])w.tube(F.COPPER,[x0,y,z],[x1,y,z],.018,{n:5})
  for(let x=-4;x<5;x+=2)for(const [z,r] of [[-1.35,.21],[1.1,.17]])w.tube(F.STEEL,[x-.015,r-.04,z],[x+.015,r-.04,z],r+.008,{n:10})
  w.box(F.YELLOW,[-.4,.26,.25+.3],[.5,.16,.012]);w.box(F.BLACK,[-.4,.26,.25+.302],[.34,.05,.014])
  return w.parts()
}
// The upper bundle: the header to the flare, two trays of cables and thin lines.
export function upper(close){
  const w=new Work(),n=close?16:10,x0=-5,x1=5
  clad(w,close,[x0,.38,1.9],[x1,.38,1.9],.38,{sheets:5,n:close?20:12})
  w.tube(F.WHITE,[x0,.15,.95],[x1,.15,.95],.15,{n})
  w.tube(F.RUSTY,[x0,.11,.45],[x1,.11,.45],.11,{n:close?10:6})
  for(const z of [.08,-.12])w.tube(F.GALVANISED,[x0,.05,z],[x1,.05,z],.05,{n:close?8:5})
  w.flanges(F.GREY,[-1.8,.15,.95],[1,0,0],.15,{n:close?12:8,bolts:close?F.STEEL:null,studs:8})
  for(const z of [-.95,-2.1]){
    const wide=.8,d=wide/2
    w.box(F.GALVANISED,[0,.06,z],[10,.012,wide])
    for(const s of [-1,1])w.box(F.GALVANISED,[0,.13,z+s*d],[10,.16,.012],{skip:'-x+x'})
    const cables=close?7:3
    for(let i=0;i<cables;i++){
      const r=close?[.03,.022,.036,.018,.03,.026,.02][i]:.06,zz=z-d+.09+(wide-.18)*i/(cables-1)
      const path=close?span(x0,x1,5).map((x,k)=>[x,.066+r,zz+(k%5?Math.sin(k*2.1+i*1.7)*.03:0)]):[[x0,.1,zz],[x1,.1,zz]]
      w.pipe([F.RUBBER,F.BLACK,F.RUBBER,F.ORANGE,F.RUBBER,F.BLUE,F.BLACK][i],path,r,{n:close?5:4,bend:.5,steps:1})
    }
    if(close)for(let x=-4.5;x<5;x+=1.5)w.box(F.GALVANISED,[x,-.005,z],[.05,.05,wide+.1])
  }
  if(close){
    shoe(w,x0+.02,1.9,.38)
    for(let x=-4;x<5;x+=2)w.box(F.STEEL,[x,.105,0],[.03,.012,.34])
  }
  return w.parts()
}
// Half of the truss that carries a rack over a street.
export function truss(close){
  const w=new Work(),long=8.4,n=4,x=i=>-long/2+long*i/n,chord=beamH(.2,.2,.02,.014),brace=angleL(.1,.1,.012)
  for(const y of [.1,2.6])w.bar(F.OWN,chord,[-long/2,y,0],[long/2,y,0])
  for(let i=0;i<=n;i++)w.bar(F.OWN,beamH(.14,.14,.014,.01),[x(i),.2,0],[x(i),2.5,0])
  for(let i=0;i<n;i++){
    const a=[x(i),i%2?.2:2.5,0],b=[x(i+1),i%2?2.5:.2,0]
    w.bar(F.OWN,brace,a,b,{up:[0,0,1]})
    if(!close)continue
    w.bar(F.OWN,brace,a,b,{up:[0,0,-1]})
    for(const [p,q] of [[a,b],[b,a]]){
      const s=Math.sign(q[0]-p[0]),v=Math.sign(q[1]-p[1]),o=[p[0]+s*.07,p[1],0]
      w.plate(F.OWN,[o,add(o,[s*.5,0,0]),add(o,[s*.36,v*.3,0]),add(o,[0,v*.42,0])],.016)
      for(const t of [.05,.09,.13])w.bolt(F.STEEL,add(mid(p,q,t),[0,0,.018]),[0,0,1],.02)
    }
  }
  return w.parts()
}

// A flanged gate valve for a pipe along x, its hand wheel up.
export function valve(close){
  const w=new Work(),n=close?14:8
  w.turn(F.OWN,[[.17,-.24],[.2,-.12],[.215,0],[.2,.12],[.17,.24]],{axis:[1,0,0],n,smooth:true})
  for(const s of [-1,1]){
    w.turn(F.OWN,[[.17,0],[.27,0],[.27,.045],[.17,.045]],{at:[s>0?.235:-.28,0,0],axis:[1,0,0],n})
    if(close)w.bolts(F.STEEL,[s*.233,0,0],[-s,0,0],.225,8,.017)
  }
  w.turn(F.OWN,[[.17,.1],[.15,.26],[.21,.26],[.21,.32],[.1,.32],[.08,.42]],{n})
  if(close)w.bolts(F.STEEL,[0,.32,0],[0,1,0],.178,8,.015)
  for(const s of [-1,1])w.box(F.OWN,[s*.085,.55,0],[.028,.3,.05],{skip:'-y'})
  w.box(F.OWN,[0,.71,0],[.22,.05,.09])
  w.tube(F.STEEL,[0,.4,0],[0,1.02,0],.022,{n:close?8:5,caps:'b'})
  w.wheel(F.RED,[0,.8,0],[0,1,0],.24,{n:close?18:10,spokes:4})
  if(close){
    w.turn(F.BRASS,[[.05,0],[.05,.06],[.03,.08]],{at:[0,.42,0],n:8})
    for(let y=.86;y<1;y+=.03)w.turn(F.STEEL,[[.022,0],[.028,.012],[.022,.024]],{at:[0,y,0],n:8})
    w.box(F.ALUMINIUM,[0,.21,.186],[.12,.07,.006])
  }
  return w.parts()
}

// --- railings and ways up --------------------------------------------------------

// Three metres of railing along x.
export function rail(close){
  const w=new Work(),n=close?8:4
  for(const x of [-1.47,-.49,.49,1.47]){
    w.tube(F.TINT,[x,.02,0],[x,1.09,0],.024,{n})
    if(!close)continue
    w.box(F.TINT,[x,.015,0],[.13,.016,.09],{skip:'-y'})
    for(const s of [-1,1])w.bolt(F.STEEL,[x+s*.045,.022,0],[0,1,0],.013,.012)
    for(const y of [.55,1.09])w.turn(F.TINT,[[.026,-.03],[.034,-.012],[.034,.012],[.026,.03]],{at:[x,y,0],axis:[1,0,0],n:8,smooth:true})
  }
  for(const y of [.55,1.09])w.tube(F.TINT,[-1.5,y,0],[1.5,y,0],.024,{n})
  w.box(F.TINT,[0,.08,.022],[3,.13,.008])
  return w.parts()
}
// The same all the way round a platform of seven metres.
export const round=close=>circle(close,3.44,12,close?48:24)
// For the roofs of tanks, which are more than twice as wide.
export const rim=close=>circle(close,7.94,28,close?84:42)
function circle(close,r,posts,n){
  const w=new Work(),ring=(y,t,sides)=>w.skin(F.TINT,span(0,Math.PI*2,n).map(a=>
    Array.from({length:sides},(_,k)=>{
      const b=k/sides*Math.PI*2+.6,o=[Math.sin(a),0,Math.cos(a)],m=[o[0]*Math.cos(b),Math.sin(b),o[2]*Math.cos(b)]
      return [[o[0]*r+m[0]*t,y+m[1]*t,o[2]*r+m[2]*t],m]
    })))
  ring(1.08,.028,close?6:4);ring(.55,.024,close?5:3)
  for(const s of [1,-1])w.skin(F.TINT,span(0,Math.PI*2,n).map(a=>[0.01,.15].map(y=>[[Math.sin(a)*(r+s*.004),y,Math.cos(a)*(r+s*.004)],[Math.sin(a)*s,0,Math.cos(a)*s]])),false)
  for(let i=0;i<posts;i++){
    const a=i/posts*Math.PI*2,p=[Math.sin(a)*r,0,Math.cos(a)*r]
    w.tube(F.TINT,p,add(p,[0,1.08,0]),.026,{n:close?6:4})
    if(close)w.box(F.TINT,add(p,[0,.012,0]),[.13,.02,.13],{x:[Math.cos(a),0,-Math.sin(a)],z:[Math.sin(a),0,Math.cos(a)],skip:'-y'})
  }
  return w.parts()
}
// The floor for it: grating on angles, carried by brackets that lean on the shell.
export function deck(close){
  const w=new Work(),R=3.5,n=close?48:28,inner=1.7
  w.turn(F.GALVANISED,[[inner,.005],[R-.06,.005]],{n})
  w.turn(F.DARK_STEEL,[[R-.06,-.035],[inner,-.035]],{n})
  w.turn(F.OWN,[[R-.09,-.13],[R,-.13],[R,.02],[R-.012,.02]],{n})
  w.turn(F.OWN,[[R-.012,-.12],[R-.012,-.035]].reverse(),{n})
  const arms=12
  for(let i=0;i<arms;i++){
    const a=(i+.5)/arms*Math.PI*2,o=[Math.sin(a),0,Math.cos(a)],at=(r,y)=>[o[0]*r,y,o[2]*r]
    w.bar(F.OWN,flat(.09,.12),at(inner-.3,-.1),at(R-.02,-.1))
    w.bar(F.OWN,flat(.06,.06),at(inner-.2,-1.15),at(R-.45,-.14))
  }
  if(!close)return w.parts()
  // Bearing bars over the grating, and dark gaps between them, sector by sector.
  for(let k=1;k<9;k++){
    const r=inner+(R-.1-inner)*k/9
    w.turn(F.GAP,[[r-.02,.0075],[r+.02,.0075]],{n})
  }
  for(let i=0;i<48;i++){
    const a=i/48*Math.PI*2,o=[Math.sin(a),0,Math.cos(a)],x=[Math.cos(a),0,-Math.sin(a)]
    w.box(F.STEEL,[o[0]*(inner+R)/2,.008,o[2]*(inner+R)/2],[.012,.012,R-inner-.1],{x,z:o,skip:'-y-z+z'})
  }
  return w.parts()
}
// Nine metres of ladder in its cage, which stands out toward +z.
export function cage(close){
  const w=new Work(),n=close?6:3
  for(const s of [-1,1])w.box(F.TINT,[s*.24,4.5,0],[.012,9,.06],{skip:close?'':'-y+y'})
  for(let i=0;i<30;i++)w.tube(F.GALVANISED,[-.24,.15+i*.3,0],[.24,.15+i*.3,0],.012,{n})
  const hoop=k=>{const a=(k-3.5)/3.5*2.25;return [Math.sin(a)*.38,0,.36+Math.cos(a)*.38]}
  for(let j=0;j<8;j++){
    const y=2.4+j*.92
    for(const s of close?[1,-1]:[1])w.skin(F.TINT,Array.from({length:8},(_,k)=>{
      const p=hoop(k),m=[(p[0])/.38*s,0,(p[2]-.36)/.38*s]
      return [[[p[0]+m[0]*.003,y-.025,p[2]+m[2]*.003],m],[[p[0]+m[0]*.003,y+.025,p[2]+m[2]*.003],m]]
    }),false)
    if(!close)w.skin(F.TINT,Array.from({length:8},(_,k)=>{const p=hoop(k),m=[-p[0]/.38,0,-(p[2]-.36)/.38];return [[[p[0],y-.025,p[2]],m],[[p[0],y+.025,p[2]],m]]}),false)
    for(const s of close?[-1,1]:[])w.box(F.TINT,[s*.24,y-.9,-.1],[.03,.05,.2],{skip:'-z+z'})
  }
  for(const k of [0,2,3.5,5,7]){
    const p=hoop(k)
    w.box(F.TINT,[p[0],5.62,p[2]],[k===3.5?.05:.012,6.5,k===3.5?.012:.05],{skip:'-y+y'})
  }
  return w.parts()
}
// A straight flight from (-1.8,-2) to (1.8,2), with handrails.
export function flight(close){
  const w=new Work(),n=19,at=i=>[-1.8+3.6*i/n,-2+4*i/n]
  for(const s of [-1,1]){
    w.bar(F.OWN,flat(.012,.24),[-1.8,-2,s*.44],[1.8,2,s*.44])
    for(const h of [.55,1.05])w.tube(F.TINT,[-1.8,-2+h,s*.45],[1.8,2+h,s*.45],.022,{n:close?7:4})
    for(let i=0;i<=n;i+=close?4:6)w.tube(F.TINT,[...at(i),s*.45],[at(i)[0],at(i)[1]+1.05,s*.45],.02,{n:close?6:4})
  }
  for(let i=0;i<n;i++){
    const [x,y]=at(i+.5)
    w.box(F.GALVANISED,[x,y,0],[.25,.035,.86],{skip:'-z+z'})
    if(close)for(const d of [-.075,-.025,.025,.075])w.face(F.GAP,[[x+d-.012,y+.019,-.4],[x+d+.012,y+.019,-.4],[x+d+.012,y+.019,.4],[x+d-.012,y+.019,.4]],[0,1,0])
  }
  return w.parts()
}
