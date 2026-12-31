import * as kit from './kit.mjs'
import {F,beam,box,face,model,rod,slab,turnedY,turnedZ} from './airport-kit.mjs'
import {girder,pieces,ribbed} from './airport-hangar.mjs'

// The freight shed, the fire station, the mirror of the radar and the lamps along the
// runway. Walls stand on y=0 with their outside towards -Z or +Z, as each line says.
const {PI,cos,sin}=Math,SIDES=[1,-1]
const flat=(z0,s)=>[([u,d],y)=>[u,y,z0+s*d],(a,b)=>[a,0,s*b]]
const numbers=(m,x,y,z,s)=>m.put(F.YELLOW,slab(x-.34,x+.34,y-.3,y+.3,z-.012,z+.012,.008)).put(F.BLACK,box(x-.05,x+.05,y-.2,y+.2,z+s*.013-.002,z+s*.013+.002))

// ---- one bay of the shed towards the street, 11 m wide, outside towards -Z ----
function dockWall(fine){
  const m=model(),W=5.5,D=2.3,sheet=(a,b,y0,y1)=>{for(const s of SIDES)m.put(F.TINT,ribbed(...flat(s*.08,s),a,b,y0,y1,fine))}
  sheet(-W,-D-.15,1,8);sheet(D+.15,W,1,8);sheet(-D-.15,D+.15,3.95,8)
  for(const s of SIDES)m.put(F.CONCRETE,box(s>0?D:-W,s>0?W:-D,0,1,-.25,.25)).put(F.DARK_STEEL,box(s*(D+.08)-.1,s*(D+.08)+.1,0,3.95,-.22,.2))
  m.put(F.DARK_STEEL,box(-D-.18,D+.18,3.75,3.98,-.22,.2)).put(F.CONCRETE,box(-D,D,0,.1,-.25,.25))
  // A shutter of narrow slats, a canopy on struts above it.
  const n=fine?22:6
  for(let i=0;i<n;i++){const y=.1+3.65*i/n,h=3.65/n;m.put(F.ALUMINIUM,face([[-D,y,-.02],[D,y,-.02],[D,y+h*.86,-.075],[-D,y+h*.86,-.075]],[0,-.2,-1]),face([[-D,y+h*.86,-.075],[D,y+h*.86,-.075],[D,y+h,-.02],[-D,y+h,-.02]],[0,.8,-.5]),face([[-D,y,.02],[D,y,.02],[D,y+h,.02],[-D,y+h,.02]],[0,0,1]))}
  m.put(F.ORANGE,slab(-2.7,2.7,4.12,4.24,-1.15,-.05,.02)).put(F.DARK_STEEL,...[-2.5,0,2.5].flatMap(x=>[beam([x,4.08,-1.08],[x,4.08,-.1],.07,.09),beam([x,4.05,-.95],[x,3.45,-.14].map((v,i)=>i===1?4.75:v),.05,.05)]))
  if(!fine)return m
  for(const s of SIDES){
    m.put(F.RUBBER,box(s*1.35-.14,s*1.35+.14,.55,1.15,-.42,-.25),slab(s*(D+.32)-.2,s*(D+.32)+.2,1.05,3.9,-.5,-.23,.05)).put(F.YELLOW,rod([s*(D+.75),0,-.85],[s*(D+.75),1.05,-.85],.09,14)).put(F.BLACK,rod([s*(D+.75),.35,-.85],[s*(D+.75),.55,-.85],.092,14),rod([s*(D+.75),.75,-.85],[s*(D+.75),.92,-.85],.092,14))
    m.put(F.GALVANISED,rod([s*5.2,.25,-.3],[s*5.2,8,-.3],.055,10),...[1.6,4.4,7].map(y=>box(s*5.2-.08,s*5.2+.08,y-.02,y+.02,-.36,-.08)))
  }
  m.put(F.RUBBER,slab(-D-.5,D+.5,3.55,3.98,-.5,-.23,.05)).put(F.STEEL,box(-1.1,1.1,1.02,1.08,-.32,.6))
  pieces(m,kit.wallLamp({kind:'barn',size:.4,lit:true,at:[-3.6,5.2,-.14],out:[0,0,-1]}),kit.louvre({w:1.2,h:.8,at:[3.9,6.3,-.15],out:[0,0,-1]}),kit.wallLamp({kind:'bulkhead',size:.2,lit:true,at:[3.3,2.3,-.14],out:[0,0,-1]}))
  m.put(F.GREY,slab(-3.5,-3.1,1.3,1.8,-.3,-.14,.015)).put(F.RED,turnedZ([[-.33,0],[-.325,.035],[-.3,.04]],12).moved(-3.3,1.62,0)).put(F.GREEN,turnedZ([[-.33,0],[-.325,.03],[-.3,.035]],12).moved(-3.3,1.45,0))
  numbers(m,0,4.75,-.15,-1)
  m.put(F.DARK_STEEL,...[-5.3,5.3].flatMap(x=>girder([x,0,.34],[x,7.9,.34],.24,.34)))
  return m
}
// The other side: a wide opening between two piers, outside towards +Z.
function openFront(fine){
  const m=model()
  for(const s of SIDES){
    const a=s>0?4.1:-5.5,b=s>0?5.5:-4.1
    m.put(F.TINT,ribbed(...flat(.2,1),a,b,.5,6,fine,.28),ribbed(...flat(-.2,-1),a,b,.5,6,fine,.28)).put(F.CONCRETE,box(a,b,0,.5,-.3,.3)).put(F.DARK_STEEL,box(s*4.05-.09,s*4.05+.09,0,6,-.28,.28))
    if(!fine)continue
    m.put(F.YELLOW,rod([s*4,0,.75],[s*4,1.1,.75],.11,16),slab(s*4.05-.12,s*4.05+.12,.05,1.3,.28,.34,.01)).put(F.BLACK,...[0,1,2].map(i=>box(s*4.05-.121,s*4.05+.121,.15+i*.4,.35+i*.4,.3,.342)),rod([s*4,.45,.75],[s*4,.7,.75],.112,16))
    m.put(F.STEEL,box(s*3.93-.03,s*3.93+.03,.1,5.6,-.06,.06))
  }
  m.put(F.OWN,box(-5.5,5.5,6,8,-.24,.24)).put(F.GALVANISED,rod([-3.95,5.62,-.14],[3.95,5.62,-.14],.34,fine?18:8)).put(F.ALUMINIUM,box(-3.9,3.9,5.05,5.3,-.05,.03))
  if(!fine)return m
  for(let x=-5.5;x<5.6;x+=1.1)m.put(F.GAP,box(x-.01,x+.01,6,8,.24,.244))
  m.put(F.OWN,box(-5.5,5.5,7.92,8.04,.2,.32),box(-5.5,5.5,5.98,6.1,.2,.3)).put(F.RUBBER,box(-3.9,3.9,4.98,5.06,-.05,.03))
  for(let i=0;i<5;i++)m.put(F.GAP,box(-3.9,3.9,5.08+i*.045,5.085+i*.045,.03,.033))
  numbers(m,-4.8,4.6,.27,1)
  pieces(m,kit.wallLamp({kind:'barn',size:.42,lit:true,at:[-4.8,5.4,.26],out:[0,0,1]}),kit.wallLamp({kind:'barn',size:.42,lit:true,at:[4.8,5.4,.26],out:[0,0,1]}))
  return m
}
// A slanting plate with a row of windows at its high side, on three trusses.
function toothRoof(fine){
  const m=model(),W=5.6,L=12.8,rise=x=>1.05+x*Math.tan(.2)
  m.put(F.TINT,face([[-W,rise(-W)+.1,-L],[W,rise(W)+.1,-L],[W,rise(W)+.1,L],[-W,rise(-W)+.1,L]],[-.2,1,0]),face([[-W,rise(-W)-.06,-L],[W,rise(W)-.06,-L],[W,rise(W)-.06,L],[-W,rise(-W)-.06,L]],[.2,-1,0]))
  for(const s of SIDES)m.put(F.ALUMINIUM,face([[-W,rise(-W)-.06,s*L],[W,rise(W)-.06,s*L],[W,rise(W)+.12,s*L],[-W,rise(-W)+.12,s*L]],[0,0,s]))
  m.put(F.WINDOW,box(5.36,5.42,.18,2.05,-12.4,12.4))
  for(let i=0;i<=(fine?16:8);i++){const z=-12.4+24.8*i/(fine?16:8);m.put(F.DARK_STEEL,box(5.3,5.48,.1,2.1,z-.04,z+.04))}
  m.put(F.DARK_STEEL,box(5.28,5.5,.06,.18,-12.5,12.5),box(5.28,5.5,2.03,2.14,-12.5,12.5))
  for(const z of [-8,0,8]){
    m.put(F.DARK_STEEL,...girder([-5.5,-.1,z],[5.5,-.1,z],.2,.3))
    for(let i=0;i<5;i++){const a=-4.9+i*2.1;m.put(F.DARK_STEEL,beam([a,.02,z],[a+1.05,rise(a+1.05)-.1,z],.08,.08,false),beam([a+1.05,rise(a+1.05)-.1,z],[a+2.1,.02,z],.08,.08,false))}
  }
  for(const x of [-4,-2,0,2,4])m.put(F.GALVANISED,box(x-.05,x+.05,rise(x)-.24,rise(x)-.06,-12.5,12.5))
  if(!fine)return m
  for(let z=-12.5;z<=12.6;z+=.6)m.put(F.TINT,beam([-W,rise(-W)+.13,z],[W,rise(W)+.13,z],.03,.07,false))
  m.put(F.GALVANISED,box(-5.72,-5.42,.02,.14,-L,L),box(-5.76,-5.7,.02,.3,-L,L))
  for(const z of [-6,6]){m.put(F.GREY,box(-1.7,1.7,-.36,-.28,z-.3,z+.3));for(const x of [-1.4,1.4])m.put(F.STEEL,rod([x,-.28,z],[x,rise(x)-.1,z],.01,5))}
  pieces(m,kit.pipe({path:[[-3,-.45,-12.4],[-3,-.45,12.4]],r:.05,joints:4,finish:F.RED}))
  return m
}
function sideWall(fine){
  const m=model(),L=11.8,at=s=>[([u,d],y)=>[s*(.1+d),y,u],(a,b)=>[s*b,0,a]]
  for(const s of SIDES)m.put(F.TINT,ribbed(...at(s),-L,L,1,8,fine))
  m.put(F.CONCRETE,box(-.25,.25,0,1,-L,L)).put(F.ALUMINIUM,box(-.2,.2,7.95,8.1,-L,L))
  if(!fine)return m
  for(const z of [-7.5,0,7.5]){m.put(F.GALVANISED,rod([.28,.2,z+2],[.28,8,z+2],.055,10));pieces(m,kit.louvre({w:1.3,h:.9,at:[.16,6.2,z],out:[1,0,0]}),kit.wallLamp({kind:'bulkhead',size:.24,lit:true,at:[.16,4.4,z+1],out:[1,0,0]}))}
  return m
}

