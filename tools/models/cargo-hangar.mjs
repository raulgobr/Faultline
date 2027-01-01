import {F,TAU,beam,bolt,box,face,hose,model,rod,slab,steps,turnedX,turnedY,turnedZ} from './cargo-kit.mjs'
import {girder,ribbed} from './airport-hangar.mjs'
import {bottle,duct,fit,flash,ladder,leaf,louvre,panel,pipe,reel,shade as lampShade,spot,tray} from './cargo-bits.mjs'

// The hangars for large aircraft, 90 m wide, 19 m high at the eaves and 28 m at the
// crown. A bay is 12 m long: two walls and three pieces of an arched roof on one deep
// truss. All stand on y=0, the roof on the height of the eaves.
const {PI,sin,cos,abs,min}=Math,SIDES=[1,-1]
const HALF=45,RISE=9,EAVES=19
const high=x=>RISE*(1-(x/HALF)**2)
const slope=x=>{const d=-2*RISE*x/HALF**2,l=Math.hypot(1,d);return [-d/l,1/l]}
const outX=(x0,s)=>[([u,d],y)=>[x0+s*d,y,u],(a,b)=>[s*b,0,a]]
const outZ=(z0,s)=>[([u,d],y)=>[u,y,z0+s*d],(a,b)=>[a,0,s*b]]
const stripes=(m,make,n)=>{for(let i=0;i<n;i++)m.put(i%2?F.BLACK:F.YELLOW,make(i))}

// ---- twelve metres of the side wall, the outside towards +X ----
function wall(fine){
  const m=model(),L=6,sheet=(y0,y1)=>m.put(F.TINT,ribbed(...outX(.3,1),-L,L,y0,y1,fine,.5,.09))
  m.put(F.CONCRETE,box(-.4,.45,0,1.3,-L,L))
  sheet(1.3,9.4);sheet(12.4,19)
  m.put(F.CREAM,ribbed(...outX(.1,-1),-L,L,1.3,9.4,false),ribbed(...outX(.1,-1),-L,L,12.4,19,false))
  m.put(F.WINDOW,box(.12,.24,9.5,12.3,-L,L,'z-z+'))
  for(let i=0;i<=(fine?8:4);i++){const z=-L+12*i/(fine?8:4);m.put(F.DARK_STEEL,box(.02,.36,9.4,12.4,z-.05,z+.05))}
  for(const y of [9.45,...fine?[10.9]:[],12.35])m.put(F.DARK_STEEL,box(.02,.4,y-.07,y+.07,-L,L))
  // A lattice column carries the truss, girts hold the sheet.
  for(const x of [-.25,-1.05])m.put(F.DARK_STEEL,box(x-.09,x+.09,0,19,-.28,.28))
  for(let i=0;i<(fine?12:6);i++){const h=18.6/(fine?12:6),y=.2+i*h;m.put(F.DARK_STEEL,beam([-.25,y,0],[-1.05,y+h/2,0],.09,.09,false),beam([-1.05,y+h/2,0],[-.25,y+h,0],.09,.09,false))}
  for(const y of [2.6,5.2,7.8,14.2,16.6])m.put(F.GALVANISED,box(-.18,.1,y-.11,y+.11,-L,L))
  m.put(F.DARK_STEEL,...girder([-.6,18.75,-L],[-.6,18.75,L],.5,.5)).put(F.GALVANISED,rod([.55,18.9,-L],[.55,18.9,L],.16,fine?12:6))
  if(!fine)return m
  for(const z of [-3.4,3.4]){
    m.put(F.GALVANISED,rod([.47,.3,z],[.47,18.8,z],.075,10));for(const y of [2,6.5,14,17.5])m.put(F.STEEL,box(.3,.56,y-.03,y+.03,z-.11,z+.11))
    fit(m,[.38,7.6,z+1.4],[1,0,0],lampShade(.3));fit(m,[.38,4.2,z-1],[1,0,0],louvre(1.8,1.2))
  }
  for(const s of SIDES)m.put(F.STEEL,rod([-.5,1.6,s*.4],[-.5,9.2,s*5.7],.022,6),rod([-.5,9.2,s*.4],[-.5,1.6,s*5.7],.022,6))
  // Along the inside: pipes, a tray of cables, hoses, a board with a plug for every tool.
  m.add(pipe([-.32,6.6,-L],[-.32,6.6,L],.08,F.RED),pipe([-.3,6.15,-L],[-.3,6.15,L],.05,F.BLUE),tray([-.4,7.2,-L],[-.4,7.2,L]))
  fit(m,[-.38,1.6,3.1],[-1,0,0],reel(.36));fit(m,[-.38,1.6,4],[-1,0,0],reel(.3));fit(m,[-.38,.5,2.3],[-1,0,0],bottle(.62));fit(m,[-.38,1.8,-2.5],[-1,0,0],panel(.6,.8));fit(m,[-.2,4.4,-3.2],[-1,0,0],spot())
  m.put(F.GREY,slab(-.62,-.4,1,2.4,-4.6,-3.4,.02)).put(F.YELLOW,box(-.63,-.62,1.9,2.2,-4.2,-3.8),box(-1.2,-1.14,0,2,-.36,.36)).put(F.GAP,box(-.624,-.62,1.02,2.38,-4.006,-3.994))
  stripes(m,i=>box(-1.22,-1.2,.05+i*.24,.29+i*.24,-.36,.36),8)
  for(const z of [-.4,.4])for(const x of [-1.2,-.1])m.put(F.STEEL,bolt([x,1.31,z*.6],[0,1,0],.05,.05))
  m.put(F.STEEL,box(-1.35,.05,1.28,1.33,-.42,.42))
  return m
}

