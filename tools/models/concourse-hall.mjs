import {F,SIDES,TAU,bolts,crate,facing,k,model,rod,sheet,slab,steps} from './terminal-kit.mjs'
import {BAY,DECK,FORK,ROOFS,SLAB,THICK,TREES,WAVE,brow,thickAt,wave} from '../../src/game/areas/concourse-plan.js'

// The great hall of Breakwater International, piece by piece as its members stand in
// concourse-hall.js. Every piece comes twice: as it is seen from afar and, with `near`,
// from a few metres. OWN is the paint of the member.
const B=BAY/2,LOW=DECK-SLAB
export const under=(u,z)=>wave(u)+brow(z)
const slope=(f,x,h=.05)=>(f(x+h)-f(x-h))/(2*h)
const surface=(us,zs,y,up)=>facing(sheet(us,zs,(u,z)=>[u,y(u,z),z]),[0,up,0])
// A strip along x at z that follows the wave: [out, up] pairs, out towards dir.
const strip=(us,profile,z,dir,y)=>facing(sheet(us,steps(0,profile.length-1,profile.length-1),(u,v)=>{
  const i=Math.min(profile.length-2,Math.max(0,Math.floor(v))),t=v-i,a=profile[i],b=profile[i+1]
  return [u,y(u)+a[1]+(b[1]-a[1])*t,z+dir*(a[0]+(b[0]-a[0])*t)]
}),[0,0,dir])

// ---- the roof from outside: white sheets with standing seams along the wave ----
export function roof(n,near){
  const [z0,z1]=ROOFS[n],m=model(),us=steps(-B,B,near?28:14),zs=steps(z0,z1,near?8:4)
  const top=(u,z)=>under(u,z)+thickAt(z)
  m.put(F.OWN,surface(us,zs,top,1))
  // Its ends: a thin nose over the drive and over the apron, plain steps inside.
  for(const [z,dir] of [[z0,-1],[z1,1]]){
    const t=thickAt(z)
    m.put(F.OWN,strip(us,t<.5?[[0,t],[.09,t-.05],[.11,t*.45],[.02,0]]:[[0,t],[0,0]],z,dir,u=>under(u,z)))
  }
  // The gutter in the trough, where two bays meet.
  for(const s of SIDES)m.put(F.DARK_STEEL,facing(sheet([0,1],zs,(v,z)=>[s*(B-.34*v),top(s*(B-.34*v),z)+.012,z]),[0,1,0]))
  if(!near)return m
  for(const u of steps(-B+.7,B-.7,30))m.put(F.OWN,facing(sheet([0,1,1,2,2,3],zs,(v,z)=>{
    const [dx,dy]=v<=1?[-.018,.06*v]:v<=2?[-.018+.036*(v-1),.06]:[.018,.06*(3-v)]
    return [u+dx,top(u,z)+dy,z]
  }),v=>[0,.2,0]))
  // A rail to hook on to, and the feet of what keeps the snow and the birds off.
  for(const z of steps(z0+1,z1-1,5)){
    m.rod(F.STEEL,[0,top(0,z),z],[0,top(0,z)+.4,z],.02,6)
    m.slab(F.STEEL,-.12,.12,top(0,z),top(0,z)+.03,z-.12,z+.12)
  }
  m.put(F.STEEL,k.tubeMesh(steps(z0+1,z1-1,8).map(z=>[0,top(0,z)+.38,z]),.008,{n:5}))
  return m
}

