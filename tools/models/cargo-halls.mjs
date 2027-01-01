import {F,beam,bolt,box,face,model,rod,slab,turnedY,turnedZ} from './cargo-kit.mjs'
import {girder,ribbed} from './airport-hangar.mjs'
import {blower,bottle,duct,eye,fit,ladder,leaf,louvre,panel,pipe,reel,shade as lampShade,spot,tray} from './cargo-bits.mjs'

// The freight halls: bays of 15 m, 14 m high. Towards the road three docks for lorries
// in each, towards the apron one wide gate. Every piece stands on y=0 and wears the
// colour of the hall; the coloured band and the canopies are parts of their own.
const {PI,sin,cos,abs}=Math,SIDES=[1,-1],W=7.5,H=14
const outZ=(z0,s)=>[([u,d],y)=>[u,y,z0+s*d],(a,b)=>[a,0,s*b]]
const outX=(x0,s)=>[([u,d],y)=>[x0+s*d,y,u],(a,b)=>[s*b,0,a]]
const stripes=(m,make,n)=>{for(let i=0;i<n;i++)m.put(i%2?F.BLACK:F.YELLOW,make(i))}

// The upper wall that both fronts share, the outside on side `s` of z=0.
function upper(m,s,y0,fine){
  const z=(a,b)=>[Math.min(s*a,s*b),Math.max(s*a,s*b)]
  m.put(F.CREAM,face([[-W,y0,-s*.1],[W,y0,-s*.1],[W,H,-s*.1],[-W,H,-s*.1]],[0,0,-s]))
  m.put(F.TINT,ribbed(...outZ(s*.12,s),-W,W,y0,10.4,fine,.4,.07),ribbed(...outZ(s*.12,s),-W,W,12.2,H,fine,.4,.07))
  m.put(F.WINDOW,box(-W,W,10.4,12.2,...z(.02,.1),'x-x+y-y+'))
  const n=fine?10:5
  for(let i=0;i<=n;i++){const x=-W+15*i/n;m.put(F.DARK_STEEL,box(x-.04,x+.04,10.4,12.2,...z(-.06,.2)))}
  for(const y of [10.4,12.2])m.put(F.DARK_STEEL,box(-W,W,y-.06,y+.06,...z(-.06,.24)))
  m.put(F.ALUMINIUM,box(-W,W,13.86,14.1,...z(-.2,.34)))
  if(!fine)return
  m.put(F.DARK_STEEL,box(-W,W,y0-.05,y0+.05,...z(.05,.3)))
  for(const y of [8.6,13])m.put(F.GALVANISED,box(-W,W,y-.08,y+.08,...z(-.1,-.3)))
}

