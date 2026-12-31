import {Mesh,bar,sheet,steps,sweep,unit,vertex} from '../../src/game/automotive-mesh.js'
import {ferryBeam} from '../../src/game/ferry-model.js'
import {Build,F,bitts,can,chain,cube,disc,letters,onWall,pipe,porthole,rod,stairs,torus,turned} from './ferry-kit.mjs'

// The hull of the ferry: its waist, and the end that is used twice. Ship frame,
// the bow at +X, the water line at y 0.
export const DECK=2.72,END=7.2
const both=[-1,1],{PI,abs,acos,cos,max,min,sign,sin}=Math,LONG=21.05
const strakes=[[.24,1.14],[1.14,2.3]]
// Plates sink in a little between the frames behind them.
const dent=(along,y)=>{
  const s=strakes.find(([a,b])=>y>a&&y<b)
  return s?-.013*sin(PI*(y-s[0])/(s[1]-s[0]))*(.5-.5*cos(along*2*PI/.72)):0
}
// Points of the plating. Along the waist u is x, around an end it runs from -1
// to 1 through the tip.
const waist=s=>(u,y,lift=0)=>[u,y,s*(ferryBeam(u,y)+lift)]
function end(u,y,lift=0){
  const t=min(1,max(0,(y+.4)/2.7)),k=1-.36*t**1.5,kx=.35+.65*k,a=sign(u)*abs(u)**1.25*acos((END/LONG)**(1/kx))
  const x=LONG*cos(a)**kx,z=(5.22+.18*t)*sign(a)*abs(sin(a))**k,l=1+lift/Math.hypot(x*.25,z)
  return [x+lift*x/LONG,y,z*l]
}
const flat=fine=>fine?steps(-END,END,60):steps(-END,END,8)
const round=fine=>fine?steps(-1,1,88):steps(-1,1,18)
// Every sheet of the hull, for the waist (both sides) or for an end.
function skin(b,finish,from,to,rows,{lift=0,relief=false,round:isEnd,fine}){
  const vs=Array.isArray(rows)?rows:steps(from,to,rows)
  const make=(us,f,flip)=>sheet(us,vs,(u,y)=>{
    const p=f(u,y,lift)
    if(relief)p[2]+=sign(p[2])*dent(isEnd?abs(p[2])+p[0]:u,y)
    return p
  },{h:.004,flip,uv:(u,y,p)=>[p[0],p[1]]})
  if(isEnd)return b.add(finish,make(round(fine),end,true))
  return b.add(finish,make(flat(fine),waist(1),false),make(flat(fine),waist(-1),true))
}
const pathOf=(isEnd,y,lift,n)=>{
  const at=(f,us)=>us.map(u=>{
    const p=f(u,y,lift),q=f(u,y,lift+1)
    return vertex(p,unit(q[0]-p[0],0,q[2]-p[2]))
  })
  return isEnd?[at(end,steps(-1,1,n))]:both.map(s=>at(waist(s),steps(-END,END,n)))
}
// A half round bar of rubber or steel along the side.
const half=(r,deep=r)=>[[-r,0,-1,0],[-r*.8,deep*.6,-.7,.7],[0,deep,0,1],[r*.8,deep*.6,.7,.7],[r,0,1,0]]
const flatBar=(w,h)=>[[-w/2,0,-1,0],[-w/2,h,-1,0],[-w/2,h,0,1],[w/2,h,0,1],[w/2,h,1,0],[w/2,0,1,0]]