// ---- the ceiling: slats of larch that follow the wave, with ribs of steel between ----
export function ceiling(n,near){
  const [z0,z1]=ROOFS[n],m=model(),us=steps(-B,B,near?24:16),zs=steps(z0+.12,z1-.12,near?7:5)
  m.put(near?F.GAP:F.OWN,surface(us,zs,(u,z)=>under(u,z)+(near?.12:0),-1))
  if(near){
    const count=78,step=BAY/count
    for(let i=0;i<count;i++){
      const u=-B+(i+.5)*step,lean=slope(wave,u),w=step*.36
      for(const [a,b] of [[z0+.12,(z0+z1)/2-.012],[(z0+z1)/2+.012,z1-.12]]){
        const lines=steps(a,b,3)
        m.put(F.OWN,facing(sheet([-1,1],lines,(v,z)=>[u+v*w,under(u,z)+lean*v*w,z]),[0,-1,0]))
        for(const s of SIDES)m.put(F.OWN,facing(sheet([0,1],lines,(v,z)=>[u+s*w,under(u,z)+lean*s*w+v*.07,z]),[s,0,0]))
      }
    }
  }
  // Flat ribs across the wave: they join the trees and hold the lights.
  const ribs=steps(z0+1.4,z1-1.4,Math.round((z1-z0-2.8)/4.4)),rib=near?22:14
  for(const z of ribs){
    const us=steps(-B,B,rib)
    m.put(F.WHITE,facing(sheet(us,[0,1],(u,v)=>[u,under(u,z)-.26,z+(v-.5)*.3]),[0,-1,0]))
    for(const s of SIDES)m.put(F.WHITE,facing(sheet(us,[0,1],(u,v)=>[u,under(u,z)-.26*v+.05,z+s*.15]),[0,0,s]))
    if(!near)continue
    for(const u of steps(-B+1.8,B-1.8,5)){
      const lean=Math.atan(slope(wave,u))
      m.add(k.place(bolts([[-.2,-.09,0],[.2,-.09,0]].flatMap(([x,z])=>[[x,z,0],[x,-z,0]]),[0,0,1],.018),{out:[Math.sin(lean),-Math.cos(lean),0],at:[u,under(u,z)-.262,z]}))
    }
  }
  if(near)lights(m,ribs)
  return m
}
// Round lamps in the ribs, sprinklers on red pipes, and what listens for smoke.
function lights(m,ribs){
  const [a,b]=[ribs[0],ribs.at(-1)]
  for(const z of ribs)for(const u of [-7.6,-2.6,2.6,7.6]){
    const lean=Math.atan(slope(wave,u))
    m.add(k.place([[F.WHITE,k.turn([[.17,-.03],[.17,.03],[.14,.05],[.12,.03]],18)],[F.LAMP,k.disc(.12,.02,.032,16)]],{out:[Math.sin(lean),-Math.cos(lean),0],at:[u,under(u,z)-.27,z]}))
  }
  for(const u of [-5.2,5.2]){
    m.put(F.RED,k.tubeMesh(steps(a,b,6).map(z=>[u,under(u,z)-.34,z]),.035,{n:8}))
    for(const z of steps(a+1,b-1,5))m.rod(F.STEEL,[u,under(u,z)-.34,z],[u,under(u,z)+.1,z],.008,5).put(F.BRASS,k.spin([[0,-.1],[.035,-.1],[.035,-.092],[.01,-.08],[.014,0]],8).moved(u,under(u,z)-.36,z))
  }
}
// The strip of glass between the two halves of the roof.
export function slot(){
  const m=model(),us=steps(-B,B,14)
  m.put(F.OWN,surface(us,[1,3],u=>wave(u)+.3,1),surface(us,[1,3],u=>wave(u)+.24,-1))
  return m
}

