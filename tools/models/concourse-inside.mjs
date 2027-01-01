import {F,SIDES,TAU,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {LOOP} from '../../src/game/areas/concourse-ways.js'
import {belt,chair,keyboard,screen} from './terminal-inside.mjs'

// What stands in the hall and on the piers, each in its own frame with the floor at
// y=0. OWN is the colour of the part, so one model serves several owners.
const Q=Math.PI/2
const box=(m,near,f,x0,x1,y0,y1,z0,z1,r=.02)=>m.put(f,near?slab(x0,x1,y0,y1,z0,z1,r):crate(x0,x1,y0,y1,z0,z1))
const span=(a,b)=>a<b?[a,b]:[b,a]
// Rows of light text on a dark screen, seen along +z.
function rows(w,h,n,{head=F.AMBER_LENS,ink=F.WHITE}={}){
  const m=model()
  m.put(F.SCREEN,k.plate(k.rect(w,h,.01),{z0:0,z1:.004}))
  for(let i=0;i<n;i++){
    const y=h*(.5-(i+.75)/(n+.5)),t=h/(n+.5)*.36,long=w*(.3+.5*((i*37+11)%17)/17)
    m.put(i?ink:head,crate(-w*.44,-w*.44+long,y-t/2,y+t/2,.004,.006,'z-'))
    if(i)m.put(ink,crate(w*.32,w*.44,y-t/2,y+t/2,.004,.006,'z-'))
  }
  return m.list
}

// ---- check-in: ten desks around the belt that takes the bags away ----
export function island(near){
  const m=model(),pitch=2.1
  box(m,near,F.STEEL,-.5,.5,0,.5,-5.5,5.5)
  m.put(F.RUBBER,crate(-.42,.42,.5,.51,-5.5,5.5,'y-'))
  if(near)for(let z=-5.4;z<5.45;z+=.18)m.put(F.PLASTIC,crate(-.4,.4,.51,.516,z-.012,z+.012,'y-'))
  for(const s of SIDES)m.put(F.WHITE,crate(...span(s*.5,s*.58),0,.86,-5.5,5.5,'y-'))
  for(const s of SIDES)for(let i=0;i<5;i++){
    const z=(i-2)*pitch
    box(m,near,F.WHITE,...span(s*1.35,s*2.05),.1,1.08,z-.1,z+1,.04)
    m.put(F.BLACK,crate(...span(s*1.4,s*2),0,.1,z-.06,z+.96,'y-y+'))
    box(m,near,F.WOOD,...span(s*1.25,s*2.12),1.08,1.13,z-.15,z+1.05,.012)
    m.put(F.OWN,crate(...span(s*2.05,s*2.062),.62,.9,z+.1,z+.8))
    // The scale and the belt beside the desk.
    box(m,near,F.STEEL,...span(s*.58,s*2.2),.05,.34,z-.86,z-.24)
    m.put(F.RUBBER,crate(...span(s*.6,s*2.18),.34,.352,z-.8,z-.3,'y-'))
    // What hangs above: the number of the desk and who flies.
    box(m,near,F.DARK_STEEL,...span(s*1.62,s*1.74),2.42,2.98,z-.75,z+.95,.015)
    if(near)deskGear(m,s,z)
  }
  // The roof of the island on four posts, with its light in a slot.
  box(m,near,F.OWN,-1.95,1.95,3,3.3,-5.6,5.6,.05)
  for(const s of SIDES)m.put(F.WHITE,crate(...span(s*1.95,s*1.965),3.06,3.1,-5.55,5.55))
  for(const x of SIDES)for(const z of [-5.1,-1.05,1.05,5.1])m.put(F.STEEL,k.spin([[.05,.5],[.05,3]],near?14:5).moved(x*.72,0,z))
  for(const e of SIDES){
    box(m,near,F.OWN,-1.1,1.1,0,3,...span(e*5.5,e*5.62),.03)
    if(near)m.add(k.place(rows(1.5,.8,6),{out:[0,0,e],at:[0,1.35,e*5.622]}))
  }
  return m
}
function deskGear(m,s,z){
  const turn=-s*Q
  m.add(screen(.5,.3).at({at:[s*1.72,1.13,z+.42],yaw:turn}),keyboard().at({at:[s*1.48,1.13,z+.42],yaw:turn}))
  m.add(chair().at({at:[s*.98,0,z+.45],yaw:turn+.3}))
  m.add(k.place(rows(1.5,.48,4),{out:[s,0,0],at:[s*1.742,2.7,z+.1]}))
  m.put(F.STEEL,rod([s*1.68,2.98,z-.4],[s*1.68,3.02,z-.4],.02,6),rod([s*1.68,2.98,z+.6],[s*1.68,3.02,z+.6],.02,6))
  // The higher shelf for passports, labels for bags, a bell of a lamp.
  m.put(F.WOOD,slab(...span(s*1.9,s*2.12),1.3,1.325,z+.05,z+.85,.006))
  for(const u of [.12,.78])m.put(F.STEEL,rod([s*2,1.13,z+u],[s*2,1.3,z+u],.01,6))
  m.put(F.WHITE,crate(...span(s*1.85,s*1.95),1.13,1.16,z+.05,z+.25,'y-'))
  m.put(F.GREY,slab(...span(s*1.45,s*1.7),1.13,1.27,z+.72,z+.92,.02))
  for(let i=0;i<9;i++)m.put(F.PLASTIC,crate(...span(s*(.68+i*.17),s*(.69+i*.17)),.352,.357,z-.79,z-.31,'y-'))
  m.put(F.RED_LENS,k.plate(k.rect(.18,.06),{z0:0,z1:.004}).turned(1,s*Q).moved(s*2.205,.24,z-.55))
}

// ---- security: rollers, the machine that looks into bags, the frame one walks through ----
export function lane(near){
  const m=model()
  for(const [a,b] of [[-4.1,-1.5],[1.3,4.1]]){
    for(const s of SIDES)box(m,near,F.STEEL,...span(s*.36,s*.42),.66,.8,a,b,.01)
    for(const z of [a+.2,b-.2])for(const s of SIDES)m.put(F.STEEL,crate(s*.38-.03,s*.38+.03,0,.66,z-.03,z+.03,'y-y+'))
    if(!near)m.put(F.GALVANISED,crate(-.36,.36,.72,.76,a,b))
    else for(let z=a+.08;z<b;z+=.11)m.put(F.GALVANISED,rod([-.36,.745,z],[.36,.745,z],.036,8,false))
  }
  box(m,near,F.WHITE,-.62,.62,.12,1.62,-1.5,1.3,.06)
  box(m,near,F.OWN,-.64,.64,.95,1.2,-1.1,.9,.02)
  for(const e of [-1.5,1.3])m.put(F.GAP,crate(-.4,.4,.72,1.24,e-.01,e+.01))
  // The desk of the one who watches, the frame, and a wall of glass to the next lane.
  box(m,near,F.WHITE,-1.35,-.75,.72,.78,-1.1,.6)
  m.put(F.STEEL,crate(-1.3,-1.25,0,.72,-1.05,-1,'y-'),crate(-1.3,-1.25,0,.72,.5,.55,'y-'))
  for(const s of SIDES)box(m,near,F.GREY,1.55+s*.47-.09,1.55+s*.47+.09,0,2.2,-.32,.32,.04)
  box(m,near,F.GREY,.99,2.11,2.2,2.42,-.32,.32,.04)
  m.put(F.CLEAR,crate(2.4,2.412,.1,1.7,-4,4))
  for(const z of [-4,-1.35,1.35,4])m.put(F.STEEL,crate(2.375,2.435,0,1.75,z-.03,z+.03,'y-'))
  if(near)laneGear(m)
  return m
}
function laneGear(m){
  for(const e of [-1.515,1.315])for(let i=0;i<8;i++)m.put(F.RUBBER,crate(-.39+i*.0985,-.39+i*.0985+.09,.73,1.23,e-.006-.004*(i%2),e+.002-.004*(i%2)))
  m.add(screen(.46,.3).at({at:[-1.15,.78,-.55],yaw:Q}),screen(.46,.3).at({at:[-1.15,.78,.05],yaw:Q}),keyboard().at({at:[-.92,.78,-.25],yaw:Q}),chair().at({at:[-1.75,0,-.25],yaw:Q}))
  // Trays with what people carry in them.
  const tray=(x,y,z,f)=>{
    m.put(F.GREY,crate(x-.29,x+.29,y,y+.012,z-.2,z+.2),crate(x-.29,x-.275,y,y+.1,z-.2,z+.2),crate(x+.275,x+.29,y,y+.1,z-.2,z+.2),crate(x-.29,x+.29,y,y+.1,z-.2,z-.185),crate(x-.29,x+.29,y,y+.1,z+.185,z+.2))
    if(f)m.put(f,k.pod([x,y+.07,z],[.4,.12,.28],.5,12,6))
  }
  tray(0,.78,-3.6,F.BLUE);tray(0,.78,-2.95,F.BLACK);tray(0,.78,-2.2,F.LEATHER);tray(0,.78,2,F.RED);tray(0,.78,2.8,F.OLIVE);tray(0,.78,3.45,null)
  for(let i=0;i<7;i++)tray(-.95,.05+i*.035,-3.4,null)
  m.put(F.GREEN,k.disc(.03,0,.012,12).moved(1.55,2.31,-.33+.0).turned(1,0),k.disc(.03,.32,.332,12).moved(1.55,2.31,0))
  for(const s of SIDES)for(let i=0;i<8;i++)m.put(F.GAP,crate(1.55+s*.375-.003,1.55+s*.375+.003,.2+i*.25,.36+i*.25,-.2,.2))
  m.put(F.RUBBER,crate(1.18,1.92,0,.012,-.32,.32,'y-'))
  m.put(F.YELLOW,crate(1.15,1.95,.001,.006,-1.3,-1.22,'y-'))
  m.add(k.place(rows(.7,.2,1),{out:[0,0,1],at:[0,1.42,1.302]}))
  for(const y of [.4,.62])m.put(F.GAP,crate(-.625,.625,y,y+.006,-1.4,1.2,'x-'))
  m.put(F.RED,k.disc(.035,0,.03,14).turned(1,-Q).moved(-.62,1.35,-.9))
}

// ---- the loop of a baggage belt ----
const oval=(r,y,n=16)=>{
  const path=[]
  for(const s of [1,-1])for(let i=0;i<=n;i++){const a=s*Q-i/n*Math.PI;path.push([s*LOOP.half+Math.cos(a)*r*1,y,Math.sin(a)*r*s*s])}
  return path
}
const ringOf=(a,b,up)=>{
  // A band between two ovals with the same number of points.
  const n=a.length
  const on=(ring,u,c)=>{const i=Math.floor(u+1e-9),t=u-i,p=ring[(i+n)%n],q=ring[(i+1+n)%n];return p[c]+(q[c]-p[c])*t}
  return facing(sheet(steps(0,n,n),[0,1],(u,v)=>[0,1,2].map(c=>on(a,u,c)+(on(b,u,c)-on(a,u,c))*v)),up)
}
export function carousel(near){
  const m=model(),n=near?18:7,out=v=>[v[0]-Math.sign(v[0])*Math.min(Math.abs(v[0]),LOOP.half),0,v[2]]
  m.put(F.STEEL,ringOf(oval(2.62,.02,n),oval(2.62,.4,n),out),ringOf(oval(2.62,.4,n),oval(2.52,.44,n),[0,1,0]))
  m.put(F.RUBBER,ringOf(oval(2.52,.4,n),oval(1.56,.54,n),[0,1,0]))
  m.put(F.STEEL,ringOf(oval(1.56,.5,n),oval(1.5,.62,n),out),ringOf(oval(1.5,.62,n),oval(1.42,.62,n),[0,1,0]))
  m.put(F.WHITE,ringOf(oval(1.42,.6,n),oval(1.42,1.25,n),out),ringOf(oval(1.44,1.25,n),oval(1.44,1.33,n),out))
  m.put(F.OWN,ringOf(oval(1.425,.82,n),oval(1.425,.98,n),out),ringOf(oval(1.44,1.33,n),oval(.02,1.33,n),[0,1,0]))
  // The hood where the bags come up, and a column with the number and the flight.
  box(m,near,F.WHITE,-1.5,1.5,1.33,1.95,-1.1,1.1,.06)
  for(const s of SIDES){
    m.put(F.GAP,crate(-1.2,1.2,1.0,1.7,...span(s*1.43,s*1.445)))
    box(m,near,F.DARK_STEEL,s*4.4-.16,s*4.4+.16,1.33,2.3,-.16,.16)
    box(m,near,F.GLOSS_BLACK,s*4.4-1.1,s*4.4+1.1,2.1,3.05,-.12,.12,.02)
    if(!near)continue
    for(let i=0;i<14;i++)m.put(F.RUBBER,crate(-1.19+i*.171,-1.19+i*.171+.16,.98,1.68,...span(s*(1.45+.006*(i%2)),s*(1.456+.006*(i%2)))))
    for(const e of SIDES)m.add(k.place(rows(1.25,.75,5),{out:[0,0,e],at:[s*4.4+e*.35,2.57,e*.122]}))
  }
  if(!near)return m
  // Plates lie on each other like scales. They do not end where one can see it.
  for(const s of SIDES)for(let x=-LOOP.half;x<LOOP.half;x+=.26)
    m.put(F.GAP,k.tubeMesh([[x,.402,s*2.5],[x+.07,.47,s*2.05],[x,.542,s*1.58]],.006,{n:3,caps:false}))
  for(const s of SIDES)for(let i=1;i<24;i++){
    const a=s*Q-i/24*Math.PI,p=(r,y,b=0)=>[s*LOOP.half+Math.cos(a+b)*r,y,Math.sin(a+b)*r]
    m.put(F.GAP,k.tubeMesh([p(2.5,.402),p(2.05,.47,.03),p(1.58,.542)],.006,{n:3,caps:false}))
  }
  for(const s of SIDES)for(const x of [-3.6,-1.8,1.8,3.6])m.put(F.GAP,crate(x-.004,x+.004,.62,1.24,...span(s*1.42,s*1.424)))
  for(const s of SIDES)m.put(F.RED,k.disc(.05,0,.03,14).turned(1,s>0?0:Math.PI).moved(-3,.72,s*1.425))
  return m
}

// ---- where one is let on board ----
export function gateDesk(near){
  const m=model()
  box(m,near,F.WHITE,-1.7,1.7,.1,1.06,-.35,.35,.05)
  m.put(F.BLACK,crate(-1.6,1.6,0,.1,-.3,.3,'y-y+'))
  box(m,near,F.WOOD,-1.78,1.78,1.06,1.11,-.42,.42,.015)
  m.put(F.OWN,crate(-1.5,1.5,.35,.8,.35,.362))
  // The wall behind it with the number, two screens and a slot of light.
  box(m,near,F.OWN,-2.4,2.4,0,3.1,-2.1,-1.9,.03)
  for(const s of SIDES)box(m,near,F.GLOSS_BLACK,s*1.45-.72,s*1.45+.72,1.55,2.35,-1.9,-1.86,.01)
  // Two gates of glass that open for a boarding pass.
  for(const x of [2.6,3.6,4.6])box(m,near,F.STEEL,x-.14,x+.14,0,1.02,-.8,.8,.05)
  for(const x of [2.86,3.34,3.86,4.34])m.put(F.CLEAR,crate(x-.12,x+.12,.25,1.3,-.012,.012))
  if(!near)return m
  for(const s of SIDES){
    m.add(k.place(rows(1.36,.72,6),{out:[0,0,1],at:[s*1.45,1.95,-1.858]}))
    m.add(screen(.5,.3).at({at:[s*.85,1.11,.02],yaw:Math.PI}),keyboard().at({at:[s*.85,1.11,-.24],yaw:Math.PI}),chair().at({at:[s*.85,0,-.95],yaw:s*.2}))
  }
  for(const x of [2.6,3.6,4.6]){
    m.put(F.GLOSS_BLACK,slab(x-.1,x+.1,1.02,1.06,.35,.7,.01))
    m.put(F.GREEN,k.disc(.035,0,.008,14).turned(0,-Q).moved(x,1.062,.52))
    m.put(F.GAP,crate(x-.142,x+.142,.5,.506,-.78,.78))
  }
  m.put(F.PLASTIC,slab(-.12,.12,1.11,1.3,-.1,.08,.02));m.put(F.WHITE,slab(-.3,-.16,1.11,1.16,-.2,.1,.004))
  m.add(k.place(k.camera({kind:'dome'}),{out:[0,-1,0],at:[0,3.05,-1.75]}))
  return m
}

// ---- small things ----
export function kiosk(near){
  const m=model()
  box(m,near,F.WHITE,-.28,.28,.06,1.02,-.17,.17,.05);m.put(F.STEEL,crate(-.3,.3,0,.06,-.24,.24,'y-'))
  m.put(F.OWN,k.plate(k.rounded([[-.3,-.42],[.3,-.42],[.3,.42],[-.3,.42]],.05,near?4:1),{z0:-.05,z1:.05,bevel:near?.012:0,back:true}).turned(0,-.22).moved(0,1.4,.02))
  const lit=model().add(near?rows(.48,.6,7):[[F.SCREEN,k.plate(k.rect(.48,.6),{z0:0,z1:.004})]])
  m.add(lit.at({at:[0,1.42,.075],pitch:-.22}))
  if(near){
    m.put(F.GAP,crate(-.18,.18,.86,.9,.17,.175));m.put(F.WHITE,crate(-.05,.05,.8,.88,.172,.19));m.put(F.GLOSS_BLACK,slab(.08,.24,.62,.8,.165,.2,.01))
    for(const y of [.35,.5])m.put(F.GAP,crate(-.281,.281,y,y+.005,-.171,.171))
  }
  return m
}
// The round desk in the middle, below a ring of light.
export function info(near){
  const m=model(),n=near?56:14
  m.put(F.WHITE,k.spin([[2.3,.1],[2.32,.14],[2.32,1.02],[2.28,1.06],[1.75,1.06]],n));m.put(F.BLACK,k.spin([[2.2,0],[2.2,.1]],n))
  m.put(F.OWN,k.spin([[2.335,.42],[2.345,.44],[2.345,.7],[2.335,.72]],n));m.put(F.WOOD,k.spin([[2.42,1.06],[2.43,1.08],[2.42,1.1],[1.7,1.1],[1.7,1.06]],n))
  m.put(F.WHITE,facing(k.spin([[1.75,.0],[1.75,1.06]],n),v=>[-v[0],0,-v[2]]))
  m.put(F.STEEL,k.spin([[.16,0],[.16,3.4]],near?24:8));m.put(F.OWN,k.spin([[2.5,3.3],[2.55,3.34],[2.55,3.85],[2.5,3.9],[0,3.9]],n));m.put(F.WHITE,facing(k.spin([[2.5,3.3],[.16,3.3]],n),[0,-1,0]))
  if(near)for(let i=0;i<6;i++){
    const a=i/6*TAU+.3,x=Math.sin(a),z=Math.cos(a)
    m.add(screen(.5,.3).at({at:[x*2.02,1.1,z*2.02],yaw:a+Math.PI}),keyboard().at({at:[x*1.84,1.1,z*1.84],yaw:a+Math.PI}))
    if(i%2)m.add(chair(F.LEATHER).at({at:[x*1.2,0,z*1.2],yaw:a}))
    else for(let j=0;j<4;j++)m.put([F.BLUE,F.RED,F.GREEN,F.ORANGE][j],crate(-.05,.05,0,.21,-.015,.0).turned(0,-.25).turned(1,a+(j-1.5)*.06).moved(Math.sin(a+.3+(j-1.5)*.06)*2.2,1.1,Math.cos(a+.3+(j-1.5)*.06)*2.2))
  }
  return m
}
// A board with the flights, seen from both sides. The words are parts of their own.
export function board(near){
  const m=model(),w=5.6,h=1.75
  box(m,near,F.DARK_STEEL,-w,w,-h,h,-.16,.16,.03)
  for(const s of SIDES){
    m.put(F.GLOSS_BLACK,crate(-w+.12,w-.12,-h+.12,h-.62,...span(s*.16,s*.168)))
    m.put(F.OWN,crate(-w+.12,w-.12,h-.54,h-.1,...span(s*.16,s*.168)))
    if(near)for(let i=1;i<7;i++)m.put(F.GAP,crate(-w+.2,w-.2,h-.62-i*.392-.004,h-.62-i*.392+.004,...span(s*.168,s*.17)))
  }
  for(const x of [-w*.62,w*.62])m.put(F.STEEL,crate(x-.1,x+.1,h,h+.12,-.1,.1,'y-'))
  if(near)for(const x of steps(-w+.4,w-.4,10))m.put(F.GAP,crate(x-.15,x+.15,h+.001,h+.004,-.1,.1,'y-'))
  return m
}
// A ring to sit on around a planter.
export function planter(near){
  const m=model(),n=near?44:12
  m.put(F.OWN,k.spin([[1.05,0],[1.1,.03],[1.2,.68],[1.18,.72],[1.08,.72],[1.06,.6]],n));m.put(F.SOIL,k.spin([[1.08,.62],[0,.66]],n))
  m.put(F.WOOD,k.spin([[1.72,.42],[1.74,.44],[1.72,.47],[1.24,.47],[1.24,.42]],n));m.put(F.DARK_STEEL,k.spin([[1.5,0],[1.5,.42]],near?22:8))
  if(near)for(let i=0;i<22;i++)m.put(F.GAP,crate(1.24,1.73,.471,.473,-.004,.004,'y-').turned(1,i/22*TAU))
  return m
}
