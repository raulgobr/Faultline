import {FINISH as F} from '../../src/game/finishes.js'
import * as kit from './kit.mjs'
import {Work,add,mid,span,angleL,beamH,channelU,TAU} from './power-work.mjs'
import {put,boltRow,danger,dial,cupboard,tub} from './power-yard.mjs'

// Coal, steam and water: the belt, the feet of the cranes, pipes, the gas turbine.
const four=[[-1,-1],[1,-1],[1,1],[-1,1]]
// The same dice for every bake.
const dice=seed=>()=>{seed=Math.imul(seed^seed>>>15,seed|1);seed^=seed+Math.imul(seed^seed>>>7,seed|61);return ((seed^seed>>>14)>>>0)/4294967296}
const foot=(w,x,y,z,s=.3,r=.02)=>{
  w.box(F.OWN,[x,y,z],[s,.025,s])
  for(const [i,j] of four){w.bolt(F.STEEL,[x+i*s*.36,y+.012,z+j*s*.36],[0,1,0],r,.024);w.tube(F.STEEL,[x+i*s*.36,y+.02,z+j*s*.36],[x+i*s*.36,y+.07,z+j*s*.36],r*.5,{n:5,caps:'b'})}
}

// --- the belt beside the heap: 20.7 m along z ---------------------------------------
export function belt(close){
  const w=new Work(),L=10.35,sets=close?17:9,rng=dice(911)
  for(const s of [-1,1])w.bar(F.OWN,channelU(.08,.2,.012),[s*.82,.86,-L],[s*.82,.86,L],{up:[0,s,0],caps:true})
  // The belt lies in a trough, and a flat one runs back below.
  const across=[[-.76,1.235],[-.4,1.075],[.4,1.075],[.76,1.235]]
  for(let i=1;i<4;i++){
    const [a,b]=[across[i-1],across[i]],n=[a[1]-b[1],b[0]-a[0],0],l=Math.hypot(n[0],n[1]),N=[n[0]/l,n[1]/l,0]
    w.face(F.RUBBER,[[a[0],a[1],L],[b[0],b[1],L],[b[0],b[1],-L],[a[0],a[1],-L]],N)
    w.face(F.RUBBER,[[a[0],a[1]-.016,-L],[b[0],b[1]-.016,-L],[b[0],b[1]-.016,L],[a[0],a[1]-.016,L]],N.map(v=>-v))
  }
  for(const s of [-1,1])w.box(F.RUBBER,[s*.76,1.227,0],[.012,.02,L*2])
  w.box(F.RUBBER,[0,.6,0],[1.5,.014,L*2])
  // Coal on its way: a rough ridge in the middle of the belt.
  const n=close?90:16,m=close?7:4,grid=span(-L,L,n).map((z,j)=>span(-.42,.42,m).map((x,i)=>[x,i===0||i===m?1.085+Math.max(0,Math.abs(x)-.4)*.4:1.1+(.42-Math.abs(x))*.36+(rng()-.5)*.09,z+(j&&j<n?(rng()-.5)*.1:0)]))
  for(let j=0;j<n;j++)for(let i=0;i<m;i++){
    const [a,b,c,d]=[grid[j][i],grid[j+1][i],grid[j+1][i+1],grid[j][i+1]]
    for(const t of [[a,b,c],[a,c,d]]){
      const u=add(t[1],t[0],-1),v=add(t[2],t[0],-1),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],k=1/Math.hypot(...q)
      w.face(F.RUBBER,t,q.map(x=>x*k))
    }
  }
  for(let k=0;k<sets;k++){
    const z=-L+.6+k*(2*L-1.2)/(sets-1)
    if(!close){w.tube(F.DARK_STEEL,[-.7,1.0,z],[.7,1.0,z],.055,{n:6});continue}
    for(const s of [-1,0,1]){
      const a=s?[s*.385,1.005,z]:[-.36,1.005,z],b=s?[s*.76,1.155,z]:[.36,1.005,z]
      w.tube(F.DARK_STEEL,a,b,.056,{n:12,caps:'ab'});w.tube(F.STEEL,mid(a,b,-.06),mid(a,b,1.06),.013,{n:6})
    }
    w.bar(F.OWN,angleL(.07,.06,.008),[-.86,.968-.04,z-.05],[.86,.968-.04,z-.05]);for(const s of [-1,1]){w.box(F.OWN,[s*.8,1.07,z],[.012,.24,.07],{x:[.93,.37*s,0],y:[-.37*s,.93,0]});w.box(F.OWN,[s*.375,.98,z],[.012,.1,.06]);w.bolt(F.STEEL,[s*.84,.99,z-.03],[0,1,0],.013)}
    if(k%3===1){w.tube(F.DARK_STEEL,[-.78,.535,z],[.78,.535,z],.05,{n:12,caps:'ab'});for(const s of [-1,1]){w.box(F.OWN,[s*.84,.64,z],[.012,.26,.07]);w.bolt(F.STEEL,[s*.848,.535,z],[s,0,0],.02)}}
  }
  for(const z of [-7.8,-2.6,2.6,7.8]){
    for(const s of [-1,1]){w.bar(F.OWN,close?angleL(.1,.1,.01):[[-.05,-.05],[.05,-.05],[.05,.05],[-.05,.05]],[s*.92,0,z],[s*.84,.78,z],{up:[0,0,1]});if(close)foot(w,s*.92,.03,z+.03,.26,.014)}
    w.bar(F.OWN,angleL(.07,.06,.008),[-.88,.42,z],[.88,.42,z])
    if(!close)continue
    w.bar(F.OWN,angleL(.05,.05,.006),[-.9,.08,z+.03],[.85,.74,z+.03],{up:[0,0,1]});w.bar(F.OWN,angleL(.05,.05,.006),[.9,.08,z-.02],[-.85,.74,z-.02],{up:[0,0,-1]})
    for(const s of [-1,1]){w.box(F.OWN,[s*.912,.86,z],[.012,.15,.42]);for(const u of [-.15,-.05,.05,.15])for(const v of [-.04,.04])w.bolt(F.STEEL,[s*.918,.86+v,z+u],[s,0,0],.013)}
  }
  if(!close)return w.parts()
  // The cord that stops it all, on both sides, and one of its switches.
  for(const s of [-1,1]){
    for(const z of [-9,-6,-3,0,3,6,9]){w.box(F.OWN,[s*.95,1.07,z],[.05,.42,.03]);w.wheel(F.STEEL,[s*.97,1.29,z],[0,0,1],.022,{n:8,spokes:0,rim:.004})}
    w.tube(F.RED,[s*.97,1.29,-L],[s*.97,1.29,L],.005,{n:4})
    w.box(F.YELLOW,[s*.99,1.1,1.4],[.12,.22,.16]);w.turn(F.RED,[[.03,0],[.045,.02],[.04,.045],[0,.05]],{at:[s*1.05,1.13,1.4],axis:[s,0,0],n:14});w.pipe(F.RUBBER,[[s*.99,.99,1.4],[s*.99,.8,1.4],[s*.93,.78,1.7],[s*.93,.78,L]],.01,{n:5})
  }
  // What has fallen off it.
  for(let i=0;i<90;i++){
    const s=i%2?1:-1,x=s*(.55+rng()*.75),z=(rng()*2-1)*L,r=.018+.05*rng()**3,a=rng()*TAU
    w.box(F.RUBBER,[x,.02+r*.4,z],[r*2,r*1.3,r*1.6],{x:[Math.cos(a),0,Math.sin(a)],z:[-Math.sin(a),0,Math.cos(a)],skip:'-y'})
  }
  return w.parts()
}
// --- one side of the feet of a crane on rails, 9.6 m along z ------------------------
function wheel(w,z,close,x=0){
  w.turn(F.DARK_STEEL,[[0,-.12],[.2,-.12],[.22,-.09],[.33,-.09],[.33,-.13],[.4,-.13],[.4,.13],[.33,.13],[.33,.09],[.22,.09],[.2,.12],[0,.12]],{at:[x,.42,z],axis:[1,0,0],n:close?32:12})
  if(!close)return
  w.turn(F.STEEL,[[.402,-.075],[.404,-.075],[.404,.075],[.402,.075]],{at:[x,.42,z],axis:[1,0,0],n:32})
  for(const s of [-1,1]){w.turn(F.OWN,[[.13,0],[.13,.07],[.1,.09],[0,.09]],{at:[x+s*.3,.42,z],axis:[s,0,0],n:18});w.bolts(F.STEEL,[x+s*.372,.42,z],[s,0,0],.095,6,.013);w.tube(F.BRASS,[x+s*.39,.42,z],[x+s*.41,.42,z],.012,{n:6,caps:'b'})}
}
export function sill(close){
  const w=new Work()
  tub(w,F.OWN,[0,1.04,0],[.72,.44,8.9],.03,1);w.box(F.OWN,[0,1.27,0],[.92,.03,9.1]);w.box(F.OWN,[0,.81,0],[.92,.03,9.1])
  for(const s of [-1,1]){
    for(const x of [-1,1])w.plate(F.OWN,[[x*.26,.28,s*4.62],[x*.26,.62,s*4.75],[x*.26,.8,s*4.3],[x*.26,.8,s*3.1],[x*.26,.62,s*2.65],[x*.26,.28,s*2.78]],.035)
    for(const k of [-.7,.7])wheel(w,s*3.7+k,close)
    w.box(F.YELLOW,[0,1.04,s*4.5],[.94,.5,.05]);for(const u of [-.34,-.1,.14,.38])w.plate(F.BLACK,[[u-.13,.8,s*4.53],[u-.01,.8,s*4.53],[u+.11,1.28,s*4.53],[u-.01,1.28,s*4.53]],.006)
    w.tube(F.DARK_STEEL,[0,1.04,s*4.52],[0,1.04,s*4.68],.12,{n:close?18:8});w.turn(F.RUBBER,[[.15,0],[.16,.08],[.13,.15],[0,.18]],{at:[0,1.04,s*4.66],axis:[0,0,s],n:close?20:8})
    if(!close)continue
    // A geared motor on the inner wheel, a broom of steel before the outer one.
    w.box(F.BLUE,[.44,.5,s*3],[.24,.42,.4]);w.turn(F.BLUE,[[.17,0],[.17,.42],[.13,.45],[0,.45]],{at:[.5,.62,s*3],axis:[1,0,0],n:20});for(let i=0;i<16;i++){const t=i/16*TAU;w.box(F.BLUE,[.72,.62+Math.sin(t)*.185,s*3+Math.cos(t)*.185],[.34,.012,.04],{y:[0,Math.cos(t),-Math.sin(t)],z:[0,Math.sin(t),Math.cos(t)]})}
    w.turn(F.DARK_STEEL,[[.18,.42],[.19,.44],[.19,.54],[.16,.56],[0,.56]],{at:[.5,.62,s*3],axis:[1,0,0],n:20});w.box(F.GREY,[.7,.85,s*3],[.16,.1,.14]);w.pipe(F.RUBBER,[[.7,.9,s*3],[.7,1.1,s*3],[.5,1.2,s*2.7],[.42,1.2,0]],.016,{n:6,bend:.08})
    w.plate(F.OWN,[[-.2,.08,s*4.7],[.2,.08,s*4.7],[.26,.45,s*4.62],[-.26,.45,s*4.62]],.02)
    for(const x of [-1,1]){boltRow(w,F.STEEL,[x*.41,1.285,s*.4],[x*.41,1.285,s*4.3],[0,1,0],.3,.017);for(const z of [.6,1.5,2.4,3.3,4.2])w.plate(F.OWN,[[x*.36,.825,s*z],[x*.45,.825,s*z],[x*.45,1.255,s*z],[x*.36,1.255,s*z]],.014)}
    w.box(F.OWN,[0,1.31,s*3.55],[1.02,.05,1.05]);for(const [i,j] of four)w.bolt(F.STEEL,[i*.42,1.335,s*3.55+j*.43],[0,1,0],.03,.03)
    put(w,kit.beacon({r:.07,h:.15,at:[.3,1.285,s*4.35]}))
    // The clamp that holds the rail in a storm.
    w.box(F.RED,[0,.5,s*2.2],[.34,.52,.3]);w.wheel(F.DARK_STEEL,[-.22,.55,s*2.2],[-1,0,0],.17,{n:18,spokes:4});for(const x of [-.09,.09])w.box(F.DARK_STEEL,[x,.14,s*2.2],[.06,.24,.26])
  }
  if(!close)return w.parts()
  danger(w,[0,0,0],0);w.box(F.WHITE,[.366,1.04,0],[.006,.24,1.5]);for(const z of [-.5,-.3,-.08,.12,.34,.54])w.box(F.BLACK,[.371,1.04,z],[.004,.12,.09])
  for(const s of [-1,1])w.pipe(F.YELLOW,[[s*.5,.95,-1.6],[s*.6,.95,-1.6],[s*.6,.95,1.6],[s*.5,.95,1.6]],.02,{n:7,bend:.06});w.box(F.GALVANISED,[.62,.5,0],[.3,.03,1.2]);for(const z of [-.5,.5])w.box(F.OWN,[.52,.65,z],[.04,.34,.04])
  return w.parts()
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
