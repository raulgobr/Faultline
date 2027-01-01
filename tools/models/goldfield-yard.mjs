import {F,bag,pair,box,face,rod,beam,range,sides,dice,lathe,hoop,ball,prism,turnedOn} from './goldfield-tools.mjs'

// What lies and stands in a farmyard: straw in bales, stalls, fences, gates, troughs,
// the wheel of the wind pump, the hen house.
const TAU=Math.PI*2
// Big square bales, two high and three long, each bound by twine.
function bales(close){
  const b=bag(),[w,h,d]=[3.6,2,5.4],roll=dice(31),nx=3,nz=2
  for(let y=0;y<2;y++)for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){
    const x=-w/2+(i+.5)*w/nx,z=-d/2+(k+.5)*d/nz,c=.02+roll()*.03,W=w/nx-c,D=d/nz-c,H=h/2-.03,Y=y*h/2+H/2,j=(roll()-.5)*.05
    if(!close){b.put(F.STRAW,box(x+j,Y,z,W,H,D,y?'b':'b'));continue}
    // Edges worn round, so a stack never looks like a stack of boxes.
    const r=.07,ring=(y,e)=>[[x+j-W/2+e,y,z-D/2+e],[x+j+W/2-e,y,z-D/2+e],[x+j+W/2-e,y,z+D/2-e],[x+j-W/2+e,y,z+D/2-e]]
    const lo=Y-H/2,hi=Y+H/2,rows=[ring(lo,r),ring(lo+r,0),ring(hi-r,0),ring(hi,r)]
    for(let n=0;n<3;n++)for(let q=0;q<4;q++)b.put(F.STRAW,face(rows[n][(q+1)%4],rows[n][q],rows[n+1][q],rows[n+1][(q+1)%4]))
    b.put(F.STRAW,face(rows[3][0],rows[3][3],rows[3][2],rows[3][1]))
    for(const t of [-.3,-.1,.1,.3])b.put(F.ROPE,...sides.map(s=>box(x+j+W*t,Y,z+s*(D/2+.002),.014,H-.08,.008)),box(x+j+W*t,hi+.002,z,.014,.006,D-.12))
    // Wisps that hang out of the pressing.
    for(let q=0;q<10;q++){
      const s=roll()<.5?-1:1,px=x+j+(roll()-.5)*W*.9,py=lo+.1+roll()*(H-.2),l=.08+roll()*.14,sway=(roll()-.5)*.16
      b.put(F.STRAW,face([px-.012,py,z+s*D/2],[px+.012,py,z+s*D/2],[px+sway,py-l*.7,z+s*(D/2+l*.55)],[px+sway-.006,py-l*.7,z+s*(D/2+l*.55)]),
        face([px+.012,py,z+s*D/2],[px-.012,py,z+s*D/2],[px+sway-.006,py-l*.7,z+s*(D/2+l*.55)],[px+sway,py-l*.7,z+s*(D/2+l*.55)]))
    }
  }
  return b
}
// A round bale lying on its side, its axis along x.
function roundBale(close){
  const b=bag(),r=.75,w=1.2,n=close?28:14
  b.put(F.STRAW,lathe(close?[[0,-w/2+.02],[r*.5,-w/2],[r-.07,-w/2],[r,-w/2+.08],[r+.008,-.2],[r,0],[r+.01,.24],[r,w/2-.08],[r-.07,w/2],[r*.5,w/2],[0,w/2-.02]]:[[0,-w/2],[r-.05,-w/2],[r,-w/2+.07],[r,w/2-.07],[r-.05,w/2],[0,w/2]],n).turned(2,TAU/4).moved(0,r,0))
  if(close){
    for(const s of sides)for(let i=1;i<6;i++)b.put(F.SAND,hoop(0,0,0,i*.125,.009,18,3).turned(1,TAU/4).moved(s*(w/2+.004),r,0))
    for(let i=0;i<8;i++)b.put(F.WHITE,hoop(0,0,0,r+.012,.004,28,3).turned(1,TAU/4).moved(-w/2+.14+i*.13,r,0))
  }
  return b
}
// Free stalls for cows: loops of tube over beds of sand, twelve of them.
function stalls(close){
  const b=bag(),L=13.4,n=11,t=close?.03:.04,s=close?6:4
  b.put(F.CONCRETE,box(0,.12,0,L,.24,4.4)).put(F.SAND,...sides.map(k=>box(0,.255,k*1.15,L,.05,1.95,'b')))
  b.put(F.GALVANISED,rod([-L/2,1.32,0],[L/2,1.32,0],t,s),...sides.map(k=>rod([-L/2,1.12,k*.5],[L/2,1.12,k*.5],t,s)))
  for(let i=0;i<=n;i++){
    const x=-L/2+.1+i*(L-.2)/n
    b.put(F.GALVANISED,rod([x,.2,0],[x,1.36,0],t*1.3,s))
    for(const k of sides){
      const p=[[x,1.05,0],[x,1.08,k*1.7],[x,.95,k*1.92],[x,.6,k*1.92],[x,.48,k*1.7],[x,.5,k*.6],[x,.62,0]]
      for(let j=1;j<p.length;j++)b.put(F.GALVANISED,rod(p[j-1],p[j],t,s))
    }
  }
  // Straw on the sand.
  const roll=dice(9)
  if(close)for(let i=0;i<60;i++)b.put(F.STRAW,box((roll()-.5)*(L-.3),.287,(roll()<.5?-1:1)*(.3+roll()*1.7),.1+roll()*.2,.008,.012+roll()*.03,'b'))
  return b
}
// Fences: rails for the horses, wire for the cows. A panel starts at its post.
const RAIL={w:3,h:1.35},WIRE={w:4,h:1.25}
function rail(close){
  const {w,h}=RAIL,b=bag()
  b.put(F.WOOD_TINT,...sides.map(s=>box(s*w/2,h/2,0,.075,h,.15,'b')),...[.36,.76,1.16].map((y,i)=>beam([-w/2,y+(close?i%2*.02:0),.085],[w/2,y-(close?.015:0),.085],.05,.16)))
  if(close)b.put(F.STEEL,...sides.flatMap(s=>[.36,.76,1.16].flatMap(y=>[-.035,.035].map(k=>box(s*(w/2-.02),y+k,.112,.014,.014,.006,'n')))))
  return b
}
function wire(close){
  const {w,h}=WIRE,b=bag(),t=close?.006:.012
  b.put(F.WOOD,...sides.map(s=>close?rod([s*w/2,0,0],[s*w/2,h,0],.055,8,true):box(s*w/2,h/2,0,.09,h,.09,'b')))
  b.put(F.GALVANISED,...[.3,.55,.8,1.05,1.18].map(y=>rod([-w/2,y,.05],[w/2,y,.05],t,3)))
  if(close){
    for(const y of [1.05,1.18])for(let x=-w/2+.1;x<w/2;x+=.16)b.put(F.GALVANISED,beam([x-.02,y-.02,.05],[x+.02,y+.02,.05],.005,.005),beam([x-.02,y+.02,.05],[x+.02,y-.02,.05],.005,.005))
    b.put(F.YELLOW,...sides.map(s=>box(s*w/2,1.18,.06,.05,.07,.05)))
    for(let x=-w/2+.4;x<w/2;x+=.4)b.put(F.GALVANISED,rod([x,.3,.05],[x,.8,.05],.004,3))
  }
  return b
}
const GATE={w:4,h:1.3}
function gate(close){
  const {w,h}=GATE,b=bag(),s=close?7:4
  b.put(F.GALVANISED,...[.18,.42,.64,.86,1.1].map((y,i)=>rod([-w/2,y,0],[w/2,y,0],i===4||!i?.03:.02,s)),...[-1,0,1].map(k=>rod([k*(w/2-.03),.18,0],[k*(w/2-.03),1.1,0],.03,s)),
    rod([-w/2,.18,0],[0,1.1,0],.02,s),rod([0,.18,0],[w/2,1.1,0],.02,s)).put(F.WOOD,box(-w/2-.14,h/2,0,.2,h,.2,'b'))
  if(close)b.put(F.DARK_STEEL,...[.3,1].map(y=>box(-w/2-.02,y,0,.12,.05,.05)),rod([w/2-.2,.95,.03],[w/2+.12,.95,.03],.014,5)).put(F.RED,box(.6,.75,.03,.5,.32,.01))
  return b
}
// A drinking trough of zinc with its float valve.
function trough(close){
  const b=bag(),[w,h,d]=[2.4,.62,.8],q=.05
  b.put(F.GALVANISED,box(0,.12,0,w-.2,.08,d-.2),...sides.map(s=>box(0,.37,s*(d/2-q/2),w,.5,q)),...sides.map(s=>box(s*(w/2-q/2),.37,0,q,.5,d)),...sides.map(s=>box(s*.8,.06,0,.12,.12,d)))
    .put(F.SCREEN,face([-w/2+q,.54,d/2-q],[w/2-q,.54,d/2-q],[w/2-q,.54,-d/2+q],[-w/2+q,.54,-d/2+q]))
  if(close)b.put(F.GALVANISED,...sides.map(s=>rod([-w/2,h,s*(d/2-q/2)],[w/2,h,s*(d/2-q/2)],.03,6)),...sides.map(s=>rod([s*(w/2-q/2),h,-d/2],[s*(w/2-q/2),h,d/2],.03,6)),box(w/2-.26,h-.02,0,.4,.05,d-.06)).put(F.BLUE,rod([w/2-.1,.0,d/2+.06],[w/2-.1,.5,d/2+.06],.022,6)).put(F.BRASS,ball(w/2-.55,.56,0,.05,8,6))
  return b
}
// The wheel of the wind pump: eighteen blades that stand to the wind, in the plane
// z=0, its shaft behind it.
const WHEEL=4.4
function windWheel(close){
  const b=bag(),r=WHEEL/2,n=18,inner=r*.36,at=(rr,a,z=0)=>[Math.cos(a)*rr,Math.sin(a)*rr,z]
  for(let i=0;i<n;i++){
    const a=i*TAU/n,w0=.09,w1=.17,p=[at(inner,a-w0*1.6,.05),at(inner,a+w0*1.6,-.06),at(r,a+w1*.95,-.13),at(r,a-w1*.95,.13)]
    b.put(F.GALVANISED,face(...p),face(...p.slice().reverse()))
  }
  for(const rr of [inner+.04,r*.78])b.put(F.DARK_STEEL,hoop(0,0,-.06,rr,.018,close?36:18,close?5:3))
  for(let i=0;i<6;i++)b.put(F.DARK_STEEL,rod([0,0,-.02],at(r*.8,i*TAU/6,-.06),.02,close?5:3))
  b.put(F.RED,rod([0,0,-.24],[0,0,.14],.13,close?14:8,true))
  // One blade is painted, so one sees it turn.
  b.put(F.RED,face(at(r*.84,-.12,.14),at(r*.84,.12,-.02),at(r,.16,-.1),at(r,-.16,.15)),face(at(r,-.16,.15),at(r,.16,-.1),at(r*.84,.12,-.02),at(r*.84,-.12,.14)))
  return b
}
// The wheel of the mill: two rings of oak with floats between them, its shaft along x.
export const MILL={w:1.3,d:5.2}
function millWheel(close){
  const b=bag(),r=MILL.d/2,w=MILL.w,n=20,at=(rr,a,x)=>[x,Math.cos(a)*rr,Math.sin(a)*rr]
  for(const x of [-w/2+.05,w/2-.05]){
    for(let i=0;i<n;i++){const a=i*TAU/n,c=(i+1)*TAU/n;b.put(F.WOOD_TINT,beam(at(r-.32,a,x),at(r-.32,c,x),.1,.2));if(close)b.put(F.WOOD_TINT,beam(at(r-.9,a,x),at(r-.9,c,x),.08,.12))}
    for(let i=0;i<8;i++)b.put(F.WOOD,beam(at(.2,i*TAU/8,x),at(r-.25,i*TAU/8,x),.12,.14))
    if(close)for(let i=0;i<n;i++)b.put(F.RUSTY,box(x+Math.sign(x)*.055,Math.cos(i*TAU/n)*(r-.32),Math.sin(i*TAU/n)*(r-.32),.012,.09,.09))
  }
  for(let i=0;i<n;i++){
    const a=i*TAU/n,o=at(r,a+.05,0),p=at(r-.62,a,0),dy=o[1]-p[1],dz=o[2]-p[2],l=Math.hypot(dy,dz),ny=-dz/l*.03,nz=dy/l*.03
    const q=(x,c,s)=>[x,c[1]+ny*s,c[2]+nz*s],h=w/2
    b.put(F.WOOD_TINT,face(q(-h,p,1),q(h,p,1),q(h,o,1),q(-h,o,1)),face(q(h,p,-1),q(-h,p,-1),q(-h,o,-1),q(h,o,-1)),face(q(-h,o,1),q(h,o,1),q(h,o,-1),q(-h,o,-1)))
  }
  b.put(F.WOOD,rod([-w/2-.3,0,0],[w/2+.3,0,0],.22,close?12:7,true)).put(F.DARK_STEEL,...sides.map(s=>rod([s*(w/2+.02),0,0],[s*(w/2+.1),0,0],.26,close?12:7,true)))
  return b
}
// A hen house on wheels, its ramp down at the front.
function henHouse(close){
  const b=bag(),w=2.6,d=1.8,y0=.55,h=1.25
  b.put(F.WOOD_TINT,box(0,y0+h/2,0,w,h,d)).put(F.WHITE,...sides.flatMap(s=>sides.map(k=>box(s*(w/2-.03),y0+h/2,k*(d/2-.02),.12,h,.1))))
  b.put(F.WOOD_TINT,...sides.map(s=>prism([[-d/2,0],[d/2,0],[0,.62]],-.04,.04).turned(1,s*TAU/4).moved(s*(w/2-.05),y0+h,0)))
  for(const s of sides)b.put(F.ROOFING,face(...(s>0?[[-w/2-.2,y0+h-.14,d/2+.24],[w/2+.2,y0+h-.14,d/2+.24],[w/2+.2,y0+h+.68,0],[-w/2-.2,y0+h+.68,0]]:[[w/2+.2,y0+h-.14,-d/2-.24],[-w/2-.2,y0+h-.14,-d/2-.24],[-w/2-.2,y0+h+.68,0],[w/2+.2,y0+h+.68,0]])),
    face(...(s>0?[[-w/2-.2,y0+h+.62,0],[w/2+.2,y0+h+.62,0],[w/2+.2,y0+h-.2,d/2+.24],[-w/2-.2,y0+h-.2,d/2+.24]]:[[w/2+.2,y0+h+.62,0],[-w/2-.2,y0+h+.62,0],[-w/2-.2,y0+h-.2,-d/2-.24],[w/2+.2,y0+h-.2,-d/2-.24]])))
  for(const x of sides)for(const z of sides)b.put(F.TYRE,rod([x*.95,.27,z*.78-.06],[x*.95,.27,z*.78+.06],.27,close?16:8,true)).put(F.RED,rod([x*.95,.27,z*.78-.07],[x*.95,.27,z*.78+.07],.13,close?10:6,true))
  b.put(F.GAP,box(.5,y0+.42,d/2+.004,.46,.6,.02)).put(F.WHITE,box(.5,y0+.76,d/2+.02,.6,.08,.05),...sides.map(s=>box(.5+s*.27,y0+.42,d/2+.02,.08,.68,.05)),box(-.55,y0+.8,d/2+.02,.8,.08,.05),box(-.55,y0+.36,d/2+.02,.8,.08,.05),...[-1,0,1].map(s=>box(-.55+s*.37,y0+.58,d/2+.02,.06,.46,.05))).put(F.WINDOW,box(-.55,y0+.58,d/2+.008,.72,.4,.02))
  b.put(F.WOOD,beam([.5,y0+.1,d/2+.04],[.5,.06,d/2+1.5],.44,.04))
  if(close)b.put(F.WOOD,...range(6,i=>box(.5,y0+.05-i*.075,d/2+.24+i*.22,.44,.03,.04))).put(F.GAP,...range(7,i=>box(-w/2+(i+1)*w/8,y0+h/2,d/2+.001,.01,h,.004))).put(F.DARK_STEEL,rod([-w/2-.1,.4,0],[-w/2-1,.35,0],.03,6))
  return b
}
// Pumpkins in a heap, and a cart full of them.
function pumpkins(close){
  const b=bag(),roll=dice(5),seg=close?14:8,rows=close?6:4
  for(let i=0;i<(close?34:20);i++){
    const layer=i<(close?20:12)?0:i<(close?30:18)?1:2,a=i*2.4,s=(1.15-layer*.42)*Math.sqrt((i%20+.6)/20),r=.17+roll()*.1,x=Math.cos(a)*s,z=Math.sin(a)*s*.8,y=r*.8+layer*.3
    // Ribbed like the real thing.
    const at=(u,v)=>{const la=u*Math.PI-Math.PI/2,lo=v*TAU,k=r*(1-.13*Math.abs(Math.sin(lo*4)))*Math.cos(la);return [x+Math.cos(lo)*k,y+Math.sin(la)*r*.76-(u>.9?r*.1:0),z+Math.sin(lo)*k]}
    for(let u=0;u<rows;u++)for(let v=0;v<seg;v++)b.put(F.ORANGE,face(at(u/rows,(v+1)/seg),at(u/rows,v/seg),at((u+1)/rows,v/seg),at((u+1)/rows,(v+1)/seg)))
    b.put(F.OLIVE,rod([x,y+r*.6,z],[x+.03,y+r*1.0,z+.02],.024,4,true))
  }
  return b
}
// Grain in a heap, a cone that has slipped here and there, and the stream it came from.
function heap(close){
  const b=bag(),n=close?36:18,rows=close?9:4,roll=dice(12),slip=range(n,()=>.94+roll()*.1)
  const at=(k,i)=>{const t=k/rows,a=i*TAU/n,r=.5*Math.pow(1-t,.86)*(k?slip[(i+k)%n]:1),y=k===rows?.985:t+(k&&close?Math.sin(a*5+k*2)*.012:0);return [Math.cos(a)*r,y-.5,Math.sin(a)*r]}
  for(let k=0;k<rows;k++)for(let i=0;i<n;i++)b.put(F.STRAW,face(at(k,i+1),at(k,i),at(k+1,i),at(k+1,i+1)))
  return b
}
function stream(close){
  const n=close?12:7,wide=[.42,.5,.47,.5,.44,.5]
  return bag().put(F.STRAW,lathe(range(6,i=>[wide[i],i/5-.5]),n))
}
// Field stones in mortar, three metres by two, and the same as the lip of a channel.
function stones(close){
  const b=bag(),[w,h]=[3,2],roll=dice(41),rows=close?8:4,z=.1
  b.put(F.CONCRETE,box(0,0,0,w,h,.2,'f'))
  for(let r=0;r<rows;r++){
    const y0=-h/2+r*h/rows,y1=y0+h/rows
    for(let x=-w/2+(r%2?-.12:0);x<w/2-.05;){
      const wide=(close?.24:.5)+roll()*(close?.34:.5),a=Math.max(-w/2,x)+.012,c=Math.min(w/2,x+wide)-.012,out=.02+roll()*.045,j=()=>(roll()-.5)*.04
      if(c-a>.07)b.put(roll()<.3?F.SLATE:F.STONE,prism([[a+.02,y0+.014+j()*.4],[c-.02+j(),y0+.014],[c,y0+h/rows*.5],[c-.03+j(),y1-.014],[a+.03,y1-.014+j()*.4],[a,y0+h/rows*.45]],z,z+out,'n'))
      x+=wide
    }
  }
  return b
}
// What lies and grows on ten metres of farmyard: pebbles, wisps of straw, weeds where no
// wheel comes. The ground itself is a plain surface below it. No close-up, and no larger
// than it has to be: a yard takes some thirty of them.
function ground(){
  const b=bag(),roll=dice(23),spread=()=>(roll()-.5)*9.7,rutted=x=>Math.min(Math.abs(x+1.05),Math.abs(x-.85))<.34
  for(let i=0;i<70;i++){
    const x=spread(),z=spread(),r=.014+roll()**2*.05
    if(!rutted(x))b.put(F.STONE,prism([[-r,0],[r,0],[r*.7,r*.9],[-r*.6,r]],-r*.8,r*.8,'n').turned(1,roll()*TAU).moved(x,.002,z))
  }
  const blade=(fin,p)=>b.put(fin,face(...p),face(...p.slice().reverse()))
  for(let i=0;i<60;i++){
    const x=spread(),z=spread(),a=roll()*TAU,l=.05+roll()*.11,c=Math.cos(a)*l,s=Math.sin(a)*l
    blade(F.STRAW,[[x-c,.008,z-s],[x+c,.012+roll()*.02,z+s],[x+c-s*.06,.008,z+s+c*.06]])
  }
  for(let i=0;i<16;i++){
    const x=(roll()<.5?-1:1)*(2+roll()*2.8),z=spread(),tall=.05+roll()*.15
    for(let j=0;j<9;j++){
      const a=roll()*TAU,c=Math.cos(a),s=Math.sin(a),w=.007+roll()*.005,h=tall*(.5+roll()*.6),lean=h*(.35+roll()*.7),x0=x+c*.03,z0=z+s*.03
      blade(F.LEAF,[[x0-s*w,0,z0+c*w],[x0+s*w,0,z0-c*w],[x0+c*lean,h,z0+s*lean]])
    }
  }
  return b
}
// An old petrol pump with its round globe.
function pump(close){
  const b=bag(),n=close?16:9
  b.put(F.CONCRETE,box(0,.1,0,1.1,.2,.8)).put(F.TINT,box(0,.95,0,.62,1.5,.5),box(0,1.76,0,.52,.14,.42)).put(F.WHITE,turnedOn([[.0,1.83],[.1,1.84],[.12,1.9],[0,1.92]],n,0,0,0),ball(0,2.08,0,.21,n,close?10:6))
  b.put(F.CREAM,box(0,1.3,.255,.48,.44,.02)).put(F.BLACK,box(0,1.38,.268,.36,.1,.01),box(0,1.22,.268,.36,.08,.01)).put(F.CHROME,box(0,.98,.256,.64,.04,.02),box(0,1.6,.256,.64,.04,.02),box(.34,1.12,.05,.06,.26,.12))
  const hose=[[.35,1.5,0],[.5,1.35,.05],[.55,.9,.1],[.48,.55,.12],[.42,.75,.1],[.38,1.05,.08]]
  for(let i=1;i<hose.length;i++)b.put(F.RUBBER,rod(hose[i-1],hose[i],.022,close?7:4))
  return b
}