// ---- three docks for lorries, the outside towards -Z ----
const DOOR=1.45,SILL=1.2,TOP=4.2
function dock(fine){
  const m=model()
  // The wall between the doors is cast; the sill is the height of a lorry's floor.
  for(const [a,b] of [[-W,-5-DOOR],[-5+DOOR,-DOOR],[DOOR,5-DOOR],[5+DOOR,W]])m.put(F.CONCRETE,box(a,b,0,5.3,-.2,.15))
  m.put(F.CONCRETE,box(-W,W,0,SILL-.02,-.2,.15),box(-W,W,TOP,5.3,-.2,.15))
  for(const [k,x] of [-5,0,5].entries()){
    // Cushions that close around the lorry, rubber bumpers, the plate that folds out.
    for(const s of SIDES)m.put(F.BLACK,slab(x+s*1.68-.26,x+s*1.68+.26,.95,4.6,-.86,-.2,fine?.06:.01)).put(F.RUBBER,box(x+s*.95-.16,x+s*.95+.16,.62,1.14,-.5,-.2))
    m.put(F.BLACK,slab(x-1.94,x+1.94,4.15,4.8,-.86,-.2,fine?.06:.01)).put(F.STEEL,box(x-1.05,x+1.05,SILL-.03,SILL+.03,-.42,.3))
    m.put(F.DARK_STEEL,box(x-DOOR-.07,x-DOOR+.05,SILL,TOP,-.18,.24),box(x+DOOR-.05,x+DOOR+.07,SILL,TOP,-.18,.24))
    // The door in the middle stands open: its leaf hangs below the ceiling.
    if(k===1)m.put(F.WHITE,slab(x-DOOR,x+DOOR,TOP+.05,TOP+.12,.2,3,.01))
    else for(let i=0;i<5;i++){
      const y=SILL+i*.6
      m.put(F.WHITE,fine?slab(x-DOOR,x+DOOR,y+.01,y+.59,-.02,.05,.012):box(x-DOOR,x+DOOR,y,y+.6,-.02,.05))
      if(i===3)m.put(F.WINDOW,box(x-.9,x-.3,y+.14,y+.46,-.026,-.02),box(x+.3,x+.9,y+.14,y+.46,-.026,-.02))
    }
    m.put(F.YELLOW,box(x-.42,x+.42,4.86,5.24,-.24,-.2)).put(F.BLACK,...[0,1,2].slice(0,k+1).map(i=>box(x-.26+i*.2,x-.14+i*.2,4.92,5.18,-.246,-.24)))
    if(!fine)continue
    for(const s of SIDES){
      for(let i=0;i<4;i++)m.put(F.YELLOW,box(x+s*1.68-.2,x+s*1.68+.2,1.4+i*.8,1.48+i*.8,-.868,-.86))
      // Rails on the ground lead the tail of the trailer in, posts guard the wall.
      m.put(F.YELLOW,rod([x+s*1.45,.13,-.7],[x+s*1.45,.13,-2.7],.09,10),turnedY([[0,.12],[1,.12],[1.06,.08],[1.06,0]],14).moved(x+s*2.24,0,-1.15)).put(F.BLACK,turnedY([[.4,.122],[.6,.122]],14).moved(x+s*2.24,0,-1.15),turnedY([[.8,.122],[.94,.122]],14).moved(x+s*2.24,0,-1.15))
    }
    m.put(F.GREY,slab(x+2.14,x+2.36,2.6,3.2,-.36,-.2,.015)).put(k===1?F.RED:F.RED_LENS,turnedZ([[-.38,0],[-.375,.06],[-.36,.065]],12).moved(x+2.25,3.05,0)).put(k===1?F.LAMP:F.GREEN,turnedZ([[-.38,0],[-.375,.06],[-.36,.065]],12).moved(x+2.25,2.78,0))
    fit(m,[x-2.2,3.6,-.2],[0,0,-1],spot(.24,.2))
  }
  m.put(F.DARK_STEEL,box(-W,W,5.55,5.7,-2.6,-.2)).put(F.WHITE,box(-W,W,5.5,5.55,-2.6,-.25))
  for(const x of [-7,-2.5,2.5,7])m.put(F.DARK_STEEL,beam([x,5.46,-2.6],[x,5.46,-.2],.1,.12,false),beam([x,5.8,-2.4],[x,7.2,-.2],.07,.07,false))
  upper(m,-1,5.3,fine)
  if(!fine)return m
  m.put(F.LAMP,...[-5,0,5].map(x=>box(x-.8,x+.8,5.48,5.5,-1.5,-1.36))).put(F.GALVANISED,rod([-7.3,.2,-.32],[-7.3,13.8,-.32],.07,10),...[3,8,12].map(y=>box(-7.4,-7.2,y-.03,y+.03,-.42,-.16)),rod([-W,5.86,-2.72],[W,5.86,-2.72],.08,10))
  fit(m,[4.6,8.6,-.2],[0,0,-1],louvre(1.6,1));fit(m,[-4.6,8.6,-.2],[0,0,-1],blower(.5));fit(m,[-2.5,6.4,-.2],[-.4,0,-1],eye())
  for(const x of [-2.5,2.5]){fit(m,[x,2.6,.15],[0,0,1],reel(.3));fit(m,[x+.7,2.6,.15],[0,0,1],panel(.5,.7))}
  return m
}