// ---- the trees ----
// Four limbs rise from the fork, each carries three twigs, and every twig ends below a rib.
const LIMBS=SIDES.flatMap(s=>SIDES.map(t=>[s,t]))
const TWIGS=[[6.6,2.6],[6.2,7.4],[2.1,7.9]]
export function crown(row,near){
  const m=model(),zc=TREES[row],n=near?16:7,lift=(u,z)=>FORK+under(u,zc+z)-.24
  for(const [s,t] of LIMBS){
    const a=[s*.16,-.1,t*.16],b=[s*1.6,FORK*.34,t*1.9],c=[s*3.7,FORK*.72,t*4.5]
    m.put(F.OWN,k.tubeMesh(near?k.curve([a,b,c],5):[a,b,c],v=>.3-.11*v,{n,caps:near?'round':false}))
    for(const [x,z] of TWIGS){
      const tip=[s*x,lift(x,t*z),t*z],mid=[(c[0]+tip[0])/2+s*.1,(c[1]+tip[1])/2-.18,(c[2]+tip[2])/2+t*.1]
      m.put(F.OWN,k.tubeMesh(near?k.curve([c,mid,tip],4):[c,tip],v=>.155-.06*v,{n:near?12:5,caps:false}))
      if(!near)continue
      m.put(F.STEEL,k.spin([[.2,-.05],[.2,.02],[.1,.05],[.085,.12]],14).turned(0,Math.PI).moved(tip[0],tip[1]+.02,tip[2]))
      m.add(k.place(k.ring(k.place(k.bolt({r:.016,h:.02}),{at:[.15,0,0]}),6),{out:[0,-1,0],at:[tip[0],tip[1]-.01,tip[2]]}))
    }
    if(near){
      m.put(F.OWN,k.ball(.27).moved(...c))
      m.put(F.STEEL,k.tubeMesh([k.between(a,b,.2),k.between(a,b,.23)],.305,{n}),k.tubeMesh([k.between(b,c,.9),k.between(b,c,.94)],.215,{n}))
    }
  }
  m.put(F.OWN,near?k.spin([[.33,-.6],[.35,-.2],[.44,.1],[.4,.45],[.22,.75],[0,.82]],28):k.spin([[.34,-.5],[.42,.1],[.2,.7],[0,.8]],8))
  if(near)for(const [s,t] of LIMBS)m.put(F.OWN,k.plate([[.2,-.3],[.42,.1],[.75,.95],[.5,.9],[.2,.6]],{z0:-.02,z1:.02,back:true}).turned(1,Math.atan2(-t,s)))
  return m
}
// Twelve metres tall. A bay stretches it to its own height.
export function trunk(near){
  const m=model(),n=near?36:12
  m.put(F.OWN,k.spin(near?[[.47,.1],[.47,.3],[.45,.36],[.45,3],[.455,3],[.46,3.02],[.455,3.04],[.44,3.05],[.4,7],[.405,7.02],[.4,7.04],[.35,11.6],[.36,12]]:[[.47,0],[.45,.4],[.35,12]],n))
  if(!near)return m
  m.put(F.STEEL,k.spin([[.62,0],[.62,.045],[.5,.06],[.49,.1]],36),k.spin([[.456,.4],[.468,.41],[.468,1.25],[.456,1.26]],36))
  m.add(k.place(k.ring(k.place(k.bolt({r:.022,h:.03}),{at:[.555,0,0]}),14),{out:[0,1,0],at:[0,.05,0]}))
  for(let i=0;i<8;i++)m.put(F.OWN,k.plate([[.44,.06],[.58,.06],[.58,.1],[.47,.36],[.44,.36]],{z0:-.01,z1:.01,back:true}).turned(1,(i+.5)/8*TAU))
  // A hose, a button for the alarm and a number.
  m.put(F.RED,slab(-.14,.14,1.45,1.8,.4,.52,.01))
  m.put(F.WHITE,slab(-.08,.08,1.55,1.7,.52,.524,0))
  return m
}

