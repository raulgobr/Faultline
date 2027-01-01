import {F,TAU,beam,bolt,box,face,hose,model,rod,slab,steps,turnedX,turnedY,turnedZ} from './cargo-kit.mjs'

// What stands around an aircraft in the hangar: jacks, scaffolding, a scissor lift and
// a bare engine. On y=0.
const {PI,sin,cos}=Math,SIDES=[1,-1]
const railing=(m,a,b,y,fine,finish=F.TINT)=>{
  const long=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(long/(fine?1.2:2.4)))
  for(const h of fine?[.55,1.08]:[1.08])m.put(finish,rod([a[0],y+h,a[1]],[b[0],y+h,b[1]],.024,fine?8:4))
  for(let i=0;i<=n;i++){const t=i/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;m.put(finish,rod([x,y,z],[x,y+1.08,z],.022,fine?6:4))}
  if(fine)m.put(F.YELLOW,beam([a[0],y+.08,a[1]],[b[0],y+.08,b[1]],.02,.15,false))
}

// ---- a tripod that lifts a wing ----
function jack(fine){
  const m=model(),n=fine?22:10
  m.put(F.TINT,turnedY([[.35,0],[.35,.3],[1.9,.3],[1.9,.24],[2,.24],[2,0]].flatMap(p=>[p,p]),n)).put(F.CHROME,rod([0,1.9,0],[0,3.1,0],.13,n)).put(F.STEEL,turnedY([[3.05,0],[3.05,.18],[3.22,.16],[3.34,.09],[3.4,0]],n))
  for(let i=0;i<3;i++){
    const a=TAU*i/3+.5,[x,z]=[sin(a),cos(a)]
    m.put(F.TINT,beam([x*1.12,.2,z*1.12],[x*.26,1.75,z*.26],.13,.16),beam([x*1.12,.2,z*1.12],[x*.26,.45,z*.26],.1,.12)).put(F.DARK_STEEL,turnedY([[0,0],[0,.22],[.06,.22],[.1,.08],[.24,.08]].flatMap(p=>[p,p]),fine?14:7).moved(x*1.14,0,z*1.14))
    if(!fine)continue
    const b=a+TAU/3
    m.put(F.TINT,rod([x*1.1,.2,z*1.1],[sin(b)*1.1,.2,cos(b)*1.1],.035,8)).put(F.RUBBER,turnedX([[-.05,0],[-.05,.13],[.05,.13],[.05,0]],14).moved(x*.95,.13,z*.95))
  }
  if(!fine)return m
  m.put(F.GREY,slab(.3,.66,.5,.95,-.2,.2,.02)).put(F.RED,box(.66,.665,.75,.85,-.12,.12)).put(F.CHROME,rod([.5,.95,0],[.75,1.5,.1],.015,8)).put(F.RUBBER,hose([[.4,.6,.2],[.5,.35,.42],[.1,.3,.4],[0,.5,.3]],.018,6)).put(F.YELLOW,turnedY([[1.2,.304],[1.4,.304]],n))
  return m
}

// ---- one storey of scaffolding: 7 by 3 m, its deck at 4.5 m, stairs inside ----
function dock(fine){
  const m=model(),X=3.4,Z=1.4,Y=4.5
  for(const x of [-X,-1.1,1.1,X])for(const s of SIDES)m.put(F.TINT,box(x-.055,x+.055,0,Y,s*Z-.055,s*Z+.055))
  for(const s of SIDES){
    for(const y of [.3,2.35,Y-.12])m.put(F.TINT,box(-X,X,y-.04,y+.04,s*Z-.035,s*Z+.035))
    m.put(F.TINT,beam([-X,.3,s*Z],[-1.1,2.35,s*Z],.05,.05,false),beam([X,.3,s*Z],[1.1,2.35,s*Z],.05,.05,false),beam([-1.1,2.35,s*Z],[-X,Y-.1,s*Z],.05,.05,false),beam([1.1,2.35,s*Z],[X,Y-.1,s*Z],.05,.05,false))
  }
  for(const x of [-X,X])for(const y of [.3,Y-.12])m.put(F.TINT,box(x-.035,x+.035,y-.04,y+.04,-Z,Z))
  m.put(F.GALVANISED,box(-X-.05,2,Y-.06,Y,-Z,Z),box(2,X+.05,Y-.06,Y,.1,Z))
  railing(m,[-X,-Z],[X,-Z],Y,fine);railing(m,[-X,Z],[X,Z],Y,fine);railing(m,[-X,-Z],[-X,Z],Y,fine)
  // A flight of stairs along the back.
  const n=fine?18:6
  for(const s of SIDES)m.put(F.TINT,beam([-3,.1,-.75+s*.42],[2.6,Y-.05,-.75+s*.42],.05,.2,false))
  for(let i=1;i<=n;i++){const t=i/n;m.put(F.GALVANISED,box(-3+5.6*t-.16,-3+5.6*t+.14,Y*t-.04,Y*t,-1.15,-.35))}
  if(!fine){for(const x of [-X,X])for(const s of SIDES)m.put(F.RUBBER,box(x-.05,x+.05,0,.26,s*Z-.13,s*Z+.13));return m}
  for(const s of SIDES)m.put(F.TINT,rod([-3,1.05,-.75+s*.42],[2.6,Y+.95,-.75+s*.42],.02,6))
  for(const x of [-X,X])for(const s of SIDES)m.put(F.RUBBER,rod([x-.045,.13,s*Z],[x+.045,.13,s*Z],.13,14)).put(F.STEEL,slab(x-.07,x+.07,.1,.36,s*Z-.05,s*Z+.05,.01))
  for(let i=0;i<9;i++)m.put(F.GAP,box(-X+.1+i*.58,-X+.12+i*.58,Y,Y+.003,-Z+.06,Z-.06))
  // What somebody left up there: a tool box, a lamp on its cable, a bucket.
  m.put(F.RED,slab(-2.6,-2.05,Y,Y+.28,.7,1.05,.02)).put(F.CHROME,rod([-2.5,Y+.34,.87],[-2.15,Y+.34,.87],.012,6)).put(F.YELLOW,slab(.3,.62,Y+.62,Y+.9,Z-.12,Z-.02,.02)).put(F.LAMP,box(.34,.58,Y+.66,Y+.86,Z-.126,Z-.12)).put(F.BLUE,turnedY([[Y,.1],[Y+.26,.14]],14).moved(-1,0,1))
  m.put(F.BLACK,hose([[.46,Y+.62,Z-.05],[.5,Y+.2,Z],[.4,2.4,Z+.07],[.5,.05,Z+.1]],.012,5)).put(F.WHITE,box(-X-.062,-X-.056,2.7,3.3,-.45,.45)).put(F.RED,box(-X-.064,-X-.062,2.8,3.2,-.35,.35))
  return m
}

