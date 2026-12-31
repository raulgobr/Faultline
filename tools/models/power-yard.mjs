import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Work,add,mid,span,angleL,beamH,channelU,TAU} from './power-work.mjs'

// High voltage: porcelain, transformers, breakers and isolators. Every builder draws
// the machine once for the whole yard and, with `close`, once for a few metres.
export const put=(w,parts)=>{for(const [f,m] of parts)w.of(f).add(m);return w}

// A box with round upright edges, open below.
export function tub(w,f,[x,y,z],[a,h,d],r=.1,n=3,lid=true){
  const ring=v=>[[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([i,j],k)=>span(0,TAU/4,n).map(t=>{
    const o=[Math.cos(t+k*TAU/4),0,Math.sin(t+k*TAU/4)]
    return [[x+i*(a/2-r)+o[0]*r,v,z+j*(d/2-r)+o[2]*r],o]
  }))
  const low=ring(y-h/2).reverse(),top=ring(y+h/2).reverse()
  w.skin(f,[low,top])
  if(lid)w.face(f,top.map(v=>v[0]),[0,1,0])
  return w
}
// Bolts along a line, both ends included.
export function boltRow(w,f,a,b,axis,step,r,h){
  const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/step))
  for(let i=0;i<=n;i++)w.bolt(f,mid(a,b,i/n),axis,r,h)
}
// A round dial on a wall, looking along `out` (x or z).
export function dial(w,p,out,r=.09){
  w.turn(F.BLACK,[[r*1.12,-.05],[r*1.12,.012],[r,.016]],{at:p,axis:out,n:16})
  w.turn(F.WHITE,[[r,.004],[0,.004]],{at:p,axis:out,n:16})
  const side=out[2]?[1,0,0]:[0,0,1]
  w.box(F.RED,add(add(p,out,.008),[0,r*.22,0]),out[2]?[.008,r*.75,.003]:[.003,r*.75,.008])
  for(let i=0;i<9;i++){const t=-2.3+i*.575,q=add(add(add(p,out,.007),side,Math.sin(t)*r*.8),[0,1,0],Math.cos(t)*r*.8);w.box(F.BLACK,q,out[2]?[.006,.014,.002]:[.002,.014,.006])}
}
// The warning everybody knows, on a plate that looks along z.
export function danger(w,[x,y,z],s=1,side=1){
  const t=(u,v,h)=>[x+u*s,y+v*s,z+side*h]
  w.box(F.YELLOW,[x,y,z],[.3*s,.3*s,.006])
  w.plate(F.BLACK,[t(-.125,-.1,.005),t(.125,-.1,.005),t(0,.125,.005)],.003)
  w.plate(F.YELLOW,[t(-.088,-.079,.008),t(.088,-.079,.008),t(0,.084,.008)],.003)
  w.plate(F.BLACK,[t(.016,.06,.011),t(-.026,-.008,.011),t(.004,-.004,.011),t(-.012,-.062,.011),t(.03,.012,.011),t(.002,.01,.011)],.003)
}
// A steel cupboard with a door towards +z (or -z), on its feet.
export function cupboard(w,f,[x,y,z],[a,h,d],close,{side=1,glass=true}={}){
  const front=z+side*d/2,o=[0,0,side]
  w.box(f,[x,y,z],[a,h,d]);w.box(f,[x,y+h/2+.03,z+side*.03],[a+.1,.06,d+.12])
  if(!close){w.box(F.DARK_STEEL,[x-a*.36,y,front],[.03,.22,.05]);return w}
  w.box(F.GAP,[x,y,front],[a-.09,h-.09,.012]);w.box(f,[x,y,front+side*.012],[a-.115,h-.115,.03])
  for(const v of [-.36,0,.36])put(w,kit.hinge({kind:'door',h:.13,at:[x+a/2-.05,y+v*h,front+side*.03],out:o}))
  put(w,kit.latch({at:[x-a*.34,y+.02,front+side*.028],out:o}));put(w,kit.padlock({at:[x-a*.34,y-.08,front+side*.05],out:o,w:.045}))
  put(w,kit.louvre({w:a*.62,h:h*.14,at:[x,y-h*.34,front+side*.028],out:o}))
  danger(w,[x,y+(glass?-.02:h*.2),front+side*.031],Math.min(1,a*1.1),side)
  if(glass){
    w.box(F.DARK_STEEL,[x,y+h*.3,front+side*.03],[a*.68,h*.2,.02]);w.box(F.WINDOW,[x,y+h*.3,front+side*.041],[a*.6,h*.165,.004])
    for(const k of [-1,0,1])dial(w,[x+k*a*.18,y+h*.3,front+side*.03],o,.05)
  }
  for(const u of [-.3,-.1,.1,.3])w.tube(F.GALVANISED,[x+u*a,y-h/2,z],[x+u*a,y-h/2-.6,z],.024,{n:7})
  return w
}