// ---- the fronts of glass ----
const post=(m,x,y0,y1,w,d,near)=>m.put(F.OWN,near?slab(x-w/2,x+w/2,y0,y1,-d/2,d/2,.012):crate(x-w/2,x+w/2,y0,y1,-d/2,d/2,'y-y+'))
const rail=(m,x0,x1,y,h,d,near)=>m.put(F.OWN,near?slab(x0,x1,y-h/2,y+h/2,-d/2,d/2,.01):crate(x0,x1,y-h/2,y+h/2,-d/2,d/2,'x-x+'))
// Round clamps that hold four panes each.
const clamps=(m,xs,ys,z)=>{
  for(const x of xs)for(const y of ys)for(const s of SIDES)
    m.put(F.STEEL,k.turn([[.055,0],[.055,.012],[.04,.022],[0,.024]],10).turned(1,s>0?0:Math.PI).moved(x,y,s*z))
}
export function grid(near){
  const m=model(),W=B/2,xs=steps(-W,W,5),ys=steps(0,14,4)
  for(const x of xs)post(m,x,0,14,.09,x===-W||x===W?.34:.26,near)
  for(const y of ys)rail(m,-W,W,Math.min(13.95,Math.max(.05,y)),.1,.22,near)
  if(!near)return m
  clamps(m,xs.slice(1,-1),ys.slice(1,-1),.13)
  // Seals beside the bars, and rods that take the wind.
  for(const x of xs.slice(0,-1))for(const y of ys.slice(0,-1))for(const s of SIDES){
    const w=W*2/5
    m.put(F.GAP,crate(x+.045,x+.06,y+.05,y+3.45,s*.03-.004,s*.03+.004),crate(x+w-.06,x+w-.045,y+.05,y+3.45,s*.03-.004,s*.03+.004))
  }
  for(const x of [-W*.6,W*.2])m.put(F.STEEL,k.tubeMesh([[x,.2,-.13],[x,7,-.2],[x,13.8,-.13]],.012,{n:6}))
  return m
}
export function browFrame(near){
  const m=model(),us=steps(-B,B,near?26:14)
  // A deep beam hides the joint to the panes below, which do not lean with the roof.
  m.put(F.OWN,near?slab(-B,B,-1,.02,-.17,.17,.02):crate(-B,B,-1,.02,-.17,.17,'x-x+'))
  for(const s of SIDES)m.put(F.OWN,facing(sheet(us,[0,1],(u,v)=>[u,wave(u)-.16*v,s*.12]),[0,0,s]))
  m.put(F.OWN,facing(sheet(us,[0,1],(u,v)=>[u,wave(u)-.16,(v-.5)*.24]),[0,-1,0]))
  for(const x of steps(-B,B,10).slice(1,-1))if(wave(x)>.4)post(m,x,0,wave(x)-.05,.08,.2,near)
  if(near)for(const s of SIDES)m.put(F.STEEL,crate(-B,B,-.36,-.33,s*.17-.004,s*.17+.004))
  return m
}
export function lens(){
  const m=model(),us=steps(-B,B,14)
  for(const s of SIDES)m.put(F.OWN,facing(sheet(us,[0,1],(u,v)=>[u,wave(u)*v,s*.02]),[0,0,s]))
  return m
}
// The lower floor to the road. With doors: three of them, each below a canopy of its own.
export const DOORS=[-6.5,0,6.5]
export function low(doors,near){
  const m=model(),gap=1.5,head=2.7,free=x=>!doors||!DOORS.some(d=>Math.abs(d-x)<gap+.05)
  for(const x of steps(-B,B,10))if(free(x))post(m,x,0,LOW,.09,.26,near)
  rail(m,-B,B,LOW-.06,.12,.3,near)
  rail(m,-B,B,3.05,.1,.24,near)
  if(!doors)rail(m,-B,B,.08,.16,.26,near)
  else{
    const edges=[-B,...DOORS.flatMap(d=>[d-gap,d+gap]),B]
    for(let i=0;i<edges.length;i+=2)rail(m,edges[i],edges[i+1],.08,.16,.26,near)
    for(const d of DOORS){
      for(const s of SIDES)m.put(F.WHITE,near?slab(d+s*gap-.09,d+s*gap+.09,0,head+.16,-.3,.3,.02):crate(d+s*gap-.09,d+s*gap+.09,0,head+.16,-.3,.3,'y-'))
      m.put(F.WHITE,near?slab(d-gap-.09,d+gap+.09,head,head+.34,-.3,.3,.02):crate(d-gap-.09,d+gap+.09,head,head+.34,-.3,.3))
      if(!near)continue
      // The leaves are open: they stand behind the panes beside the door.
      for(const s of SIDES){
        const x=d+s*(gap+.72)
        m.put(F.CLEAR,crate(x-.66,x+.66,.04,head-.04,.1,.112))
        m.put(F.ALUMINIUM,crate(x-.7,x-.65,0,head,.08,.13),crate(x+.65,x+.7,0,head,.08,.13),crate(x-.7,x+.7,0,.1,.08,.13),crate(x-.7,x+.7,head-.06,head,.08,.13))
        m.put(F.WHITE,crate(x-.3,x+.3,1.42,1.48,.095,.117),crate(x-.3,x+.3,1.1,1.13,.095,.117))
      }
      m.put(F.GLOSS_BLACK,slab(d-.2,d+.2,head+.05,head+.16,-.34,-.3,.01),slab(d-.2,d+.2,head+.05,head+.16,.3,.34,.01))
      m.put(F.DARK_STEEL,crate(d-gap+.09,d+gap-.09,0,.012,-.5,.9,'y-'))
      for(const z of steps(-.44,.84,14))m.put(F.STEEL,crate(d-gap+.12,d+gap-.12,.012,.02,z-.012,z+.012,'y-'))
    }
  }
  if(near)clamps(m,steps(-B,B,10).slice(1,-1).filter(free),[1.55],.13)
  return m
}
// The wall behind which the bags are sorted: panels, gates for the carts, plant doors.
export function back(near){
  const m=model(),gates=[-7.2,-2.4],w=1.9,h=3.6
  const edges=[-B,...gates.flatMap(g=>[g-w,g+w]),B]
  for(let i=0;i<edges.length;i+=2)m.put(F.OWN,crate(edges[i],edges[i+1],.5,LOW,-.16,.16,'y-y+'))
  for(let i=0;i<edges.length;i+=2)m.put(F.CONCRETE,crate(edges[i],edges[i+1],0,.5,-.2,.2,'y-'))
  for(const g of gates){
    m.put(F.OWN,crate(g-w,g+w,h,LOW,-.16,.16,'x-x+y+'))
    m.put(F.GREY,crate(g-w,g+w,h-1.5,h,-.06,.06,'x-x+y+'))
    if(near)for(let y=h-1.4;y<h;y+=.12)m.put(F.GALVANISED,crate(g-w,g+w,y,y+.05,.06,.075,'z-'),crate(g-w,g+w,y,y+.05,-.075,-.06,'z+'))
    for(const s of SIDES)m.put(F.YELLOW,crate(g+s*w-.09,g+s*w+.09,0,h+.1,-.24,.24,'y-'))
  }
  // Two doors, a band of windows, a ladder of pipes.
  for(const x of [2.6,8.6])for(const s of SIDES)m.put(F.BLUE,crate(x-.5,x+.5,.02,2.1,s*.165-.012,s*.165+.012))
  for(const s of SIDES)m.put(F.WINDOW,crate(3.6,7.8,2.7,4,s*.165-.01,s*.165+.01))
  if(!near)return m
  for(const x of steps(1,B-.4,6))for(const s of SIDES)m.put(F.GAP,crate(x-.006,x+.006,.52,LOW-.02,s*.162-.002,s*.162+.002))
  for(const x of [2.6,8.6])for(const s of SIDES)m.put(F.STEEL,slab(x+.3,x+.42,1,1.05,s*.2-.02,s*.2+.02,.006))
  for(const s of SIDES)for(const x of [3.6,5,6.4,7.8])m.put(F.WHITE,crate(x-.03,x+.03,2.66,4.04,s*.18-.012,s*.18+.012))
  return m
}

// ---- polished stone in large slabs, with dark joints and a band along the edges ----
export function floor(wide,long,near){
  const m=model(),X=wide/2,Z=long/2,nx=Math.round(wide/2.4),nz=Math.round(long/2.4),top=.004,gap=.006
  m.put(F.GAP,crate(-X,X,-.05,0,-Z,Z,'y-'))
  if(!near)return m.put(F.CERAMIC,crate(-X,X,0,top,-Z,Z,'y-x-x+z-z+'))
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
    m.put((i*7+j*3)%11===0?F.STONE:F.CERAMIC,crate(-X+i*wide/nx+gap,-X+(i+1)*wide/nx-gap,top-.001,top,-Z+j*long/nz+gap,-Z+(j+1)*long/nz-gap,'y-x-x+z-z+'))
  return m
}
