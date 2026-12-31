// NOTE FOR STRAND FERRY: a complete first version of the ferry, ready to take over.
// Copy it into your set (yield ferryHull, ferryCars, ferrySaloon, ferryBridge,
// ferryFunnel from it), give the parts in boats.js a `look`, and add the frames that
// stand at the end of src/game/ship-plan.js. ship-look.js and fleet-view.js do the
// rest. ferryCars+ has 43,000 triangles and should lose half of them.
import {Mesh,bar,sheet,steps,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {Build,F,TAU,bitts,can,chain,cube,disc,door,ladder,lampOf,letters,lifeRing,louvre,onWall,pipe,porthole,railing,rod,stairs,torus,turned,vent,windowOf} from './ships-kit.mjs'

// A double-ended harbour ferry: cars drive through on the main deck, people sit
// above them, and there is a wheelhouse for each way. The hull under it stays the
// oval of boats.js, the main deck flares out over it. Ship frame.
const both=[-1,1],{PI,sin,cos,abs,sign,max,min}=Math
const DECK=2.72
const power=(v,k)=>sign(v)*abs(v)**k
// The plan of the ship at the height y: an oval at the water, fuller at the deck.
const plan=(a,y)=>{
  const t=min(1,max(0,(y+.4)/2.7)),k=1-.36*t**1.5
  return [21.05*power(cos(a),k+(1-k)*.35),(5.22+.18*t)*power(sin(a),k)]
}
const around=n=>steps(0,TAU,n)
export function hull(fine){
  const b=new Build(fine),n=fine?120:44
  const side=(from,to,rows,lift=0)=>sheet(around(n),steps(from,to,rows),(a,y)=>{const [x,z]=plan(a,y),l=1+lift/Math.hypot(x*.25,z);return [x*(1+lift/21),y,z*l]},{h:.004,uv:(a,y,p)=>[p[0],p[1]]})
  b.add(F.OWN,side(-.8,2.3,fine?7:4))
  // The white band of the deck edge, and the bars that take the piers.
  b.add(F.WHITE,side(2.3,DECK,1,.12)).add(F.BLACK,side(2.02,2.3,1,.17),side(1.05,1.2,1,.09))
  const ring=(y,lift,fold)=>Array.from({length:n},(_,i)=>{const [x,z]=plan(TAU*i/n,y),q=unit(x*.06,0,z);return vertex([x+q[0]*lift,y,z+q[2]*lift],fold)})
  b.add(F.BLACK,sweep(ring(2.31,.06,[0,1,0]),[[-.14,0,0,1],[.14,0,0,1]],{closed:true}),sweep(ring(2.02,.08,[0,-1,0]),[[-.12,0,0,1],[.12,0,0,1]],{closed:true}))
  // The deck itself, rough and grey, with lanes for the cars.
  const m=new Mesh(),at=(x,z)=>vertex([x,DECK,z],[0,1,0],x,z),half=x=>5.36*(max(0,1-(abs(x)/21.12)**2.9))**.42,xs=steps(-21.1,21.1,fine?56:22)
  xs.forEach((x,i)=>{if(i){const w=xs[i-1];m.quad(at(w,half(w)),at(x,half(x)),at(x,-half(x)),at(w,-half(w)))}})
  b.add(F.GREY,m)
  for(const s of both){
    b.add(F.WHITE,...[-3.1,0,3.1].map(z=>cube(s*18.2,DECK+.006,z,3.4,.004,.1,'-y')))
    b.add(F.YELLOW,cube(s*16.2,DECK+.007,0,.35,.004,7.4,'-y'))
  }
  if(!fine)return b
  for(const s of both){
    // Portholes of the engine room, tyres for fenders, numbers of the draught.
    for(let i=-4;i<=4;i++){
      const x=i*3.1,z=5.3*(max(0,1-(x/21.05)**2))**.5
      b.take(porthole(.17),q=>q.turned(1,s>0?0:PI).moved(x,1.62,s*(z+.17)))
    }
    for(const x of [-15.2,-10.4,10.4,15.2]){
      const z=5.4*(max(0,1-(abs(x)/21.1)**2.5))**.45+.16
      b.add(F.TYRE,torus([x,1.32,s*z],.36,.13,'z',18,8)).add(F.ROPE,rod([x-.12,1.62,s*z],[x-.2,DECK-.02,s*(z-.02)],.016,4),rod([x+.12,1.62,s*z],[x+.2,DECK-.02,s*(z-.02)],.016,4))
    }
    // The shield and the screw at each end.
    b.add(F.BRASS,...[0,1,2,3].map(i=>cube(s*19.4,-.5,.5,.07,.6,.9).turned(0,i*PI/2+.4).moved(0,-.4,0)))
  }
  return b
}
// The car deck: two long walls with openings, a dark drive between them, and the
// passengers' deck on top. At both ends ramps, gates, chains and bollards.
export function cars(fine){
  const b=new Build(fine),y0=DECK,y1=5.38,L=15.5,W=4.6,high=y1-y0
  for(const s of both){
    b.add(F.WHITE,cube(0,(y0+y1)/2,s*(W-.12),2*L,high,.24,'-y'+(fine?'':'')))
    b.add(F.CREAM,cube(0,(y0+y1)/2,s*(W-.25),2*L-.1,high,.03,'-y+y-x+x'+(s>0?'+z':'-z')))
    const way=s>0?'+z':'-z'
    // Windows in the wall, a door to the stairs every now and then.
    for(let i=0;i<14;i++){
      const x=-L+1.6+i*2.17
      if(i===3||i===10){b.take(door({fine,color:F.OWN}),onWall(way,x,y0+1.05,s*W));continue}
      b.take(windowOf(1.25,.86,{fine,frame:F.WHITE,r:.2}),onWall(way,x,y0+1.62,s*W))
    }
    b.add(F.OWN,cube(0,y0+.45,s*(W+.012),2*L,.5,.02,s>0?'-z':'+z'))
    if(!fine)continue
    b.add(F.WHITE,rod([-L+.4,y0+1.02,s*(W+.1)],[L-.4,y0+1.02,s*(W+.1)],.02,5))
    for(const x of [-9.6,-1.2,7.6])b.take(lifeRing(),onWall(way,x+.34,y0+2.32,s*W))
    for(const x of [-12.9,-4.4,4.4,12.9])b.take(lampOf(),onWall(way,x,y1-.14,s*W))
    for(let x=-L+2.68;x<L-1;x+=4.34)b.add(F.WHITE,cube(x,(y0+y1)/2,s*(W+.02),.05,high,.04,s>0?'-z':'+z'))
    b.add(F.RED,cube(-6.9,y0+1.3,s*(W+.1),.5,.66,.2))
  }
  // Inside: a dark drive, ribs under the deck, pipes, the cars of today.
  b.add(F.GREY,cube(0,y1-.03,0,2*L,.05,2*W-.4,'+y')).add(F.GAP,cube(0,(y0+y1)/2,0,.1,high,2*W-.5,'-y+y'))
  for(const e of both){
    // The frame of the portal, painted like a barrier.
    b.add(F.WHITE,cube(e*L,y1-.28,0,.34,.56,2*W),...both.map(s=>cube(e*L,(y0+y1)/2,s*(W-.22),.34,high,.46,'-y')))
    b.add(F.YELLOW,cube(e*(L+.175),y1-.44,0,.01,.18,2*W-1,e>0?'-x':'+x'))
    if(!fine)continue
    for(let i=0;i<9;i++)b.add(F.BLACK,sweep([vertex([e*(L+.185),y1-.53,-3.7+i*.92],[e,0,0]),vertex([e*(L+.185),y1-.35,-3.5+i*.92],[e,0,0])],[[-.11,0,0,1],[.11,0,0,1]]))
    b.add(F.OWN,letters(e>0?'KEEP LEFT':'KEEP LEFT',.2,{lift:.012}).turned(1,e*PI/2).moved(e*(L+.18),y1-.15,0))
  }
  for(let x=-L+1.2;x<L;x+=fine?1.45:4.4)b.add(F.WHITE,cube(x,y1-.13,0,.09,.16,2*W-.5,'+y-z+z'))
  if(fine)for(const z of [-3.5,-1.2,1.3,3.4])b.add(z>0?F.RED:F.GALVANISED,rod([-L+.2,y1-.26,z],[L-.2,y1-.26,z],.045,6))
  for(const [x,z,c] of [[-12.4,-2.4,F.BLUE],[-12.1,2.3,F.GREY],[12.3,2.4,F.RED],[12,-2.3,F.SAND],[-7,-2.4,F.WHITE],[7,2.3,F.GREEN]])car(b,x,z,c,fine)
  ends(b,fine)
  // The deck above.
  b.add(F.GREY,cube(0,5.5,0,33,.25,9.8)).add(F.OWN,...both.map(s=>cube(0,5.5,s*4.915,33.06,.27,.03)),...both.map(e=>cube(e*16.515,5.5,0,.03,.27,9.86)))
  const t=5.63,z=4.78,x=16.35
  b.add(F.WHITE,railing([[-x,t,-z],[x,t,-z],[x,t,z],[-x,t,z]],{fine,closed:true,step:fine?1.36:3.3}))
  // Benches on the open ends, back to back, boxes for life jackets, ventilators.
  for(const e of both)for(const px of [13.4,15])for(const pz of [-2.6,0,2.6]){
    if(px>14&&!pz)continue
    bench(b,e*px,t,pz,fine)
  }
  if(fine)for(const e of both)for(const s of both){
    b.add(F.WHITE,cube(e*12.5,t+.28,s*3.1,.6,.56,1.1,'-y')).add(F.ORANGE,cube(e*12.5,t+.575,s*3.1,.66,.04,1.16))
    b.take(lifeRing(),m=>m.turned(1,e*PI/2).moved(e*16.4,t+.62,s*2.6))
    b.take(vent([e*12.7,t,s*4.2],{h:.95,r:.22}))
  }
  return b
}
function car(b,x,z,color,fine){
  const y=DECK
  b.add(color,cube(x,y+.62,z,4.3,.56,1.76,'-y'),cube(x-.15,y+1.36,z,2,.05,1.36))
  b.add(F.WINDOW,cube(x-.15,y+1.12,z,2.5,.46,1.5,'-y+y'))
  for(const e of both)for(const s of both)b.add(F.TYRE,can([x+e*1.35,y+.33,z+s*.82],.33,.2,fine?14:7,'z'))
  if(fine)for(const e of both)b.add(e>0?F.CLEAR:F.RED_LENS,...both.map(s=>cube(x+e*2.155,y+.7,z+s*.68,.02,.14,.34)))
}
// Rows of slats on two iron feet.
function bench(b,x,y,z,fine){
  if(!fine)return b.add(F.WOOD,cube(x,y+.44,z,.9,.06,1.9),cube(x,y+.7,z,.07,.46,1.9))
  for(const s of both){
    for(let i=0;i<4;i++)b.add(F.WOOD,cube(x+s*(.12+i*.1),y+.45,z,.085,.035,1.9))
    for(let i=0;i<3;i++)b.add(F.WOOD,cube(x+s*(.045+i*.012),y+.6+i*.12,z,.03,.095,1.9))
    for(const e of both)b.add(F.DARK_STEEL,rod([x+s*.4,y,z+e*.8],[x+s*.36,y+.43,z+e*.8],.022,5),rod([x,y+.42,z+e*.8],[x+s*.44,y+.42,z+e*.8],.022,5),cube(x+s*.4,y+.012,z+e*.8,.12,.024,.1,'-y'))
  }
  for(const e of both)b.add(F.DARK_STEEL,rod([x,y+.3,z+e*.8],[x,y+.93,z+e*.8],.022,5))
}
function ends(b,fine){
  for(const e of both){
    // The ramp, drawn up a little, on its hinge, with cleats across.
    const ramp=m=>m.turned(2,e*.10).moved(e*19.6,DECK+.12,0)
    b.add(F.DARK_STEEL,ramp(cube(0,0,0,3.1,.12,5.4)))
    if(fine)for(let i=0;i<9;i++)b.add(F.STEEL,ramp(cube(-1.3+i*.325,.075,0,.05,.03,5.2,'-y')))
    for(const s of both){
      const z=s*2.95
      b.add(F.OWN,cube(e*17.7,DECK+1.35,s*3.25,.34,2.7,.34,'-y')).add(F.WHITE,cube(e*17.7,DECK+2.76,s*3.25,.44,.12,.44))
      if(fine)b.add(F.DARK_STEEL,can([e*17.7,DECK+2.5,s*2.98],.17,.12,14,'z'),chain([e*17.78,DECK+2.45,z],[e*20.7,DECK+.42,z],{link:.24,r:.022,n:6}))
      else b.add(F.DARK_STEEL,rod([e*17.78,DECK+2.45,z],[e*20.7,DECK+.42,z],.04,3))
      b.add(F.WHITE,railing([[e*15.7,DECK,s*4.55],[e*17.6,DECK,s*4.05],[e*18.9,DECK,s*3.4]],{fine,step:fine?.95:1.9}))
      b.take(bitts([e*16.9,DECK,s*3.75],{fine,size:.72}))
      if(!fine)continue
      // A gate of lattice, folded back against the wall.
      for(let i=0;i<6;i++)b.add(F.YELLOW,rod([e*(15.75+i*.05),DECK+.1,s*(3.2+i*.16)],[e*(15.75+i*.05),DECK+1.35,s*(3.2+i*.16)],.016,4),rod([e*(15.75+i*.05),DECK+(i%2?.2:1.2),s*(3.2+i*.16)],[e*(15.8+i*.05),DECK+(i%2?1.2:.2),s*(3.36+i*.16)],.012,4))
      b.add(F.ROPE,...[0,1,2,3].map(i=>torus([e*17.6,DECK+.05+i*.07,s*4.0-s*.9],.27-i*.02,.036,'y',16,4)))
    }
    // Chains across the drive keep the cars on board.
    if(fine)for(const h of [.55,.9])for(const s of both)b.add(F.GALVANISED,chain([e*15.9,DECK+h,s*4.1],[e*15.95,DECK+h-.16,0],{link:.16,r:.013,n:6}))
  }
}
export function saloon(fine){
  const b=new Build(fine),y0=5.62,y1=8.04,L=12,W=3.8
  b.add(F.WHITE,cube(0,(y0+y1)/2,0,2*L,y1-y0,2*W,'-y+y'))
  for(const s of both){
    const way=s>0?'+z':'-z'
    for(let i=0;i<12;i++){
      const x=-L+1.1+i*1.98
      if(i===2||i===9)b.take(door({fine,color:F.OWN,wheel:false}),onWall(way,x,y0+1,s*W))
      else b.take(windowOf(1.42,1,{fine,frame:F.WHITE,r:.16}),onWall(way,x,y0+1.42,s*W))
    }
    for(const z of [-2.5,2.5])b.take(windowOf(1.3,1,{fine,frame:F.WHITE,r:.16}),onWall(s>0?'+x':'-x',s*L,y0+1.42,z))
    b.take(door({fine,color:F.OWN,wheel:false,w:1.1}),onWall(s>0?'+x':'-x',s*L,y0+1,0))
    b.add(F.OWN,cube(0,y0+.32,s*(W+.012),2*L,.3,.02,s>0?'-z':'+z'))
    // Rafts in their cradles on the roof, where boats.js has orange boxes.
    const x=s*4,z=3.2
    b.add(F.WHITE,can([x-1,8.72,z],.36,1.5,fine?16:8,'x'),can([x+.9,8.72,z],.36,1.5,fine?16:8,'x'))
    b.add(F.ORANGE,cube(0,8.62,-z+(s>0?0:0),5.6,.62,1.1))
    if(!fine)continue
    for(const dx of [-1.5,-.5,.4,1.4])b.add(F.BLACK,torus([x+dx,8.72,z],.365,.018,'x',16,4)).add(F.DARK_STEEL,cube(x+dx,8.36,z,.08,.2,.8))
    for(let i=0;i<8;i++)b.add(F.ROPE,rod([-2.7+i*.68,8.86,-z-.56],[-2.36+i*.68,8.68,-z-.57],.011,3),rod([-2.36+i*.68,8.68,-z-.57],[-2.02+i*.68,8.86,-z-.56],.011,3))
    b.add(F.WHITE,rod([-L+.3,y0+1,s*(W+.09)],[L-.3,y0+1,s*(W+.09)],.018,5))
    for(const px of [-7.4,0,7.4]){b.take(lampOf(),onWall(way,px,y1-.16,s*W))}
    b.take(lifeRing(),onWall(way,-.06,y0+1.5,s*(W+.02)))
    for(const px of [-11.7,11.7])b.add(F.WHITE,rod([px,y0,s*4.6],[px,y1+.02,s*4.1],.045,6))
    for(let px=-L;px<=L+.1;px+=4)b.add(F.WHITE,rod([px,y0,s*4.62],[px,y1,s*4.12],.04,6))
  }
  b.add(F.GREY,cube(0,8.15,0,26,.22,8.4)).add(F.OWN,...both.map(s=>cube(0,8.15,s*4.215,26.06,.24,.03)),...both.map(e=>cube(e*13.015,8.15,0,.03,.24,8.46)))
  b.add(F.WHITE,railing([[-12.8,8.26,-4.05],[12.8,8.26,-4.05],[12.8,8.26,4.05],[-12.8,8.26,4.05]],{fine,closed:true,step:fine?1.6:4.2,high:.95}))
  if(!fine)return b
  // Up from the deck below, and what a roof carries.
  b.add(F.WHITE,stairs([12.6,y0,-3.35],[14.9,3.1,-3.35],[0,0,1],{wide:.8}))
  for(const [x,z] of [[-6.4,-1.4],[-6.4,1.4],[6.4,-1.4],[6.4,1.4],[2.4,0]])b.take(vent([x,8.26,z],{h:.8,r:.26}))
  b.add(F.GALVANISED,cube(-2.9,8.6,0,1.5,.68,1.6)).take(louvre(1.2,.5),onWall('-x',-3.65,8.6,0)).take(louvre(1.2,.5),onWall('+z',-2.9,8.6,.8))
  b.add(F.WHITE,pipe([[-2.1,8.6,0],[-1.4,8.6,0],[-1.4,8.3,0]],.09,8))
  return b
}
// The wheelhouse at the +X end. The other one is the same, turned about.
export function bridge(fine){
  const b=new Build(fine),x=9.5,y0=8.24,y1=10.36,l=3.6,w=4.6,sill=y0+.98,head=y1-.14
  b.add(F.WHITE,cube(x,(y0+sill)/2,0,l,sill-y0,w,'-y'),cube(x,(head+y1)/2,0,l,y1-head,w,'-y+y')).add(F.PLASTIC,cube(x+l/2-.6,sill+.1,0,.6,.24,w-1.2)).add(F.GAP,cube(x-l/2+.5,(sill+head)/2,0,.04,head-sill,w-.2))
  const pane=(way,at,wide)=>{
    const [px,pz]=at
    b.add(F.WINDOW,onWall(way,px,(sill+head)/2,pz)(cube(0,0,-.03,wide-.08,head-sill,.02,'-z')))
    b.add(F.WHITE,onWall(way,px,(sill+head)/2,pz)(sweep([[-1,-1],[1,-1],[1,1],[-1,1]].map(([p,q])=>vertex([p*wide/2,q*(head-sill)/2,-.03],[0,0,1])),bar(.11,.05),{closed:true})))
  }
  for(let i=0;i<5;i++)pane('+x',[x+l/2,(i-2)*w/5],w/5)
  for(let i=0;i<3;i++)pane('-x',[x-l/2,(i-1)*w/3],w/3)
  for(const s of both)for(let i=0;i<4;i++)pane(s>0?'+z':'-z',[x-l/2+(i+.5)*l/4,s*w/2],l/4)
  b.add(F.GREY,cube(x+.1,y1+.06,0,l+.9,.12,w+.7)).add(F.OWN,cube(x+l/2+.55,y1+.02,0,.06,.24,w+.72),...both.map(s=>cube(x+.1,y1+.02,s*(w/2+.35),l+.9,.24,.05)))
  b.add(F.OWN,cube(x,y0+.5,0,l+.03,.22,w+.03,'-y+y'))
  if(!fine)return b
  for(const z of [-1.84,0,1.84])b.add(F.BLACK,rod([x+l/2+.07,head+.02,z-.2],[x+l/2+.05,sill+.2,z+.15],.012,4),rod([x+l/2+.08,sill+.55,z],[x+l/2+.06,sill+.06,z+.28],.015,4))
  // The wheel, the seat, screens; lamps, horn and a searchlight on the roof.
  b.add(F.WOOD,torus([x+l/2-.98,sill+.2,0],.34,.025,'x',20,5),...[0,1,2,3].map(i=>rod([x+l/2-.98,sill+.2+cos(i*PI/4)*.44,sin(i*PI/4)*.44],[x+l/2-.98,sill+.2-cos(i*PI/4)*.44,-sin(i*PI/4)*.44],.014,4)))
  for(const z of [-1.3,1.3])b.add(F.SCREEN,cube(x+l/2-.75,sill+.35,z,.04,.3,.5)).add(F.PLASTIC,cube(x+l/2-.71,sill+.35,z,.05,.36,.58))
  b.add(F.DARK_STEEL,rod([x+1.2,y1+.1,1.5],[x+1.2,y1+.42,1.5],.04,8)).add(F.WHITE,can([x+1.2,y1+.6,1.5],.22,.34,16,'x')).add(F.REFLECTOR,disc([x+1.38,y1+.6,1.5],.2,'x',16))
  b.add(F.BRASS,turned([[.04,-.4],[.06,0],[.16,.3]],[x+1.5,y1+.34,-1.2],12,'x')).add(F.STEEL,rod([x+1.2,y1+.1,-1.2],[x+1.2,y1+.3,-1.2],.03,6))
  b.add(F.WHITE,turned([[.2,0],[.24,.06],[.24,.3],[.16,.38]],[x-.4,y1+.5,0],14),cube(x-.4,y1+1,0,.18,.2,1.9),rod([x-.4,y1+.1,0],[x-.4,y1+.55,0],.09,10))
  for(const [z,c] of [[-2.55,F.RED_LENS],[2.55,F.GREEN]])b.add(F.BLACK,cube(x+.6,y1-.24,z*.97,.6,.34,.06)).add(c,can([x+.7,y1-.24,z*1.01],.07,.2,10))
  b.take(door({color:F.OWN,wheel:false,h:1.7}),onWall('-x',x-l/2,y0+.95,-1.55))
  b.add(F.WHITE,ladder([x-l/2-.1,y0,1.9],[x-l/2-.1,y1+.6,1.9],[0,0,1]),railing([[x-1.5,y1+.12,-2.4],[x-1.5,y1+.12,2.4]],{high:.6,step:1.2}))
  return b
}
export function funnel(fine){
  const b=new Build(fine),n=fine?28:12,y0=8.2
  const casing=(from,to,grow,rows=2)=>sheet(steps(0,TAU,n),steps(from,to,rows),(a,y)=>[power(sin(a),.7)*(1.2+grow),y,power(cos(a),.7)*(1+grow)])
  const lid=y=>{const m=new Mesh(),c=vertex([0,y,0],[0,1,0]),at=a=>vertex([power(sin(a),.7)*1.2,y,power(cos(a),.7)],[0,1,0]);for(let i=0;i<n;i++)m.tri(c,at(TAU*i/n),at(TAU*(i+1)/n));return m}
  b.add(F.OWN,casing(y0,12.15,0,3)).add(F.WHITE,casing(10.2,10.95,.025,1)).add(F.BLACK,casing(11.7,12.22,.04,1),lid(12.18))
  for(const [x,z,r,h] of [[.5,.35,.2,.6],[.5,-.35,.2,.6],[-.45,0,.28,.75]])b.add(F.DARK_STEEL,turned([[r,0],[r,h],[r,h],[r*.82,h]],[x,12.15,z],fine?12:6)).add(F.GAP,disc([x,12.1+h,z],r*.85,'y',fine?12:6))
  // The mast stands behind the forward wheelhouse, with yard, lamps and flags.
  b.add(F.WHITE,rod([6.9,8.2,0],[6.9,14.8,0],.085,fine?10:4,true,.045),rod([6.9,13.2,-1.3],[6.9,13.2,1.3],.035,fine?6:3))
  for(const s of both)b.add(F.WHITE,rod([5.7,8.25,s*.9],[6.85,11.2,s*.05],.045,fine?7:3))
  if(!fine)return b
  for(const s of both){
    b.take(louvre(1.2,.9),onWall(s>0?'+z':'-z',0,9.3,s*.99))
    b.add(F.OWN,letters('BHL',.42,{lift:.02,weight:.19}).turned(1,s>0?0:PI).moved(0,10.57,s*1.02))
    b.add(F.STEEL,rod([6.9,13.2,s*1.2],[5.9,8.6,s*1.7],.006,3),rod([s*1.1,11.6,.4],[s*2.6,8.3,1.6],.01,3))
    b.add(F.STEEL,torus([0,10.17,0],1.12,.02,'y',24,4))
  }
  for(const [y,c] of [[14.86,F.LAMP],[12.2,F.LAMP],[13.9,F.RED_LENS]])b.add(c,can([7.05,y,0],.06,.14,8)).add(F.BLACK,can([7.05,y+.1,0],.085,.04,8),cube(6.98,y-.08,0,.2,.02,.12))
  b.add(F.WHITE,ladder([-1.3,8.3,0],[-1.3,12.4,0],[0,0,1],{wide:.36}))
  for(const way of [1,-1])b.add(F.BLUE,sheet(steps(0,1,8),steps(0,1,2),(u,v)=>[6.82-u*.9,12.9-v*.55-u*u*.18,1.05+sin(u*6+v)*.07],{flip:way<0}))
  return b
}