// Sheds in two sizes, glazed, between cast caps. One metre high, stretched to length.
export function insulator(){
  const w=new Work(),line=[[.058,.05]],n=19
  for(let i=0;i<n;i++){
    const y=.062+i*.0462,r=i%2?.135:.165
    line.push([.06,y],[.075,y+.012],[r-.006,y+.006],[r,y+.0095],[r-.004,y+.0145],[.078,y+.029],[.06,y+.037])
  }
  line.push([.058,.95])
  w.turn(F.TINT,line,{n:22,smooth:true})
  for(const [y,s] of [[0,1],[1,-1]]){
    w.turn(F.GALVANISED,s>0?[[0,y],[.105,y],[.105,y+.016],[.084,y+.019],[.08,y+.05],[.062,y+.056]]:[[.062,y-.056],[.08,y-.05],[.084,y-.019],[.105,y-.016],[.105,y],[0,y]],{n:18})
    w.bolts(F.STEEL,[0,y+s*.017,0],[0,s,0],.094,8,.0075,{h:.008})
  }
  return w.parts()
}
export function turret(close){
  const w=new Work(),n=close?22:10
  w.turn(F.OWN,[[.25,-.18],[.25,.12],[.2,.14],[.2,.18],[0,.18]],{n})
  if(!close)return w.parts()
  for(const y of [-.17,.1])w.turn(F.OWN,[[.24,y-.022],[.31,y-.022],[.31,y+.022],[.24,y+.022]],{n})
  w.bolts(F.STEEL,[0,-.148,0],[0,1,0],.283,14,.014);w.bolts(F.STEEL,[0,.122,0],[0,1,0],.283,14,.014)
  w.box(F.OWN,[.27,-.03,0],[.12,.13,.2]);for(const y of [-.07,.01])for(const z of [-.07,.07])w.bolt(F.STEEL,[.33,y,z],[1,0,0],.008)
  w.pipe(F.GALVANISED,[[.3,-.08,.03],[.3,-.24,.03],[.1,-.27,.1]],.014,{n:6})
  return w.parts()
}
export function cap(close){
  const w=new Work(),n=close?18:8
  w.turn(F.OWN,[[0,-.12],[.13,-.12],[.15,-.08],[.15,.02],[.1,.06],[0,.06]],{n})
  w.box(F.OWN,[0,.12,0],[.06,.16,.14])
  if(!close)return w.parts()
  w.turn(F.STEEL,[[.15,-.05],[.158,-.045],[.158,-.02],[.15,-.015]],{n});w.bolts(F.STEEL,[0,.02,0],[0,1,0],.122,6,.012)
  for(const y of [.09,.15])for(const z of [-.04,.04])for(const s of [-1,1])w.bolt(F.STEEL,[s*.03,y,z],[s,0,0],.013,.012)
  w.box(F.OWN,[-.055,.14,0],[.05,.13,.12]);w.tube(F.ALUMINIUM,[-.055,.16,0],[-.32,.27,0],.021,{n:8})
  w.wheel(F.ALUMINIUM,[0,-.02,0],[0,1,0],.27,{n:20,spokes:4,rim:.017})
  return w.parts()
}