// ---- the wide gate towards the apron, the outside towards +Z ----
const GATE=4.5,GH=7.2
function gate(fine){
  const m=model()
  for(const s of SIDES){
    const a=s>0?GATE:-W,b=s>0?W:-GATE
    m.put(F.TINT,ribbed(...outZ(.12,1),a,b,1,GH,fine,.4,.07)).put(F.CREAM,face([[a,1,-.1],[b,1,-.1],[b,GH,-.1],[a,GH,-.1]],[0,0,-1])).put(F.CONCRETE,box(a,b,0,1,-.25,.3))
    m.put(F.DARK_STEEL,box(s*GATE-.16,s*GATE+.16,0,GH+.1,-.26,.32))
    m.put(F.YELLOW,rod([s*(GATE+.3),0,1.05],[s*(GATE+.3),1.2,1.05],.13,fine?16:8)).put(F.BLACK,rod([s*(GATE+.3),.45,1.05],[s*(GATE+.3),.75,1.05],.133,fine?16:8))
  }
  m.put(F.DARK_STEEL,box(-GATE-.2,GATE+.2,GH-.05,GH+.35,-.26,.32)).put(F.GALVANISED,rod([-GATE,GH-.35,-.5],[GATE,GH-.35,-.5],.42,fine?18:8))
  upper(m,1,GH+.35,fine)
  if(!fine)return m
  for(const s of SIDES){
    stripes(m,i=>box(s*GATE-.17,s*GATE+.17,.05+i*.3,.35+i*.3,.32,.34),6)
    fit(m,[s*6.2,5.4,.2],[0,0,1],lampShade());fit(m,[s*3.4,GH+.2,.32],[0,0,1],spot())
    m.put(F.GALVANISED,rod([s*7.2,.2,.34],[s*7.2,13.8,.34],.07,10));m.put(F.STEEL,box(s*(GATE-.16)-.05,s*(GATE-.16)+.05,.05,GH-.3,-.1,.04))
  }
  fit(m,[6,0,.3],[0,0,1],leaf());fit(m,[-5.4,.5,.3],[0,0,1],bottle());fit(m,[-6.6,1.6,.2],[0,0,1],panel())
  m.put(F.YELLOW,slab(-6.4,-5.6,3.3,4.1,.2,.24,.01)).put(F.BLACK,box(-6.06,-5.94,3.45,3.95,.24,.245)).put(F.RUBBER,box(-GATE+.1,GATE-.1,GH-.55,GH-.42,-.08,.02))
  return m
}
// The shutter that closes it.
function shutter(fine){
  const m=model(),n=fine?36:12,h=7/n
  for(let i=0;i<n;i++)for(const s of SIDES){
    const y=.12+i*h
    m.put(F.OWN,face([[-GATE,y,s*.03],[GATE,y,s*.03],[GATE,y+h*.82,s*.1],[-GATE,y+h*.82,s*.1]],[0,.25,s]),face([[-GATE,y+h*.82,s*.1],[GATE,y+h*.82,s*.1],[GATE,y+h,s*.03],[-GATE,y+h,s*.03]],[0,1,s*.5]))
  }
  m.put(F.RUBBER,box(-GATE,GATE,0,.12,-.06,.06));stripes(m,i=>box(-GATE+i*.9,-GATE+.9+i*.9,.12,.4,-.11,.11),10)
  if(fine)for(const x of [-2.4,0,2.4])m.put(F.WINDOW,box(x-.45,x+.45,1.55,1.9,.09,.108),box(x-.45,x+.45,1.55,1.9,-.108,-.09)).put(F.BLACK,box(x-.5,x+.5,1.5,1.55,-.112,.112),box(x-.5,x+.5,1.9,1.95,-.112,.112))
  return m
}

