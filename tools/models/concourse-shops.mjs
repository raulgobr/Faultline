import {F,SIDES,TAU,crate,facing,k,model,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {SHOP} from '../../src/game/areas/concourse-plan.js'

// The houses in the hall: a shop that is open in front, a row of counters, a block of
// washrooms. And what hangs above them all, the old silver racer.
const span=(a,b)=>a<b?[a,b]:[b,a]
const box=(m,near,f,x0,x1,y0,y1,z0,z1,r=.03)=>m.put(f,near?slab(x0,x1,y0,y1,z0,z1,r):crate(x0,x1,y0,y1,z0,z1))
const X=SHOP.wide/2,Z=SHOP.deep/2,H=SHOP.high

export function shop(near){
  const m=model()
  m.put(F.WOOD,crate(-X,X,0,.02,-Z,Z,'y-'));m.put(F.STEEL,crate(-X,X,0,.03,-Z-.06,-Z,'y-'))
  box(m,near,F.OWN,-X,X,0,H,Z-.16,Z)
  for(const s of SIDES)box(m,near,F.OWN,...span(s*(X-.16),s*X),0,H,-Z+1.6,Z)
  // Corner panes beside the way in, held by slim posts.
  for(const s of SIDES){
    m.put(F.CLEAR,crate(...span(s*(X-.09),s*(X-.075)),.12,H,-Z,-Z+1.6),crate(...span(s*(X-1.6),s*(X-.09)),.12,H,-Z+.07,-Z+.085))
    for(const [x,z] of [[X-.08,-Z+.08],[X-1.6,-Z+.08]])m.put(F.DARK_STEEL,crate(s*x-.035,s*x+.035,0,H,z-.035,z+.035,'y-y+'))
    m.put(F.DARK_STEEL,crate(...span(s*(X-1.6),s*(X-.04)),0,.12,-Z+.04,-Z+.12))
  }
  // The roof: a deep front that carries the name, a soffit with lamps.
  box(m,near,F.WHITE,-X-.25,X+.25,H,H+.75,-Z-.35,Z+.1,.12)
  m.put(F.OWN,crate(-X-.1,X+.1,H+.1,H+.65,-Z-.362,-Z-.35,'z+'))
  if(!near)return m
  for(const x of steps(-X+1,X-1,5))for(const z of [-Z+.1,-Z+1.7,Z-1.4])m.put(F.LAMP,k.disc(.09,0,.012,14).turned(0,Math.PI/2).moved(x,H-.001,z))
  for(const x of steps(-X+.8,X-.8,6))m.put(F.DARK_STEEL,crate(x-.02,x+.02,H-.05,H,-Z+.2,Z-.3))
  for(const x of steps(-X+1.3,X-1.3,5))m.add(k.place([[F.BLACK,k.cup(.05,.14,.012)],[F.LAMP,k.disc(.04,-.02,-.01,10)]],{out:[0,-.8,.6],at:[x,H-.16,Z-1.3]}))
  // Baskets by the door and a mat.
  m.put(F.CARPET,crate(-1.6,1.6,.02,.03,-Z+.05,-Z+1,'y-'))
  for(let i=0;i<5;i++)m.put(F.OWN,crate(X-2.2,X-1.75,.03+i*.07,.03+i*.07+.05,-Z+.35,-Z+.65))
  for(const s of SIDES)for(const y of [.9,1.8,2.7])m.put(F.GAP,crate(...span(s*(X-.001),s*(X+.001)),y,y+.012,-Z+1.62,Z-.02))
  return m
}
// Three desks in a row below one beam: cars to hire, tickets, money.
export function counter(near){
  const m=model()
  box(m,near,F.OWN,-3.2,3.2,0,3,.9,1.1);box(m,near,F.WHITE,-3.3,3.3,2.55,3.15,-.7,1.12,.05)
  m.put(F.OWN,crate(-3.2,3.2,2.62,3.08,-.712,-.7,'z+'))
  for(let i=-1;i<2;i++){
    const x=i*2.1
    box(m,near,F.WHITE,x-.9,x+.9,.1,1.05,-.75,-.25,.04);m.put(F.BLACK,crate(x-.85,x+.85,0,.1,-.7,-.3,'y-y+'))
    box(m,near,F.WOOD,x-.98,x+.98,1.05,1.1,-.82,-.18,.012);m.put(F.OWN,crate(x-.7,x+.7,.4,.75,-.762,-.75,'z+'))
    m.put(F.SCREEN,crate(x-.7,x+.7,1.35,2.15,.885,.9,'z+'))
    if(!near)continue
    m.put(F.WHITE,crate(x-.6,x+.1,1.95,2,.88,.886,'z+'),crate(x-.6,x+.4,1.75,1.78,.88,.886,'z+'),crate(x-.6,x+.3,1.6,1.63,.88,.886,'z+'))
    m.put(F.AMBER_LENS,crate(x+.25,x+.6,1.4,1.55,.88,.886,'z+'))
    m.put(F.BLACK,slab(x-.45,x-.0,1.18,1.46,-.5,-.47,.006),slab(x-.33,x-.12,1.1,1.12,-.55,-.4,.004));m.put(F.PLASTIC,slab(x-.45,x,1.1,1.115,-.4,-.25,.004))
    for(let j=0;j<4;j++)m.put([F.BLUE,F.RED,F.YELLOW,F.GREEN][(j+i+1)%4],crate(x+.3+j*.13,x+.41+j*.13,1.1,1.3,-.68,-.665))
    m.put(F.LAMP,k.disc(.07,0,.01,12).turned(0,Math.PI/2).moved(x,2.548,-.3))
  }
  return m
}
export function washroom(near){
  const m=model(),W=4.6,D=2.2,T=3.1
  box(m,near,F.OWN,-W,W,0,T,-D,D,.05);m.put(F.TILE,crate(-W-.01,W+.01,0,1.25,-D-.012,D+.012,'y-'))
  for(const s of SIDES)for(const x of [-3,0,3]){
    const z=s*(D+.02)
    m.put(F.WHITE,crate(x-.62,x+.62,0,2.3,...span(z-s*.02,z+s*.03)));m.put(F.WOOD,crate(x-.5,x+.5,.02,2.16,...span(z+s*.03,z+s*.045)))
    if(near){m.put(F.STEEL,crate(x-.48,x+.48,.03,.28,...span(z+s*.045,z+s*.05)),slab(x+.34,x+.42,.98,1.2,...span(z+s*.045,z+s*.08),.006));m.put(F.STEEL,rod([x+.38,1.08,z+s*.09],[x+.24,1.08,z+s*.09],.011,8))}
  }
  if(near)m.add(k.place(k.extinguisher({h:.5}),{out:[0,0,-1],at:[1.5,.6,-D-.1]}))
  return m
}
// ---- the silver racer that hangs from the roof, its nose towards -z ----
// A wing by rows across the span: [x, y, middle of the chord, chord, thickness].
function wing(list,near){
  const round=near?14:6,points=steps(0,TAU,round)
  return sheet(steps(0,list.length-1,list.length-1),points,(i,a)=>{
    const n=Math.min(list.length-2,Math.max(0,Math.floor(i))),[x,y,z,c,t]=list[n].map((v,k)=>v+(list[n+1][k]-v)*(i-n)),u=Math.cos(a),back=(1+u)/2
    return [x,y+Math.sin(a)*t*(1-back*.75)*Math.sqrt(Math.max(0,1-u*u*.2)),z+u*c/2]
  })
}
export function racer(near){
  const m=model(),n=near?36:12
  const lengthwise=mesh=>mesh.turned(0,Math.PI/2)
  m.put(F.ALUMINIUM,lengthwise(k.spin([[.0,-4.3],[.12,-4.2],[.3,-3.2],[.52,-1.6],[.66,-.2],[.72,1],[.74,2.1],[.72,2.5]],n)))
  // The ring around the engine, nine cylinders, the hub and two blades.
  m.put(F.OWN,lengthwise(k.spin([[.72,2.42],[.84,2.5],[.88,2.8],[.8,3.1],[.74,3.14],[.72,3.0]],n)));m.put(F.GAP,lengthwise(k.spin([[.72,2.7],[0,2.7]],n)))
  m.put(F.STEEL,lengthwise(k.spin([[.24,2.7],[.26,3.05],[.12,3.2],[.0,3.2]],near?24:8)));m.put(F.OWN,lengthwise(k.spin([[.17,3.2],[.16,3.32],[.09,3.5],[0,3.58]],near?20:8)))
  if(near)for(let i=0;i<9;i++){const a=i/9*TAU;m.put(F.DARK_STEEL,...steps(.28,.66,6).map(r=>k.disc(.095,-.02,.02,10).turned(0,Math.PI/2).moved(0,r,0).turned(2,a).moved(0,0,-2.88)))}
  for(const s of SIDES)m.put(F.CHROME,facing(wing([[0,.0,0,.1,.05],[.4,0,0,.22,.035],[.95,0,0,.24,.02],[1.35,0,0,.12,.01]],near).turned(2,s>0?.5:.5+Math.PI),v=>[0,0,v[2]||1]).moved(0,0,-3.3))
  for(const s of SIDES){
    const flip=mesh=>s>0?mesh:mesh.map(v=>{v[0]*=-1;v[3]*=-1}).reversed()
    m.put(F.ALUMINIUM,flip(wing([[.4,-.42,-.95,2,.2],[1.6,-.36,-.95,1.95,.17],[3.2,-.2,-.9,1.6,.12],[4.5,-.06,-.85,1.05,.07],[5,.0,-.8,.4,.02]],near)))
    m.put(F.OWN,flip(wing([[3.6,-.155,-.88,1.5,.115],[4.1,-.1,-.87,1.28,.095]],near)))
    m.put(F.ALUMINIUM,flip(wing([[.05,.12,3.65,.95,.06],[1,.14,3.72,.7,.045],[1.65,.16,3.8,.3,.015]],near)))
    // Wheels in fairings, struts of wire.
    m.put(F.OWN,k.pod([s*1.5,-1.15,-1.1],[.34,.62,1.25],.8,near?18:8,near?10:5));m.put(F.ALUMINIUM,crate(s*1.5-.07,s*1.5+.07,-.95,-.4,-1.25,-.85,'y-y+'))
    m.put(F.TYRE,k.disc(.3,-.09,.09,near?22:8).turned(1,Math.PI/2).moved(s*1.5,-1.35,-1.15))
    if(near)m.put(F.STEEL,rod([s*.5,.55,-1],[s*3,-.12,-1],.012,5),rod([s*1.5,-1,-1],[s*3,-.24,-1],.012,5))
  }
  m.put(F.ALUMINIUM,facing(k.plate([[3.1,.2],[4.35,.2],[4.4,1.2],[4.1,1.42],[3.8,1.35]],{z0:-.035,z1:.035,back:true,bevel:near?.02:0}).turned(1,-Math.PI/2),v=>[v[0],0,0]))
  m.put(F.OWN,k.plate([[4.0,.3],[4.36,.25],[4.4,1.1],[4.1,1.3]],{z0:-.04,z1:.04,back:true}).turned(1,-Math.PI/2))
  // The open seat behind a small screen, and a head rest that runs into the tail.
  m.put(F.LEATHER,k.pod([0,.68,.75],[.6,.2,1],.6,near?18:8,near?8:4));m.put(F.CLEAR,k.plate([[-.3,0],[.3,0],[.2,.3],[-.2,.3]],{z0:0,z1:.012,back:true}).turned(0,-.5).moved(0,.68,.2))
  m.put(F.ALUMINIUM,k.pod([0,.62,1.9],[.42,.5,1.9],.9,near?16:8,near?8:4))
  if(near)for(const z of [-1.9,-1,.2,1.3,2.2,3])m.put(F.GAP,k.tubeMesh(steps(0,TAU,24).map(a=>{const r=.742-.0*z-(z>-.2?(z+.2)**1.4*.066:0);return [Math.sin(a)*r,Math.cos(a)*r,z]}),.004,{n:3,caps:false}))
  return m
}