// ---- a scissor lift with its deck at 5.2 m ----
function lift(fine){
  const m=model(),X=1,Z=2.1
  m.put(F.TINT,slab(-X,X,.35,.95,-Z,Z,.04)).put(F.BLACK,box(-X+.06,X-.06,.95,1,-Z+.1,Z-.1))
  for(const s of SIDES)for(const z of [-1.45,1.45])m.put(F.RUBBER,turnedX([[-.14,0],[-.14,.33],[-.1,.36],[.1,.36],[.14,.33],[.14,0]],fine?22:10).moved(s*1.02,.36,z)).put(F.WHITE,turnedX([[-.15,0],[-.15,.2],[.15,.2],[.15,0]],fine?16:8).moved(s*1.02,.36,z))
  const levels=4,h=4.05/levels
  for(let i=0;i<levels;i++)for(const s of SIDES){
    const y=1.05+i*h
    m.put(F.DARK_STEEL,beam([s*.62,y,-1.8],[s*.62,y+h,1.8],.07,.13),beam([s*.52,y,1.8],[s*.52,y+h,-1.8],.07,.13))
    if(fine)m.put(F.CHROME,rod([-.66,y,-1.8],[.66,y,-1.8],.03,8),rod([-.66,y+h/2,0],[.66,y+h/2,0],.04,8))
  }
  m.put(F.DARK_STEEL,box(-X,X,5.1,5.22,-Z,Z))
  const rail=[[-X,-Z],[X,-Z],[X,Z],[-X,Z],[-X,-Z]]
  for(let i=1;i<5;i++)railing(m,rail[i-1],rail[i],5.22,fine,F.YELLOW)
  if(!fine)return m
  m.put(F.STEEL,rod([0,1.1,-1.2],[0,2.5,.9],.07,12)).put(F.CHROME,rod([0,2.5,.9],[0,3,1.65],.045,12)).put(F.GREY,slab(.72,1,5.9,6.2,1.1,1.5,.02)).put(F.RED,turnedY([[6.2,.03],[6.24,.035],[6.26,0]],10).moved(.86,0,1.3))
  for(let i=0;i<5;i++)for(const s of SIDES)m.put(i%2?F.BLACK:F.YELLOW,box(s*1.001-.003,s*1.001+.003,.4,.52,-1+i*.4,-.6+i*.4))
  m.put(F.AMBER_LENS,turnedY([[.95,.07],[1.08,.07],[1.12,0]],12).moved(-.8,0,1.9)).put(F.GREY,slab(-.8,.1,5.22,5.5,-1.8,-1.3,.02))
  return m
}

