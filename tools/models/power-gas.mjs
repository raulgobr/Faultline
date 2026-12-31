import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Work,add,mid,polar,angleL,beamH,channelU,TAU} from './power-work.mjs'
import {put,boltRow,danger,dial,cupboard} from './power-yard.mjs'

// The gas turbine with its filter house and stack, what hangs on the chimneys,
// and the fence around it all.
const four=[[-1,-1],[1,-1],[1,1],[-1,1]]
// Posts, two rails and a toe board from a to b, both on the floor.
function rail(w,f,a,b,step=1.3,high=1.1){
  const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/step)),up=(p,y)=>[p[0],p[1]+y,p[2]]
  for(let i=0;i<=n;i++){const p=mid(a,b,i/n);w.tube(f,p,up(p,high),.021,{n:7});w.box(f,up(p,.008),[.11,.016,.11])}
  for(const y of [high,high*.52])w.tube(f,up(a,y),up(b,y),.021,{n:7,caps:'ab'})
  w.bar(f,[[-.004,0],[.004,0],[.004,.1],[-.004,.1]],up(a,.01),up(b,.01),{caps:true})
}
// --- the housing of the turbine -----------------------------------------------------
const ribs=[-4.4,-1.9,.6,3.1,5.6]
export function gas(close){
  const w=new Work()
  w.box(F.OWN,[.6,2.72,0],[13,4.04,4.2],{skip:'-y'});w.box(F.DARK_STEEL,[.6,4.85,0],[13.2,.2,4.4])
  if(!close){for(const x of ribs)w.box(F.DARK_STEEL,[x,2.7,0],[.18,4.2,4.36]);for(const s of [-1,1]){w.box(F.BLACK,[-3.15,1.95,s*2.1],[1.1,2.3,.06]);w.box(F.BLACK,[4.35,3.3,s*2.1],[1.9,1.1,.06])}return w.parts()}
  for(const s of [-1,1]){
    const o=[0,0,s],z=s*2.1
    w.bar(F.DARK_STEEL,beamH(.2,.26,.02,.014),[-5.9,.84,s*2.16],[7.1,.84,s*2.16],{caps:true})
    for(const x of ribs){w.bar(F.DARK_STEEL,channelU(.12,.18,.012),[x,.9,z],[x,4.76,z],{up:[1,0,0]});boltRow(w,F.STEEL,[x-.05,1.1,z+s*.122],[x-.05,4.6,z+s*.122],o,.5,.013);boltRow(w,F.STEEL,[x+.05,1.1,z+s*.122],[x+.05,4.6,z+s*.122],o,.5,.013)}
    // Sound-proof panels, two above each other in every bay, with a joint between.
    for(const [a,b] of [[-5.9,-4.4],[-1.9,.6],[.6,3.1],[3.1,5.6],[5.6,7.1]])for(const [y,h] of [[1.86,1.72],[3.7,1.86]]){
      const x=(a+b)/2,l=b-a-.22;w.box(F.GAP,[x,y,z],[l,h,.012]);w.box(F.OWN,[x,y,z+s*.02],[l-.04,h-.04,.04]);for(const i of [-1,1])for(const j of [-1,0,1])w.bolt(F.STEEL,[x+i*(l/2-.08),y+j*(h/2-.1),z+s*.04],o,.012)
    }
    // The way in: a heavy door with a small window and two long handles.
    w.box(F.GAP,[-3.15,1.98,z],[1.16,2.26,.02]);w.box(F.OWN,[-3.15,1.98,z+s*.035],[1.08,2.18,.07]);w.box(F.DARK_STEEL,[-3.15,2.55,z+s*.07],[.42,.42,.02]);w.box(F.BLACK,[-3.15,2.55,z+s*.076],[.34,.34,.02])
    for(const y of [1.25,2.72])put(w,kit.hinge({kind:'door',h:.18,at:[-2.62,y,z+s*.075],out:o}));for(const y of [1.5,2.2]){w.box(F.STEEL,[-3.6,y,z+s*.085],[.07,.12,.03]);w.box(F.STEEL,[-3.52,y,z+s*.12],[.26,.03,.03])}
    danger(w,[-3.15,1.75,z+s*.074],.9,s);w.box(F.OWN,[-3.15,3.86,z+s*.02],[2.2,1.4,.04]);w.box(F.WHITE,[-3.15,3.72,z+s*.045],[1.5,.4,.01]);for(const [x,l] of [[-3.62,.34],[-3.2,.3],[-2.76,.36]])w.box(F.BLUE,[x,3.72,z+s*.052],[l,.16,.006])
    w.bar(F.GALVANISED,[[-.6,0],[.6,0],[.6,.04],[-.6,.04]],[-3.15,3.24,z],[-3.15,3.16,z+s*.7],{caps:true})
    put(w,kit.louvre({w:1.9,h:1.1,at:[4.35,3.55,z+s*.045],out:o}));put(w,kit.louvre({w:1.5,h:.8,at:[-.65,1.7,z+s*.045],out:o}))
    // Four steps down from the foundation, and rails to both sides of them.
    for(let i=0;i<4;i++)w.box(F.GALVANISED,[-3.15,.66-.175*(i+1)+.1,s*(2.93+.26*i)],[1.1,.035,.25]);for(const x of [-3.72,-2.58]){w.plate(F.DARK_STEEL,[[x,.7,s*2.8],[x,.48,s*2.8],[x,0,s*3.62],[x,0,s*3.9]],.012);w.tube(F.YELLOW,[x,.7,s*2.82],[x,1.75,s*2.82],.021,{n:7});w.tube(F.YELLOW,[x,.05,s*3.75],[x,1.05,s*3.75],.021,{n:7});w.tube(F.YELLOW,[x,1.75,s*2.82],[x,1.05,s*3.75],.021,{n:7,caps:'ab'})}
    rail(w,F.YELLOW,[-2.5,.7,s*2.72],[8,.7,s*2.72]);rail(w,F.YELLOW,[-8.1,.7,s*2.72],[-3.8,.7,s*2.72])
  }
  // Fuel comes in through a yellow pipe with a valve, a dial and a flange at every turn.
  w.pipe(F.YELLOW,[[7.7,.75,2.42],[7.7,1.25,2.42],[1.4,1.25,2.42],[1.4,1.25,2.1]],.075,{n:12,bend:.16});for(const x of [2.4,3.9,5.4,6.9]){w.flanges(F.YELLOW,[x,1.25,2.42],[1,0,0],.075,{n:14,studs:8,bolts:F.STEEL,wide:.14,thick:.02});w.box(F.DARK_STEEL,[x-.6,.95,2.42],[.05,.5,.12])}
  put(w,kit.valveWheel({r:.16,at:[4.6,1.46,2.42],out:[0,1,0]}));w.tube(F.STEEL,[4.6,1.3,2.42],[4.6,1.46,2.42],.02,{n:7});w.tube(F.BRASS,[3.3,1.3,2.42],[3.3,1.5,2.42],.012,{n:6});dial(w,[3.3,1.58,2.44],[0,0,1],.08)
  put(w,kit.cableTray({l:11.5,w:.4,h:.08,cables:8,hangers:0,at:[1,4.42,-2.34],out:[0,1,0],up:[0,0,-1]}));cupboard(w,F.GREY,[6.35,1.75,-2.3],[1.1,1.7,.34],true,{side:-1})
  // The roof: an upstand all around, joints, two cowls, eyes for the crane.
  for(const s of [-1,1]){w.box(F.DARK_STEEL,[.6,4.99,s*2.17],[13.2,.08,.05]);w.box(F.DARK_STEEL,[.6+s*6.57,4.99,0],[.05,.08,4.4])}
  for(const x of ribs){w.box(F.OWN,[x,4.97,0],[.12,.05,4.3]);for(const z of [-1.7,1.7]){w.box(F.STEEL,[x+.4,4.96,z],[.16,.02,.16]);w.pipe(F.STEEL,[[x+.35,4.96,z],[x+.35,5.08,z],[x+.45,5.08,z],[x+.45,4.96,z]],.013,{n:6,bend:.04})}}
  for(const x of [-3.2,4.4]){w.turn(F.GALVANISED,[[.42,0],[.42,.5],[.68,.56],[.7,.66],[.4,.88],[0,.92]],{at:[x,4.95,.5],n:28});for(let k=0;k<8;k++){const p=polar(k*TAU/8,.43);w.box(F.STEEL,[x+p[0],5.45,.5+p[2]],[.03,.14,.03])}}
  return w.parts()
}
// --- the filter house on its legs ---------------------------------------------------
export function intake(close){
  const w=new Work(),X=-6.4
  w.box(F.OWN,[X,8.2,0],[5,6,6.4]);w.box(F.DARK_STEEL,[X,11.35,0],[5.4,.3,6.8]);w.box(F.DARK_STEEL,[X,5.12,0],[5.1,.2,6.5])
  for(const [i,j] of four){
    const x=X+i*2.1,z=j*2.8
    w.plinth(F.CONCRETE,[x,-.05,z],[.8,.8,.8],.04);w.bar(F.DARK_STEEL,beamH(.32,.34,.026,.018),[x,.75,z],[x,5.05,z],{up:[1,0,0]});if(!close)continue
    w.box(F.DARK_STEEL,[x,.765,z],[.56,.03,.56]);for(const [a,b] of four){w.bolt(F.STEEL,[x+a*.21,.78,z+b*.21],[0,1,0],.028,.03);w.tube(F.STEEL,[x+a*.21,.8,z+b*.21],[x+a*.21,.88,z+b*.21],.015,{n:6,caps:'b'})}
  }
  // Rain hoods before the filters, row above row.
  for(let k=0;k<4;k++){
    const y=6.2+k*1.42
    w.plate(F.OWN,[[-8.88,y+.86,-3],[-8.88,y+.86,3],[-9.55,y+.28,3],[-9.55,y+.28,-3]],.03);w.box(F.BLACK,[-8.91,y+.18,0],[.03,1.1,5.9]);if(!close)continue
    for(let j=0;j<=6;j++)w.plate(F.OWN,[[-8.9,y+.86,j-3],[-9.55,y+.28,j-3],[-9.55,y+.2,j-3],[-8.9,y+.2,j-3]],.02);w.box(F.OWN,[-9.55,y+.24,0],[.03,.1,6.02])
    for(let j=0;j<6;j++)for(let v=0;v<5;v++)w.box(F.GREY,[-8.93,y-.28+v*.21,j-2.5],[.05,.03,.94])
  }
  for(const s of [-1,1]){w.bar(F.DARK_STEEL,angleL(.11,.11,.012),[X-2.1,.95,s*2.8],[X+2.1,4.9,s*2.8],{up:[0,0,s]});if(close)w.bar(F.DARK_STEEL,angleL(.11,.11,.012),[X+2.1,.95,s*2.78],[X-2.1,4.9,s*2.78],{up:[0,0,-s]})}
  w.box(F.DARK_STEEL,[-4.9,5,0],[1.9,.36,3.1]);if(!close)return w.parts()
  for(const s of [-1,1]){
    w.box(F.DARK_STEEL,[X,2.92,s*2.8],[.5,.5,.02]);for(const [i,j] of four)w.bolt(F.STEEL,[X+i*.15,2.92+j*.15,s*2.815],[0,0,s],.02)
    for(let i=-2;i<=2;i++){w.bar(F.OWN,channelU(.07,.1,.006),[X+i*1.2,5.25,s*3.2],[X+i*1.2,11.2,s*3.2],{up:[1,0,0]})}
    for(const y of [7.2,9.2]){w.box(F.GAP,[X,y,s*3.202],[4.9,.014,.006]);boltRow(w,F.STEEL,[X-2.4,y+.06,s*3.202],[X+2.4,y+.06,s*3.202],[0,0,s],.3,.009)}
    for(const x of [-8.6,-4.2])w.pipe(F.STEEL,[[x-.12,11.5,s*2.9],[x-.12,11.66,s*2.9],[x+.12,11.66,s*2.9],[x+.12,11.5,s*2.9]],.018,{n:7,bend:.06});rail(w,F.YELLOW,[X-2.6,11.5,s*3.3],[X+2.6,11.5,s*3.3])
  }
  for(const s of [-1,1])rail(w,F.YELLOW,[X+s*2.6,11.5,-3.3],[X+s*2.6,11.5,3.3]);w.box(F.GAP,[X,8.2,2.53+.68],[.96,2.06,.01]);w.box(F.DARK_STEEL,[X,8.2,3.225],[.9,2,.04]);put(w,kit.latch({at:[X-.33,8.2,3.25],out:[0,0,1]}))
  // A landing before that door, and the ladder up to it.
  w.box(F.GALVANISED,[X,7.12,3.85],[2.2,.05,1.2]);for(const x of [-1,1])w.plate(F.DARK_STEEL,[[X+x,7.08,3.2],[X+x,7.08,4.4],[X+x,6.3,3.2]],.014);rail(w,F.YELLOW,[X-1.05,7.15,4.4],[X+1.05,7.15,4.4]);rail(w,F.YELLOW,[X-1.05,7.15,3.3],[X-1.05,7.15,4.4])
  for(const x of [.72,1.12])w.box(F.DARK_STEEL,[X+x,4.5,4.46],[.014,7.6,.06]);for(let y=1;y<8.2;y+=.285)w.tube(F.GALVANISED,[X+.72,y,4.46],[X+1.12,y,4.46],.013,{n:7})
  return w.parts()
}
// --- its stack ----------------------------------------------------------------------
export function stack(close){
  const w=new Work(),X=9.4,n=close?40:18,at=[X,0,0],R=1.6
  w.plinth(F.CONCRETE,[X,0,0],[4.4,.8,4.4],.06);w.turn(F.OWN,[[R,.8],[R,14.2]],{at,n});w.turn(F.DARK_STEEL,[[R,14.1],[1.75,14.1],[1.75,14.5],[1.42,14.5],[1.42,14.2]],{at,n});w.turn(F.BLACK,[[1.42,14.25],[0,14.25]],{at,n})
  for(let i=0;i<4;i++){const s=i%2?2.95:3.2;w.box(i%2?F.RUBBER:F.DARK_STEEL,[7.22+i*.2,2.7,0],[.2,s,s-.3])}
  for(const y of [.86,4.2,7.6,11]){
    w.turn(F.DARK_STEEL,[[R,y-.06],[R+.14,y-.06],[R+.14,y+.06],[R,y+.06]],{at,n});if(close)w.bolts(F.STEEL,[X,y+.06,0],[0,1,0],R+.08,32,.02,{h:.03})
  }
  if(!close)return w.parts()
  for(let k=0;k<16;k++){const o=polar(k*TAU/16,1),p=q=>[X+o[0]*q,0,o[2]*q];w.plate(F.DARK_STEEL,[add(p(R),[0,.92,0]),add(p(R+.14),[0,.92,0]),add(p(R),[0,1.3,0])],.016)}
  for(const y of [2.5,5.9,9.3,12.6])w.turn(F.OWN,[[R,y-.015],[R+.008,y-.008],[R+.008,y+.008],[R,y+.015]],{at,n});for(const a of [.5,2.1,3.9]){const o=polar(a,1);w.tube(F.DARK_STEEL,[X+o[0]*1.55,8.6,o[2]*1.55],[X+o[0]*1.95,8.6,o[2]*1.95],.09,{n:14});w.turn(F.STEEL,[[.15,0],[.15,.04],[0,.04]],{at:[X+o[0]*1.95,8.6,o[2]*1.95],axis:o,n:14})}
  for(const a of [.8,2.4,4]){const o=polar(a,1.68);w.tube(F.STEEL,[X+o[0],13.6,o[2]],[X+o[0],16.1,o[2]],.018,{n:6,r1:.006,caps:'b'});w.box(F.DARK_STEEL,[X+o[0],14.2,o[2]],[.07,.1,.07])}
  const o=polar(.8,1.62);w.box(F.COPPER,[X+o[0],7.4,o[2]],[.03,13,.03]);return w.parts()
}
// --- what hangs on a chimney: a hoop, a gallery and the rods of its crown -----------
export function hoop(close){
  const w=new Work(),n=close?56:24;w.turn(F.OWN,[[3.88,-.18],[4,-.18],[4,.18],[3.88,.18]],{n});if(!close)return w.parts()
  for(let k=0;k<6;k++){const a=k*TAU/6+.3,o=polar(a,1),t=[o[2],0,-o[0]],at=(u,v,y)=>add(add([0,y,0],o,u),t,v);for(const s of [-1,1])w.box(F.OWN,at(4.07,s*.11,0),[.16,.36,.05],{x:o,z:t});for(const y of [-.09,.09]){w.tube(F.STEEL,at(4.08,-.24,y),at(4.08,.24,y),.02,{n:7,caps:'ab'});for(const s of [-1,1])w.bolt(F.STEEL,at(4.08,s*.135,y),t.map(v=>v*s),.038,.035)}}
  return w.parts()
}
export function deck(close){
  const w=new Work(),n=close?48:20,R=5,r=3.1;w.turn(F.OWN,[[r,-.06],[R,-.06],[R,.06],[r,.06]],{n});w.turn(F.OWN,[[R-.03,.06],[R,.06],[R,.2],[R-.03,.2]],{n})
  const ring=(y,q)=>{for(let k=0;k<n;k++)w.tube(F.OWN,polar(k*TAU/n,R-.04,y),polar((k+1)*TAU/n,R-.04,y),q,{n:close?6:4})};ring(1.15,.026);ring(.62,.022)
  for(let k=0;k<(close?24:12);k++){const a=k*TAU/(close?24:12);w.tube(F.OWN,polar(a,R-.04,.06),polar(a,R-.04,1.15),.024,{n:close?7:4})}
  for(let k=0;k<12;k++){const a=k*TAU/12+.1;w.plate(F.OWN,[polar(a,r,-.08),polar(a,R-.15,-.08),polar(a,R-.15,-.2),polar(a,r,-1.05)],.03);if(close)for(const y of [-.3,-.6,-.9])w.bolt(F.STEEL,add(polar(a,r+.55,y*.6-.02),[Math.cos(a)*.016,0,-Math.sin(a)*.016]),[Math.cos(a),0,-Math.sin(a)],.026)}
  if(close)for(let k=0;k<144;k++){const a=k*TAU/144,o=polar(a,1);w.box(F.GAP,polar(a,(R+r)/2,.062),[.02,.006,R-r-.1],{x:[o[2],0,-o[0]],z:o})}
  return w.parts()
}
export function rods(close){
  const w=new Work(),R=4;w.turn(F.COPPER,[[R,-.02],[R+.03,-.02],[R+.03,.02],[R,.02]],{n:close?48:16})
  for(let k=0;k<8;k++){const a=k*TAU/8,p=polar(a,R+.02);w.tube(F.STEEL,add(p,[0,-1.1,0]),add(p,[0,1.5,0]),.026,{n:close?7:4});w.tube(F.COPPER,add(p,[0,1.5,0]),add(p,[0,2,0]),.018,{n:close?7:4,r1:.002});if(close)for(const y of [-.95,-.2]){w.box(F.DARK_STEEL,add(p,[0,y,0]),[.14,.08,.14]);w.bolt(F.STEEL,add(polar(a,R+.09),[0,y,0]),polar(a,1),.02)}}
  return w.parts()
}
// --- one length of fence, 7.8 m: posts, rails and wires around the mesh -------------
export function fence(close){
  const w=new Work(),H=3.9
  for(const x of [-H+.05,0,H-.05]){
    if(!close){w.box(F.OWN,[x,1.15,0],[.08,2.3,.08],{skip:'-y'});w.box(F.OWN,[x,2.46,.06],[.05,.4,.05]);continue}
    w.tube(F.OWN,[x,0,0],[x,2.26,0],.042,{n:12});w.turn(F.OWN,[[.05,2.24],[.05,2.29],[.03,2.32],[0,2.32]],{at:[x,0,0],n:12});w.turn(F.CONCRETE,[[.17,-.02],[.16,.03],[.05,.06]],{at:[x,0,0],n:12})
    w.bar(F.OWN,angleL(.035,.035,.004),[x,2.26,0],[x,2.66,.24],{caps:true});for(const y of [.3,.75,1.2,1.65,2.05]){w.turn(F.STEEL,[[.044,-.014],[.05,-.014],[.05,.014],[.044,.014]],{at:[x,y,0],n:12});w.box(F.STEEL,[x,y,.06],[.014,.028,.04]);w.bolt(F.STEEL,[x+.007,y,.068],[1,0,0],.008)}
  }
  for(const y of [.12,2.22])w.tube(F.OWN,[-H,y,0],[H,y,0],close?.024:.03,{n:close?9:4});for(let i=0;i<3;i++){const y=2.36+i*.13,z=.06+i*.078;w.tube(F.STEEL,[-H,y,z],[H,y,z],close?.0028:.006,{n:3});if(close)for(let x=-H+.07;x<H;x+=.14)for(const k of [-1,1])w.tube(F.STEEL,[x-.012,y-.016,z-.016*k],[x+.012,y+.016,z+.016*k],.0016,{n:3})}
  if(!close)return w.parts()
  for(const y of [.55,1.15,1.75])w.tube(F.STEEL,[-H,y,.012],[H,y,.012],.0022,{n:3});for(let x=-H+.3;x<H;x+=.42)for(const y of [.12,2.22])w.turn(F.STEEL,[[.026,-.004],[.031,0],[.026,.004]],{at:[x,y,0],axis:[1,0,0],n:9})
  return w.parts()
}