// ---- half of the roof of a bay: from the wall at z=0 to the pillars at z=25 ----
function roof(fine){
  const m=model(),L=25,holes=[[5,9],[15,19]],HX=2.2
  const plate=(x0,x1,z0,z1)=>m.put(F.GREY,face([[x0,1.05,z0],[x1,1.05,z0],[x1,1.05,z1],[x0,1.05,z1]],[0,1,0])).put(F.CREAM,face([[x0,.9,z0],[x1,.9,z0],[x1,.9,z1],[x0,.9,z1]],[0,-1,0]))
  plate(-W,-HX,0,L);plate(HX,W,0,L)
  for(const s of SIDES)m.put(F.CREAM,face([[-W,-.1,-.12*s],[W,-.1,-.12*s],[W,1.05,-.12*s],[-W,1.05,-.12*s]],[0,0,s]))
  m.put(F.ALUMINIUM,box(-W,W,1.02,1.16,-.3,.3))
  let from=0
  for(const [a,b] of [...holes,[L,L]]){plate(-HX,HX,from,a);from=b}
  for(const [a,b] of holes){
    // A skylight: four walls and a pitched frame.
    for(const s of SIDES)m.put(F.ALUMINIUM,box(s*HX-.08,s*HX+.08,.8,1.5,a,b))
    for(const z of [a,b])m.put(F.ALUMINIUM,box(-HX,HX,.8,1.5,z-.08,z+.08))
    m.put(F.ALUMINIUM,beam([0,2,a],[0,2,b],.12,.12))
    for(let i=0;i<=(fine?5:2);i++){const z=a+4*i/(fine?5:2);for(const s of SIDES)m.put(F.ALUMINIUM,beam([s*HX,1.5,z],[0,2,z],.07,.09,false))}
    if(fine)for(const s of SIDES)m.put(F.CLEAR,face([[s*HX,1.5,a],[0,2,a],[0,2,b],[s*HX,1.5,b]],[s*.25,1,0]))
  }
  for(const s of SIDES)m.put(F.CREAM,face([[s*W,.9,0],[s*W,1.05,0],[s*W,1.05,L],[s*W,.9,L]],[s,0,0]))
  // One truss a bay, on its left edge, and purlins across.
  const x=-W+.2,n=8
  m.put(F.DARK_STEEL,box(x-.15,x+.15,.45,.7,0,L),box(x-.15,x+.15,-1.95,-1.7,0,L))
  for(let i=0;i<n;i++){const a=L*i/n,b=a+L/n,c=(a+b)/2;m.put(F.DARK_STEEL,beam([x,-1.8,a],[x,.5,c],.13,.13,false),beam([x,.5,c],[x,-1.8,b],.13,.13,false))}
  for(let z=1.2;z<L;z+=(fine?2.4:4.8))m.put(F.GALVANISED,box(-W,W,.62,.9,z-.07,z+.07))
  for(const z of [7,18])m.put(F.GREY,box(-1.4,1.4,-.62,-.5,z-.3,z+.3))
  // A walkway and machines for the air.
  m.put(F.GALVANISED,slab(3.6,6.4,1.05,2.1,9.6,13,.04),box(-5.6,-4.8,1.1,1.16,0,L))
  if(!fine)return m
  for(const z of [7,18])for(const x of [-1.2,1.2])m.put(F.STEEL,rod([x,-.5,z],[x,.65,z],.012,5))
  for(const z of [10.5,12.1])fit(m,[5,2.11,z],[0,1,0],blower(.7))
  fit(m,[5,1.55,13.01],[0,0,1],louvre(2.4,.7))
  m.put(F.GALVANISED,turnedY([[1.05,.36],[1.5,.36],[1.5,.62],[1.62,.6],[1.8,.3],[1.84,0]],18).moved(-6.4,0,18),turnedY([[1.05,.28],[1.45,.28],[1.5,.42],[1.72,.46],[1.95,.3],[2.02,0]],14).moved(4.2,0,21))
  m.add(pipe([2.4,-.4,0],[2.4,-.4,L],.07,F.RED,5),tray([-3.4,-.45,0],[-3.4,-.45,L]),duct([5,-.55,1],[5,-.55,24],.42))
  for(let z=2;z<L;z+=3)m.put(F.BRASS,rod([2.4,-.4,z],[2.4,-.62,z],.02,6),turnedY([[-.65,.06],[-.63,.06]],10).moved(2.4,0,z))
  for(let z=.6;z<L;z+=1.2)m.put(F.GALVANISED,box(-5.62,-4.78,1.04,1.1,z-.03,z+.03))
  return m
}

