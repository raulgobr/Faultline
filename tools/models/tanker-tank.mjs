import {FINISH as F} from '../../src/game/finishes.js'
import {sheet,sweep,steps,mix,vertex,block} from '../../src/game/automotive-mesh.js'
import {TANK,BANDS,DOME,LIVERY,BOARDS,rows,barrel,stripe,skin,around} from '../../src/game/automotive-tanker.js'
import {Model,cube,tube,can,bolt,spin,plate,soft,run,beam} from './tanker-bits.mjs'
import {write,widthOf,decal,box,wall} from './tanker-letters.mjs'

// The barrel of the fuel tanker with everything that is bolted to it, for the
// eye at two metres. Metres from the middle of the truck at road height.
const TAU=Math.PI*2,TOP=TANK.y+TANK.b,FROM=TANK.z-TANK.half,TO=TANK.z+TANK.half,EDGE=.35
const A=BANDS[0]-.06,B=BANDS[5]+.12,MID=(A+B)/2,LONG=B-A
const flip=(s,mesh)=>s>0?mesh:mesh.mirrored()
// Text and signs on the curved side: u runs to the reader's right, v is up.
const side=(s,way,z,lift=.03)=>(u,v)=>skin(s*(way-v),z-s*u,lift)

// Thin plate is never quite flat. The mirror image of the street waves in it.
function rolled(mesh){
  return mesh.map(v=>{
    if(v[2]<FROM+EDGE||v[2]>TO-EDGE)return
    const t=Math.atan2(v[0],v[1]-TANK.y),bay=BANDS.reduce((k,z)=>v[2]>z?k+1:k,0)
    v[5]+=.011*Math.sin(v[2]*5.7+bay*2.1)*Math.sin(t*3+bay)+.006*Math.sin(v[2]*13+t*5)
    v[3]+=.008*Math.sin(t*11+v[2]*3+bay)
  })
}
export function barrelFine(){
  const list=rows(false),front=list.slice(0,DOME.length),back=list.slice(DOME.length)
  // Two more rows in each knuckle, where the end rolls into the side.
  const knuckle=part=>part.flatMap((r,i)=>part[i+1]&&Math.abs(r[1]-part[i+1][1])>.02?[r,r.map((x,k)=>mix(x,part[i+1][k],.5))]:[r])
  const straight=steps(FROM+EDGE,TO-EDGE,30).slice(1,-1).map(z=>[z,1,0])
  return rolled(barrel(72,[...knuckle(front),...straight,...knuckle(back)]))
}
const loop=(z,n,section)=>sweep(Array.from({length:n},(_,i)=>{
  const {p,n:out}=around(i/n*TAU,z);return vertex(p,out)}),section,{closed:true})
const HAT=[[-.05,0,-.8,.6],[-.046,.006,-.3,1],[-.03,.007,-.5,.85],[-.022,.024,-.6,.8],[.022,.024,.6,.8],[.03,.007,.5,.85],[.046,.006,.3,1],[.05,0,.8,.6]]
const BEAD=[[-.009,0,-.8,.6],[-.004,.0052,-.3,1],[.004,.0052,.3,1],[.009,0,.8,.6]]
function seams(m){
  for(const z of BANDS)m.put(F.ALUMINIUM,loop(z,60,HAT))
  // The ends sit in a rolled lip, welded all the way round.
  for(const [z,s] of [[FROM+EDGE,1],[TO-EDGE,-1]]){
    m.put(F.STEEL,loop(z+s*.028,72,[[-.028,0,-1,.2],[-.028,.011,-.6,.8],[-.02,.014,0,1],[.02,.014,0,1],[.028,.011,.6,.8],[.028,0,1,.2]]))
    m.put(F.STEEL,loop(z-s*.012,72,BEAD),loop(z+s*.064,72,BEAD))
  }
  const middles=BANDS.slice(1).map((z,i)=>(z+BANDS[i])/2)
  for(const z of middles)m.put(F.STEEL,loop(z,72,BEAD))
  // Lengthwise seams, staggered from ring to ring.
  middles.concat(BANDS).sort((a,b)=>a-b).forEach((z,i,all)=>{
    if(!all[i+1])return
    for(const s of [-1,1])m.put(F.STEEL,run([z+.05,all[i+1]-.05].map(q=>skin(s*(i%2?.86:.94),q).p),BEAD.map(p=>p.slice()),skin(s*.9,z).n,{}))
  })
}