// ---- a piece of the roof between two places across the hangar ----
const DEEP=2.5
const deep=x=>abs(x)<30?DEEP:DEEP-(abs(x)-30)/15*1.7
function roof(x0,x1,fine){
  const m=model(),us=steps(x0,x1,fine?10:5),light=x=>{const a=abs((x-x0)/(x1-x0)-.5);return a<.35}
  const skin=(a,b,z0,z1,lift,up,finish)=>{
    const p=(x,z)=>[x,high(x)+lift,z],[nx,ny]=slope((a+b)/2),k=up?1:-1
    m.put(finish,face([p(a,z0),p(b,z0),p(b,z1),p(a,z1)],[nx*k,ny*k,0]))
  }
  for(let i=1;i<us.length;i++){
    const [a,b]=[us[i-1],us[i]],open=light((a+b)/2)
    for(const [z0,z1,glass] of [[-6,-3.9],[-3.9,-2.5,true],[-2.5,2.5],[2.5,3.9,true],[3.9,6]]){
      if(glass&&open){if(fine)skin(a,b,z0,z1,.2,true,F.CLEAR);continue}
      skin(a,b,z0,z1,.16,true,F.TINT);skin(a,b,z0,z1,0,false,F.CREAM)
    }
    if(open)for(const z of [-3.9,-2.5,2.5,3.9])m.put(F.ALUMINIUM,beam([a,high(a)+.1,z],[b,high(b)+.1,z],.1,.34,false))
    if(open&&fine)for(const z of [-3.2,3.2])m.put(F.ALUMINIUM,beam([a,high(a)+.14,z-.7],[a,high(a)+.14,z+.7],.06,.1,false))
    if(fine)for(let z=-5.75;z<6;z+=.75)if(!open||abs(abs(z)-3.2)>.75)m.put(F.TINT,beam([a,high(a)+.2,z],[b,high(b)+.2,z],.035,.08,false))
  }
  for(const s of SIDES)m.put(F.TINT,...us.slice(1).map((b,i)=>face([[us[i],high(us[i]),s*6],[b,high(b),s*6],[b,high(b)+.16,s*6],[us[i],high(us[i])+.16,s*6]],[0,0,s])))
  // The truss: two chords and the bars between them.
  const n=fine?10:6,tops=steps(x0,x1,n)
  for(let i=1;i<=n;i++){
    const [a,b]=[tops[i-1],tops[i]],c=(a+b)/2,top=x=>[x,high(x)-.2,0],low=x=>[x,high(x)-deep(x),0],t=fine?.13:.15
    m.put(F.DARK_STEEL,beam(top(a),top(b),.32,.24,false),beam(low(a),low(b),.3,.22,false),beam(low(a),top(c),t,t,false),beam(top(c),low(b),t,t,false))
  }
  for(const x of steps(x0,x1,fine?10:5).slice(0,-1).map(x=>x+(x1-x0)/(fine?20:10)))m.put(F.GALVANISED,beam([x,high(x)-.12,-6],[x,high(x)-.12,6],.12,.22,false))
  const mid=(x0+x1)/2
  // Broad lamps in troughs, a pipe with sprinklers, fans on the ridge.
  for(const x of [mid-7.5,mid+7.5])m.put(F.GREY,box(x-1.3,x+1.3,high(x)-deep(x)-.18,high(x)-deep(x)-.06,-.9,.9))
  if(x0<0)m.put(F.GALVANISED,slab(-1.4,1.4,RISE+.1,RISE+.7,-4.6,4.6,.05))
  if(!fine)return m
  for(const s of SIDES)m.put(F.STEEL,rod([x0+1,high(x0+1)-.4,s*.3],[mid,high(mid)-.4,s*5.9],.025,5),rod([x1-1,high(x1-1)-.4,s*.3],[mid,high(mid)-.4,s*5.9],.025,5))
  const y=high(mid+4)-1.1
  m.add(pipe([mid+4,y,-6],[mid+4,y,6],.08,F.RED),tray([mid-3.5,high(mid-3.5)-1.3,-6],[mid-3.5,high(mid-3.5)-1.3,6],.5),duct([mid+8.6,high(mid+8.6)-1.2,-6],[mid+8.6,high(mid+8.6)-1.2,6],.45))
  for(const z of [-4.5,-1.5,1.5,4.5])m.put(F.BRASS,rod([mid+4,y,z],[mid+4,y-.22,z],.022,6),turnedY([[y-.25,.07],[y-.23,.07]],10).moved(mid+4,0,z))
  for(const s of x0<0?SIDES:[])for(let i=0;i<4;i++)m.put(F.GAP,box(s*1.4-.004,s*1.4+.004,RISE+.2+i*.11,RISE+.26+i*.11,-4.4,4.4))
  return m
}