export function plating(b,isEnd,fine){
  const o={round:isEnd,fine},n=isEnd?(fine?44:14):(fine?10:4)
  // Bottom paint, the line above it, two strakes of plates and the white sheer.
  skin(b,F.RUSTY,-.8,.18,1,o)
  skin(b,F.WHITE,.18,.25,1,{...o,lift:.004})
  skin(b,F.OWN,.25,2.3,fine?[.25,.5,.86,1.14,1.14,1.45,1.95,2.3]:[.25,1.2,2.3],{...o,relief:fine})
  skin(b,F.WHITE,2.3,DECK+.06,1,{...o,lift:.12})
  for(const path of pathOf(isEnd,2.24,.02,n))b.add(F.RUBBER,sweep(path,half(.13,.24)))
  for(const path of pathOf(isEnd,DECK+.06,.02,n))b.add(F.WHITE,sweep(path,flatBar(.04,.13)))
  if(!fine){for(const path of pathOf(isEnd,1.14,0,n))b.add(F.BLACK,sweep(path,half(.06,.07)));return}
  // Steel bars that hold the rubber, and a bolt every half metre.
  for(const path of pathOf(isEnd,2.39,.12,n))b.add(F.GALVANISED,sweep(path,flatBar(.05,.03)))
  for(const path of pathOf(isEnd,2.09,.0,n))b.add(F.GALVANISED,sweep(path,flatBar(.05,.05)))
  for(const path of pathOf(isEnd,1.14,0,n))b.add(F.OWN,sweep(path,half(.055,.085)))
  for(const path of pathOf(isEnd,.7,0,n))b.add(F.OWN,sweep(path,bar(.035,.012)))
  for(const path of pathOf(isEnd,1.72,0,n))b.add(F.OWN,sweep(path,bar(.035,.012)))
  for(const path of pathOf(isEnd,2.24,.26,isEnd?32:16))for(const v of path)b.add(F.DARK_STEEL,cube(v[0],v[1],v[2],.05,.05,.05))
  // Upright seams between the plates, staggered from row to row.
  const seams=isEnd?[-.86,-.7,-.55,-.41,-.28,-.14,.14,.28,.41,.55,.7,.86]:[-6.2,-4.1,-2,.1,2.2,4.3,6.4]
  for(const [row,[lo,hi]] of [[.25,.7],[.7,1.1],[1.18,1.72],[1.72,2.12]].entries())for(const [i,seam] of seams.entries()){
    if((i+row)%2)continue
    for(const f of isEnd?[end]:both.map(waist)){
      const line=steps(lo,hi,3).map(y=>{const p=f(seam,y,.001),q=f(seam,y,1);return vertex(p,unit(q[0]-p[0],0,q[2]-p[2]))})
      b.add(F.OWN,sweep(line,bar(.03,.011)))
    }
  }
}
// Something on the plating: built facing +Z around its middle.
const onHull=(u,y,isEnd=false,s=1)=>{
  const f=isEnd?end:waist(s),p=f(u,y),q=f(u,y,1),angle=Math.atan2(q[0]-p[0],q[2]-p[2])
  return m=>m.turned(1,angle).moved(...p)
}
// The same for something flat, which leans with the plating.
const flush=(u,y,isEnd=false,s=1)=>{
  const f=isEnd?end:waist(s),p=f(u,y),q=f(u,y,1),a=f(u-.01,y),c=f(u+.01,y),lo=f(u,y-.1),hi=f(u,y+.1)
  const k=sign((c[2]-a[2])*(q[0]-p[0])-(c[0]-a[0])*(q[2]-p[2])),n=unit(k*(c[2]-a[2]),0,k*(a[0]-c[0]))
  const lean=Math.atan2((hi[0]-lo[0])*n[0]+(hi[2]-lo[2])*n[2],.2)
  return m=>m.turned(0,lean).turned(1,Math.atan2(n[0],n[2])).moved(...p)
}
// Rust that ran down from something: thin tapering tears of different length.
export function tears(b,place,wide,long,seed=1){
  const m=new Mesh()
  for(let i=0;i<7;i++){
    const x=((i*.618+seed*.37)%1-.5)*wide,w=.012+.02*((i*.73+seed)%1),l=long*(.35+.65*((i*.41+seed*.3)%1)),at=(p,q)=>vertex([p,q,.006],[0,0,1],p,q)
    m.quad(at(x-w,0),at(x+w,0),at(x+w*.8,-l*.6),at(x-w*.7,-l*.55))
    m.tri(at(x-w*.7,-l*.55),at(x+w*.8,-l*.6),at(x+w*.1,-l))
  }
  b.add(F.RUSTY,place(m))
}
// A scupper: a slot with a lip in the white sheer, and what it leaves below.
function scupper(b,place,seed){
  b.add(F.GAP,place(cube(0,.02,.128,.34,.09,.01,'-z')))
  b.add(F.WHITE,place(sweep([[-.2,-.05],[.2,-.05],[.2,.09],[-.2,.09]].map(([x,y])=>vertex([x,y,.12],[0,0,1])),bar(.03,.02),{closed:true})))
  tears(b,m=>place(m.moved(0,-.05,.122)),.3,.16,seed)
}
export function tyre(b,place){
  b.add(F.TYRE,place(torus([0,-.02,.2],.37,.15,'z',16,6)))
  for(let i=0;i<12;i++){
    const a=i*PI/6
    b.add(F.TYRE,place(cube(0,0,0,.06,.035,.2,'-y').moved(0,.52,.2).turned(2,a).moved(0,-.02,0)))
  }
  b.add(F.GALVANISED,place(chain([0,.3,.2],[0,1.32,.2],{link:.36,r:.024,n:5})))
}
// Numbers of the draught, one under the other.
function marks(b,u){
  for(const [i,text] of ['24','22','20','18','16','14'].entries())b.add(F.WHITE,flush(u,1.98-i*.27,true)(letters(text,.14,{lift:.016,weight:.2,fine:false})))
}
function loading(b,place){
  b.add(F.WHITE,place(torus([0,0,.01],.15,.014,'z',18,4)),place(cube(0,0,.01,.48,.028,.016,'-z')))
  for(let i=0;i<4;i++)b.add(F.WHITE,place(cube(.62,-.17+i*.11,.01,.24,.022,.016,'-z')))
  b.add(F.WHITE,place(cube(.5,0,.01,.022,.36,.016,'-z')))
}