// The mark of the company: three waves in a ring.
export function emblem(around,along){
  const ring=steps(0,TAU,around).slice(0,-1).map(t=>{
    const u=t+TAU/around,c=(r,a)=>[r*Math.cos(a),r*Math.sin(a)]
    return [c(.17,t),c(.2,t),c(.2,u),c(.17,u)]
  })
  const wave=y=>steps(-.12,.12,along).slice(0,-1).map(x=>{
    const h=v=>y+.022*Math.sin(v*38),n=x+.24/along
    return [[x,h(x)-.014],[n,h(n)-.014],[n,h(n)+.014],[x,h(x)+.014]]
  })
  return [...ring,...wave(.065),...wave(0),...wave(-.065)]
}
const PAINT_FROM=BANDS[0]-.12,PAINT_TO=BANDS[5]+.12
function livery(m){
  for(const s of [-1,1]){
    const {wide,thin}=LIVERY
    m.put(F.OWN,stripe(s,...wide,PAINT_FROM,PAINT_TO,.0265,10,8),stripe(s,...thin,PAINT_FROM,PAINT_TO,.0265,2,8))
    m.put(F.WHITE,stripe(s,wide[1]+.012,wide[1]+.034,PAINT_FROM,PAINT_TO,.0267,1,8),stripe(s,wide[0]-.034,wide[0]-.012,PAINT_FROM,PAINT_TO,.0267,1,8))
    const mid=(wide[0]+wide[1])/2,name=write('TIDEFUEL',.36,{weight:1.35,space:1.8,stretch:1.18}),at=side(s,mid,MID+s*.2,.0295)
    m.put(F.WHITE,decal(name,at,.09))
    m.put(F.WHITE,decal(emblem(28,10),side(s,mid,MID+s*(.56+widthOf(name)/2),.0295),.3))
    small(m,s)
  }
}
// What the law and the works want to read on the plain metal below.
function small(m,s){
  // White boards span the bands, or the joints would cut through the letters.
  const board=(wide,high,z,edge,...rows)=>{
    const at=lift=>side(s,2.02,z,lift)
    m.put(edge,decal([box(wide+.03,high+.03)],at(.0275),.09));m.put(F.WHITE,decal([box(wide,high)],at(.0287),.09))
    for(const [text,h,y,finish] of rows)m.put(finish,decal(write(text,h,{weight:1.25}).map(q=>q.map(([a,b])=>[a,b+y])),at(.0299),.09))
    for(const x of [-1,1])m.put(F.STEEL,can(at(.029)(x*(wide/2-.018),high/2-.018).p,'x',.007,.006,6),can(at(.029)(x*(wide/2-.018),.018-high/2).p,'x',.007,.006,6))
  }
  board(widthOf(write('FLAMMABLE LIQUID',.11,{weight:1.25}))+.12,.19,MID-s*1.05,F.RED,['FLAMMABLE LIQUID',.11,0,F.RED])
  board(widthOf(write('CAPACITY 24 000 L - 5 COMPARTMENTS',.036,{weight:1.25}))+.08,.21,MID+s*1.95,F.BLACK,
    ['CAPACITY 24 000 L - 5 COMPARTMENTS',.036,.062,F.BLACK],['MAX PRESSURE 0.25 BAR',.036,0,F.BLACK],['TESTED 04/26 - NEXT 04/28',.036,-.062,F.BLACK])
  // Which tank holds what: a number over each ring of plate.
  BANDS.slice(1).forEach((z,i)=>{
    const c=(z+BANDS[i])/2
    m.put(F.WHITE,decal([box(.13,.13)],side(s,.9,c+.36,.0062),.05))
    m.put(F.BLACK,decal(write(String(i+1),.085,{weight:1.3}),side(s,.9,c+.36,.0078),.05))
  })
}