// ---- a turbofan without its cowling, on a stand ----
function motor(fine){
  const m=model(),n=fine?36:16,Y=2.15,put=(f,...a)=>m.put(f,...a.map(x=>x.moved(0,Y,0)))
  // Fan case, core and nozzle; the engine looks to -Z.
  put(F.TINT,turnedZ([[-2.35,1.5],[-2.3,1.56],[-1.2,1.56],[-1.15,1.48]],n),turnedZ([[-1.15,1.4],[-2.35,1.46]],n))
  put(F.ALUMINIUM,turnedZ([[-2.45,1.46],[-2.42,1.6],[-2.32,1.62],[-2.28,1.56]],n),turnedZ([[-1.2,1.56],[-1.2,1.64],[-1.1,1.64],[-1.1,1.4]],n))
  put(F.DARK_STEEL,turnedZ([[-1.3,.62],[-.6,.7],[.1,.56],[.6,.62],[1.15,.8],[1.9,.74],[2.05,.62]],n)).put(F.COPPER,...[turnedZ([[.6,.63],[1.1,.812],[1.3,.812]],n)].map(x=>x.moved(0,Y,0)))
  put(F.STEEL,turnedZ([[2.05,.62],[2.7,.5]],n),turnedZ([[2.7,.46],[2,.56]],n),turnedZ([[1.9,.34],[2.4,.3],[2.8,0]],n))
  const blades=fine?22:11
  for(let i=0;i<blades;i++){const a=TAU*i/blades,b=a+.2,[x,y]=[cos(a),sin(a)],[u,v]=[cos(b),sin(b)],p=[[x*.4,y*.4,-1.62],[cos(a+.12)*.4,sin(a+.12)*.4,-1.4],[u*1.44,v*1.44,-1.5],[x*1.44,y*1.44,-1.78]];put(F.STEEL,face(p),face([...p].reverse()))}
  put(F.GREY,turnedZ([[-2.25,0],[-2.05,.18],[-1.75,.34],[-1.5,.42]],n)).put(F.WHITE,...(fine?[0,1,2,3,4,5,6].map(i=>rod([cos(i*.9)*(.06+i*.045),Y+sin(i*.9)*(.06+i*.045),-2.2+i*.075],[cos(i*.9+.9)*(.105+i*.045),Y+sin(i*.9+.9)*(.105+i*.045),-2.125+i*.075],.018,4)):[]))
  // The struts that hold the case to the core.
  for(let i=0;i<(fine?8:4);i++){const a=TAU*i/(fine?8:4)+.2;put(F.ALUMINIUM,beam([cos(a)*.6,sin(a)*.6,-1],[cos(a)*1.44,sin(a)*1.44,-1.22],.07,.3,false))}
  // The stand on its wheels.
  for(const s of SIDES)m.put(F.YELLOW,beam([s*1.05,.42,-2.3],[s*1.05,.42,2.3],.16,.2),beam([s*1.05,.5,-1.2],[s*1.5,Y,-1.2],.12,.14),beam([s*1.05,.5,1.5],[s*.72,Y,1.5],.1,.12))
  for(const z of [-2.2,0,2.2])m.put(F.YELLOW,beam([-1.05,.42,z],[1.05,.42,z],.14,.16))
  for(const s of SIDES)for(const z of [-2,2])m.put(F.RUBBER,turnedX([[-.09,0],[-.09,.2],[.09,.2],[.09,0]],fine?18:8).moved(s*1.2,.2,z))
  if(!fine)return m
  // Pipes and wires wind around the core, boxes sit on the fan case.
  for(let i=0;i<9;i++){
    const a=i*.7,r=.76+.04*(i%3),f=[F.STEEL,F.COPPER,F.BLACK,F.ALUMINIUM][i%4]
    put(f,hose(steps(0,1,7).map(t=>[cos(a+t*(i%2?1.1:-.6))*(r-.1*sin(t*PI)),sin(a+t*(i%2?1.1:-.6))*(r-.1*sin(t*PI)),-1.1+t*(1.9+.2*(i%3))]),.018+.012*(i%3),6))
  }
  for(const [a,z,w] of [[.6,-1.9,.5],[1.9,-1.75,.7],[3.4,-1.95,.45],[4.6,-1.8,.6]])put(F.GREY,slab(-w/2,w/2,1.55,1.74,-.24,.24,.02).moved(0,0,z).turned(2,a-PI/2))
  for(let i=0;i<30;i++){const a=TAU*i/30;put(F.STEEL,bolt([cos(a)*1.6,sin(a)*1.6,-1.1],[0,0,1],.022,.02))}
  for(const z of [.1,.62,1.15])put(F.STEEL,turnedZ([[z-.03,.6],[z-.03,z>1?.86:.7],[z+.03,z>1?.86:.7],[z+.03,.6]],n))
  m.put(F.RED,box(-.05,.05,Y-1.62,Y-1.2,-2.47,-2.455),box(-.3,.3,Y+.9,Y+1.1,-2.47,-2.455)).put(F.CLOTH,box(.9,1.35,.52,.56,.6,1.4))
  return m
}

export function* tools(){
  for(const fine of [true,false]){
    const plus=fine?'+':''
    for(const [name,make] of Object.entries({bigJack:jack,bigDock:dock,bigLift:lift,bigMotor:motor}))yield {name:name+plus,model:make(fine),shade:fine?{reach:.6,strength:.7}:false}
  }
}