const deckOf=(xs,finish=F.GREY,y=DECK)=>{
  const m=new Mesh(),z=x=>max(.02,ferryBeam(min(x,21.02),2.6)-.02),at=(x,s)=>vertex([x,y,s*z(x)],[0,1,0],x,s*z(x))
  xs.forEach((x,i)=>{if(i){const w=xs[i-1];m.quad(at(w,1),at(x,1),at(x,-1),at(w,-1))}})
  return [finish,m]
}
// A clover leaf in the deck that takes the hook of a lashing.
function lashing(b,x,z){
  b.add(F.STEEL,turned([[.115,0],[.08,.012]],[x,DECK,z],9))
  b.add(F.GAP,disc([x,DECK+.005,z],.08,'y',8)).add(F.STEEL,cube(x,DECK+.008,z,.15,.008,.025,'-y-x+x-z+z'),cube(x,DECK+.008,z,.025,.008,.15,'-y-x+x-z+z'))
}
export function waistOf(fine){
  const b=new Build(fine)
  plating(b,false,fine)
  b.add(...deckOf(fine?steps(-END,END,8):[-END,END]))
  b.add(F.YELLOW,...both.map(s=>cube(0,DECK+.003,s*4.2,END*2,.006,.1,'-y')))
  if(!fine)return b
  for(const s of both)for(let x=-6;x<7;x+=3)b.add(F.WHITE,cube(x,DECK+.003,s*1.1,1.5,.006,.1,'-y'))
  for(const s of both){
    for(const x of [-5.3,-3.6,3.6,5.3])b.take(porthole(.16,{rim:F.OWN}),onHull(x,1.46,false,s))
    for(const [i,x] of [-6.5,-2.6,2.6,6.5].entries())tyre(b,onHull(x,1.18,false,s),i)
    for(const [i,x] of [-4.4,-.9,1.1,4.6].entries())scupper(b,onHull(x,2.56,false,s),i+(s>0?0:5))
    loading(b,flush(s*.2,.92,false,s))
    // Outlets of the pumps, with a lip and a long stain.
    for(const [i,x] of [-4.6,-4.1,1.7].entries()){
      const place=onHull(s*x,.98,false,s)
      b.add(F.STEEL,place(torus([0,0,.02],.075,.018,'z',12,5))).add(F.GAP,place(disc([0,0,.012],.075,'z',12)))
      tears(b,m=>place(m.moved(0,-.08,.012)),.12,.62,i+s)
    }
    // The low door for the pilot, its handle bars and the rungs under it.
    const door=onHull(-s*.9,1.62,false,s)
    b.add(F.GAP,door(cube(0,.05,.004,.98,.84,.006,'-z'))).add(F.OWN,door(cube(0,.05,.02,.92,.78,.03,'-z')))
    for(const x of [-.4,.4])b.add(F.STEEL,door(rod([x,.32,.05],[x,-.2,.05],.014,5)),door(cube(x*.6,.3,.045,.16,.04,.03)))
    for(const y of [.3,.6,.9])b.add(F.STEEL,onHull(-s*.9,y,false,s)(pipe([[-.17,0,0],[-.17,0,.11],[.17,0,.11],[.17,0,0]],.013,5)))
  }
  for(const s of both)for(const z of [1.7,3.6])for(let x=-5.8;x<7;x+=2.3)lashing(b,x,s*z)
  return b
}