// ---- The walkway on top -----------------------------------------------------
function walkway(m){
  const floor=TOP+.05
  for(const s of [-1,1]){
    const x=s*.47,foot=around(s*.36,0).p[1]
    // Both sides have corners in the open, or the barrel below and the rail above would darken all of it.
    const tall=TOP+.13-foot,half=foot+tall/2,rows=[box(LONG,tall*.2,0,-tall*.4),box(LONG,tall*.6),box(LONG,tall*.2,0,tall*.4)]
    m.put(F.WHITE,cube([x,half,MID],[.012,tall,LONG],'xX'),...['x','X'].map(axis=>decal(rows,wall(axis,[x+(axis==='x'?.006:-.006),half,MID],0),.3)))
    m.put(F.ALUMINIUM,tube([[x,TOP+.135,A],[x,TOP+.135,B]],.017,{n:8}),cube([x+s*.03,foot-.004,MID],[.07,.01,LONG]))
    for(let i=0;i<13;i++){
      const z=A+.12+i*(LONG-.24)/12
      m.put(F.ALUMINIUM,flip(s,plate([[0,0],[.1,-.045],[.1,-.03],[0,.13]],.008,{back:true}).moved(.476,foot,z)))
      m.put(F.STEEL,bolt([x+s*.045,foot+.0,z+.06],'y',.01,.009))
    }
  }
  for(const z of [A,B])m.put(F.ALUMINIUM,cube([0,TOP+.05,z],[.94,.16,.012]),tube([[-.47,TOP+.135,z],[.47,TOP+.135,z]],.017,{n:8}))
  // Grating to stand on, over a dark gap.
  m.put(F.GAP,cube([.27,floor-.024,MID],[.34,.004,LONG-.03],'XYZxz'))
  const bars=78
  for(let i=0;i<bars;i++)m.put(F.GALVANISED,cube([.27,floor,A+.05+i*(LONG-.1)/(bars-1)],[.33,.02,.007],'YxX'))
  for(const x of [.115,.19,.27,.35,.43])m.put(F.GALVANISED,cube([x,floor-.002,MID],[.006,.026,LONG-.05],'YZz'))
}
function hatch(m,z){
  const x=-.13,y=TOP-.035,ring=(profile,n,finish,p=[x,y,z])=>m.put(finish,spin(profile,n,'y',p))
  ring([[.265,0],[.255,.05],[.255,.075],[.285,.078],[.285,.092],[.27,.094]],30,F.ALUMINIUM)
  ring([[.262,.092],[.284,.094],[.29,.1],[.29,.112],[.28,.118],[.235,.122]],30,F.STEEL)
  ring([[.24,.118],[.2,.138],[.12,.15],[0,.153]],30,F.ALUMINIUM)
  for(let i=0;i<12;i++){
    const t=(i+.5)/12*TAU,p=[x+.268*Math.sin(t),y+.117,z+.268*Math.cos(t)]
    m.put(F.DARK_STEEL,bolt(p,'y',.0145,.013),can([p[0],p[1]+.013,p[2]],'y',.0075,.009,6))
  }
  // The filling lid under its spring bar, the breather and the probe.
  ring([[.108,.148],[.108,.176],[.098,.186],[.03,.194],[0,.194]],22,F.DARK_STEEL,[x+.035,y,z-.03])
  m.put(F.RED,run([[x+.17,y+.166,z-.03],[x+.14,y+.208,z-.03],[x-.06,y+.21,z-.03],[x-.1,y+.17,z-.03]],beam(.032,.012)))
  m.put(F.CHROME,can([x+.035,y+.205,z-.03],'y',.022,.026,10,{bevel:.005}))
  for(const q of [-.022,.022])m.put(F.STEEL,cube([x+.165,y+.16,z-.03+q],[.05,.05,.007]))
  ring([[.03,.14],[.03,.18],[.05,.184],[.05,.2],[.036,.214],[0,.218]],14,F.BRASS,[x-.13,y,z+.12])
  ring([[.024,.13],[.024,.2],[.014,.208],[0,.208]],10,F.GREEN,[x+.03,y,z+.16])
  m.put(F.BLACK,tube([[x+.03,y+.205,z+.16],[x+.05,y+.25,z+.18],[x-.18,y+.2,z+.25],[x-.29,TOP+.1,z+.27]],.006,{n:5,bend:.05}))
}
// The rail folds down flat when nobody is up there. Hinges and gas struts.
function handrail(m){
  const x=.455,a=A+.25,b=B-.05,low=TOP+.16,high=TOP+.62
  m.put(F.ALUMINIUM,tube([[x,low,a],[x,high,a+.05],[x,high,b]],.0175,{n:9,bend:.12}),tube([[x,(low+high)/2+.02,a+.02],[x,(low+high)/2+.02,b]],.013,{n:7}))
  for(let i=0;i<7;i++){
    const z=a+.55+i*(b-a-.57)/6
    m.put(F.ALUMINIUM,tube([[x,low,z],[x,high,z]],.0165,{n:8}))
    m.put(F.STEEL,cube([x,low-.015,z],[.05,.05,.075]),can([x-.034,low-.012,z],'x',.011,.068,8,{foot:true}))
    if(i%2)m.put(F.DARK_STEEL,tube([[x+.01,low+.02,z+.06],[x+.004,high-.16,z+.34]],.009,{n:6}))
  }
}
const pipes=m=>{
  // Vapour is led from tank to tank and down the back to its coupling.
  const x=-.4,y=TOP+.1,z=TO+.06
  m.put(F.STEEL,tube([[x,y,A+.35],[x,y,B-.05],[x,y+.02,TO-.32],[x-.02,TOP-.28,TO-.02],[x-.02,2.6,z+.02],[x-.02,1.5,z+.02]],.034,{n:11,bend:.16}))
  for(const q of [.0,1.1,2.2,3.3])m.put(F.STEEL,spin([[.034,-.014],[.056,-.014],[.056,.014],[.034,.014]],14,'z',[x,y,A+.75+q]))
  for(const q of [2.75,2.05])m.put(F.DARK_STEEL,cube([x-.02,q,z-.01],[.1,.034,.09]),bolt([x-.055,q,z+.035],'z',.009,.01),bolt([x+.015,q,z+.035],'z',.009,.01))
  m.put(F.ALUMINIUM,spin([[.036,0],[.058,.006],[.058,.03],[.05,.036],[.05,.07]],16,'Y',[x-.02,1.5,z+.02]))
  m.put(F.YELLOW,spin([[.052,.05],[.062,.054],[.062,.1],[.05,.112],[0,.112]],16,'Y',[x-.02,1.5,z+.02]))
  // The loom of the lamps and probes runs in a plastic conduit beside it.
  m.put(F.PLASTIC,tube([[-.3,TOP+.09,B-.02],[-.3,TOP-.02,TO-.22],[-.31,2.5,z-.02],[-.31,1.36,z-.01]],.013,{n:6,bend:.14}))
}