export function* yard(){
  yield* pair('farmBales',[0,1,0],[3.6,2,5.4],bales,{shade:{reach:.25,strength:.6}})
  yield* pair('farmRound',[0,.75,0],[1.2,1.5,1.5],roundBale)
  yield* pair('farmStalls',[0,.68,0],[13.4,1.36,4.4],stalls,{shade:false})
  yield* pair('farmRail',[0,RAIL.h/2,0],[RAIL.w,RAIL.h,.2],rail,{shade:false})
  yield* pair('farmWire',[0,WIRE.h/2,0],[WIRE.w,WIRE.h,.2],wire,{shade:false})
  yield* pair('farmGate',[0,GATE.h/2,0],[GATE.w,GATE.h,.2],gate,{shade:false})
  yield* pair('farmTrough',[0,.32,0],[2.4,.64,.8],trough)
  yield* pair('farmWheel',[0,0,0],[WHEEL,WHEEL,.4],windWheel,{shade:false})
  yield* pair('farmMillWheel',[0,0,0],[MILL.w,MILL.d,MILL.d],millWheel)
  yield* pair('farmHens',[0,1.3,.5],[3,2.6,3.2],henHouse)
  yield* pair('farmHeap',[0,0,0],[1,1,1],heap,{shade:false})
  yield* pair('farmPour',[0,0,0],[1,1,1],stream,{shade:false})
  yield* pair('farmStones',[0,0,.05],[3,2,.3],stones,{shade:false})
  yield {name:'farmGround',box:{p:[0,.05,0],s:[10,.2,10]},parts:ground().parts,shade:false}
  yield* pair('farmPumpkins',[0,.55,0],[2.8,1.1,2.4],pumpkins)
  yield* pair('farmPump',[0,1.15,0],[1.1,2.3,.8],pump)
}
