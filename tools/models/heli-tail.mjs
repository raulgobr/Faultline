import {FINISH as F} from '../../src/game/finishes.js'
import {Mesh,merge,vertex,mix} from '../../src/game/automotive-mesh.js'
import * as kit from './kit.mjs'
import {HALF,at,height,head,spot} from './heli-hull.mjs'
import {foil,loft,slab,tile,latch,rod,tube,turned,bolt,SIDES,TAU} from './heli-forms.mjs'
import {write} from './heli-marks.mjs'

// Boom top, fin, stabiliser, tail rotor and tail wheel.
const OUT=[1,0,0]
const finRow=t=>({le:[0,mix(1.95,4.62,t),mix(7.42,8.34,t)],te:[0,mix(1.95,4.62,t),mix(8.5,9.14,t)],t:mix(.23,.13,t)})
export function tail(b,fine){
  const n=fine?11:3,rows=(fine?[0,.1,.25,.4,.55,.7,.85,.955]:[0,.955]).map(finRow)
  b.add('trim',F.TINT,foil(rows,OUT,{n}))
  const tip=[finRow(.957),finRow(.98),{...finRow(1),t:.05}]
  b.add('marks',F.TINT,foil(tip,OUT,{n}))
  stabiliser(b,fine)
  shaft(b,fine)
  // The end of the boom, with a white lamp.
  const last=k=>Array.from({length:fine?20:8},(_,i)=>{const a=TAU*i/(fine?20:8);return [.158*k*Math.cos(a),2.795+(Math.sin(a)>0?.23:.24)*k*Math.sin(a),8.93+.16*Math.sqrt(1-k*k)]})
  b.add('shell',F.TINT,loft([last(1),last(.92),last(.7),last(.35),last(.02)]))
  // Gearbox and stub of the tail rotor.
  const m=fine?24:8
  b.add('dark',F.TINT,turned([.02,3.57,8.24],[.36,3.57,8.24],[[.2,0],[.2,.1],[.165,.16],[.15,.24],[.1,.27],[.07,.28],[.07,.34]],m))
  gear(b,fine)
  if(fine){finDetails(b);boomDetails(b)}
}
function stabiliser(b,fine){
  const n=fine?10:3,row=(x,k=1)=>({le:[x,2.43,5.93+Math.abs(x)*.06],te:[x,2.43,6.76],t:.1*k})
  b.add('trim',F.TINT,foil([row(-1.84,.55),row(-1.8,.9),row(-.9),row(0,1.15),row(.9),row(1.8,.9),row(1.84,.55)],[0,1,0],{n}))
  for(const s of SIDES)b.add('trim',F.TINT,foil([{le:[s*1.81,2.17,6.12],te:[s*1.81,2.17,6.7],t:.03},{le:[s*1.81,2.45,5.98],te:[s*1.81,2.45,6.74],t:.045},{le:[s*1.81,2.78,6.24],te:[s*1.81,2.78,6.76],t:.03}],OUT,{n:fine?8:3}))
  if(!fine)return
  const heads=new Mesh(),dark=[]
  for(const s of SIDES){
    for(const x of [.62,1.2,1.72])for(let i=0;i<13;i++)for(const y of [1,-1])head(heads,vertex([s*x,2.43+y*.049*(1-Math.abs(i/12-.35)*.9),6.03+i*.052],[0,y,0]),.0055)
    // Hinged rear edge with its push rod, and the static wicks.
    dark.push(slab([s*1,2.483,6.55],[1.5,.004,.01],.001),slab([s*1,2.377,6.55],[1.5,.004,.01],.001))
    for(let i=0;i<4;i++)b.add('dark',F.BLACK,rod([s*(.8+i*.3),2.43,6.75],[s*(.8+i*.3),2.425,6.88],.004,5))
    b.add('dark',F.STEEL,rod([s*.32,2.55,5.7],[s*.42,2.47,6.1],.013,7),kit.disc(.024,-.012,.012,10).turned(1,HALF).moved(s*.42,2.475,6.1))
    b.put('marks',[[F.TINT,slab([s*1.843,2.47,6.36],[.004,.5,.14],.001)]])
  }
  b.add('trim',F.TINT,heads).add('trim',F.GAP,...dark)
}
function shaft(b,fine){
  // The cover of the drive shaft along the back, then up the front of the fin.
  const n=fine?9:4,ring=(z,k=1)=>{const y=height(z).high-.02;return Array.from({length:n+1},(_,i)=>{const a=Math.PI*i/n;return [.105*k*Math.cos(a),y+.125*k*Math.sin(a)**.7,z]})}
  b.add('trim',F.TINT,loft([ring(2.75,.2),ring(3,.9),ring(3.1),ring(5),ring(6.6),ring(7.4),ring(7.75,.7)],{closed:false}))
  if(!fine)return
  const seams=[],heads=new Mesh()
  for(let i=0;i<8;i++){
    const z=3.35+i*.56,y=height(z).high-.02
    seams.push(loft([z-.006,z+.006].map(q=>Array.from({length:10},(_,k)=>{const a=Math.PI*k/9;return [.1075*Math.cos(a),y+.1275*Math.sin(a)**.7,q]})),{closed:false}))
    for(const s of SIDES){
      b.put('trim',kit.place(latch(.026,.07),{at:[s*.106,y+.03,z+.14],out:[s,.12,0]}))
      for(let k=0;k<7;k++)head(heads,vertex([s*.1,y+.062,z+.04+k*.075],[s*.8,.6,0]),.0055)
    }
  }
  b.add('trim',F.GAP,...seams).add('trim',F.TINT,heads)
}
function finDetails(b){
  const heads=new Mesh(),lines=new Mesh(),on=(t,x,s,l=.001)=>{
    const {le,te,t:k}=finRow(t),half=2.55*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x**3-.1036*x**4)*k
    return vertex([s*(half+l),mix(le[1],te[1],x),mix(le[2],te[2],x)],[s,0,0])
  }
  for(const s of SIDES){
    for(const t of [.16,.34,.52,.7,.87])for(let i=0;i<9;i++)head(heads,on(t,.07+i*.1,s),.0068)
    for(const x of [.12,.72])for(let i=0;i<24;i++)head(heads,on(.1+i*.035,x,s),.0066)
    const strip=(p,q,w)=>{const a=on(...p,s,.0025),c=on(...q,s,.0025),flat=p[0]===q[0];const d=flat?[0,w,0]:[0,0,w];lines.quad(vertex([a[0],a[1]-d[1],a[2]-d[2]],[s,0,0]),vertex([c[0],c[1]-d[1],c[2]-d[2]],[s,0,0]),vertex([c[0],c[1]+d[1],c[2]+d[2]],[s,0,0]),vertex([a[0],a[1]+d[1],a[2]+d[2]],[s,0,0]))}
    for(let i=0;i<6;i++)strip([.12+i*.13,.75],[.25+i*.13,.75],.006)
    for(const t of [.42,.78])for(let i=0;i<6;i++)strip([t,.1+i*.13],[t,.23+i*.13],.005)
    // Formation light, a softly shining bar.
    b.add('dark',F.BLACK,slab([s*.1,3.2,8.38],[.03,.44,.075],.008,[.33,0,0]))
    b.add('dark',F.SCREEN,slab([s*.118,3.2,8.38],[.006,.4,.045],.002,[.33,0,0]))
  }
  b.add('trim',F.TINT,heads).add('trim',F.GAP,lines)
  // Tail lamp bracket, its cage, and a blade aerial.
  b.add('dark',F.TINT,slab([0,4.6,8.86],[.05,.05,.3],.01))
  b.add('dark',F.BLACK,foil([{le:[0,4.6,8.5],te:[0,4.6,8.68],t:.03},{le:[0,4.86,8.6],te:[0,4.86,8.7],t:.015}],OUT,{n:5}))
}
function boomDetails(b){
  // Flare boxes: a frame with thirty square mouths, some of them fired.
  for(const s of SIDES){
    const v=spot([3.72,-.16]),o={at:[s*v[0],v[1],v[2]],out:[s*v[3],v[4],v[5]]}
    const cells=[],caps=[]
    for(let i=0;i<6;i++)for(let j=0;j<5;j++){
      const x=-.1+i*.04,y=-.08+j*.04
      cells.push(tile(x,y,.0335,.015))
      if((i*7+j*3)%5>1)caps.push(tile(x,y,.036,.012))
    }
    b.put('dark',kit.place([[F.TINT,kit.plate(kit.rect(.29,.25,.02),{z1:.032,bevel:.006})],[F.GAP,merge(...cells)],[F.ALUMINIUM,merge(...caps)],
      [F.STEEL,merge(...[[-.13,-.11],[.13,-.11],[.13,.11],[-.13,.11]].map(([x,y])=>kit.disc(.009,.03,.038,6).moved(x,y,0)))]],o))
    // Aerial wire along the boom on five posts, position bar, tie-down ring.
    const posts=[3.95,4.7,5.45,6.2,6.95].map(z=>{const p=spot([z,.3]);return [[s*p[0],p[1],p[2]],[s*(p[0]+p[3]*.1),p[1]+p[4]*.1,p[2]]]})
    for(const [p,q] of posts)b.add('dark',F.WHITE,turned(p,q,[[.02,0],[.011,.014],[.011,.09],[.017,.096],[0,.106]],6))
    b.add('dark',F.BLACK,tube(posts.map(p=>p[1]),.006,5))
    const f=spot([4.48,.02]);b.put('dark',kit.place([[F.BLACK,kit.box(.44,.075,.014,[0,0,.006],.004)],[F.SCREEN,kit.box(.4,.045,.006,[0,0,.014],.002)]],{at:[s*f[0],f[1],f[2]],out:[s*f[3],f[4],f[5]]}))
  }
  // Whip and blade aerials, a domed receiver on the back.
  b.add('dark',F.BLACK,foil([{le:[0,height(4.4).low+.01,4.3],te:[0,height(4.4).low+.01,4.52],t:.03},{le:[0,height(4.4).low-.26,4.42],te:[0,height(4.4).low-.26,4.52],t:.014}],OUT,{n:5}))
  b.add('dark',F.WHITE,kit.dome(.12,.07,16,4).turned(0,-HALF).moved(0,3.2,3.62))
  write(b,'marks','DANGER',{z:6.62,y:2.58,h:.085,side:1,on:(z,y)=>spot([z,at(z,y)])})
}
// The tail wheel on its long arm, with a shock absorber and a towing eye.
function gear(b,fine){
  const n=fine?10:5,hub=[0,.301,5.418]
  for(const s of SIDES){
    b.add('dark',F.TINT,rod([s*.2,1.93,4.42],[s*.135,.42,5.36],.036,n))
    b.add('dark',F.TINT,rod([s*.135,.44,5.34],[s*.135,.29,5.425],.034,n))
  }
  b.add('dark',F.TINT,turned([0,2.0,5.75],[0,.66,5.36],[[.06,0],[.06,.7],[.052,.72],[0,.72]],n))
  b.add('dark',F.CHROME,rod([0,1.3,5.55],[0,.62,5.35],.034,n))
  b.add('dark',F.TINT,slab([0,.6,5.31],[.3,.1,.12],.02))
  tyre(b,hub,.297,.17,fine)
  if(!fine)return
  b.add('dark',F.STEEL,rod([-.18,.301,5.418],[.18,.301,5.418],.022,10),rod([-.24,1.93,4.42],[.24,1.93,4.42],.03,10),turned([0,1.36,5.565],[0,1.3,5.55],[[.05,0],[.05,.06],[0,.06]],12))
  for(const [y,z] of [[1.02,5.49],[1.16,5.52]])b.add('dark',F.RUBBER,turned([0,y,z],[0,y-.05,z-.014],[[.036,0],[.05,.012],[.05,.034],[.036,.05]],12))
  b.add('dark',F.RUBBER,tube([[.06,1.9,5.7],[.1,1.5,5.6],[.08,1,5.5],[.13,.6,5.42]],.009,6,5))
  b.put('dark',bolt({r:.02,at:[.2,1.93,4.42],out:[1,0,0]}))
}
// A tyre with grooves around it, a two-part rim with bolts and a dust cap.
export function tyre(b,[x,y,z],r,w,fine,part='dark'){
  const n=fine?16:6,h=w/2,put=m=>m.turned(2,-HALF).moved(x,y,z)
  const profile=[[r*.62,-h*.86],[r*.72,-h],[r*.86,-h*1.02],[r*.955,-h*.88],[r*.992,-h*.66]]
  if(fine)for(const c of [-.26,.26])profile.push([r,h*(c-.05)],[r*.966,h*(c-.04)],[r*.966,h*(c+.04)],[r,h*(c+.05)])
  else profile.splice(0,9,[r*.62,-h],[r*.9,-h],[r,-h*.6])
  profile.push(...fine?[[r*.992,h*.66],[r*.955,h*.88],[r*.86,h*1.02],[r*.72,h],[r*.62,h*.86]]:[[r,h*.6],[r*.9,h],[r*.62,h]])
  b.add(part,F.TYRE,put(kit.spin(profile,n)))
  for(const s of SIDES){
    b.add(part,F.TINT,put(kit.spin(fine?[[r*.64,s*h*.86],[r*.58,s*h*.86],[r*.36,s*h*.52],[r*.28,s*h*.76],[0,s*h*.8]]:[[r*.64,s*h*.9],[r*.36,s*h*.52],[0,s*h*.7]],n,{inward:s<0})))
    if(!fine)continue
    const bolts=new Mesh()
    for(let i=0;i<8;i++){const a=TAU*i/8;head(bolts,vertex([x+s*h*.63,y+r*.45*Math.cos(a),z+r*.45*Math.sin(a)],[s,0,0]),r*.036,r*.05,4)}
    b.add(part,F.STEEL,bolts,put(kit.spin([[r*.15,s*h*.8],[r*.14,s*h*.98],[0,s*h*1.02]],9,{inward:s<0})))
  }
}
export function tailRotor(b,fine){
  // Four blades around x, with grips, pitch links and a cap over the hub.
  const c=[.413,3.57,8.24],turn=(m,a)=>m.moved(-c[0],-c[1],-c[2]).turned(0,a).moved(...c),n=fine?8:3
  for(let i=0;i<4;i++){
    const a=TAU*i/4+.4,row=(r,w,t,tw=0)=>({le:[c[0]+tw*w*.5,c[1]+r,c[2]-w*.42],te:[c[0]-tw*w*.5,c[1]+r,c[2]+w*.58],t})
    b.add('fan',F.OWN,turn(foil([row(.24,.09,.045),row(.34,.17,.03,.2),row(1.16,.17,.02,.05)],OUT,{n,caps:fine}),a))
    b.add('fan',F.YELLOW,turn(foil([row(1.16,.17,.0205,.05),row(1.3,.17,.018,.03)],OUT,{n}),a))
    b.add('fan',F.OWN,turn(foil([row(1.3,.17,.018,.03),row(1.43,.16,.012,0)],OUT,{n}),a))
    if(!fine)continue
    b.add('fan',F.STEEL,turn(rod([c[0],c[1]+.05,c[2]],[c[0],c[1]+.27,c[2]],.032,10),a),turn(foil([row(.4,.012,.012),row(1.14,.012,.012)].map(r=>({...r,le:[r.le[0],r.le[1],c[2]-.078],te:[r.te[0],r.te[1],c[2]-.05],t:.026})),OUT,{n:4}),a))
    b.add('fan',F.STEEL,turn(rod([c[0]+.1,c[1]+.09,c[2]-.07],[c[0]+.012,c[1]+.25,c[2]-.065],.009,6),a))
    for(const r of [.27,.315])b.add('fan',F.STEEL,turn(rod([c[0]-.03,c[1]+r,c[2]+.012],[c[0]+.03,c[1]+r,c[2]+.012],.011,6),a))
  }
  b.add('fan',F.DARK_STEEL,turned([c[0]-.06,c[1],c[2]],[c[0]+.12,c[1],c[2]],[[.09,0],[.1,.02],[.1,.07],[.06,.09],[.05,.13],[.085,.135],[.085,.16],[.03,.175],[0,.175]],fine?20:8))
}