// ---- a leaf of the door, 11 m wide, its front towards +Z ----
function door(fine){
  const m=model(),W=5.5,H=19.2
  for(const s of SIDES)m.put(F.OWN,ribbed(...outZ(s*.14,s),-W+.15,W-.15,.6,8.2,fine,.42,.07),ribbed(...outZ(s*.14,s),-W+.15,W-.15,11.2,H,fine,.42,.07))
  m.put(F.WINDOW,box(-W,W,8.2,11.2,-.05,.05,'y-y+'))
  for(const x of [-W+.1,0,W-.1])m.put(F.DARK_STEEL,box(x-.11,x+.11,.1,H,-.24,.24))
  for(const y of [.5,4.3,8.15,11.25,15.2,H-.1])m.put(F.DARK_STEEL,box(-W,W,y-.13,y+.13,-.24,.24))
  for(let i=1;i<(fine?10:5);i++){const x=-W+11*i/(fine?10:5);m.put(F.DARK_STEEL,box(x-.045,x+.045,8.2,11.2,-.12,.12))}
  stripes(m,i=>box(-W+i*1.1,-W+1.1+i*1.1,.42,.98,.22,.25),10)
  if(!fine)return m
  m.put(F.DARK_STEEL,box(-W,W,9.65,9.75,-.12,.12)).put(F.RUBBER,box(W-.02,W+.08,.1,H,-.14,.14),box(-W,W,.03,.4,.2,.23))
  for(const x of [-4.2,-1.4,1.4,4.2])m.put(F.STEEL,turnedZ([[-.08,0],[-.08,.26],[-.05,.3],[.05,.3],[.08,.26],[.08,0]],22).moved(x,.3,0)).put(F.YELLOW,box(x-.42,x+.42,.36,.6,-.2,-.12),box(x-.42,x+.42,.36,.6,.12,.2))
  // A way in for people, a motor with its warning lamp, a mirror for whoever drives it.
  m.put(F.DARK_STEEL,box(2,2.08,.62,3,.2,.26),box(3.12,3.2,.62,3,.2,.26),box(2,3.2,2.92,3,.2,.26)).put(F.YELLOW,box(2.08,3.12,.62,2.92,.19,.23)).put(F.WINDOW,box(2.35,2.85,1.7,2.6,.23,.236)).put(F.STEEL,box(2.16,2.3,1.6,1.65,.23,.29))
  m.put(F.GREY,slab(-4.7,-3.7,1.1,2.1,.2,.62,.04)).put(F.GAP,...[0,1,2,3].map(i=>box(-4.6,-3.8,1.25+i*.14,1.31+i*.14,.62,.623)))
  m.add(flash().moved(-4.2,2.1,.4));fit(m,[4.9,.6,.22],[0,0,1],ladder(7.4,{cage:false,stand:.16}))
  return m
}