// --- the transformer, its foundation not included ----------------------------------
function radiator(w,s,close){
  const x=s*2.95,panels=close?17:9
  for(let i=0;i<panels;i++){
    const z=(i/(panels-1)-.5)*2.6
    if(!close){w.box(F.OWN,[x,2.05,z],[.93,2.5,.07]);continue}
    // Pressed sheet, five flutes wide. Both ends run flat into the headers.
    const outline=(y,fat)=>span(0,TAU,28).slice(0,28).map(t=>{
      const u=Math.cos(t),v=Math.sin(t),k=v<0?-1:1,deep=(.006+.017*fat*Math.abs(Math.sin((u*.5+.5)*Math.PI*5))**.8)*Math.min(1,Math.abs(v)*4)
      return [[x+u*.46,y,z+k*deep],[Math.abs(u)>.985?Math.sign(u):.35*Math.cos((u*.5+.5)*Math.PI*10),0,Math.abs(u)>.985?0:k]]
    }).reverse()
    w.skin(F.OWN,[outline(.8,0),outline(.94,1),outline(3.16,1),outline(3.3,0)])
  }
  for(const y of [.92,3.18])for(const dx of close?[-.3,.3]:[-.3]){
    w.tube(F.OWN,[x+dx,y,-1.36],[x+dx,y,1.36],.075,{n:close?14:6,caps:'ab'})
    if(close)for(const z of [-1.36,1.36]){w.turn(F.OWN,[[.12,-.02],[.12,.02],[0,.02]],{at:[x+dx,y,z],axis:[0,0,Math.sign(z)],n:14});w.bolts(F.STEEL,[x+dx,y,z+Math.sign(z)*.02],[0,0,Math.sign(z)],.096,8,.011)}
  }
  for(const y of [.98,3.12])for(const z of [-.8,.8]){
    const a=[s*2.28,y,z],b=[s*2.62,y,z]
    w.tube(F.OWN,a,b,.085,{n:close?14:6})
    if(!close)continue
    w.flanges(F.OWN,mid(a,b,.35),[1,0,0],.085,{n:14,studs:8,bolts:F.STEEL,wide:.14,thick:.02});w.box(F.DARK_STEEL,[s*2.4,y+.19,z],[.03,.16,.03]);w.box(F.RED,[s*2.4,y+.28,z+.05],[.025,.03,.17])
  }
  // The frame that carries the fans.
  for(const y of [.72,3.38])w.box(F.DARK_STEEL,[s*3.44,y,0],[.06,.07,2.8])
  for(const z of [-1.38,0,1.38])w.box(F.DARK_STEEL,[s*3.44,2.05,z],[.06,2.7,.06])
  for(const z of [-.7,.7])for(const y of close?[1.4,2.65]:[2.05]){
    if(close)put(w,kit.fan({r:.48,blades:7,guard:'rings',d:.15,at:[s*3.5,y,z],out:[s,0,0],frame:F.OWN}))
    else{w.turn(F.DARK_STEEL,[[.5,-.06],[.5,.05],[.45,.05]],{at:[s*3.5,y,z],axis:[s,0,0],n:12});w.turn(F.GAP,[[.45,.03],[0,.03]],{at:[s*3.5,y,z],axis:[s,0,0],n:12})}
    if(close)w.pipe(F.RUBBER,[[s*3.5,y-.5,z+.1],[s*3.5,y-.62,z+.1],[s*3.46,.8,z+.24]],.012,{n:5})
  }
}
function conservator(w,close){
  const n=close?28:12,at=[-.5,5.1,-.75]
  w.turn(F.OWN,[[0,-1.68],[.22,-1.66],[.39,-1.59],[.475,-1.48],[.475,1.48],[.39,1.59],[.22,1.66],[0,1.68]],{at,axis:[1,0,0],n,smooth:close})
  for(const x of [-1.6,.6]){
    w.box(F.OWN,[x,4.32,-.75],[.1,.78,.5]);if(!close)continue
    w.box(F.OWN,[x,3.93,-.75],[.32,.03,.62]);for(const i of [-1,1])for(const j of [-1,1])w.bolt(F.STEEL,[x+i*.11,3.945,-.75+j*.26],[0,1,0],.017)
    w.turn(F.OWN,[[.478,-.05],[.488,-.05],[.488,.05],[.478,.05]],{at:[x,5.1,-.75],axis:[1,0,0],n})
  }
  if(!close)return
  for(const x of [-1.98,.98])w.turn(F.OWN,[[.476,-.014],[.5,-.014],[.5,.014],[.476,.014]],{at:[x,5.1,-.75],axis:[1,0,0],n})
  w.bolts(F.STEEL,[1.18,5.1,-.75],[1,0,0],.19,10,.013);w.turn(F.OWN,[[.24,-.02],[.24,.025],[0,.03]],{at:[1.15,5.1,-.75],axis:[1,0,0],n:18})
  dial(w,[-2.2,5.1,-.75],[-1,0,0],.13)
  // Its breath goes through a glass of blue crystals, its oil through the relay.
  w.pipe(F.OWN,[[-1.9,5.52,-.72],[-1.9,5.75,-.72],[-2.42,5.75,-.72],[-2.42,2.7,-.72]],.022,{n:7,bend:.12})
  w.turn(F.DARK_STEEL,[[.07,0],[.07,.05],[.03,.07]],{at:[-2.42,2.64,-.72],n:12});w.turn(F.BLUE,[[.058,0],[.058,.24]],{at:[-2.42,2.4,-.72],n:14});w.turn(F.DARK_STEEL,[[0,-.07],[.05,-.05],[.07,0]],{at:[-2.42,2.4,-.72],n:12})
  w.pipe(F.OWN,[[.4,4.68,-.62],[.4,4.4,-.5],[1.05,4.2,-.2],[1.05,3.9,-.2]],.045,{n:10,bend:.16})
  w.box(F.RED,[.74,4.3,-.35],[.17,.17,.2],{x:[.83,-.26,.4],y:[.24,.96,.1]});w.box(F.WINDOW,[.8,4.3,-.25],[.1,.07,.02])
}
export function trafo(close){
  const w=new Work(),n=close?6:2
  tub(w,F.OWN,[0,2.28,0],[4.56,2.96,2.26],.2,n,false)
  for(const z of [-.78,.78])w.bar(F.DARK_STEEL,beamH(.22,.2,.025,.016),[-2.7,.71,z],[2.7,.71,z],{caps:true})
  for(const y of [3.79,3.86])tub(w,F.OWN,[0,y,0],[4.86,.05,2.56],.14,n)
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++)w.bar(close?F.OWN:F.DARK_STEEL,channelU(.1,.13,.016),[i*.92,.84,s*1.13],[i*.92,3.74,s*1.13],{up:[s,0,0]})
    radiator(w,s,close)
  }
  conservator(w,close)
  cupboard(w,F.YELLOW,[2.62,1.75,1.72],[.8,1.6,.46],close)
  if(!close)return w.parts()
  for(const s of [-1,1]){
    boltRow(w,F.STEEL,[-2.3,3.885,s*1.22],[2.3,3.885,s*1.22],[0,1,0],.155,.016);boltRow(w,F.STEEL,[s*2.37,3.885,-1.05],[s*2.37,3.885,1.05],[0,1,0],.155,.016)
    boltRow(w,F.STEEL,[-2.3,3.765,s*1.22],[2.3,3.765,s*1.22],[0,-1,0],.155,.016)
    // Two belts around the tank, lugs to lift it by, and pads for the jacks.
    for(const y of [1.35,2.95])w.box(F.OWN,[0,y,s*1.155],[4.1,.07,.05])
    for(const i of [-1,1]){
      w.plate(F.OWN,[[i*2.02,3.2,s*1.14],[i*2.02,3.72,s*1.14],[i*2.02,3.72,s*1.36],[i*2.02,3.5,s*1.36]],.03);w.turn(F.OWN,[[.035,-.05],[.06,-.05],[.06,.05],[.035,.05]],{at:[i*2.02,3.62,s*1.33],axis:[1,0,0],n:10})
      w.box(F.OWN,[i*1.96,.92,s*1.26],[.32,.05,.26]);w.plate(F.OWN,[[i*1.96,.94,s*1.14],[i*1.96,1.3,s*1.14],[i*1.96,.94,s*1.37]],.02)
      w.box(F.COPPER,[i*2.2,.72,s*1.08],[.05,.42,.006]);w.bolt(F.BRASS,[i*2.2,.88,s*1.086],[0,0,s],.016)
    }
  }
  put(w,kit.ladder({h:3.2,w:.42,step:.3,stand:.2,at:[-1.38,.62,1.17],out:[0,0,1]}))
  // Valves, dials, the plate with its figures, conduits along the lid.
  for(const x of [-.46,.46]){w.pipe(F.OWN,[[x,.98,1.13],[x,.98,1.36]],.05,{n:10});w.flanges(F.OWN,[x,.98,1.29],[0,0,1],.05,{n:12,studs:6,bolts:F.STEEL,wide:.092,thick:.018});put(w,kit.valveWheel({r:.1,at:[x,1.1,1.42],out:[0,.3,1]}))}
  dial(w,[.32,2.35,1.17],[0,0,1],.1);dial(w,[.62,2.35,1.17],[0,0,1],.1)
  for(const x of [.32,.62])w.pipe(F.COPPER,[[x,2.45,1.2],[x,2.62,1.2],[x-.1,3.7,1.24]],.007,{n:5})
  w.box(F.ALUMINIUM,[-.46,2.3,1.165],[.5,.36,.008]);w.box(F.BLACK,[-.46,2.43,1.171],[.44,.05,.003])
  for(let i=0;i<6;i++){w.box(F.BLACK,[-.58,2.36-i*.036,1.171],[.17,.012,.002]);w.box(F.BLACK,[-.33,2.36-i*.036,1.171],[.13+.02*(i%3),.012,.002])}
  for(const x of [-.68,-.24])for(const y of [2.15,2.45])w.bolt(F.STEEL,[x,y,1.169],[0,0,1],.009,.005)
  danger(w,[1.38,2.75,1.165],1.35)
  for(const [y,r] of [[3.7,.022],[3.64,.018]])w.pipe(F.GALVANISED,[[-2.42,y,1.33],[2.5,y,1.33],[2.5,2.62,1.5]],r,{n:7,bend:.1})
  for(let i=-2;i<=2;i++)w.box(F.STEEL,[i*1.02,3.67,1.31],[.04,.13,.05])
  // On the lid: two manholes and the valve that opens when the oil boils.
  for(const [x,z] of [[1.75,-.55],[-1.9,.3]]){w.turn(F.OWN,[[.24,0],[.24,.05],[.31,.05],[.31,.085],[0,.09]],{at:[x,3.88,z],n:22});w.bolts(F.STEEL,[x,3.967,z],[0,1,0],.275,12,.014)}
  w.turn(F.RED,[[.13,0],[.13,.16],[.1,.2],[0,.23]],{at:[2.02,3.88,.55],n:16});w.box(F.YELLOW,[2.02,4.16,.55],[.03,.12,.03])
  return w.parts()
}