// ---- the fire station ----
// A gate of red lamellae with a row of windows and its frame, front towards +Z.
function gate(fine){
  const m=model(),W=2.7
  for(let i=0;i<8;i++){
    const y=.1+i*.64,glass=i===5
    m.put(F.OWN,fine?slab(-W,W,y+.012,y+.628,-.06,.06,.02):box(-W,W,y,y+.64,-.06,.06))
    if(glass)for(let k=0;k<5;k++){const x=-2.15+k*1.075;m.put(F.WINDOW,box(x-.42,x+.42,y+.12,y+.52,.055,.068));if(fine)m.put(F.BLACK,box(x-.46,x+.46,y+.08,y+.12,.05,.08),box(x-.46,x+.46,y+.52,y+.56,.05,.08),box(x-.46,x-.42,y+.12,y+.52,.05,.08),box(x+.42,x+.46,y+.12,y+.52,.05,.08))}
    else if(fine)for(const k of [.2,.44])m.put(F.GAP,box(-W+.06,W-.06,y+k,y+k+.012,.06,.0612))
  }
  for(const s of SIDES)m.put(F.DARK_STEEL,box(s*2.78-.07,s*2.78+.07,0,5.5,-.12,.16))
  m.put(F.DARK_STEEL,box(-2.85,2.85,5.25,5.5,-.12,.16)).put(F.RUBBER,box(-W,W,.02,.1,-.05,.05))
  if(!fine)return m
  for(const s of SIDES)m.put(F.STEEL,slab(s*2.2-.1,s*2.2+.1,.32,.38,.06,.12,.01)).put(F.YELLOW,box(s*2.79-.075,s*2.79+.075,.05,1.2,.16,.175)).put(F.BLACK,...[0,1,2].map(i=>box(s*2.79-.076,s*2.79+.076,.15+i*.38,.32+i*.38,.16,.178)))
  return m
}