// ---- a third of the back wall, the inside towards +Z ----
function back(fine){
  const m=model(),W=15,G=3.6
  const sheet=(a,b,y0,y1)=>m.put(F.TINT,ribbed(...outZ(-.3,-1),a,b,y0,y1,fine,.5,.09)).put(F.CREAM,ribbed(...outZ(0,1),a,b,y0,y1,false))
  for(const s of SIDES)m.put(F.CONCRETE,box(s>0?G:-W,s>0?W:-G,0,1.3,-.45,.35))
  sheet(-W,-G,1.3,11);sheet(G,W,1.3,11);sheet(-G,G,6.4,11);sheet(-W,W,14,19)
  m.put(F.WINDOW,box(-W,W,11,14,-.2,-.08,'x-x+'))
  for(let i=0;i<=(fine?16:8);i++){const x=-W+30*i/(fine?16:8);m.put(F.DARK_STEEL,box(x-.05,x+.05,11,14,-.4,.1))}
  for(const y of [11,...fine?[12.5]:[],14])m.put(F.DARK_STEEL,box(-W,W,y-.07,y+.07,-.42,.1))
  // The gate for goods, shut, with its frame.
  for(let i=0;i<(fine?22:8);i++){const n=fine?22:8,h=6.3/n,y=.05+i*h;for(const s of SIDES)m.put(F.ALUMINIUM,face([[-G,y,s*.05],[G,y,s*.05],[G,y+h*.8,s*.13],[-G,y+h*.8,s*.13]],[0,.2,s]),face([[-G,y+h*.8,s*.13],[G,y+h*.8,s*.13],[G,y+h,s*.05],[-G,y+h,s*.05]],[0,1,s*.4]))}
  for(const s of SIDES)m.put(F.DARK_STEEL,box(s*(G+.12)-.14,s*(G+.12)+.14,0,6.4,-.44,.3))
  m.put(F.DARK_STEEL,box(-G-.26,G+.26,6.3,6.62,-.44,.3),...[-14.6,-9,9,14.6].flatMap(x=>[box(x-.24,x+.24,0,19,.2,.34),box(x-.24,x+.24,0,19,.86,1),box(x-.06,x+.06,0,19,.34,.86)]))
  for(const y of [3.4,8.6,16])m.put(F.GALVANISED,box(-W,W,y-.1,y+.1,.02,.2))
  if(!fine)return m
  m.add(tray([-W,7.6,.55],[W,7.6,.55]),pipe([-W,7,.5],[W,7,.5],.08,F.RED,5)).put(F.BLACK,rod([0,9.2,.16],[0,9.2,.26],.74,28)).put(F.WHITE,rod([0,9.2,.26],[0,9.2,.27],.68,28)).put(F.BLACK,box(-.02,.02,9.2,9.72,.27,.28),box(0,.36,9.18,9.22,.27,.28),...[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>{const a=i/12*TAU;return beam([sin(a)*.54,9.2+cos(a)*.54,.274],[sin(a)*.63,9.2+cos(a)*.63,.274],.03,.01,false)}))
  for(const x of [-12,-6.4,6.4,12]){fit(m,[x,8.2,-.38],[0,0,-1],lampShade(.3));fit(m,[x,5,.02],[0,0,1],spot())}
  for(const x of [-12.4,-5.4,5.4]){fit(m,[x,0,.35],[0,0,1],leaf());fit(m,[x+.95,.4,.3],[0,0,1],bottle())}
  return m
}