// --- the end ----------------------------------------------------------------

const RAMP=[18.62,DECK+.16],TILT=.74,WIDE=2.75
// Along the ramp, up from it, across.
const onRamp=(p,q,z)=>[RAMP[0]+p*cos(TILT)-q*sin(TILT),RAMP[1]+p*sin(TILT)+q*cos(TILT),z]
const tilted=m=>m.turned(2,TILT).moved(RAMP[0],RAMP[1],0)
function ramp(b,fine){
  const l=3.05
  b.add(F.DARK_STEEL,tilted(cube(l/2,0,0,l,.06,WIDE*2)))
  b.add(F.WHITE,...both.map(s=>tilted(cube(l/2,-.04,s*WIDE,l,.26,.09))),tilted(cube(l,-.03,0,.09,.2,WIDE*2)))
  for(let i=0;i<(fine?11:4);i++){
    const wide=WIDE*2/(fine?11:4),z=-WIDE+(i+.5)*wide
    b.add(i%2?F.YELLOW:F.BLACK,tilted(cube(l+.05,-.03,z,.012,.2,wide,'-x')),tilted(cube(l-.16,.032,z,.3,.006,wide,'-y')))
  }
  // Girders and stiffeners under the plate face the water while it is up.
  for(const z of [-1.85,-.65,.65,1.85])b.add(F.WHITE,tilted(cube(l/2,-.13,z,l-.1,.2,.07)))
  for(let i=0;i<(fine?5:3);i++)b.add(F.WHITE,tilted(cube(.5+i*(fine?.52:.95),-.1,0,.06,.14,WIDE*2-.1)))
  for(const s of both){
    // The rams that lift it, and the arm they push.
    const foot=[17.5,DECK+.32,s*3.02],head=onRamp(1.35,-.1,s*3.02),mid=foot.map((x,k)=>x+(head[k]-x)*.56)
    b.add(F.YELLOW,rod(foot,mid,.085,fine?12:6,true)).add(F.CHROME,rod(mid,head,.045,fine?10:5)).add(F.DARK_STEEL,cube(17.45,DECK+.16,s*3.02,.36,.32,.26,'-y'))
    if(fine)b.add(F.DARK_STEEL,can(foot,.1,.24,12,'z'),can(head,.08,.36,12,'z')).add(F.RUBBER,pipe([foot.map((x,k)=>x+(k===1?.1:0)),[17.1,DECK+.5,s*3.06],[16.7,DECK+.06,s*3.2]],.022,6))
  }
  if(!fine)return
  // Cleats that tyres grip, ribs of the fingers at the tip, hinges at the deck.
  for(let i=0;i<13;i++)b.add(F.STEEL,tilted(cube(.2+i*.2,.04,0,.035,.02,WIDE*2-.3,'-y')))
  for(let i=0;i<9;i++)b.add(F.STEEL,tilted(cube(l+.16,-.02,-WIDE+.35+i*.6,.3,.05,.42)))
  for(let i=0;i<7;i++)b.add(F.DARK_STEEL,can([RAMP[0],RAMP[1]-.03,-2.4+i*.8],.075,.34,8,'z'),cube(RAMP[0]-.16,DECK+.05,-2.4+i*.8,.3,.1,.3,'-y'))
  for(const s of both){
    // A wire from the portal holds it, with a length of chain at its end.
    const from=[15.62,DECK+2.42,s*2.95],to=onRamp(2.7,.1,s*2.68),joint=from.map((x,k)=>x+(to[k]-x)*.84)
    b.add(F.STEEL,rod(from,joint,.016,5)).add(F.GALVANISED,chain(joint,to,{link:.25,r:.022,n:5}))
    b.add(F.RED_LENS,tilted(can([l-.5,.09,s*2.6],.05,.08,10)))
  }
}
// The bulwark around the apron: plate, cap, brackets, and slots for the water.
function bulwark(b,fine){
  const from=.77,to=.4,n=fine?16:5
  for(const s of both){
    const line=(y,lift,q)=>steps(from,to,n).map(u=>{const p=end(s*u,DECK-.02,lift);return vertex([p[0],y,p[2]],q??unit(p[0]*.12,0,p[2]))})
    const wall=(lift,sideOut)=>{
      const lo=line(DECK+.02,lift),hi=line(DECK+1.02,lift),m=new Mesh(),k=sideOut?1:-1,at=(v,w)=>vertex(v,[v[3]*k,v[4],v[5]*k],w,v[1])
      for(let i=1;i<lo.length;i++)m.quad(at(lo[i-1],i-1),at(lo[i],i),at(hi[i],i),at(hi[i-1],i-1))
      return m
    }
    b.add(F.WHITE,wall(.06,true),wall(-.02,false))
    b.add(F.WOOD,sweep(line(DECK+1.02,.02,[0,1,0]),bar(.2,.055)))
    for(const u of [from,to]){const p=end(s*u,DECK-.02,.02);b.add(F.WHITE,cube(p[0],DECK+.52,p[2],.12,1.02,.12,'-y'))}
    if(!fine)continue
    line(DECK,-.02).forEach((v,i)=>{
      if(i%2)return
      const m=new Mesh(),q=unit(-v[5],0,v[3])
      for(const k of both){const at=(d,y)=>vertex([v[0]-v[3]*d,DECK+y,v[2]-v[5]*d],q.map(x=>x*k));m.tri(at(0,0),at(.42,0),at(0,.95))}
      b.add(F.WHITE,m)
    })
    for(const [i,u] of [.47,.56,.65].entries()){
      const p=end(s*u,DECK+.02,.066),q=end(s*u,DECK+.02,1.066),place=m=>m.turned(1,Math.atan2(q[0]-p[0],q[2]-p[2])).moved(p[0],DECK+.34,p[2])
      b.add(F.GAP,place(cube(0,0,0,.5,.13,.008,'-z')))
      tears(b,m=>place(m.moved(0,-.06,.004)),.46,.12,i)
    }
  }
}
// The anchor in its pocket and the pipe that its chain runs through.
function anchor(b,s){
  const place=onHull(s*.57,1.7,true)
  b.add(F.GAP,place(disc([0,0,.02],.34,'z',18))).add(F.OWN,place(torus([0,0,.03],.36,.05,'z',22,6)))
  b.add(F.DARK_STEEL,place(rod([0,.12,.12],[0,-.5,.17],.05,7,true)),place(cube(0,-.52,.17,.66,.16,.17)))
  for(const x of both){
    const m=new Mesh(),at=(p,q,z)=>vertex([x*p,q,z],[0,0,1])
    m.quad(at(.18,-.56,.27),at(.38,-.56,.27),at(.42,-.1,.25),at(.3,.04,.24))
    b.add(F.DARK_STEEL,place(m),place(cube(x*.3,-.3,.2,.13,.5,.1)))
  }
  b.add(F.DARK_STEEL,place(torus([0,.16,.12],.075,.02,'x',12,5)))
  tears(b,m=>place(m.moved(0,-.6,.012)),.5,.55,s+3)
}
function gear(b,fine){
  // A barrier across the lanes, up on two posts.
  for(const s of both)b.add(F.WHITE,cube(18.05,DECK+.55,s*2.68,.2,1.1,.2,'-y')).add(F.DARK_STEEL,cube(18.05,DECK+1.12,s*2.68,.24,.05,.24))
  const bands=fine?11:5
  for(let i=0;i<bands;i++)b.add(i%2?F.WHITE:F.RED,rod([18.05,DECK+.95,-2.6+i*5.2/bands],[18.05,DECK+.95,-2.6+(i+1)*5.2/bands],.05,fine?8:4))
  // Stairs up to the passengers.
  b.add(F.WHITE,stairs([17.95,DECK,3.5],[16.42,5.63,3.5],[0,0,1],{wide:.6,fine}))
  if(!fine)return
  // Under the ramp: a warning to read from the pier, and rollers for the ropes.
  b.add(F.YELLOW,letters('KEEP CLEAR',.36,{lift:.004,fine:false}).turned(0,-PI/2).turned(1,PI/2).moved(19.8,DECK+.004,0))
  for(const s of both)b.add(F.DARK_STEEL,cube(20.05,DECK+.04,s*1.95,.56,.08,.3,'-y'),cube(20.05,DECK+.36,s*1.95,.5,.04,.2)).add(F.GALVANISED,...both.map(k=>can([20.05+k*.14,DECK+.2,s*1.95],.09,.28,9)))
  for(let i=0;i<8;i++)b.add(F.GALVANISED,rod([18.05,DECK+.92,-2.45+i*.7],[18.05,DECK+.35,-2.45+i*.7],.012,5))
  b.add(F.GALVANISED,rod([18.05,DECK+.35,-2.45],[18.05,DECK+.35,2.45],.014,5))
  b.add(F.RED_LENS,...[-1.4,1.4].map(z=>can([18.11,DECK+.95,z],.075,.05,12,'x')))
  for(const s of both)b.take(bitts([16.55,DECK,s*3.96],{fine,size:.72}))
  windlass(b,16.1,-2.6)
  // Coils of rope, a hatch with its dogs, goosenecks of the tanks, a hydrant.
  for(const [x,z,r] of [[17.05,2.75,.34],[16.95,-3.15,.3]])for(let i=0;i<3;i++)b.add(F.ROPE,torus([x,DECK+.05+i*.085,z],r-i*.03,.048,'y',14,4))
  b.add(F.ROPE,pipe([[16.55,DECK+.34,3.96],[16.9,DECK+.44,3.97],[17.14,DECK+.8,3.99],[17.24,DECK+1.11,4.02],[17.3,DECK+1.11,4.15],[17.34,DECK+.9,4.2],[17.38,DECK+.1,4.21],[17.4,DECK-.5,4.2]],.032,6))
  b.add(F.STEEL,cube(16.2,DECK+.08,1,.76,.16,.76,'-y')).add(F.YELLOW,cube(16.2,DECK+.18,1,.84,.05,.84)).add(F.STEEL,...both.flatMap(p=>both.map(q=>cube(16.2+p*.41,DECK+.17,1+q*.26,.12,.05,.05))),torus([16.2,DECK+.27,1],.13,.012,'y',14,4))
  for(const s of both)b.add(F.WHITE,pipe([[15.85,DECK,s*4.05],[15.85,DECK+.62,s*4.05],[15.95,DECK+.72,s*4.05],[16.06,DECK+.62,s*4.05],[16.06,DECK+.5,s*4.05]],.05,8)).add(F.DARK_STEEL,can([16.06,DECK+.47,s*4.05],.075,.09,10))
  b.add(F.RED,turned([[.09,0],[.07,.05],[.055,.5],[.08,.55],[.08,.62],[0,.66]],[17.55,DECK,-3.75],12),can([17.55,DECK+.42,-3.62],.045,.18,10,'z')).add(F.BRASS,can([17.55,DECK+.42,-3.51],.055,.05,10,'z'))
}
// The windlass: drum, gypsy with chain, gear box, brake wheel.
function windlass(b,x,z){
  const y=DECK+.46
  b.add(F.GREY,cube(x,DECK+.06,z,.9,.12,1.5,'-y'),cube(x,y-.1,z+.62,.5,.7,.24),cube(x,y-.1,z-.62,.4,.6,.12),cube(x,y-.1,z+.1,.4,.6,.1))
  b.add(F.DARK_STEEL,turned([[.1,-.24],[.27,-.24],[.27,-.24],[.27,-.2],[.27,-.2],[.17,-.17],[.17,.17],[.27,.2],[.27,.2],[.27,.24],[.27,.24],[.1,.24]],[x,y,z-.28],20,'z'))
  b.add(F.ROPE,...[-.12,-.04,.04,.12].map(o=>torus([x,y,z-.28+o],.2,.045,'z',10,3)))
  b.add(F.DARK_STEEL,turned([[.08,-.1],[.22,-.1],[.16,0],[.22,.1],[.08,.1]],[x,y,z+.36],14,'z')).add(F.RED,torus([x-.3,y+.32,z+.62],.17,.016,'y',16,4),rod([x-.3,y,z+.62],[x-.3,y+.33,z+.62],.014,5))
  b.add(F.GALVANISED,chain([x+.2,y+.08,z+.36],[x+.95,DECK+.05,z+.36],{link:.17,r:.02,n:5}),chain([x+.95,DECK+.05,z+.36],[x+1.6,DECK+.04,z+.1],{link:.17,r:.02,n:5}))
}
export function endOf(fine){
  const b=new Build(fine)
  plating(b,true,fine)
  b.add(...deckOf(fine?[END,9,11,13,14.5,15.7,16.7,17.6,18.4,19,19.6,20.1,20.5,20.8,20.95,21.02]:[END,13,16.5,18.6,20,20.8,21.02]))
  for(const s of both)b.add(F.YELLOW,cube(12.3,DECK+.003,s*4.2*.97,10.2,.006,.1,'-y'),cube(18.2,DECK+.003,s*1.4,.35,.006,2.4,'-y'))
  if(fine)for(let x=9;x<18;x+=3)b.add(F.WHITE,cube(x,DECK+.003,0,1.5,.006,.1,'-y'))
  bulwark(b,fine)
  ramp(b,fine)
  gear(b,fine)
  if(!fine)return b
  for(const s of both){
    anchor(b,s)
    marks(b,s*.36)
    for(const u of [.95,.86])b.take(porthole(.15,{rim:F.OWN}),onHull(s*u,1.46,true))
    for(const u of [.78,.66])tyre(b,onHull(s*u,1.18,true))
    for(const [i,u] of [.92,.3].entries())scupper(b,onHull(s*u,2.56,true),i+2)
  }
  tyre(b,onHull(0,1.18,true))
  for(const s of both)for(const z of [.9,2.6])for(let x=8.3;x<17.6;x+=2.3)lashing(b,x,s*z)
  return b
}