// ---- the radar ----
// A grid of tubes on ribs, bent in two directions, with its horn in front.
function mirror(){
  const m=model(),at=(u,v,d=0)=>[u*5.2,v*2,.81*(1-(2*u)**2)+.25*(1-(2*v)**2)+d],N=10
  for(let j=0;j<=16;j++)for(let i=0;i<N;i++)m.put(F.OWN,rod(at(i/N-.5,j/16-.5),at((i+1)/N-.5,j/16-.5),j%16?.018:.035,j%16?4:6,{caps:false}))
  for(let i=0;i<=N;i++)for(let j=0;j<4;j++)m.put(F.OWN,beam(at(i/N-.5,j/4-.5,-.05),at(i/N-.5,(j+1)/4-.5,-.05),.03,.07,false))
  for(const v of [-.25,.25])for(let i=0;i<N;i++)m.put(F.OWN,rod(at(i/N-.5,v,-.42),at((i+1)/N-.5,v,-.42),.035,6,{caps:false}))
  for(let i=0;i<=N;i+=2)for(const v of [-.25,.25])m.put(F.OWN,rod(at(i/N-.5,v,-.42),at(i/N-.5,v,-.05),.025,5),rod(at(i/N-.5,v,-.42),at(i/N-.5,v>0?.5:-.5,-.05),.025,5))
  m.put(F.DARK_STEEL,box(-.35,.35,-.7,.7,.12,.6))
  return m
}

