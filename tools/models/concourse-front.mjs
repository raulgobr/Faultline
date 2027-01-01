import {F,SIDES,bolts,crate,facing,k,model,pipe,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {ROOFED,TRAIN} from '../../src/game/areas/concourse-rail.js'

// In front of the hall: the airport train with its doors open, and the light roofs over
// the platform, the taxis and the buses.
const {long,nose:NOSE,foot,floor,sill,head,top,doors,door}=TRAIN,L=long/2
const box=(m,near,f,x0,x1,y0,y1,z0,z1,r=.015)=>m.put(f,near?slab(x0,x1,y0,y1,z0,z1,r):crate(x0,x1,y0,y1,z0,z1))
// Half the width of the body at every height, from the skirt to the ridge.
const RING=[[1.26,foot],[1.44,.72],[1.5,1.3],[1.5,2.3],[1.46,head],[1.3,3.4],[.9,3.67],[0,top]]
function wide(y){
  for(let i=1;i<RING.length;i++)if(y<=RING[i][1]){
    const [a,b]=[RING[i-1],RING[i]],t=(y-a[1])/(b[1]-a[1])
    return a[0]+(b[0]-a[0])*t
  }
  return 0
}
const skin=(x0,x1,y0,y1,s,n=3,inset=0)=>facing(sheet([x0,x1],steps(y0,y1,n),(x,y)=>[x,y,s*(wide(y)-inset)]),[0,0,inset>.02?-s:s])
// What is left of a side between the doors.
function stretches(open){
  const edges=[-L,...open.flatMap(d=>[d-door/2,d+door/2]),L],list=[]
  for(let i=0;i<edges.length;i+=2)list.push([edges[i],edges[i+1]])
  return list
}
function side(m,near,s){
  const open=s>0?doors:[]
  m.put(F.WHITE,skin(-L,L,head,3.36,s,2))
  m.put(F.OWN,skin(-L,L,foot,floor-.08,s,2))
  for(const [a,b] of stretches(open)){
    m.put(F.WHITE,skin(a,b,floor-.08,sill,s,2));m.put(near?F.CLEAR:F.WINDOW,skin(a+.12,b-.12,sill,head,s,near?3:1,.018))
    m.put(F.OWN,skin(a,b,sill-.2,sill-.08,s,1,-.006))
    for(const x of [a+.06,b-.06])m.put(F.WHITE,skin(x-.06,x+.06,sill,head,s,2))
    if(!near)continue
    m.put(F.CREAM,skin(a,b,floor,sill,s,2,.09))
    const n=Math.max(1,Math.round((b-a)/1.55))
    for(let i=1;i<n;i++){const x=a+(b-a)*i/n;m.put(F.BLACK,skin(x-.04,x+.04,sill,head,s,2,-.002));m.put(F.CREAM,skin(x-.05,x+.05,sill,head,s,2,.06))}
    for(const x of [a,b])m.put(F.BLACK,crate(x-.02,x+.02,floor,head,...(s>0?[wide(2)-.1,wide(2)+.01]:[-wide(2)-.01,-wide(2)+.1])))
  }
  if(s<0)for(const d of doors){
    for(const e of SIDES)m.put(F.GAP,skin(d+e*door/2-.012,d+e*door/2+.012,floor,head,s,2,-.004))
    m.put(F.GAP,skin(d-.01,d+.01,floor,head,s,2,-.004))
  }
  // The open leaves hang outside beside the doorways, as on a real one.
  else for(const d of doors)for(const e of SIDES){
    const x0=d+e*door/2,x1=x0+e*door/2,[a,b]=x0<x1?[x0,x1]:[x1,x0]
    m.put(F.OWN,skin(a,b,floor,sill,s,2,-.05),skin(a,b,head-.16,head,s,1,-.05),skin(a,a+.1,sill,head,s,2,-.05),skin(b-.1,b,sill,head,s,2,-.05))
    if(near)m.put(F.CLEAR,skin(a+.1,b-.1,sill,head-.16,s,2,-.045))
  }
}
function bogie(m,near,x){
  box(m,near,F.DARK_STEEL,x-1.35,x+1.35,.34,.62,-1.02,1.02,.03)
  for(const e of SIDES)for(const s of SIDES)m.put(F.STEEL,k.disc(.34,-.06,.06,near?20:9).moved(x+e*.85,.36,s*.74))
  if(near)for(const s of SIDES)for(const e of SIDES)m.put(F.YELLOW,k.disc(.09,0,.05,10).moved(x+e*.85,.36,s*.84))
}
export function train(near){
  const m=model()
  for(const s of SIDES)side(m,near,s)
  const roofs=steps(3.36,top-.0001,near?6:3)
  for(const s of SIDES)m.put(F.WHITE,facing(sheet([-L,L],roofs,(x,y)=>[x,y,s*wide(y)]),[0,1,s*.5]))
  for(const x of [-4.2,4.2]){box(m,near,F.GREY,x-1.5,x+1.5,top-.1,top+.2,-.8,.8,.05);if(near)for(let i=0;i<9;i++)m.put(F.GAP,crate(x-1.3+i*.3,x-1.2+i*.3,top+.2,top+.206,-.6,.6,'y-'))}
  box(m,near,F.DARK_STEEL,-L+.1,L-.1,foot,floor-.1,-1.2,1.2,.03)
  m.put(near?F.CARPET:F.GREY,crate(-L,L,floor-.1,floor,-1.44,1.44))
  for(const x of [-4.7,4.7])bogie(m,near,x)
  // End walls with the passage to the next car.
  for(const e of SIDES)for(const s of SIDES)m.put(F.WHITE,facing(sheet([0,1],steps(floor-.1,3.3,5),(t,y)=>[e*(L-.02),y,s*(.62+(wide(y)-.64)*t)]),[e,0,0]))
  for(const e of SIDES)m.put(F.RUBBER,crate(e*L-.02,e*L+.02,2.98,3.5,-.9,.9))
  if(near)saloon(m)
  return m
}
function saloon(m){
  m.put(F.CREAM,crate(-L,L,3.3,3.34,-1.24,1.24,'y+'))
  for(const s of SIDES){
    m.put(F.LAMP,crate(-L+.3,L-.3,3.28,3.301,s*.55-.09,s*.55+.09,'y+'));m.put(F.YELLOW,rod([-L+.2,2.86,s*.62],[L-.2,2.86,s*.62],.016,7))
    for(const [a,b] of stretches(doors)){
      const n=Math.floor((b-a-.3)/.52),from=(a+b)/2-n*.26
      if(n<2)continue
      box(m,true,F.GREY,a+.14,b-.14,floor+.12,floor+.3,...(s>0?[.98,1.38]:[-1.38,-.98]),.02)
      for(let i=0;i<n;i++){
        const x=from+(i+.5)*.52
        m.put(F.OWN,k.pod([x,floor+.44,s*1.14],[.48,.11,.44],.4,10,4),k.pod([x,floor+.82,s*1.36],[.47,.62,.09],.4,10,5))
      }
    }
    for(const d of doors)for(const e of SIDES)m.put(F.YELLOW,rod([d+e*(door/2+.12),floor,s*.92],[d+e*(door/2+.12),3.3,s*.92],.019,8))
  }
  for(const d of doors){
    m.put(F.YELLOW,crate(d-door/2,d+door/2,floor,floor+.004,1.3,1.44,'y-'))
    m.put(F.SCREEN,k.plate(k.rect(1.1,.16,.02),{z0:0,z1:.01}).turned(1,Math.PI).moved(d,head+.17,1.3))
    m.put(F.AMBER_LENS,crate(d-.46,d+.3,head+.14,head+.2,1.28,1.29,'z+'))
  }
}
// The nose: the same ring, drawn in and bent down towards the front.
const ease=u=>u*u*(3-2*u)
const ring=u=>v=>{
  const i=Math.max(0,Math.min(RING.length-2,Math.floor(v))),t=v-i,[a,b]=[RING[i],RING[i+1]]
  const w=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t
  return [w*(1-.34*u*u),foot+.06*u+(y-foot)*(1-.56*ease(u)**1.25)]
}
export function nose(near){
  const m=model(),n=near?14:6,piece=(f,u0,u1,v0,v1,lift=0)=>{
    for(const s of SIDES)m.put(f,facing(sheet(steps(u0,u1,Math.max(2,Math.round(n*(u1-u0)))),steps(v0,v1,Math.max(1,Math.round((v1-v0)*(near?3:1)))),(u,v)=>{
      const [z,y]=ring(u)(v)
      return [u*NOSE,y+lift,s*(z+lift)]
    }),p=>[.3,p[1]-1.4,p[2]]))
  }
  piece(F.OWN,0,1,0,1.9);piece(F.WHITE,0,1,1.9,7)
  // One dark band runs from window to window across the front.
  piece(F.WINDOW,.34,.86,3.1,7,.012)
  piece(F.WINDOW,.02,.34,3.1,4.2,.012)
  // The blunt end with its lamps and the coupler behind a flap.
  const tip=ring(1)
  m.put(F.OWN,facing(sheet([-1,1],steps(0,7,near?21:7),(s,v)=>{const [z,y]=tip(v);return [NOSE-.005,y,s*z]}),[1,0,0]))
  for(const s of SIDES){
    m.put(F.LAMP,k.pod([NOSE-.02,1.16,s*.62],[.09,.13,.42],.4,near?14:6,near?6:3));m.put(F.RED_LENS,k.pod([NOSE-.03,.92,s*.7],[.07,.07,.3],.4,near?12:6,near?5:3))
  }
  if(near){m.put(F.GAP,crate(NOSE-.004,NOSE+.002,.56,.8,-.3,.3));m.put(F.BLACK,rod([1.9,top*.74,-.3],[2.5,2.1,.5],.018,6))}
  box(m,near,F.DARK_STEEL,0,NOSE*.86,.3,.6,-.86,.86,.03)
  return m
}

// ---- a bay of a roof: two wings of wood on a leaning fork ----
const {long:BAY,deep,high}=ROOFED,D=deep/2
const wing=z=>high+.62*(Math.abs(z)/D)**1.5+.05
export function canopy(near){
  const m=model(),n=near?8:4,zs=[...steps(-D,0,n),...steps(0,D,n).slice(1)]
  m.put(F.WOOD,facing(sheet([-BAY/2,BAY/2],zs,(x,z)=>[x,wing(z),z]),[0,-1,0]))
  m.put(F.WHITE,facing(sheet([-BAY/2,BAY/2],zs,(x,z)=>[x,wing(z)+.16+.05*(1-Math.abs(z)/D),z]),[0,1,0]))
  for(const s of SIDES)m.put(F.OWN,crate(-BAY/2,BAY/2,wing(D)-.02,wing(D)+.18,...(s>0?[D-.02,D]:[-D,-D+.02])))
  for(const e of SIDES)m.put(F.WHITE,facing(sheet(zs,[0,1],(z,v)=>[e*BAY/2,wing(z)+.2*v,z]),[e,0,0]))
  m.put(F.STEEL,k.spin([[.17,0],[.15,.02],[.105,2.3]],near?18:7))
  for(const s of SIDES)for(const e of near?SIDES:[0])m.put(F.STEEL,pipe([[0,2.2,0],[e*.75,2.9,s*.85],[e*1.5,wing(1.9)+.02,s*1.9]],.055,near?10:5))
  m.put(F.LAMP,crate(-BAY/2+.25,BAY/2-.25,wing(.4)-.03,wing(.4)-.01,-.06,.06,'y+'))
  if(!near)return m
  for(let z=-D+.18;z<D;z+=.3)m.put(F.GAP,facing(sheet([-BAY/2,BAY/2],[z-.008,z+.008],(x,v)=>[x,wing(v)-.003,v]),[0,-1,0]))
  m.put(F.STEEL,k.spin([[.34,0],[.34,.03],[.2,.05]],20));m.add(bolts([0,1,2,3].map(i=>[Math.cos(i*Math.PI/2+.78)*.27,.03,Math.sin(i*Math.PI/2+.78)*.27]),[0,1,0],.016))
  return m
}