// --- one phase of a breaker: a dead tank with two horns -----------------------------
const LEAN=.42,horn=(s,up)=>[0,2.3+Math.cos(LEAN)*up,s*(.8+Math.sin(LEAN)*up)]
export function breaker(close){
  const w=new Work(),n=close?28:12
  w.turn(F.GREY,[[0,-1.38],[.2,-1.36],[.38,-1.27],[.46,-1.14],[.46,1.14],[.38,1.27],[.2,1.36],[0,1.38]],{at:[0,2.1,0],axis:[0,0,1],n,smooth:close})
  for(const s of [-1,1]){
    w.tube(F.GREY,horn(s,-.2),horn(s,.02),.24,{n});if(!close)w.tube(F.GREY,horn(s,-.3),horn(s,-.14),.31,{n,caps:'b'})
    const tip=horn(s,2.58)
    w.tube(F.ALUMINIUM,horn(s,2.5),horn(s,2.66),.13,{n:close?16:8,caps:'b'});w.box(F.ALUMINIUM,[0,tip[1]+.08,tip[2]+s*.1],[.16,.05,.34])
    for(const x of [-1,1])w.bar(F.GALVANISED,angleL(.12,.12,.012),[x*.36,0,s*.62],[x*.36,1.72,s*.62],{up:[0,0,-s]})
    w.box(F.GALVANISED,[0,1.66,s*.62],[.84,.14,.1])
  }
  if(!close){cupboard(w,F.WHITE,[.66,1.45,.1],[.44,1,.62],false);return w.parts()}
  for(const s of [-1,1]){
    // Rings of the current transformers and the flanges below the porcelain.
    w.turn(F.GREY,[[.24,-.02],[.33,0],[.33,.2],[.24,.22]],{at:horn(s,-.32),axis:[0,Math.cos(LEAN),s*Math.sin(LEAN)],n:24})
    w.turn(F.GREY,[[.2,0],[.31,0],[.31,.035],[0,.035]],{at:horn(s,.0),axis:[0,Math.cos(LEAN),s*Math.sin(LEAN)],n:24});w.bolts(F.STEEL,horn(s,.035),[0,Math.cos(LEAN),s*Math.sin(LEAN)],.275,14,.016)
    for(const z of [.99,1.06])w.turn(F.GREY,[[.45,-.02],[.56,-.02],[.56,.02],[.45,.02]],{at:[0,2.1,s*z],axis:[0,0,1],n})
    w.bolts(F.STEEL,[0,2.1,s*1.08],[0,0,s],.515,22,.017);w.bolts(F.STEEL,[0,2.1,s*.97],[0,0,-s],.515,22,.017)
    w.turn(F.GREY,[[.17,0],[.17,.05],[0,.06]],{at:[0,2.1,s*1.36],axis:[0,0,s],n:18});w.bolts(F.STEEL,[0,2.1,s*1.41],[0,0,s],.135,8,.013)
    const tip=horn(s,2.58)
    w.wheel(F.ALUMINIUM,horn(s,2.42),[0,Math.cos(LEAN),s*Math.sin(LEAN)],.3,{n:22,spokes:4,rim:.02})
    for(const x of [-.045,.045])for(const z of [.02,.1,.18])w.bolt(F.STEEL,[x,tip[1]+.105,tip[2]+s*z],[0,1,0],.014)
    // The frame: base plates, anchors, crossed braces, saddles under the tank.
    for(const x of [-1,1]){
      w.box(F.GALVANISED,[x*.36,.32,s*.62],[.3,.025,.3]);for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])w.bolt(F.STEEL,[x*.36+i*.11,.333,s*.62+j*.11],[0,1,0],.02,.03)
      w.bar(F.GALVANISED,angleL(.07,.07,.008),[x*.37,.45,s*.6],[x*.37,1.6,-s*.6],{up:[x,0,0]})
      for(const y of [.5,1.52])for(const j of [-.03,.04])w.bolt(F.STEEL,[x*.375,y+j,s*.6],[x,0,0],.015)
    }
    w.bar(F.GALVANISED,angleL(.07,.07,.008),[-.36,.45,s*.625],[.36,1.6,s*.625],{up:[0,0,s]});w.bar(F.GALVANISED,angleL(.07,.07,.008),[.36,.45,s*.605],[-.36,1.6,s*.605],{up:[0,0,-s]})
    w.plate(F.GALVANISED,[[-.38,1.7,s*.62],[.38,1.7,s*.62],[.34,1.92,s*.62],[-.34,1.92,s*.62]],.02)
  }
  w.plinth(F.CONCRETE,[0,0,0],[1.1,.31,1.7],.04)
  cupboard(w,F.WHITE,[.66,1.45,.1],[.44,1,.62],true,{side:1});for(const y of [1.1,1.8])w.box(F.GALVANISED,[.42,y,.1],[.12,.06,.5])
  // Gas line with its gauge, the drive rod, a strap to earth, the number of the bay.
  w.pipe(F.COPPER,[[.46,2.2,-.8],[.56,2.2,-.8],[.56,2.2,.1],[.6,1.98,.1]],.011,{n:6});dial(w,[.52,2.36,-.4],[1,0,0],.08);w.tube(F.BRASS,[.44,2.36,-.4],[.5,2.36,-.4],.02,{n:7})
  w.tube(F.STEEL,[.5,1.98,.24],[.36,2.12,.3],.03,{n:8});w.box(F.COPPER,[-.42,.7,.62],[.005,1.4,.05]);for(const y of [.2,.7,1.2])w.bolt(F.BRASS,[-.423,y,.62],[-1,0,0],.014)
  w.box(F.WHITE,[0,2.1,1.425],[.17,.13,.006]);w.box(F.BLACK,[-.03,2.1,1.43],[.02,.08,.003]);w.box(F.BLACK,[.03,2.1,1.43],[.05,.08,.003])
  for(const z of [-.5,0,.5])w.turn(F.GREY,[[.462,-.03],[.475,-.03],[.475,.03],[.462,.03]],{at:[0,2.1,z],axis:[0,0,1],n})
  return w.parts()
}
// One phase of an isolator: two porcelain posts that turn, and an arm on each.
export function isolator(close){
  const w=new Work(),n=close?18:8
  for(const s of [-1,1]){
    for(const x of close?[-1,1]:[0])w.bar(F.GALVANISED,close?channelU(.09,.24,.012):[[-.13,-.13],[.13,-.13],[.13,.13],[-.13,.13]],[x*.06,0,s*1.1],[x*.06,2.66,s*1.1],{up:[0,0,x||1]})
    w.turn(F.GALVANISED,[[.16,2.8],[.16,2.86],[0,2.86]],{at:[0,0,s*1.1],n});w.turn(F.ALUMINIUM,[[.13,4.74],[.15,4.77],[.15,4.86],[.07,4.92],[0,4.92]],{at:[0,0,s*1.1],n})
    w.tube(F.ALUMINIUM,[0,4.85,s*1.1],[0,4.85,s*.02],.045,{n:close?12:6})
    w.box(F.ALUMINIUM,[0,4.9,s*1.38],[.12,.05,.4])
  }
  w.bar(F.GALVANISED,[[-.17,-.1],[.17,-.1],[.17,.1],[-.17,.1]],[0,2.74,-1.45],[0,2.74,1.45],{caps:true})
  w.box(F.GREY,[.24,1.25,1.1],[.26,.5,.3])
  if(!close)return w.parts()
  for(const s of [-1,1]){
    w.plinth(F.CONCRETE,[0,0,s*1.1],[.72,.3,.72],.04);w.box(F.GALVANISED,[0,.315,s*1.1],[.46,.026,.46])
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){w.bolt(F.STEEL,[i*.18,.33,s*1.1+j*.18],[0,1,0],.024,.036);w.plate(F.GALVANISED,[[i*.13,.33,s*1.1+j*.1],[i*.21,.33,s*1.1+j*.1],[i*.13,.56,s*1.1+j*.1]],.01)}
    for(let y=.7;y<2.5;y+=.45)for(const z of [-1,1])w.box(F.GALVANISED,[0,y,s*1.1+z*.1],[.2,.09,.012])
    w.bolts(F.STEEL,[0,2.862,s*1.1],[0,1,0],.135,8,.013);w.turn(F.BLACK,[[.1,2.84],[.21,2.84],[.21,2.87],[.1,2.87]],{at:[0,0,s*1.1],n:18})
    for(const x of [-.035,.035])for(const z of [1.28,1.36,1.48,1.54])w.bolt(F.STEEL,[x,4.925,s*z],[0,1,0],.012)
    // Fingers that grip the other arm, a horn for the arc, and a braid of copper.
    for(const x of [-.05,-.025,.025,.05])w.box(s>0?F.COPPER:F.ALUMINIUM,[x*(s>0?1:.4),4.85,s*.03],[.012,.11,.3])
    w.pipe(F.STEEL,[[0,4.9,s*.32],[0,5.1,s*.26],[0,5.36,s*(-.12)]],.012,{n:6,bend:.1});w.pipe(F.COPPER,[[.07,4.86,s*1.1],[.16,4.95,s*1.2],[.05,4.93,s*1.34]],.022,{n:7,bend:.08})
    for(const z of [.35,.75])w.turn(F.STEEL,[[.046,-.03],[.06,-.03],[.06,.03],[.046,.03]],{at:[0,4.85,s*z],axis:[0,0,1],n:12})
  }
  // The rod that turns both posts, the crank, and the lever with its lock.
  w.tube(F.STEEL,[.23,2.86,-1.1],[.23,2.86,1.1],.02,{n:8});for(const s of [-1,1]){w.box(F.STEEL,[.12,2.86,s*1.1],[.26,.03,.07]);w.bolt(F.STEEL,[.23,2.88,s*1.1],[0,1,0],.026)}
  w.tube(F.STEEL,[.28,1.5,1.1],[.28,2.84,1.1],.021,{n:8});for(const y of [1.8,2.4])w.box(F.GALVANISED,[.2,y,1.1],[.2,.05,.07])
  w.tube(F.RED,[.36,1.3,1.27],[.36,1.62,1.62],.016,{n:7,caps:'b'});put(w,kit.padlock({at:[.38,1.12,1.2],out:[1,0,0],w:.05}))
  danger(w,[.24,1.25,1.252],.7);w.box(F.WHITE,[0,2.74,1.455],[.2,.13,.006]);for(const x of [-.05,.02])w.box(F.BLACK,[x,2.74,1.459],[.03,.08,.003])
  w.box(F.COPPER,[-.17,1.3,-1.1],[.005,2.6,.05]);for(const y of [.5,1.3,2.1])w.bolt(F.BRASS,[-.173,y,-1.1],[-1,0,0],.014)
  for(let i=0;i<6;i++)for(const x of [-.171,.171])w.bolt(F.STEEL,[x,2.74,-1.2+i*.48],[Math.sign(x),0,0],.014)
  return w.parts()
}