// ---- the triangle above the door and the back wall ----
function gable(x0,x1,fine){
  const m=model(),us=steps(x0,x1,fine?20:10),mid=x0+x1===0,glass=x=>mid&&abs(x)<13.4
  for(let i=1;i<us.length;i++){
    const [a,b]=[us[i-1],us[i]],lit=glass((a+b)/2)
    for(const s of SIDES)for(const [y0,y1] of lit?[[0,2],[6.2,99]]:[[0,99]]){
      const top=x=>min(y1,high(x)+.1)
      if(top(a)<=y0&&top(b)<=y0)continue
      const p=[[a,y0,s*.18],[b,y0,s*.18],[b,top(b),s*.18],[a,top(a),s*.18]]
      m.put(s>0?F.TINT:F.CREAM,face(p,[0,0,s]))
      if(fine&&s>0)m.put(F.TINT,box(a-.05,a+.05,y0,top(a)-.05,.18,.25))
    }
    if(lit)m.put(F.WINDOW,box(a,b,2,6.2,-.06,.06,'x-x+y-y+')).put(F.DARK_STEEL,box(a-.05,a+.05,2,6.2,-.16,.22))
    m.put(F.ALUMINIUM,beam([a,high(a)+.16,.1],[b,high(b)+.16,.1],.9,.24,false))
  }
  if(mid)for(const y of [2,4.1,6.2])m.put(F.DARK_STEEL,box(-13.5,13.5,y-.08,y+.08,-.18,.26))
  for(const x of steps(x0,x1,fine?5:3))if(high(x)>.6)m.put(F.DARK_STEEL,box(x-.16,x+.16,0,high(x)-.1,-.5,-.18))
  return m
}

// ---- the box girder over the door with the three rails below it ----
function head(fine){
  const m=model(),W=45,n=fine?30:15
  for(const z of [-1.7,1.7])for(const y of [-.9,1])m.put(F.DARK_STEEL,box(-W,W,y-.14,y+.14,z-.16,z+.16))
  for(let i=0;i<n;i++){
    const a=-W+90*i/n,b=a+90/n
    for(const z of [-1.7,1.7])m.put(F.DARK_STEEL,beam([a,-.9,z],[(a+b)/2,1,z],.14,.14,false),beam([(a+b)/2,1,z],[b,-.9,z],.14,.14,false))
    m.put(F.DARK_STEEL,beam([a,-.9,-1.7],[b,-.9,1.7],.12,.12,false),beam([a,1,-1.7],[a,1,1.7],.12,.12,false))
  }
  for(const z of [-1.1,0,1.1])m.put(F.STEEL,box(-W,W,-1.26,-1.04,z-.09,z+.09))
  if(fine)m.put(F.GALVANISED,box(-W,W,1.14,1.2,-.5,.5)).put(F.YELLOW,...[1.6,2.1].map(y=>rod([-W,y,.5],[W,y,.5],.025,5)),...steps(-W,W,40).map(x=>rod([x,1.2,.5],[x,2.1,.5],.025,5)))
  return m
}