// ---- a pillar in the middle of the hall ----
function column(fine){
  const m=model()
  for(const s of SIDES)m.put(F.DARK_STEEL,box(-.3,.3,0,14,s*.3-.04,s*.3+.04))
  m.put(F.DARK_STEEL,box(-.04,.04,0,14,-.28,.28),box(-.5,.5,13.7,14,-.5,.5),box(-.55,.55,0,.06,-.55,.55),beam([0,11,.3],[0,13.7,1.6].map((v,i)=>i===2?.62:v),.14,.14))
  for(const a of SIDES)for(const b of SIDES)m.put(F.YELLOW,box(a*.52-.06,a*.52+.06,0,1.3,b*.52-.06,b*.52+.06))
  for(const s of SIDES)for(const y of [.5,1.15])m.put(F.YELLOW,box(-.55,.55,y-.07,y+.07,s*.55-.04,s*.55+.04),box(s*.55-.04,s*.55+.04,y-.07,y+.07,-.55,.55))
  if(!fine)return m
  for(const a of SIDES)for(const b of SIDES)m.put(F.STEEL,bolt([a*.42,.06,b*.42],[0,1,0],.05,.05));stripes(m,i=>box(-.31,.31,1.6+i*.2,1.8+i*.2,.34,.345),5)
  fit(m,[0,1.5,-.34],[0,0,-1],bottle());fit(m,[.32,2.3,0],[1,0,0],reel(.28));fit(m,[-.32,1.9,0],[-1,0,0],panel(.4,.6))
  m.put(F.GREEN,box(-.3,.3,4.4,4.8,.345,.36)).put(F.WHITE,box(-.2,.05,4.55,4.65,.36,.363),box(.05,.2,4.5,4.7,.36,.363))
  return m
}

// ---- half of a side wall, z 0 to 25, the outside towards +X ----
function end(fine){
  const m=model(),L=25
  m.put(F.CONCRETE,box(-.25,.3,0,1,0,L)).put(F.TINT,ribbed(...outX(.12,1),0,L,1,10.4,fine,.4,.07),ribbed(...outX(.12,1),0,L,12.2,H,fine,.4,.07)).put(F.CREAM,face([[-.1,1,0],[-.1,1,L],[-.1,10.4,L],[-.1,10.4,0]],[-1,0,0]),face([[-.1,12.2,0],[-.1,12.2,L],[-.1,H,L],[-.1,H,0]],[-1,0,0]))
  m.put(F.WINDOW,box(.02,.1,10.4,12.2,0,L)).put(F.ALUMINIUM,box(-.2,.34,15.02,15.2,0,L)).put(F.TINT,box(-.1,.14,H,15.05,0,L))
  for(let i=0;i<=(fine?16:8);i++){const z=L*i/(fine?16:8);m.put(F.DARK_STEEL,box(-.06,.2,10.4,12.2,z-.04,z+.04))}
  for(const y of [10.4,12.2])m.put(F.DARK_STEEL,box(-.06,.24,y-.06,y+.06,0,L))
  for(const z of [.4,8.4,16.6])m.put(F.DARK_STEEL,...girder([-.4,0,z],[-.4,13.8,z],.3,.5))
  if(!fine)return m
  for(const z of [4,12.5,21]){fit(m,[.2,5.6,z],[1,0,0],lampShade());fit(m,[.2,8.9,z],[1,0,0],louvre(1.8,1))}
  fit(m,[.3,0,6],[1,0,0],leaf());fit(m,[.24,0,18.4],[1,0,0],ladder(13.4))
  for(const z of [1,24])m.put(F.GALVANISED,rod([.36,.2,z],[.36,13.8,z],.07,10))
  return m
}

