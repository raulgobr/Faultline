import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Work,add,polar,angleL,beamH,channelU,TAU} from './power-work.mjs'
import {put,dial,cupboard,tub} from './power-yard.mjs'

// Steam and water: ladders, legs, pipes, what hangs on the vent stack, and the fence.
const four=[[-1,-1],[1,-1],[1,1],[-1,1]]
const foot=(w,x,y,z,s=.3,r=.02)=>{
  w.box(F.OWN,[x,y,z],[s,.025,s])
  for(const [i,j] of four){w.bolt(F.STEEL,[x+i*s*.36,y+.012,z+j*s*.36],[0,1,0],r,.024);w.tube(F.STEEL,[x+i*s*.36,y+.02,z+j*s*.36],[x+i*s*.36,y+.07,z+j*s*.36],r*.5,{n:5,caps:'b'})}
}

// --- a caged ladder, 10 m high: the wall is behind it at -z -------------------------
export function cage(close){
  const w=new Work(),B=-.31,Z=B+.2,hoops=close?12:8,n=close?14:7
  for(const s of [-1,1]){w.box(F.OWN,[s*.2,5,Z],[.014,10,.06]);for(let y=.6;y<10;y+=close?1.6:3.2){w.box(F.OWN,[s*.2,y,Z-.1],[.014,.06,.2]);if(close){w.box(F.OWN,[s*.24,y,B+.01],[.1,.14,.014]);for(const k of [-.04,.04])w.bolt(F.STEEL,[s*.26,y+k,B+.018],[0,0,1],.012)}}}
  for(let y=.15;y<10;y+=close?.285:.57)w.tube(F.GALVANISED,[-.2,y,Z],[.2,y,Z],.013,{n:close?7:4})
  const arc=t=>[-Math.cos(t)*.345,0,Z+.02+Math.sin(t)*.47]
  for(let i=0;i<hoops;i++){
    const y=.45+i*(9.3/(hoops-1))
    for(let k=0;k<n;k++){const a=arc(k/n*Math.PI),b=arc((k+1)/n*Math.PI);a[1]=b[1]=y;w.bar(F.OWN,[[-.004,-.03],[.004,-.03],[.004,.03],[-.004,.03]],a,b)}
    for(const s of [-1,1])w.box(F.OWN,[s*.27,y,Z],[.15,.05,.01])
  }
  for(const t of [.5,1,Math.PI/2,Math.PI-1,Math.PI-.5]){const p=arc(t),o=[-Math.cos(t),0,Math.sin(t)];w.box(F.OWN,[p[0],5.1,p[2]],[.04,9.6,.006],{x:[o[2],0,-o[0]],z:o});if(close)for(let i=0;i<hoops;i++)w.bolt(F.STEEL,[p[0]+o[0]*.004,.45+i*(9.3/(hoops-1)),p[2]+o[2]*.004],o,.009,.006)}
  // Cables and the wire of the lightning rod climb beside it.
  for(const [x,r,f] of [[.3,.022,F.GALVANISED],[.335,.012,F.COPPER]])w.tube(f,[x+.04,0,B+.05],[x+.04,10,B+.05],r,{n:close?7:4})
  return w.parts()
}
// --- a leg of a cooling tower with the marks of its forms, 7.3 m high ---------------
export function leg(close){
  const w=new Work(),L=3.65,R=.51,n=close?34:16
  if(!close){w.turn(F.OWN,[[R,-L],[R,L]],{n});return w.parts()}
  const line=[[R+.06,-L],[R+.06,-L+.5],[R,-L+.56]]
  for(let y=-L+1.4;y<L-.4;y+=1.22)line.push([R,y-.012],[R-.014,y],[R,y+.012])
  line.push([R,L]);w.turn(F.OWN,line,{n})
  for(const a of [.4,.4+Math.PI]){const o=[Math.sin(a),0,Math.cos(a)];w.box(F.OWN,[o[0]*R,.3,o[2]*R],[.03,2*L-.7,.012],{x:[o[2],0,-o[0]],z:o})}
  for(let y=-L+.95;y<L;y+=1.22)for(const a of [1.2,2.5,4.3,5.7]){const o=[Math.sin(a),0,Math.cos(a)];w.turn(F.GAP,[[.026,0],[0,0]],{at:[o[0]*(R+.002),y,o[2]*(R+.002)],axis:o,n:9})}
  w.box(F.COPPER,[0,-L+1.1,R+.004],[.05,2,.006]);for(const y of [.4,1.2,1.9])w.bolt(F.BRASS,[0,-L+y,R+.007],[0,0,1],.013)
  return w.parts()
}
export function shoe(close){
  const w=new Work()
  w.box(F.OWN,[0,0,0],[2.3,1.4,1.7],{skip:'-y'});if(!close)return w.parts()
  for(const s of [-1,1]){w.box(F.GAP,[0,-.1,s*.852],[2.3,.014,.003]);for(const x of [-.75,.75])w.turn(F.GAP,[[.028,0],[0,0]],{at:[x,.3,s*.852],axis:[0,0,s],n:9});w.pipe(F.STEEL,[[s*.95,.68,-.12],[s*.95,.8,-.12],[s*.95,.8,.12],[s*.95,.68,.12]],.014,{n:7,bend:.06})}
  // How high the water stands.
  w.box(F.WHITE,[.8,.05,.855],[.14,1.1,.008]);for(let i=0;i<11;i++)w.box(F.BLACK,[.8-(i%5?.03:0),-.44+i*.1,.861],[i%5?.06:.12,.014,.003])
  return w.parts()
}
// --- cooling water: two pipes of 1.7 m, 12.4 m along x ------------------------------
export function main(close){
  const w=new Work(),n=close?40:16,R=.85,blue=F.OWN
  for(const z of [-1.4,1.4]){
    w.turn(blue,[[R,-5.6],[R,6.2],[0,6.2]],{at:[0,1.15,z],axis:[1,0,0],n})
    w.pipe(blue,[[-5.6,1.15,z],[-6.55,1.15,z],[-6.55,-.3,z]],R,{n,bend:.94,steps:close?6:3})
    for(const x of [-4.9,-2,2,5.3]){
      w.turn(blue,[[R,-.075],[R+.16,-.075],[R+.16,-.005],[R,-.005]],{at:[x,1.15,z],axis:[1,0,0],n});w.turn(blue,[[R,.005],[R+.16,.005],[R+.16,.075],[R,.075]],{at:[x,1.15,z],axis:[1,0,0],n})
      if(close)for(const s of [-1,1])w.bolts(F.STEEL,[x+s*.075,1.15,z],[s,0,0],R+.085,28,.026,{h:.035})
    }
    for(const x of [-3.6,3.6]){
      w.box(F.CONCRETE,[x,.16,z],[.9,.6,1.9]);if(!close){w.box(F.DARK_STEEL,[x,1.15,z],[.12,1.76,1.76]);continue}
      w.turn(F.DARK_STEEL,[[R+.004,-.07],[R+.022,-.07],[R+.022,.07],[R+.004,.07]],{at:[x,1.15,z],axis:[1,0,0],n});for(const s of [-1,1]){w.box(F.DARK_STEEL,[x,.55,z+s*.88],[.14,.2,.1]);w.bolt(F.STEEL,[x,.65,z+s*.92],[0,1,0],.03,.04)}
    }
    if(!close)continue
    for(const x of [-.3,.9,4.3,-3])w.turn(blue,[[R,-.02],[R+.009,-.01],[R+.009,.01],[R,.02]],{at:[x,1.15,z],axis:[1,0,0],n});for(const x of [-2.9,3])w.turn(F.GREEN,[[R+.003,-.14],[R+.004,-.14],[R+.004,.14],[R+.003,.14]],{at:[x,1.15,z],axis:[1,0,0],n})
    const o=Math.sign(z);w.box(F.WHITE,[1.05,1.15,z+o*(R+.004)],[.5,.09,.006]);w.plate(F.WHITE,[[.55,1.15,z+o*(R+.004)],[.82,.99,z+o*(R+.004)],[.82,1.31,z+o*(R+.004)]],.006)
    w.turn(blue,[[.3,0],[.3,.16],[.4,.16],[.4,.22],[0,.23]],{at:[4.4,1.15+R-.05,z],n:26});w.bolts(F.STEEL,[4.4,1.15+R+.17,z],[0,1,0],.35,16,.019);w.pipe(F.STEEL,[[4.22,2.18,z],[4.22,2.26,z],[4.58,2.26,z],[4.58,2.18,z]],.014,{n:6})
    // A valve that lets the air out, and a dial.
    w.tube(F.STEEL,[-3.05,1.95,z],[-3.05,2.2,z],.045,{n:10});w.turn(F.RED,[[.09,0],[.11,.05],[.1,.17],[.04,.24],[0,.24]],{at:[-3.05,2.2,z],n:16});w.tube(F.BRASS,[-1.3,1.96,z],[-1.3,2.12,z],.014,{n:7});dial(w,[-1.3,2.22,z+.02*o],[0,0,o],.1)
  }
  // The valve between two flanges: its gear and the wheel that a man can turn.
  for(const z of close?[-1.4,1.4]:[-1.4]){
    w.turn(F.RED,[[R+.02,-.14],[R+.1,-.14],[R+.1,.14],[R+.02,.14]],{at:[0,1.15,z],axis:[1,0,0],n});w.tube(F.RED,[0,2.08,z],[0,2.42,z],.13,{n:close?18:8});w.turn(F.RED,[[.2,0],[.2,.06],[0,.06]],{at:[0,2.38,z],n:close?18:8})
    w.box(F.RED,[0,2.56,z],[.42,.26,.34]);w.tube(F.STEEL,[0,2.56,z+.17],[0,2.56,z+.42],.03,{n:8});w.wheel(F.RED,[0,2.56,z+.42],[0,0,1],.4,{n:close?28:12,spokes:5,rim:.024});if(!close)continue
    w.bolts(F.STEEL,[0,2.44,z],[0,1,0],.165,8,.015);w.box(F.WHITE,[0,2.695,z],[.2,.01,.12]);w.box(F.BLACK,[.03,2.703,z],[.12,.006,.02]);for(const [i,j] of four)w.bolt(F.STEEL,[i*.16,2.69,z+j*.12],[0,1,0],.014)
  }
  return w.parts()
}
// --- steam over the road ------------------------------------------------------------
export function rack(close){
  const w=new Work(),H=9.4
  for(const t of [-1,1]){
    w.plinth(F.CONCRETE,[0,-.1,t*2.2],[1.1,.6,1.1],.05);w.bar(F.OWN,beamH(.36,.38,.03,.02),[0,.5,t*2.2],[0,H-.1,t*2.2],{up:[1,0,0]})
    if(!close)continue
    foot(w,0,.53,t*2.2,.6,.034);for(const s of [-1,1])w.plate(F.OWN,[[s*.19,.54,t*2.2],[s*.29,.54,t*2.2],[s*.19,.92,t*2.2]],.016)
    for(const y of [2.6,5,7.4])w.box(F.OWN,[0,y,t*2.2],[.36,.016,.36]);tub(w,F.YELLOW,[0,1.35,t*2.2],[.46,1.3,.48],.05,3,false);for(const y of [.95,1.35,1.75])tub(w,F.BLACK,[0,y,t*2.2],[.464,.16,.484],.05,3,false)
  }
  w.bar(F.OWN,beamH(.34,.42,.03,.02),[0,H+.1,-2.72],[0,H+.1,2.72],{caps:true})
  for(const [a,b] of [[.6,4.7],[4.9,9]])for(const s of close?[-1,1]:[1]){
    w.bar(F.OWN,angleL(.11,.1,.012),[s*.03,a,-s*2.05],[s*.03,b,s*2.05],{up:[s,0,0]});if(!close)continue
    for(const [y,z] of [[a,-s],[b,s]]){w.box(F.OWN,[s*.02,y+(y===a?.12:-.12),z*1.93],[.016,.5,.44]);for(const k of [-.1,0,.1])w.bolt(F.STEEL,[s*.028,y+(y===a?.12:-.12)+k,z*1.86],[s,0,0],.02)}
  }
  w.bar(F.OWN,channelU(.08,.18,.012),[0,4.8,-2.1],[0,4.8,2.1])
  if(close){w.pipe(F.GALVANISED,[[.22,.5,2.2],[.22,9.1,2.2]],.024,{n:6});cupboard(w,F.GREY,[.3,1.6,-2.2],[.22,.5,.32],false)}
  return w.parts()
}
export function steam(close){
  const w=new Work(),L=6.6,Y=9.8,n=close?30:12
  for(const [z,d] of [[-1.5,1.05],[0,1.3]]){
    const r=d/2,y=Y+r
    w.tube(F.ALUMINIUM,[-L,y,z],[L,y,z],r,{n});if(!close)continue
    // Sheets around the lagging: a bead at every lap, straps with their buckles.
    for(let x=-L+.5;x<L;x+=1){w.turn(F.ALUMINIUM,[[r,-.03],[r+.012,-.02],[r+.012,.005],[r,.012]],{at:[x,y,z],axis:[1,0,0],n});w.turn(F.STEEL,[[r+.001,-.012],[r+.005,-.012],[r+.005,.012],[r+.001,.012]],{at:[x+.5,y,z],axis:[1,0,0],n});w.box(F.STEEL,[x+.5,y-r*.7,z+r*.73],[.05,.05,.03],{y:[0,.72,.7],z:[0,-.7,.72]})}
    for(let x=-L+.1;x<L;x+=.2)w.bolt(F.STEEL,[x,y-r*.5,z+r*.87],[0,-.5,.87],.006,.004)
    for(const x of [-5.2,5.2]){w.box(F.OWN,[x,Y-.02,z],[.42,.3,.03]);w.box(F.OWN,[x,Y-.17,z],[.46,.02,.26])}
  }
  w.tube(F.RED,[-L,Y+.4,1.6],[L,Y+.4,1.6],.4,{n})
  for(const x of close?[-4.2,0,4.2]:[0])w.flanges(F.RED,[x,Y+.4,1.6],[1,0,0],.4,{n,studs:16,bolts:close?F.STEEL:null,wide:.54,thick:.05})
  for(const x of [-3.6,0,3.6])w.bar(F.OWN,beamH(.2,.24,.02,.014),[x,Y-.32,-2.5],[x,Y-.32,2.5],{caps:true})
  if(!close)return w.parts()
  for(const z of [-2.42,2.42])w.bar(F.OWN,channelU(.09,.26,.012),[-L+.4,Y-.55,z],[L-.4,Y-.55,z],{up:[0,1,0]});put(w,kit.cableTray({l:12.6,w:.32,h:.07,cables:6,hangers:0,at:[0,Y-.14,2.35],out:[0,1,0],up:[0,0,-1]}))
  for(const x of [-2.2,2.6]){w.pipe(F.STEEL,[[x,Y+.02,1.6],[x,Y-.75,1.6]],.032,{n:8});put(w,kit.valveWheel({r:.1,at:[x,Y-.62,1.7],out:[0,0,1]}));w.box(F.WHITE,[x+1,Y+.4,2.006],[.6,.2,.008]);w.plate(F.BLACK,[[x+.76,Y+.4,2.014],[x+.9,Y+.33,2.014],[x+.9,Y+.47,2.014]],.004)}
  return w.parts()
}
// --- what hangs on the vent stack: a gallery and the rods of its crown --------------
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