// ---- the crane under the roof, it runs across the hangar ----
function crane(fine){
  const m=model(),W=21.5
  for(const z of [-1.5,1.5])m.put(F.YELLOW,slab(-W,W,-1.3,-.1,z-.28,z+.28,fine?.04:.01)).put(F.STEEL,box(-W,W,-.1,.02,z-.05,z+.05))
  for(const s of SIDES)m.put(F.YELLOW,slab(s*W-.5,s*W+.5,-1.1,-.2,-2.4,2.4,.05)).put(F.DARK_STEEL,...[-1.9,1.9].map(z=>turnedZ([[-.2,0],[-.2,.34],[.2,.34],[.2,0]],16).moved(s*W,.02,z)))
  // The trolley with its drum, ropes, the block and the hook.
  const x=4
  m.put(F.ORANGE,slab(x-1.4,x+1.4,.02,.7,-1.9,1.9,.05)).put(F.DARK_STEEL,turnedX([[-1.1,0],[-1.1,.4],[1.1,.4],[1.1,0]],fine?20:10).moved(x,-.05,0)).put(F.YELLOW,slab(x-.45,x+.45,-2.7,-2.05,-.3,.3,.06))
  for(const s of SIDES)m.put(F.STEEL,rod([x+s*.3,-.1,0],[x+s*.3,-2.1,0],.022,5))
  m.put(F.DARK_STEEL,hose([[x,-2.7,0],[x,-2.95,0],[x+.17,-3.1,0],[x+.13,-3.32,0],[x-.08,-3.34,0],[x-.18,-3.18,0]],.055,fine?8:5))
  if(!fine)return m
  for(const z of [-1.5,1.5])for(let i=0;i<16;i++)m.put(F.YELLOW,box(-20+i*2.66-.03,-20+i*2.66+.03,-1.24,-.16,z-.33,z+.33))
  m.put(F.GREY,slab(x-1.2,x-.2,.7,1.2,-1.5,-.4,.03)).put(F.RED_LENS,turnedY([[.7,.1],[.9,.1],[.95,0]],12).moved(x+.9,0,1.4)).put(F.BLACK,hose(steps(0,1,10).map(t=>[-W+(x+W)*t,-.3-Math.abs(sin(t*PI*4))*.5,1.95]),.025,5))
  stripes(m,i=>box(x-.46,x+.46,-2.66+i*.15,-2.51+i*.15,-.305,.305),4)
  return m
}

export function* hangars(){
  for(const fine of [true,false]){
    const plus=fine?'+':'',shade=fine?{reach:1,strength:.7}:false
    yield {name:'bigWall'+plus,model:wall(fine),shade}
    yield {name:'bigMid'+plus,model:roof(-15,15,fine),shade:false}
    yield {name:'bigSide'+plus,model:roof(15,45,fine),shade:false}
    yield {name:'bigDoor'+plus,model:door(fine),shade}
    yield {name:'bigBack'+plus,model:back(fine),shade}
    yield {name:'bigGableMid'+plus,model:gable(-15,15,fine),shade:false}
    yield {name:'bigGableSide'+plus,model:gable(15,45,fine),shade:false}
    yield {name:'bigGableLeft'+plus,model:gable(-45,-15,fine),shade:false}
    yield {name:'bigHead'+plus,model:head(fine),shade:false}
    yield {name:'bigCrane'+plus,model:crane(fine),shade:false}
  }
}
export {high,EAVES}