// ---- The back ---------------------------------------------------------------
function ladder(m){
  const z=TO+.075,xs=[-1.0,-.62]
  for(const x of xs)m.put(F.ALUMINIUM,tube([[x,1.18,z],[x,2.75,z],[x*.92,3.42,z-.1],[x*.88,3.88,z-.3],[x*.88,3.88,z-.72],[x*.72,TOP+.13,z-.74]],.0195,{n:9,bend:.17}))
  for(let i=0;i<8;i++){
    const y=1.3+i*.25,t=Math.max(0,(y-2.75)/.67),x0=mix(xs[0],xs[0]*.92,t),x1=mix(xs[1],xs[1]*.92,t),q=z-.1*t
    m.put(F.ALUMINIUM,run([[x0,y,q],[x1,y,q]],beam(.042,.022)))
    for(let j=0;j<8;j++)m.put(F.ALUMINIUM,cube([mix(x0,x1,(j+.75)/8.5),y+.024,q],[.013,.006,.036],'Y'))
    for(const x of [x0,x1])m.put(F.STEEL,can([x,y+.011,q+.016],'z',.012,.006,8))
  }
  for(const y of [1.62,2.6])for(const x of xs){
    const k=Math.abs(x)<.8?.16:.3
    m.put(F.STEEL,tube([[x,y,z],[x*.95,y,TO-k]],.013,{n:7}),spin([[.05,0],[.05,.01],[0,.012]],14,'z',[x*.95,y,TO-k+.02]))
  }
}
// A square on its point with a flame of three tongues over a wave, and a plate
// with two numbers. Neither is a sign of the real world.
const FLAME=[[0,-.1],[.07,-.075],[.088,-.01],[.055,.055],[.05,.0],[.02,.03],[.012,.12],[-.035,.06],[-.045,.0],[-.068,.035],[-.085,-.02],[-.065,-.075]]
function warning(){
  const d=.32,m=new Model(),front=wall('z',[0,0,.0165]),corner=[[0,-d],[d,0],[0,d],[-d,0]]
  m.put(F.STEEL,plate(corner.map(([x,y])=>[x*1.08,y*1.08]),.012,{back:true}))
  m.put(F.ORANGE,plate(corner,.0165))
  const line=corner.map(([x,y],i)=>{const [u,v]=corner[(i+1)%4];return [[x*.9,y*.9],[u*.9,v*.9],[u*.865,v*.865],[x*.865,y*.865]]})
  m.put(F.WHITE,decal(line,front,.5))
  m.put(F.BLACK,plate(FLAME.map(([x,y])=>[x,y+.075]),.0195),decal([box(.17,.014,0,-.05)],front),decal(write('F-7',.085,{weight:1.3}),wall('z',[0,-.13,.0165])))
  // Away from the corners of the plate: a bolt right on them would take their light.
  for(const [x,y] of corner)m.put(F.CHROME,bolt([x*.8,y*.8,.0165],'z',.012,.006))
  return m
}
function boards(m){
  const [x,y]=BOARDS.back,[u,v]=BOARDS.plate,sign=warning()
  // A frame of angle iron carries both at the back.
  for(const q of [-.15,.15])m.put(F.DARK_STEEL,cube([x+q,2.02,TO+.012],[.035,1.02,.02]))
  for(const q of [1.52,2.5])m.put(F.DARK_STEEL,cube([x,q,TO-.02],[.36,.035,.06]))
  m.include(sign,mesh=>mesh.moved(x,y,TO+.022))
  const number=mesh=>mesh.moved(u,v,TO+.022)
  m.put(F.BLACK,number(plate(soft(.45,.27,.02),.008,{back:true})))
  m.put(F.ORANGE,number(plate(soft(.43,.25,.015),.0125)))
  m.put(F.BLACK,number(decal([...write('33',.08,{stretch:1.3,weight:1.3}).map(q=>q.map(([a,b])=>[a,b+.058])),
    ...write('4711',.08,{stretch:1.15,weight:1.3}).map(q=>q.map(([a,b])=>[a,b-.058])),box(.42,.01)],wall('z',[0,0,.0125]))))
  for(const [a,b] of [[-.19,-.1],[.19,-.1],[.19,.1],[-.19,.1]])m.put(F.STEEL,bolt([u+a,v+b,TO+.034],'z',.008,.006))
  const [way,z]=BOARDS.side
  for(const s of [-1,1]){
    const {p,n}=skin(s*way,z,.02),tilt=Math.asin(n[1])
    m.include(sign,mesh=>mesh.map(v=>{v[0]*=.86;v[1]*=.86}).turned(0,-tilt).turned(1,s*Math.PI/2).moved(...p))
  }
}
function back(m){
  // Red and white foil marks the outline for whoever comes up from behind.
  const foil=(t0,t1,finish)=>m.put(finish,sheet(steps(t0,t1,3),[0,1],(t,v)=>{
    const [k,d]=v?DOME[5]:DOME[6],{p}=around(t,TO-d,.004,k);return [p[0],p[1],p[2]+.004]},{flip:true}))
  const parts=44
  for(let i=0;i<parts;i++){
    const t=i/parts*TAU
    if(Math.abs(Math.cos(t))>.9&&Math.cos(t)>0)continue
    foil(t+.006,t+TAU/parts-.006,i%2?F.WHITE:F.RED)
  }
  const flat=(text,h,x,y,finish,o)=>m.put(finish,decal(write(text,h,o),(a,b)=>{
    // On the dished end: the section that passes through this point.
    const X=x+a,Y=y+b,e=2/TANK.power,k=Math.min(.985,(Math.abs(X/TANK.a)**e+Math.abs((Y-TANK.y)/TANK.b)**e)**(1/e)),i=Math.max(1,DOME.findIndex(p=>p[0]>=k))
    const [k0,d0]=DOME[i-1],[k1,d1]=DOME[i],slope=(d1-d0)/(k1-k0)
    return {p:[X,Y,TO-mix(d0,d1,(k-k0)/(k1-k0))+.006],n:unitOf(X/TANK.a**2*slope/k*TANK.a,(Y-TANK.y)/TANK.b**2*slope/k*TANK.b,1)}
  },.05))
  flat('TIDEFUEL',.15,.36,2.86,F.OWN,{weight:1.4,space:1.7,stretch:1.15})
  // Between the vapour pipe and the plate with the number.
  flat('KEEP 20 M AWAY',.041,-.125,1.78,F.BLACK,{weight:1.25});flat('CALL 555-0137',.041,-.125,1.705,F.BLACK,{weight:1.25})
  // Maker's plate on four rivets.
  m.put(F.ALUMINIUM,block([.86,1.86,TO-.1],[.17,.11,.012],.003))
  for(let i=0;i<4;i++)m.put(F.BLACK,cube([.86,1.89-i*.02,TO-.0925],[.13-.02*(i%2),.006,.002],'Z'))
  for(const [a,b] of [[-.075,-.045],[.075,-.045],[.075,.045],[-.075,.045]])m.put(F.STEEL,can([.86+a,1.86+b,TO-.094],'z',.005,.004,6))
  // Work lamps on brackets and an amber beacon beside the walkway.
  for(const s of [-1,1]){
    const x=s*.78,y=3.1,z=TO-.2
    m.put(F.DARK_STEEL,run([[x,y-.12,z-.02],[x,y-.02,z+.04]],beam(.05,.006)))
    m.put(F.PLASTIC,block([x,y+.03,z+.07],[.15,.11,.075],.016));m.put(F.CHROME,plate(soft(.125,.085,.012),.003).moved(x,y+.03,z+.108))
    for(let i=0;i<8;i++)m.put(F.LAMP,can([x-.042+i%4*.028,y+.012+(i>>2)*.036,z+.111],'z',.011,.003,8))
    for(let i=0;i<5;i++)m.put(F.PLASTIC,cube([x,y-.005+i*.017,z+.025],[.13,.006,.03]))
  }
  const at=[.62,TOP-.05,TO-.42]
  m.put(F.PLASTIC,can(at,'y',.07,.1,18,{bevel:.01}));m.put(F.AMBER_LENS,spin([[.06,.1],[.062,.18],[.05,.21],[.02,.225],[0,.226]],18,'y',at))
}
const unitOf=(x,y,z)=>{const l=1/Math.hypot(x,y,z);return [x*l,y*l,z*l]}

// Everything on the barrel but the plate itself.
export function fittings(){
  const m=new Model()
  seams(m);livery(m);walkway(m)
  BANDS.slice(1).forEach((z,i)=>hatch(m,(z+BANDS[i])/2))
  handrail(m);pipes(m);ladder(m);boards(m);back(m)
  // Lifting eyes near the ends, welded on.
  for(const s of [-1,1])for(const z of [BANDS[0]+.16,BANDS[5]-.16]){
    const {p,n}=skin(s*.72,z)
    m.put(F.STEEL,plate(soft(.13,.1,.045),.016,{back:true}).turned(1,Math.PI/2).turned(2,Math.atan2(n[1],n[0])).moved(p[0]+n[0]*.035,p[1]+n[1]*.035,z))
  }
  return m
}