// ---- a lamp in the ground, one metre wide in its box ----
function groundLamp(){
  const m=model()
  m.put(F.TINT,turnedY([[-.36,.5],[-.3,.42],[.1,.36],[.16,.42],[.3,.42],[.34,0]],10)).put(F.DARK_STEEL,turnedY([[-.5,.74],[-.4,.7],[-.4,.4]],10))
  // Two hoops protect the glass from tyres.
  for(const a of [0,PI/2]){const p=[[-.4,.2],[-.38,1.2],[0,2.4],[.38,1.2],[.4,.2]].map(([r,y])=>[r*cos(a),y,r*sin(a)]);for(let i=1;i<p.length;i++)m.put(F.STEEL,beam(p[i-1],p[i],.05,.09,false))}
  return m
}

export function* sheds(){
  for(const fine of [true,false]){
    const plus=fine?'+':'',shade={reach:.5,strength:.8}
    yield {name:'shedDock'+plus,model:dockWall(fine),shade}
    yield {name:'shedFront'+plus,model:openFront(fine),shade}
    yield {name:'shedRoof'+plus,model:toothRoof(fine),shade:false}
    yield {name:'shedSide'+plus,model:sideWall(fine),shade:false}
    yield {name:'stationGate'+plus,model:gate(fine),shade:{reach:.2}}
  }
  yield {name:'fieldDish+',model:mirror(),shade:false}
  yield {name:'fieldLamp',model:groundLamp(),shade:false}
}