// ---- twelve metres of shelves, five storeys of goods on pallets ----
const GOODS=[F.CREAM,F.WOOD,F.WHITE,F.SAND,F.GREY,F.BLUE,F.RED,F.OLIVE]
function rack(fine){
  const m=model(),X=6,D=1.35,levels=5,rise=2.1
  for(let i=0;i<=4;i++){
    const x=-X+3*i
    for(const s of SIDES)for(const z of fine?[D,.15]:[D])m.put(F.BLUE,box(x-.06,x+.06,0,10.6,s*z-.06,s*z+.06))
    if(fine)for(const s of SIDES)for(let k=0;k<5;k++)m.put(F.BLUE,beam([x,.2+k*2.1,s*.15],[x,1.25+k*2.1,s*D],.05,.05,false),beam([x,1.25+k*2.1,s*D],[x,2.3+k*2.1,s*.15],.05,.05,false))
    for(const s of SIDES)m.put(F.YELLOW,box(x-.1,x+.1,0,.9,s*(D+.09)-.05,s*(D+.09)+.05))
  }
  for(let k=0;k<levels;k++){
    const y=k*rise+.12
    if(k)for(const s of SIDES)for(const z of fine?[D,.15]:[D])m.put(F.ORANGE,box(-X,X,y-.16,y,s*z-.05,s*z+.05))
    for(const s of SIDES)for(let i=0;i<8;i++){
      const n=(i*5+k*3+(s>0?0:4))%11
      if(n===3)continue
      const x=-X+.8+i*1.486,h=.75+(n%4)*.28,z=s*.75,finish=GOODS[(n+k)%GOODS.length]
      if(!fine){m.put(finish,box(x-.54,x+.54,y,y+.14+h,z-.5,z+.5,'y-'+(s>0?'z-':'z+')));continue}
      m.put(F.WOOD,box(x-.58,x+.58,y,y+.14,z-.55,z+.55)).put(finish,box(x-.54,x+.54,y+.14,y+.14+h,z-.5,z+.5,'y-'))
      m.put(F.WHITE,box(x-.2,x+.06,y+h*.6,y+h*.6+.18,z+s*.5-.002,z+s*.5+.004)).put(F.GAP,box(x-.004,x+.004,y+.14,y+.14+h,z+s*.5-.002,z+s*.5+.003),box(x-.54,x+.54,y+.14+h*.5,y+.148+h*.5,z+s*.5-.002,z+s*.5+.003),box(x-.4,x-.1,y+.02,y+.11,z+s*.55-.002,z+s*.55+.003),box(x+.1,x+.4,y+.02,y+.11,z+s*.55-.002,z+s*.55+.003))
      if(n%3===0)for(const d of [-.3,.3])m.put(F.BLACK,box(x+d-.012,x+d+.012,y+.14,y+.15+h,z-.506,z+.506))
    }
  }
  if(fine)for(let k=1;k<levels;k++)for(const s of SIDES)for(let i=0;i<4;i++)m.put(F.WHITE,box(-X+1.4+i*3,-X+1.7+i*3,k*rise-.01,k*rise+.09,s*(D+.05)-.004,s*(D+.05)+.004))
  return m
}

export function* halls(){
  for(const fine of [true,false]){
    const plus=fine?'+':'',shade=fine?{reach:1,strength:.7}:false
    yield {name:'frtDock'+plus,model:dock(fine),shade:{reach:1.2,strength:.7}}
    yield {name:'frtGate'+plus,model:gate(fine),shade}
    yield {name:'frtShut'+plus,model:shutter(fine),shade:false}
    yield {name:'frtRoof'+plus,model:roof(fine),shade:false}
    yield {name:'frtColumn'+plus,model:column(fine),shade:false}
    yield {name:'frtEnd'+plus,model:end(fine),shade:false}
    yield {name:'frtRack'+plus,model:rack(fine),shade}
  }
}
