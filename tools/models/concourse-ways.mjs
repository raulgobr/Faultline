import {F,SIDES,TAU,bolts,crate,facing,k,model,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {BAY,DECK,PIER} from '../../src/game/areas/concourse-plan.js'
import {FLIGHT,TREAD,WALK} from '../../src/game/areas/concourse-ways.js'

// Ways: stairs, escalators, moving walkways, and the ceiling that one sees from the
// lower floor. A flight starts at z=0 on the lower floor and ends at z=run, y=DECK.
const {run,flat}=FLIGHT
const span=(a,b)=>a<b?[a,b]:[b,a]
const box=(m,near,f,x0,x1,y0,y1,z0,z1,r=.012)=>m.put(f,near?slab(x0,x1,y0,y1,z0,z1,r):crate(x0,x1,y0,y1,z0,z1))
// The line that the steps follow: level at both ends, a slope between them.
const line=[[-flat,0],[.1,0],[run-.1,DECK],[run+flat,DECK]]
// The place on it at i=0..3, straight between two corners: a sheet takes its normals
// from differences, so nothing may jump.
const at=i=>{
  const n=Math.min(2,Math.max(0,Math.floor(i))),t=i-n,[a,b]=[line[n],line[n+1]]
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
}
// A band between two heights above that line, at x.
const band=(x,lo,hi,dir)=>facing(sheet([0,1],[0,1,2,3],(v,i)=>{const [z,y]=at(i);return [x,y+lo+(hi-lo)*v,z]}),[dir,0,0])
const lid=(x0,x1,h,up)=>facing(sheet([x0,x1],[0,1,2,3],(x,i)=>{const [z,y]=at(i);return [x,y+h,z]}),[0,up,0])

export function escalator(near){
  const m=model(),w=FLIGHT.belt/2
  for(const s of SIDES){
    const x=s*(w+.16)
    m.put(F.WHITE,band(s*(w+.3),-.85,.22,s));m.put(F.STEEL,band(s*(w+.02),-.12,.2,-s),lid(...span(s*(w+.02),s*(w+.3)),.21,1))
    for(const e of SIDES)m.put(F.CLEAR,band(x+e*.006,.2,.98,e))
    // The handrail goes round at both ends.
    const path=[[-flat+.05,.3],[-flat-.18,.45],[-flat-.22,.68],[-flat-.1,.9],[-flat+.12,1],[.05,1.0],[run-.05,DECK+1],[run+flat-.12,DECK+1],[run+flat+.1,DECK+.9],[run+flat+.22,DECK+.68],[run+flat+.18,DECK+.45],[run+flat-.05,DECK+.3]]
    m.put(F.RUBBER,k.tubeMesh(near?k.curve(path.map(([z,y])=>[x,y,z]),4):path.map(([z,y])=>[x,y,z]),.045,{n:near?10:5,caps:near}))
    if(!near)continue
    m.put(F.ALUMINIUM,band(x-.03,.955,.975,-1),band(x+.03,.955,.975,1))
    // A strip of light along the skirt, brushes, and what stops you.
    m.put(F.LAMP,band(s*(w+.018),.12,.14,-s));m.put(F.BLACK,band(s*(w+.012),.03,.055,-s))
    m.put(F.RED,k.disc(.03,0,.02,12).turned(1,-s*Math.PI/2).moved(s*(w+.02),.1,-flat+.3))
    for(let i=1;i<9;i++){const z=run*i/9,y=DECK*i/9;m.put(F.GAP,crate(x-.008,x+.008,y+.22,y+.97,z-.004,z+.004))}
  }
  m.put(F.WHITE,facing(sheet([-w-.3,w+.3],[0,1,2,3],(x,i)=>{const [z,y]=at(i);return [x,y-.85,z]}),[0,-1,0]))
  for(const [z,y] of [[-flat,0],[run+.1,DECK]]){
    m.put(F.STEEL,crate(-w,w,y-.05,y+.006,z,z+flat-.1,'y-'))
    if(near)for(let x=-w+.03;x<w;x+=.03)m.put(F.GAP,crate(x-.006,x+.006,y+.006,y+.008,z+.03,z+flat-.14,'y-'))
    m.put(F.YELLOW,crate(-w,w,y+.006,y+.009,...(z<0?[z+flat-.16,z+flat-.1]:[z,z+.06]),'y-'))
  }
  if(near)for(let i=0;i<3;i++)m.put(F.GAP,facing(sheet([-w-.28,w+.28],[0,1],(x,v)=>{const t=(i+1)/4;return [x,DECK*t-.853,run*t+v*.012]}),[0,-1,0]))
  return m
}
// All the steps of a flight. It moves by one step and then begins again.
export function treads(near){
  const m=model(),w=FLIGHT.belt/2,n=TREAD.count,dz=run/n,dy=DECK/n
  for(let i=0;i<n;i++){
    const z=i*dz,y=i*dy
    m.put(F.DARK_STEEL,crate(-w,w,y-.02,y,z,z+dz+.01,'y-x-x+'));m.put(F.GREY,crate(-w,w,y-dy,y-.005,z-.012,z,'z+y-x-x+'))
    if(!near)continue
    m.put(F.YELLOW,crate(-w,w,y,y+.003,z-.01,z+.025,'y-'),crate(-w,-w+.04,y,y+.003,z,z+dz,'y-'),crate(w-.04,w,y,y+.003,z,z+dz,'y-'))
    for(let x=-w+.07;x<w-.05;x+=.045)m.put(F.STEEL,crate(x,x+.02,y,y+.006,z+.03,z+dz,'y-z-z+'))
  }
  return m
}
export function stairs(near){
  const m=model(),w=FLIGHT.stair/2,n=30,dz=run/n,dy=DECK/n
  for(let i=0;i<n;i++){
    const z=i*dz,y=(i+1)*dy
    m.put(F.OWN,crate(-w,w,y-.06,y,z-.02,z+dz,'x-x+'));m.put(F.CONCRETE,crate(-w,w,y-dy,y-.06,z,z+dz,'x-x+z+'))
    if(near)m.put(F.GAP,crate(-w+.05,w-.05,y,y+.002,z+.02,z+.05,'y-'))
  }
  m.put(F.CONCRETE,facing(sheet([-w,w],[0,run],(x,z)=>[x,DECK*z/run-.32,z]),[0,-1,0]))
  for(const s of SIDES){
    const x=s*(w+.03)
    const skirt=(lo,hi,at,d)=>facing(sheet([0,1],[0,run],(v,z)=>[at,DECK*z/run+lo+(hi-lo)*v,z]),[d,0,0])
    m.put(F.WHITE,skirt(-.34,.24,x+s*.03,s));m.put(F.STEEL,skirt(-.02,.24,x-s*.03,-s))
    for(const e of SIDES)m.put(F.CLEAR,skirt(.24,1.06,x+e*.006,e))
    m.put(F.STEEL,rod([x,1.14,-.25],[x,DECK+1.1,run+.02],.028,near?12:5))
    if(near)for(let i=0;i<=9;i++)m.put(F.STEEL,crate(x-.02,x+.02,DECK*i/9+.0,DECK*i/9+1.1,run*i/9-.02,run*i/9+.02))
  }
  if(near)m.put(F.STEEL,rod([0,1,.1],[0,DECK+.98,run],.024,10),...steps(0,run,7).map(z=>rod([0,DECK*z/run,z],[0,DECK*z/run+.98,z],.018,8)))
  return m
}

// ---- moving walkways: one length of a pier, both ways side by side ----
export function walkway(near){
  const m=model(),L=PIER.long/2
  for(const c of SIDES)for(const s of SIDES){
    const x=c*WALK.aside+s*.68
    m.put(F.STEEL,crate(x-.13,x+.13,0,.14,-L,L,'y-'))
    for(const e of SIDES)m.put(F.CLEAR,crate(x-.006,x+.006,.14,.92,-L,L,'y-y+z-z+x-x+'.replace(e>0?'x+':'x-','')))
    m.put(F.RUBBER,k.tubeMesh([[x,.96,-L],[x,.96,L]],.045,{n:near?10:5,caps:false}))
    if(!near)continue
    m.put(F.LAMP,crate(x-s*.132-.002,x-s*.132+.002,.06,.08,-L,L));m.put(F.ALUMINIUM,crate(x-.03,x+.03,.9,.925,-L,L,'y-'))
    for(const z of steps(-L,L,7))m.put(F.GAP,crate(x-.009,x+.009,.14,.92,z-.004,z+.004))
  }
  return m
}
export function walkEnd(near){
  const m=model()
  for(const c of SIDES){
    m.put(F.STEEL,crate(c*WALK.aside-.8,c*WALK.aside+.8,0,.022,-1.1,0,'y-'));m.put(F.YELLOW,crate(c*WALK.aside-.55,c*WALK.aside+.55,.022,.025,-.08,0,'y-'))
    for(const s of SIDES){
      const x=c*WALK.aside+s*.68,path=[[0,.96],[-.45,.96],[-.68,.86],[-.78,.62],[-.72,.36],[-.5,.2]].map(([z,y])=>[x,y,z])
      m.put(F.RUBBER,k.tubeMesh(near?k.curve(path,4):path,.045,{n:near?10:5,caps:near}));m.put(F.STEEL,crate(x-.13,x+.13,0,.14,-.75,0,'y-'))
      for(const e of SIDES)m.put(F.CLEAR,facing(k.plate([[0,.14],[-.55,.14],[-.72,.4],[-.72,.62],[-.6,.84],[-.42,.92],[0,.92]],{z0:-.001,z1:.001}).turned(1,-Math.PI/2).moved(x+e*.005,0,0),[e,0,0]))
    }
    if(near)for(let x=-.52;x<.53;x+=.035)m.put(F.GAP,crate(c*WALK.aside+x,c*WALK.aside+x+.012,.022,.024,-1.05,-.1,'y-'))
  }
  return m
}
export function pallets(near){
  const m=model(),L=PIER.long/2,n=TREAD.pallets,d=PIER.long/n
  m.put(F.DARK_STEEL,crate(-.55,.55,.01,.02,-L,L,'y-'))
  for(let i=0;i<n;i++){
    const z=-L+i*d
    if(near){
      m.put(F.GAP,crate(-.55,.55,.02,.0215,z-.008,z+.008,'y-'))
      for(let x=-.5;x<.52;x+=.075)m.put(F.STEEL,crate(x,x+.03,.02,.024,z+.02,z+d-.02,'y-z-z+'))
    }else if(i%2)m.put(F.GREY,crate(-.55,.55,.02,.021,z,z+d,'y-'))
  }
  return m
}

// ---- the ceiling of the lower floor, 20 metres deep: panels, slots of air, lamps ----
export function soffit(near){
  const m=model(),X=BAY/2,Z=10
  if(!near)return m.put(F.OWN,crate(-X,X,-.02,0,-Z,Z,'y+'))
  m.put(F.GAP,crate(-X,X,-.01,0,-Z,Z,'y+'))
  const nx=12,nz=6,dx=BAY/nx,dz=Z*2/nz,lit=[2,9]
  for(let i=0;i<nx;i++)if(!lit.includes(i))for(let j=0;j<nz;j++)m.put(F.OWN,crate(-X+i*dx+.02,-X+(i+1)*dx-.02,-.05,-.03,-Z+j*dz+.02,-Z+(j+1)*dz-.02,'y+'))
  for(let i=1;i<nx;i+=5)for(let j=0;j<nz;j++){
    const x=-X+(i+.5)*dx,z=-Z+(j+.5)*dz
    m.add(k.place([[F.ALUMINIUM,k.turn([[.3,-.0],[.3,.012],[.24,.02]],22)],[F.GAP,k.disc(.24,0,.012,18)],...[.08,.15,.21].map(r=>[F.ALUMINIUM,k.turn([[r,.012],[r+.012,.02],[r+.024,.012]],18)])],{out:[0,-1,0],at:[x,-.05,z]}))
    m.put(F.BRASS,k.spin([[0,-.1],[.03,-.1],[.03,-.095],[.01,-.08],[.012,0]],8).moved(x+.7,-.04,z))
  }
  return m
}
